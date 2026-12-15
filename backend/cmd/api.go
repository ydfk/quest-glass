package main

import (
	"questglass/internal/api/admin"
	"questglass/internal/api/auth"
	"questglass/internal/api/progress"
	"questglass/internal/api/public"
	"questglass/internal/webdist"
	"questglass/pkg/config"
	"questglass/pkg/logger"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/cors"
	fiberLogger "github.com/gofiber/fiber/v3/middleware/logger"
	"github.com/gofiber/fiber/v3/middleware/recover"
)

func newServerApp() *fiber.App {
	app := fiber.New(fiber.Config{
		BodyLimit: 16 * 1024 * 1024, // 支持导入完整游戏 JSON 攻略数据包
	})
	app.Use(recover.New())
	app.Use(cors.New())
	app.Use(fiberLogger.New(fiberLogger.Config{
		Format: "${ip} ${status} ${latency} ${method} ${path}\n",
		Stream: logger.GetFiberLogWriter(),
	}))

	humaConfig := huma.DefaultConfig("QuestGlass API", "1.0.0")
	humaConfig.Info.Description = "QuestGlass（琉璃路书）多游戏攻略、收集、奖杯与云端进度同步 API"
	humaConfig.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		auth.BearerAuthScheme: {
			Type:         "http",
			Scheme:       "bearer",
			BearerFormat: "JWT",
		},
	}
	humaAPI := humafiber.New(app, humaConfig)
	humaAPI.UseMiddleware(auth.NewAuthMiddleware(humaAPI))
	registerAPIRoutes(humaAPI)

	if config.Current.App.ServeStatic {
		webdist.RegisterSPA(app)
	}

	return app
}

func registerAPIRoutes(humaAPI huma.API) {
	auth.RegisterRoutes(humaAPI)
	public.RegisterRoutes(humaAPI)
	progress.RegisterRoutes(humaAPI)
	admin.RegisterRoutes(humaAPI)
}

func api() {
	if config.IsProduction && config.Current.Jwt.Secret == "change-this-jwt-secret-in-production" {
		logger.Warn("检测到生产环境仍在使用默认 JWT Secret，请尽快通过 QUESTGLASS_JWT_SECRET 环境变量修改！")
	}
	app := newServerApp()
	logger.Info("QuestGlass 服务正在启动: http://127.0.0.1:%v", config.Current.App.Port)
	logger.Info("OpenAPI 文档地址: http://127.0.0.1:%v/docs", config.Current.App.Port)
	if err := app.Listen(":" + config.Current.App.Port); err != nil {
		logger.Fatal("启动服务器失败: %v", err)
	}
}
