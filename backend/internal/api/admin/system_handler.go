package admin

import (
	"context"
	"errors"
	"strings"

	"questglass/internal/api/auth"
	"questglass/internal/model/setting"
	userModel "questglass/internal/model/user"
	"questglass/internal/service"
	"questglass/pkg/db"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

func GetSettings(ctx context.Context, _ *struct{}) (*SettingsOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	configuredCaptcha, _, siteKey, secretKey := service.GetCaptchaConfig()
	out := &SettingsOutput{}
	out.Body = SettingsDTO{
		SiteTitle:                 service.GetSettingString(setting.KeySiteTitle, "QuestGlass · 琉璃路书"),
		SiteNotice:                service.GetSettingString(setting.KeySiteNotice, ""),
		AllowRegistration:         service.IsRegistrationAllowed(),
		AllowUserCustomInput:      service.IsUserCustomInputAllowed(),
		CaptchaProvider:           configuredCaptcha,
		TurnstileSiteKey:          siteKey,
		TurnstileSecretConfigured: secretKey != "",
		IcpNumber:                 service.GetSettingString(setting.KeyIcpNumber, ""),
		PoliceNumber:              service.GetSettingString(setting.KeyPoliceNumber, ""),
		FooterText:                service.GetSettingString(setting.KeyFooterText, ""),
	}
	return out, nil
}

func UpdateSettings(ctx context.Context, input *UpdateSettingsInput) (*SettingsOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}

	title := strings.TrimSpace(input.Body.SiteTitle)
	if title == "" {
		title = "QuestGlass · 琉璃路书"
	}
	regVal := "false"
	if input.Body.AllowRegistration {
		regVal = "true"
	}
	customInputVal := "false"
	if input.Body.AllowUserCustomInput {
		customInputVal = "true"
	}

	captchaProvider := strings.ToLower(strings.TrimSpace(input.Body.CaptchaProvider))
	if captchaProvider == "" {
		captchaProvider, _, _, _ = service.GetCaptchaConfig()
	}
	switch captchaProvider {
	case "builtin", "turnstile", "off":
	default:
		return nil, huma.Error422UnprocessableEntity("无效的人机验证模式")
	}

	if err := service.UpsertSetting(setting.KeySiteTitle, title); err != nil {
		return nil, huma.Error500InternalServerError("保存站点标题失败")
	}
	if err := service.UpsertSetting(setting.KeySiteNotice, strings.TrimSpace(input.Body.SiteNotice)); err != nil {
		return nil, huma.Error500InternalServerError("保存站点公告失败")
	}
	if err := service.UpsertSetting(setting.KeyAllowRegistration, regVal); err != nil {
		return nil, huma.Error500InternalServerError("保存注册开关失败")
	}
	if err := service.UpsertSetting(setting.KeyAllowUserCustomInput, customInputVal); err != nil {
		return nil, huma.Error500InternalServerError("保存自定义输入开关失败")
	}
	if err := service.UpsertSetting(setting.KeyCaptchaProvider, captchaProvider); err != nil {
		return nil, huma.Error500InternalServerError("保存人机验证模式失败")
	}
	if err := service.UpsertSetting(setting.KeyTurnstileSiteKey, strings.TrimSpace(input.Body.TurnstileSiteKey)); err != nil {
		return nil, huma.Error500InternalServerError("保存 Turnstile Site Key 失败")
	}
	if secret := strings.TrimSpace(input.Body.TurnstileSecretKey); secret != "" {
		if err := service.UpsertSetting(setting.KeyTurnstileSecretKey, secret); err != nil {
			return nil, huma.Error500InternalServerError("保存 Turnstile Secret Key 失败")
		}
	}
	if err := service.UpsertSetting(setting.KeyIcpNumber, strings.TrimSpace(input.Body.IcpNumber)); err != nil {
		return nil, huma.Error500InternalServerError("保存 ICP 备案号失败")
	}
	if err := service.UpsertSetting(setting.KeyPoliceNumber, strings.TrimSpace(input.Body.PoliceNumber)); err != nil {
		return nil, huma.Error500InternalServerError("保存公安备案号失败")
	}
	if err := service.UpsertSetting(setting.KeyFooterText, strings.TrimSpace(input.Body.FooterText)); err != nil {
		return nil, huma.Error500InternalServerError("保存页脚文案失败")
	}

	return GetSettings(ctx, nil)
}

func ListUsers(ctx context.Context, _ *struct{}) (*UsersOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	var users []userModel.User
	if err := db.DB.Order("created_at ASC").Find(&users).Error; err != nil {
		return nil, huma.Error500InternalServerError("查询用户列表失败")
	}
	out := &UsersOutput{}
	out.Body.Users = make([]auth.UserResponse, 0, len(users))
	for _, u := range users {
		out.Body.Users = append(out.Body.Users, auth.ToUserResponse(u))
	}
	return out, nil
}

func UpdateUser(ctx context.Context, input *UpdateUserInput) (*auth.UserOutput, error) {
	adminUser, err := auth.RequireAdmin(ctx)
	if err != nil {
		return nil, err
	}
	targetID, err := uuid.Parse(input.ID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的用户 ID")
	}

	var target userModel.User
	if err := db.DB.First(&target, "id = ?", targetID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, huma.Error404NotFound("用户不存在")
		}
		return nil, huma.Error500InternalServerError("查询用户失败")
	}

	if target.Id == adminUser.Id {
		if input.Body.Role != nil && *input.Body.Role != userModel.RoleAdmin {
			return nil, huma.Error400BadRequest("不能取消自己的管理员权限")
		}
		if input.Body.Status != nil && *input.Body.Status != userModel.StatusActive {
			return nil, huma.Error400BadRequest("不能禁用当前登录管理员账号")
		}
	}

	if input.Body.Role != nil {
		target.Role = *input.Body.Role
	}
	if input.Body.Status != nil {
		target.Status = *input.Body.Status
	}
	if input.Body.DisplayName != nil && strings.TrimSpace(*input.Body.DisplayName) != "" {
		target.DisplayName = strings.TrimSpace(*input.Body.DisplayName)
	}
	if err := db.DB.Save(&target).Error; err != nil {
		return nil, huma.Error500InternalServerError("更新用户信息失败")
	}
	return &auth.UserOutput{Body: auth.ToUserResponse(target)}, nil
}
