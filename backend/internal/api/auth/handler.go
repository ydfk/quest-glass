package auth

import (
	"context"
	"errors"
	"strings"

	model "questglass/internal/model/user"
	"questglass/internal/service"
	"questglass/pkg/db"

	"github.com/danielgtaylor/huma/v2"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var generateFromPassword = bcrypt.GenerateFromPassword

func Register(_ context.Context, input *RegisterInput) (*UserOutput, error) {
	if !service.IsRegistrationAllowed() {
		return nil, huma.Error403Forbidden("当前站点已关闭公开注册，请联系管理员")
	}

	username := strings.TrimSpace(input.Body.Username)
	if username == "" {
		return nil, huma.Error422UnprocessableEntity("用户名不能为空")
	}

	hash, err := generateFromPassword([]byte(input.Body.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, huma.Error500InternalServerError("密码加密失败")
	}

	displayName := strings.TrimSpace(input.Body.DisplayName)
	if displayName == "" {
		displayName = username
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

func Login(_ context.Context, input *CredentialsInput) (*TokenOutput, error) {
	var u model.User
	username := strings.TrimSpace(input.Body.Username)
	if err := db.DB.Where("username = ?", username).First(&u).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, huma.Error401Unauthorized("用户名或密码错误")
		}
		return nil, huma.Error500InternalServerError("查询用户失败")
	}

	if !u.IsActive() {
		return nil, huma.Error403Forbidden("该账号已被禁用")
	}

	if bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(input.Body.Password)) != nil {
		return nil, huma.Error401Unauthorized("用户名或密码错误")
	}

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
	u, err := RequireUser(ctx)
	if err != nil {
		return nil, err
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
