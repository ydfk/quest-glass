package admin

import (
	"questglass/internal/api/auth"
	"questglass/internal/service"
)

type SettingsDTO struct {
	SiteTitle                 string `json:"siteTitle"`
	SiteNotice                string `json:"siteNotice"`
	AllowRegistration         bool   `json:"allowRegistration"`
	AllowUserCustomInput      bool   `json:"allowUserCustomInput" required:"false"`
	CaptchaProvider           string `json:"captchaProvider" required:"false" enum:"builtin,turnstile,off"`
	TurnstileSiteKey          string `json:"turnstileSiteKey" required:"false"`
	TurnstileSecretKey        string `json:"turnstileSecretKey,omitempty" required:"false"`
	TurnstileSecretConfigured bool   `json:"turnstileSecretConfigured" required:"false"`
	IcpNumber                 string `json:"icpNumber" required:"false"`
	PoliceNumber              string `json:"policeNumber" required:"false"`
	FooterText                string `json:"footerText" required:"false"`
}

type SettingsOutput struct {
	Body SettingsDTO
}

type UpdateSettingsInput struct {
	Body SettingsDTO
}

type UsersOutput struct {
	Body struct {
		Users []auth.UserResponse `json:"users"`
	}
}

type UpdateUserInput struct {
	ID   string `path:"id" doc:"用户 ID"`
	Body struct {
		Role        *string `json:"role,omitempty" enum:"user,admin"`
		Status      *string `json:"status,omitempty" enum:"active,disabled"`
		DisplayName *string `json:"displayName,omitempty"`
	}
}

type GamesOutput struct {
	Body struct {
		Games []service.GameSummary `json:"games"`
	}
}

type SaveGameMetaInput struct {
	Body service.GameMetaBundle
}

type UpdateGameMetaInput struct {
	ID   string `path:"id" doc:"游戏 ID"`
	Body service.GameMetaBundle
}

type GameIDInput struct {
	ID string `path:"id" doc:"游戏 ID"`
}

type GameSummaryOutput struct {
	Body service.GameSummary
}

type BundleOutput struct {
	Body service.GameBundle
}

type ImportBundleInput struct {
	Body struct {
		Overwrite bool               `json:"overwrite"`
		Bundle    service.GameBundle `json:"bundle"`
	}
}

type ImportBundleOutput struct {
	Body struct {
		Game    service.GameSummary `json:"game"`
		Message string              `json:"message"`
	}
}

type ResourceCreateInput struct {
	ID       string         `path:"id" doc:"游戏 ID"`
	Resource string         `path:"resource" enum:"chapters,areas,capabilities,categories,collectibles,tasks,trophies,eggs,guides"`
	Body     map[string]any `json:"body"`
}

type ResourceUpdateInput struct {
	ID       string         `path:"id" doc:"游戏 ID"`
	Resource string         `path:"resource" enum:"chapters,areas,capabilities,categories,collectibles,tasks,trophies,eggs,guides"`
	ItemID   string         `path:"itemId" doc:"子资源记录 ID"`
	Body     map[string]any `json:"body"`
}

type ResourceDeleteInput struct {
	ID       string `path:"id" doc:"游戏 ID"`
	Resource string `path:"resource" enum:"chapters,areas,capabilities,categories,collectibles,tasks,trophies,eggs,guides"`
	ItemID   string `path:"itemId" doc:"子资源记录 ID"`
}

type ResourceItemOutput struct {
	Body map[string]any
}

type AdminMessageOutput struct {
	Body struct {
		Message string `json:"message" doc:"操作结果说明"`
	}
}
