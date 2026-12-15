package config

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/spf13/viper"
)

type Config struct {
	App      AppConfig      `mapstructure:"app"`
	Jwt      JwtConfig      `mapstructure:"jwt"`
	Database DatabaseConfig `mapstructure:"database"`
	Admin    AdminConfig    `mapstructure:"admin"`
	Site     SiteConfig     `mapstructure:"site"`
}

type AppConfig struct {
	Port           string `mapstructure:"port"`
	Env            string `mapstructure:"env"`
	ServeStatic    bool   `mapstructure:"serve_static"`
	TrustedProxies string `mapstructure:"trusted_proxies"`
}

type JwtConfig struct {
	Secret     string `mapstructure:"secret"`
	Expiration int    `mapstructure:"expiration"`
}

type DatabaseConfig struct {
	Driver string `mapstructure:"driver"`
	Path   string `mapstructure:"path"`
	DSN    string `mapstructure:"dsn"`
}

// AdminConfig 初始管理员配置；若留空则首次启动回退为默认管理员账号密码
type AdminConfig struct {
	Username string `mapstructure:"username"`
	Password string `mapstructure:"password"`
}

// SiteConfig 站点默认初始化配置
type SiteConfig struct {
	Title             string `mapstructure:"title"`
	AllowRegistration bool   `mapstructure:"allow_registration"`
}

func (c DatabaseConfig) DriverName() string {
	driver := strings.TrimSpace(strings.ToLower(c.Driver))
	switch driver {
	case "", "sqlite", "sqlite3":
		return "sqlite"
	case "postgres", "postgresql":
		return "postgres"
	case "mysql":
		return "mysql"
	default:
		return driver
	}
}

var Current Config
var IsProduction bool

func Init() error {
	cfg, err := loadConfig("config")
	if err != nil {
		return err
	}

	applyEnvOverrides(&cfg)
	Current = cfg
	IsProduction = Current.App.Env == "production"

	return nil
}

func loadConfig(configDir string) (Config, error) {
	configPath := filepath.Join(configDir, "config.yaml")
	configLoader := viper.New()
	configLoader.SetDefault("app.serve_static", true)
	configLoader.SetDefault("site.title", "QuestGlass · 琉璃路书")
	configLoader.SetDefault("site.allow_registration", true)

	if err := readConfig(configLoader, configPath); err != nil {
		return Config{}, err
	}

	cfg, err := unmarshalConfig(configLoader)
	if err != nil {
		return Config{}, err
	}

	env := strings.TrimSpace(strings.ToLower(cfg.App.Env))
	overridePaths := buildOverridePaths(configDir, env)
	for _, overridePath := range overridePaths {
		if err := mergeConfigIfExists(configLoader, overridePath); err != nil {
			return Config{}, err
		}
	}

	return unmarshalConfig(configLoader)
}

// applyEnvOverrides 允许在容器或生产部署时通过环境变量覆盖关键配置
func applyEnvOverrides(cfg *Config) {
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_PORT")); v != "" {
		cfg.App.Port = v
	}
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_ENV")); v != "" {
		cfg.App.Env = v
	}
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_TRUSTED_PROXIES")); v != "" {
		cfg.App.TrustedProxies = v
	}
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_JWT_SECRET")); v != "" {
		cfg.Jwt.Secret = v
	}
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_DB_DRIVER")); v != "" {
		cfg.Database.Driver = v
	}
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_DB_PATH")); v != "" {
		cfg.Database.Path = v
	}
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_DB_DSN")); v != "" {
		cfg.Database.DSN = v
	}
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_ADMIN_USERNAME")); v != "" {
		cfg.Admin.Username = v
	}
	if v := strings.TrimSpace(os.Getenv("QUESTGLASS_ADMIN_PASSWORD")); v != "" {
		cfg.Admin.Password = v
	}
}

func buildOverridePaths(configDir string, env string) []string {
	overridePaths := make([]string, 0, 3)
	if env != "" {
		overridePaths = append(overridePaths, filepath.Join(configDir, fmt.Sprintf("config.%s.yaml", env)))
	}

	overridePaths = append(overridePaths, filepath.Join(configDir, "config.local.yaml"))
	if env != "" {
		overridePaths = append(overridePaths, filepath.Join(configDir, fmt.Sprintf("config.%s.local.yaml", env)))
	}

	return overridePaths
}

func readConfig(configLoader *viper.Viper, configPath string) error {
	configLoader.SetConfigFile(configPath)
	if err := configLoader.ReadInConfig(); err != nil {
		return fmt.Errorf("读取配置文件失败 %s: %w", configPath, err)
	}

	return nil
}

func mergeConfigIfExists(configLoader *viper.Viper, configPath string) error {
	if _, err := os.Stat(configPath); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}

		return fmt.Errorf("检查配置文件失败 %s: %w", configPath, err)
	}

	configLoader.SetConfigFile(configPath)
	if err := configLoader.MergeInConfig(); err != nil {
		return fmt.Errorf("合并配置文件失败 %s: %w", configPath, err)
	}

	return nil
}

func unmarshalConfig(configLoader *viper.Viper) (Config, error) {
	var cfg Config
	if err := configLoader.Unmarshal(&cfg); err != nil {
		return Config{}, err
	}

	return cfg, nil
}
