package auth

import (
	"context"
	"errors"
	"fmt"
	"strings"

	model "questglass/internal/model/user"
	"questglass/internal/service"
	"questglass/pkg/db"

	"github.com/danielgtaylor/huma/v2"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var generateFromPassword = bcrypt.GenerateFromPassword

func GetCaptcha(ctx context.Context, _ *struct{}) (*CaptchaOutput, error) {
	clientIP := ClientIPFromContext(ctx)
	if allowed, retry := service.CheckCaptchaRateLimit(clientIP); !allowed {
		return nil, huma.Error429TooManyRequests(fmt.Sprintf("获取验证码过于频繁，请在 %d 秒后重试", retry))
	}

	challenge, err := service.GenerateBuiltinCaptcha()
	if err != nil {
		return nil, huma.Error500InternalServerError("生成验证码失败")
	}

	out := &CaptchaOutput{}
	out.Body.ID = challenge.ID
	out.Body.ImageDataURL = challenge.ImageDataURL
	out.Body.ExpiresInSeconds = challenge.ExpiresInSeconds
	return out, nil
}

func Register(ctx context.Context, input *RegisterInput) (*UserOutput, error) {
	if !service.IsRegistrationAllowed() {
		return nil, huma.Error403Forbidden("当前站点已关闭公开注册，请联系管理员")
	}

	clientIP := ClientIPFromContext(ctx)
	if allowed, retry := service.CheckRegisterRateLimit(clientIP); !allowed {
		return nil, huma.Error429TooManyRequests(fmt.Sprintf("注册请求过于频繁，请在 %d 秒后重试", retry))
	}

	username := strings.TrimSpace(input.Body.Username)
	if err := service.ValidateRegisterUsername(username); err != nil {
		return nil, huma.Error422UnprocessableEntity(err.Error())
	}
	if strings.TrimSpace(input.Body.Password) == "" {
		return nil, huma.Error422UnprocessableEntity("密码不能为空白字符")
	}

	if err := service.VerifyHumanChallenge(
		ctx,
		input.Body.CaptchaID,
		input.Body.CaptchaCode,
		input.Body.TurnstileToken,
		clientIP,
	); err != nil {
		return nil, huma.Error400BadRequest(err.Error())
	}

	hash, err := generateFromPassword([]byte(input.Body.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, huma.Error500InternalServerError("密码加密失败")
	}

	displayName := username
	if service.IsUserCustomInputAllowed() {
		if trimmed := strings.TrimSpace(input.Body.DisplayName); trimmed != "" {
			displayName = trimmed
		}
	}

	u := model.User{
		Username:    username,
		DisplayName: displayName,
		Password:    string(hash),
		Role:        model.RoleUser,
		Status:      model.StatusActive,
	}
	if err := db.DB.Create(&u).Error; err != nil {
		if errors.Is(err, gorm.ErrDuplicatedKey) || strings.Contains(strings.ToLower(err.Error()), "unique") {
			return nil, huma.Error409Conflict("用户名已存在")
		}
		return nil, huma.Error500InternalServerError("创建用户失败")
	}

	return newUserOutput(u), nil
}

func Login(ctx context.Context, input *CredentialsInput) (*TokenOutput, error) {
	clientIP := ClientIPFromContext(ctx)
	if allowed, retry := service.CheckLoginRateLimit(clientIP); !allowed {
		return nil, huma.Error429TooManyRequests(fmt.Sprintf("登录尝试过于频繁，请在 %d 秒后重试", retry))
	}

	username := strings.TrimSpace(input.Body.Username)
	if locked, retry := service.CheckLoginLockout(username); locked {
		return nil, huma.Error429TooManyRequests(fmt.Sprintf("连续输错密码次数过多，账号已临时锁定，请在 %d 秒后重试", retry))
	}

	_, effectiveCaptcha, _, _ := service.GetCaptchaConfig()
	if effectiveCaptcha != "off" && service.NeedLoginCaptcha(clientIP, username) {
		if err := service.VerifyHumanChallenge(
			ctx,
			input.Body.CaptchaID,
			input.Body.CaptchaCode,
			input.Body.TurnstileToken,
			clientIP,
		); err != nil {
			if errors.Is(err, service.ErrCaptchaRequired) {
				return nil, huma.Error400BadRequest("连续登录失败次数较多，请完成人机验证")
			}
			return nil, huma.Error400BadRequest(err.Error())
		}
	}

	var u model.User
	if err := db.DB.Where("username = ?", username).First(&u).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			_, lockedNow, needCaptcha := service.RecordLoginFailure(clientIP, username)
			if lockedNow {
				return nil, huma.Error429TooManyRequests("连续输错密码次数过多，账号已临时锁定 15 分钟")
			}
			if needCaptcha && effectiveCaptcha != "off" {
				return nil, huma.Error401Unauthorized("用户名或密码错误，下次登录需先完成人机验证")
			}
			return nil, huma.Error401Unauthorized("用户名或密码错误")
		}
		return nil, huma.Error500InternalServerError("查询用户失败")
	}

	if bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(input.Body.Password)) != nil {
		_, lockedNow, needCaptcha := service.RecordLoginFailure(clientIP, username)
		if lockedNow {
			return nil, huma.Error429TooManyRequests("连续输错密码次数过多，账号已临时锁定 15 分钟")
		}
		if needCaptcha && effectiveCaptcha != "off" {
			return nil, huma.Error401Unauthorized("用户名或密码错误，下次登录需先完成人机验证")
		}
		return nil, huma.Error401Unauthorized("用户名或密码错误")
	}

	if !u.IsActive() {
		return nil, huma.Error403Forbidden("该账号已被禁用")
	}

	service.ClearLoginFailures(clientIP, username)

	token, err := service.GenerateJWT(&u)
	if err != nil {
		return nil, huma.Error500InternalServerError("Token 生成失败")
	}

	return &TokenOutput{
		Body: TokenResponse{
			Token: token,
			User:  ToUserResponse(u),
		},
	}, nil
}

