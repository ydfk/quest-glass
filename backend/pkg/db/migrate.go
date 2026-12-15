package db

import (
	"questglass/internal/model/setting"
	model "questglass/internal/model/user"
)

var extraModels []any

// RegisterModels 供业务模块注册需要自动迁移的数据表模型
func RegisterModels(models ...any) {
	extraModels = append(extraModels, models...)
}

// autoMigrate 自动迁移数据库表
func autoMigrate() error {
	all := []any{
		&model.User{},
		&setting.SystemSetting{},
	}
	all = append(all, extraModels...)
	return DB.AutoMigrate(all...)
}
