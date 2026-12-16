package service

import (
	"errors"
	"strings"

	"questglass/internal/model/setting"
	userModel "questglass/internal/model/user"
	"questglass/pkg/config"
	"questglass/pkg/db"
	"questglass/pkg/logger"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	DefaultAdminUsername = "admin"
	DefaultAdminPassword = "Admin@123456"
)

// BootstrapSystem 初始化系统默认设置与默认管理员账号
func BootstrapSystem() error {
	if err := initDefaultSettings(); err != nil {
		return err
	}
	return ensureInitialAdmin()
}

func initDefaultSettings() error {
	defaultReg := "true"
	if !config.Current.Site.AllowRegistration {
		defaultReg = "false"
	}
	if err := ensureSettingExists(setting.KeyAllowRegistration, defaultReg); err != nil {
		return err
	}
	if err := ensureSettingExists(setting.KeyAllowUserCustomInput, "false"); err != nil {
		return err
	}

	title := strings.TrimSpace(config.Current.Site.Title)
	if title == "" {
		title = "QuestGlass · 琉璃路书"
	}
	if err := ensureSettingExists(setting.KeySiteTitle, title); err != nil {
		return err
	}
	if err := ensureSettingExists(setting.KeySiteNotice, ""); err != nil {
		return err
	}
	if err := ensureSettingExists(setting.KeyCaptchaProvider, "builtin"); err != nil {
		return err
	}
	if err := ensureSettingExists(setting.KeyTurnstileSiteKey, ""); err != nil {
		return err
	}
	return ensureSettingExists(setting.KeyTurnstileSecretKey, "")
}

func ensureSettingExists(key, defaultValue string) error {
	var item setting.SystemSetting
	err := db.DB.First(&item, "key = ?", key).Error
	if err == nil {
		return nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}
	return db.DB.Create(&setting.SystemSetting{
		Key:   key,
		Value: defaultValue,
	}).Error
}

// ensureInitialAdmin 确保系统中至少存在一名管理员；若配置为空则回退为内置默认账号密码
func ensureInitialAdmin() error {
	var adminCount int64
	if err := db.DB.Model(&userModel.User{}).Where("role = ?", userModel.RoleAdmin).Count(&adminCount).Error; err != nil {
		return err
	}
	if adminCount > 0 {
		return nil
	}

	username := strings.TrimSpace(config.Current.Admin.Username)
	password := strings.TrimSpace(config.Current.Admin.Password)
	usedFallback := false
	if username == "" || password == "" {
		username = DefaultAdminUsername
		password = DefaultAdminPassword
		usedFallback = true
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	var existing userModel.User
	err = db.DB.Where("username = ?", username).First(&existing).Error
	if err == nil {
		existing.Role = userModel.RoleAdmin
		existing.Status = userModel.StatusActive
		existing.Password = string(hash)
		if err := db.DB.Save(&existing).Error; err != nil {
			return err
		}
	} else if errors.Is(err, gorm.ErrRecordNotFound) {
		adminUser := userModel.User{
			Username:    username,
			DisplayName: "系统管理员",
			Password:    string(hash),
			Role:        userModel.RoleAdmin,
			Status:      userModel.StatusActive,
		}
		if err := db.DB.Create(&adminUser).Error; err != nil {
			return err
		}
	} else {
		return err
	}

	if usedFallback {
		logger.Warn("未配置初始管理员凭证，已创建默认管理员账号 %s（请登录后立即修改默认密码）", username)
	} else {
		logger.Info("已根据配置初始化管理员账号: %s", username)
	}
	return nil
}

// IsRegistrationAllowed 判断当前站点是否允许公开注册
func IsRegistrationAllowed() bool {
	if db.DB == nil {
		return true
	}
	var item setting.SystemSetting
	if err := db.DB.First(&item, "key = ?", setting.KeyAllowRegistration).Error; err != nil {
		return true
	}
	return !strings.EqualFold(strings.TrimSpace(item.Value), "false")
}

// IsUserCustomInputAllowed 判断是否允许玩家手动输入自定义内容（个人笔记/自定义昵称/自定义存档名），默认关闭
func IsUserCustomInputAllowed() bool {
	if db.DB == nil {
		return false
	}
	var item setting.SystemSetting
	if err := db.DB.First(&item, "key = ?", setting.KeyAllowUserCustomInput).Error; err != nil {
		return false
	}
	return strings.EqualFold(strings.TrimSpace(item.Value), "true")
}

// GetSettingString 读取系统设置字符串
func GetSettingString(key, fallback string) string {
	if db.DB == nil {
		return fallback
	}
	var item setting.SystemSetting
	if err := db.DB.First(&item, "key = ?", key).Error; err != nil {
		return fallback
	}
	return item.Value
}

// GetCaptchaConfig 返回验证码配置：
// configured 为后台配置值（builtin / turnstile / off），
// effective 为实际生效值（当选 turnstile 但缺少密钥时自动安全回退为 builtin）
func GetCaptchaConfig() (configured string, effective string, siteKey string, secretKey string) {
	configured = strings.ToLower(strings.TrimSpace(GetSettingString(setting.KeyCaptchaProvider, "builtin")))
	switch configured {
	case "builtin", "turnstile", "off":
	default:
		configured = "builtin"
	}

	siteKey = strings.TrimSpace(GetSettingString(setting.KeyTurnstileSiteKey, ""))
	secretKey = strings.TrimSpace(GetSettingString(setting.KeyTurnstileSecretKey, ""))

	effective = configured
	if effective == "turnstile" && (siteKey == "" || secretKey == "") {
		effective = "builtin"
	}
	return configured, effective, siteKey, secretKey
}
func UpsertSetting(key, value string) error {
	item := setting.SystemSetting{
		Key:   key,
		Value: value,
	}
	return db.DB.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "key"}},
		DoUpdates: clause.AssignmentColumns([]string{"value", "updated_at"}),
	}).Create(&item).Error
}
