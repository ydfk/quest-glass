package public

import (
	"context"
	"errors"

	"questglass/internal/api/auth"
	"questglass/internal/model/setting"
	"questglass/internal/service"

	"github.com/danielgtaylor/huma/v2"
)

func GetSiteConfig(_ context.Context, _ *struct{}) (*SiteConfigOutput, error) {
	_, effectiveCaptcha, siteKey, _ := service.GetCaptchaConfig()
	out := &SiteConfigOutput{}
	out.Body = SiteConfigResponse{
		SiteTitle:            service.GetSettingString(setting.KeySiteTitle, "QuestGlass · 琉璃路书"),
		SiteNotice:           service.GetSettingString(setting.KeySiteNotice, ""),
		AllowRegistration:    service.IsRegistrationAllowed(),
		AllowUserCustomInput: service.IsUserCustomInputAllowed(),
		CaptchaProvider:      effectiveCaptcha,
		TurnstileSiteKey:     siteKey,
		AppVersion:           service.AppVersion,
		IcpNumber:            service.GetSettingString(setting.KeyIcpNumber, ""),
		PoliceNumber:         service.GetSettingString(setting.KeyPoliceNumber, ""),
		FooterText:           service.GetSettingString(setting.KeyFooterText, ""),
	}
	return out, nil
}

func ListGames(ctx context.Context, input *ListGamesInput) (*ListGamesOutput, error) {
	publishedOnly := true
	if input.IncludeDrafts {
		if u, ok := auth.CurrentUser(ctx); ok && u.IsAdmin() {
			publishedOnly = false
		}
	}
	games, err := service.ListGames(publishedOnly)
	if err != nil {
		return nil, huma.Error500InternalServerError("读取游戏列表失败")
	}
	out := &ListGamesOutput{}
	out.Body.Games = games
	return out, nil
}

func GetGameBundle(ctx context.Context, input *GetBundleInput) (*GetBundleOutput, error) {
	includeDraft := false
	if u, ok := auth.CurrentUser(ctx); ok && u.IsAdmin() {
		includeDraft = true
	}

	bundle, err := service.GetGameBundleBySlug(input.Slug, includeDraft)
	if err != nil {
		if errors.Is(err, service.ErrGameNotFound) {
			return nil, huma.Error404NotFound("游戏不存在或尚未发布")
		}
		return nil, huma.Error500InternalServerError("加载游戏攻略包失败")
	}

	etag := service.BundleETag(bundle.Game.Slug, bundle.Game.ContentVersion)
	return &GetBundleOutput{
		ETag:   etag,
		Status: 200,
		Body:   bundle,
	}, nil
}
