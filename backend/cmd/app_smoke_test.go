package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	gameModel "questglass/internal/model/game"
	progressModel "questglass/internal/model/progress"
	"questglass/internal/model/setting"
	userModel "questglass/internal/model/user"
	"questglass/internal/seed"
	"questglass/internal/service"
	"questglass/pkg/config"
	"questglass/pkg/db"

	"github.com/google/uuid"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func TestFullStackEmbeddedServerSmoke(t *testing.T) {
	prevCfg := config.Current
	config.Current.Jwt.Secret = "smoke-secret"
	config.Current.Jwt.Expiration = 3600
	config.Current.App.ServeStatic = true
	config.Current.Admin.Username = ""
	config.Current.Admin.Password = ""
	config.Current.Site.AllowRegistration = true

	prevDB := db.DB
	dsn := "file:" + uuid.NewString() + "?mode=memory&cache=shared"
	gormDB, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{TranslateError: true})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	err = gormDB.AutoMigrate(
		&userModel.User{},
		&setting.SystemSetting{},
		&gameModel.Game{},
		&gameModel.GameChapter{},
		&gameModel.GameArea{},
		&gameModel.GameCapability{},
		&gameModel.GameCollectibleCategory{},
		&gameModel.GameCollectible{},
		&gameModel.GameTask{},
		&gameModel.GameTrophy{},
		&gameModel.GameEasterEgg{},
		&gameModel.GameGuide{},
		&progressModel.UserSaveSlot{},
	)
	if err != nil {
		t.Fatalf("auto migrate: %v", err)
	}
	sqlDB, err := gormDB.DB()
	if err != nil {
		t.Fatalf("sql db: %v", err)
	}
	t.Cleanup(func() {
		service.ResetAuthSecurityForTest()
		_ = sqlDB.Close()
		config.Current = prevCfg
		db.DB = prevDB
	})
	db.DB = gormDB

	service.ResetAuthSecurityForTest()
	seed.RegisterGameModels()
	if err := service.BootstrapSystem(); err != nil {
		t.Fatalf("bootstrap system: %v", err)
	}
	if err := seed.SeedDefaultGames(); err != nil {
		t.Fatalf("seed default games: %v", err)
	}

	app := newServerApp()

	// 1. 验证根路径返回内嵌前端 HTML
	rootResp, err := app.Test(httptest.NewRequest(http.MethodGet, "/", nil))
	if err != nil {
		t.Fatalf("GET /: %v", err)
	}
	rootBody, _ := io.ReadAll(rootResp.Body)
	rootResp.Body.Close()
	if rootResp.StatusCode != http.StatusOK || !strings.Contains(string(rootBody), "QuestGlass") || !strings.Contains(string(rootBody), "/assets/") {
		t.Fatalf("unexpected GET / response: status=%d body=%s", rootResp.StatusCode, string(rootBody))
	}

	// 2. 验证 SPA 前端子路由回退到 index.html
	spaResp, err := app.Test(httptest.NewRequest(http.MethodGet, "/g/zelda-oot", nil))
	if err != nil {
		t.Fatalf("GET /g/zelda-oot: %v", err)
	}
	spaBody, _ := io.ReadAll(spaResp.Body)
	spaResp.Body.Close()
	if spaResp.StatusCode != http.StatusOK || !strings.Contains(string(spaBody), "QuestGlass") {
		t.Fatalf("unexpected SPA fallback status=%d", spaResp.StatusCode)
	}

	// 3. 验证内嵌静态 Logo 文件
	logoResp, err := app.Test(httptest.NewRequest(http.MethodGet, "/logo.svg", nil))
	if err != nil {
		t.Fatalf("GET /logo.svg: %v", err)
	}
	logoBody, _ := io.ReadAll(logoResp.Body)
	logoResp.Body.Close()
	if logoResp.StatusCode != http.StatusOK || !strings.Contains(string(logoBody), "<svg") {
		t.Fatalf("unexpected /logo.svg status=%d", logoResp.StatusCode)
	}

	// 4. 验证公开游戏列表
	gamesResp, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/public/games", nil))
	if err != nil {
		t.Fatalf("GET /api/public/games: %v", err)
	}
	var gamesData struct {
		Games []service.GameSummary `json:"games"`
	}
	if err := json.NewDecoder(gamesResp.Body).Decode(&gamesData); err != nil {
		t.Fatalf("decode games: %v", err)
	}
	gamesResp.Body.Close()
	if gamesResp.StatusCode != http.StatusOK || len(gamesData.Games) != 2 {
		t.Fatalf("unexpected games response: status=%d count=%d", gamesResp.StatusCode, len(gamesData.Games))
	}

	// 5. 验证默认管理员登录
	loginPayload, _ := json.Marshal(map[string]string{
		"username": service.DefaultAdminUsername,
		"password": service.DefaultAdminPassword,
	})
	loginReq := httptest.NewRequest(http.MethodPost, "/api/auth/login", bytes.NewReader(loginPayload))
	loginReq.Header.Set("Content-Type", "application/json")
	loginResp, err := app.Test(loginReq)
	if err != nil {
		t.Fatalf("POST /api/auth/login: %v", err)
	}
	var loginData struct {
		Token string `json:"token"`
		User  struct {
			Role string `json:"role"`
		} `json:"user"`
	}
	if err := json.NewDecoder(loginResp.Body).Decode(&loginData); err != nil {
		t.Fatalf("decode login: %v", err)
	}
	loginResp.Body.Close()
	if loginResp.StatusCode != http.StatusOK || loginData.Token == "" || loginData.User.Role != "admin" {
		t.Fatalf("unexpected admin login: status=%d role=%s", loginResp.StatusCode, loginData.User.Role)
	}

	// 6. 验证两款游戏攻略包接口与 ETag
	for _, slug := range []string{"zelda-oot", "gta6"} {
		resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/public/games/"+slug+"/bundle", nil))
		if err != nil {
			t.Fatalf("GET bundle %s: %v", slug, err)
		}
		var b service.GameBundle
		_ = json.NewDecoder(resp.Body).Decode(&b)
		resp.Body.Close()
		if resp.StatusCode != http.StatusOK || resp.Header.Get("ETag") == "" || len(b.Chapters) == 0 || len(b.Tasks) == 0 {
			t.Fatalf("invalid bundle %s: status=%d etag=%q chapters=%d tasks=%d",
				slug, resp.StatusCode, resp.Header.Get("ETag"), len(b.Chapters), len(b.Tasks))
		}
	}
}
