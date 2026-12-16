package setting

import "time"

const (
	KeyAllowRegistration    = "allow_registration"
	KeyAllowUserCustomInput = "allow_user_custom_input"
	KeySiteTitle            = "site_title"
	KeySiteNotice           = "site_notice"
	KeyCaptchaProvider      = "captcha_provider"
	KeyTurnstileSiteKey     = "turnstile_site_key"
	KeyTurnstileSecretKey   = "turnstile_secret_key"
)

// SystemSetting 系统级键值配置表，支持后台运行时动态开关
type SystemSetting struct {
	Key       string    `gorm:"primaryKey;size:64" json:"key"`
	Value     string    `gorm:"type:text" json:"value"`
	UpdatedAt time.Time `gorm:"autoUpdateTime" json:"updatedAt"`
}
