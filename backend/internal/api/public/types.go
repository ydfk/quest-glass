package public

import "questglass/internal/service"

type SiteConfigResponse struct {
	SiteTitle            string `json:"siteTitle"`
	SiteNotice           string `json:"siteNotice"`
	AllowRegistration    bool   `json:"allowRegistration"`
	AllowUserCustomInput bool   `json:"allowUserCustomInput"`
	CaptchaProvider      string `json:"captchaProvider"`
	TurnstileSiteKey     string `json:"turnstileSiteKey"`
	AppVersion           string `json:"appVersion"`
	IcpNumber            string `json:"icpNumber"`
	PoliceNumber         string `json:"policeNumber"`
	FooterText           string `json:"footerText"`
}

type SiteConfigOutput struct {
	Body SiteConfigResponse
}

type ListGamesInput struct {
	IncludeDrafts bool `query:"includeDrafts" doc:"管理员可传 true 查看未上架游戏"`
}

type ListGamesOutput struct {
	Body struct {
		Games []service.GameSummary `json:"games"`
	}
}

type GetBundleInput struct {
	Slug        string `path:"slug" doc:"游戏唯一标识"`
	IfNoneMatch string `header:"If-None-Match" doc:"客户端缓存 ETag"`
}

type GetBundleOutput struct {
	ETag   string             `header:"ETag"`
	Status int                `status:"200"`
	Body   service.GameBundle
}