func Profile(ctx context.Context, _ *struct{}) (*UserOutput, error) {
	u, err := RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	return newUserOutput(u), nil
}

func UpdateProfile(ctx context.Context, input *UpdateProfileInput) (*UserOutput, error) {
	if !service.IsUserCustomInputAllowed() {
		return nil, huma.Error403Forbidden("当前站点暂未开放自定义昵称修改")
	}
	u, err := RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	displayName := strings.TrimSpace(input.Body.DisplayName)
	if displayName == "" {
		return nil, huma.Error422UnprocessableEntity("显示昵称不能为空")
	}
	if err := db.DB.Model(&u).Update("display_name", displayName).Error; err != nil {
		return nil, huma.Error500InternalServerError("更新个人资料失败")
	}
	u.DisplayName = displayName
	return newUserOutput(u), nil
}

func ChangePassword(ctx context.Context, input *ChangePasswordInput) (*MessageOutput, error) {
	clientIP := ClientIPFromContext(ctx)
	if allowed, retry := service.CheckPasswordChangeRateLimit(clientIP); !allowed {
		return nil, huma.Error429TooManyRequests(fmt.Sprintf("修改密码请求过于频繁，请在 %d 秒后重试", retry))
	}

	u, err := RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	if strings.TrimSpace(input.Body.NewPassword) == "" {
		return nil, huma.Error400BadRequest("新密码不能为空白字符")
	}
	if bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(input.Body.CurrentPassword)) != nil {
		return nil, huma.Error400BadRequest("当前密码不正确")
	}
	hash, err := generateFromPassword([]byte(input.Body.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		return nil, huma.Error500InternalServerError("密码加密失败")
	}
	if err := db.DB.Model(&u).Update("password", string(hash)).Error; err != nil {
		return nil, huma.Error500InternalServerError("修改密码失败")
	}
	out := &MessageOutput{}
	out.Body.Message = "密码已更新"
	return out, nil
}
