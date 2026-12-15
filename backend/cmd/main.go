package main

import (
	"questglass/internal/seed"
	"questglass/internal/service"
	"questglass/pkg/config"
	"questglass/pkg/db"
	"questglass/pkg/logger"
)

func main() {
	if err := logger.Init(); err != nil {
		panic(err)
	}

	if err := config.Init(); err != nil {
		logger.Fatal("加载配置失败: %v", err)
	}

	seed.RegisterGameModels()

	if err := db.Init(); err != nil {
		logger.Fatal("初始化数据库失败: %v", err)
	}

	if err := service.BootstrapSystem(); err != nil {
		logger.Fatal("初始化系统默认配置与管理员失败: %v", err)
	}

	if err := seed.SeedDefaultGames(); err != nil {
		logger.Fatal("初始化默认游戏攻略数据包失败: %v", err)
	}

	api()
}
