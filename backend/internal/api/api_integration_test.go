package api_test

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"questglass/internal/api/admin"
	"questglass/internal/api/auth"
	"questglass/internal/api/progress"
	"questglass/internal/api/public"
	gameModel "questglass/internal/model/game"
	progressModel "questglass/internal/model/progress"
	"questglass/internal/model/setting"
	userModel "questglass/internal/model/user"
	"questglass/internal/seed"
	"questglass/internal/service"
	"questglass/pkg/config"
	"questglass/pkg/db"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func setupIntegrationApp(t *testing.T) *fiber.App {
	t.Helper()

	prevCfg := config.Current
	config.Current.Jwt.Secret = "integration-secret"
	config.Current.Jwt.Expiration = 3600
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
		t.Fatalf("migrate: %v", err)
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
	if err := service.BootstrapSystem(); err != nil {
		t.Fatalf("bootstrap system: %v", err)
	}
	if err := service.UpsertSetting(setting.KeyCaptchaProvider, "off"); err != nil {
		t.Fatalf("disable captcha for integration base: %v", err)
	}
	if err := seed.SeedDefaultGames(); err != nil {
		t.Fatalf("seed games: %v", err)
	}

	app := fiber.New()
	humaConfig := huma.DefaultConfig("QuestGlass Test API", "1.0.0")
	humaConfig.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		auth.BearerAuthScheme: {
			Type:         "http",
			Scheme:       "bearer",
			BearerFormat: "JWT",
		},
	}
	humaAPI := humafiber.New(app, humaConfig)
	humaAPI.UseMiddleware(auth.NewAuthMiddleware(humaAPI))
	auth.RegisterRoutes(humaAPI)
	public.RegisterRoutes(humaAPI)
	progress.RegisterRoutes(humaAPI)
	admin.RegisterRoutes(humaAPI)
	return app
}

func reqJSON(t *testing.T, app *fiber.App, method, path string, body any, token string) *http.Response {
	t.Helper()
	var payload []byte
	if body != nil {
		var err error
		payload, err = json.Marshal(body)
		if err != nil {
			t.Fatalf("marshal: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, bytes.NewReader(payload))
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test %s %s: %v", method, path, err)
	}
	return resp
}

func decodeBody[T any](t *testing.T, resp *http.Response) T {
	t.Helper()
	defer resp.Body.Close()
	var out T
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatalf("decode json: %v", err)
	}
	return out
}

func TestSeededGamesAndPublicBundle(t *testing.T) {
	app := setupIntegrationApp(t)

	resp := reqJSON(t, app, http.MethodGet, "/api/public/games", nil, "")
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("list games status: %d", resp.StatusCode)
	}
	listData := decodeBody[struct {
		Games []service.GameSummary `json:"games"`
	}](t, resp)
	if len(listData.Games) != 2 {
		t.Fatalf("expected 2 seeded games, got %d", len(listData.Games))
	}

	zeldaResp := reqJSON(t, app, http.MethodGet, "/api/public/games/zelda-oot/bundle", nil, "")
	if zeldaResp.StatusCode != http.StatusOK {
		t.Fatalf("zelda bundle status: %d", zeldaResp.StatusCode)
	}
	if zeldaResp.Header.Get("ETag") == "" {
		t.Fatal("missing ETag header on game bundle")
	}
	zeldaRaw, err := io.ReadAll(zeldaResp.Body)
	if err != nil {
		t.Fatalf("read zelda body: %v", err)
	}
	zeldaResp.Body.Close()
	if !strings.Contains(string(zeldaRaw), `"trophies":[]`) || !strings.Contains(string(zeldaRaw), `"eggs":[]`) {
		t.Fatalf("zelda bundle JSON omitted empty arrays: %s", string(zeldaRaw))
	}
	var zelda service.GameBundle
	if err := json.Unmarshal(zeldaRaw, &zelda); err != nil {
		t.Fatalf("decode zelda: %v", err)
	}
	if len(zelda.Chapters) != 22 || len(zelda.Collectibles) != 340 || len(zelda.Tasks) != 161 {
		t.Fatalf("unexpected zelda seed counts: chapters=%d collectibles=%d tasks=%d",
			len(zelda.Chapters), len(zelda.Collectibles), len(zelda.Tasks))
	}

	gtaResp := reqJSON(t, app, http.MethodGet, "/api/public/games/gta6/bundle", nil, "")
	if gtaResp.StatusCode != http.StatusOK {
		t.Fatalf("gta6 bundle status: %d", gtaResp.StatusCode)
	}
	gtaRaw, err := io.ReadAll(gtaResp.Body)
	if err != nil {
		t.Fatalf("read gta body: %v", err)
	}
	gtaResp.Body.Close()
	if !strings.Contains(string(gtaRaw), `"capabilities":[]`) {
		t.Fatalf("gta6 bundle JSON omitted empty capabilities array")
	}
	var gta service.GameBundle
	if err := json.Unmarshal(gtaRaw, &gta); err != nil {
		t.Fatalf("decode gta: %v", err)
	}
	if len(gta.Chapters) != 6 || len(gta.Trophies) != 55 || len(gta.Eggs) != 14 {
		t.Fatalf("unexpected gta6 seed counts: chapters=%d trophies=%d eggs=%d",
			len(gta.Chapters), len(gta.Trophies), len(gta.Eggs))
	}
}

func TestProgressSlotsAndOptimisticLock(t *testing.T) {
	app := setupIntegrationApp(t)

	// 游客访问云端进度需返回 401
	unauthResp := reqJSON(t, app, http.MethodGet, "/api/progress/zelda-oot/slots", nil, "")
	unauthResp.Body.Close()
	if unauthResp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected 401 for guest progress, got %d", unauthResp.StatusCode)
	}

	// 注册并登录普通用户
	regResp := reqJSON(t, app, http.MethodPost, "/api/auth/register", map[string]any{
		"username": "player1",
		"password": "password123",
	}, "")
	regResp.Body.Close()
	if regResp.StatusCode != http.StatusCreated {
		t.Fatalf("register player1 status: %d", regResp.StatusCode)
	}
	loginResp := reqJSON(t, app, http.MethodPost, "/api/auth/login", map[string]any{
		"username": "player1",
		"password": "password123",
	}, "")
	playerToken := decodeBody[auth.TokenResponse](t, loginResp).Token

	// 自动初始化默认槽位
	slotsResp := reqJSON(t, app, http.MethodGet, "/api/progress/zelda-oot/slots", nil, playerToken)
	slots := decodeBody[struct {
		Slots []service.SaveSlotDTO `json:"slots"`
	}](t, slotsResp).Slots
	if len(slots) != 1 || slots[0].Revision != 1 {
		t.Fatalf("unexpected initial slots: %+v", slots)
	}

	// 正常带 revision=1 保存
	saveResp := reqJSON(t, app, http.MethodPut, "/api/progress/zelda-oot/slots/"+slots[0].ID.String()+"/state", map[string]any{
		"revision": 1,
		"progress": map[string]any{
			"currentChapter": "castle",
			"checkedTasks":   map[string]any{"castle-0": true},
		},
		"notes": map[string]string{"castle": "先拿鸡蛋"},
	}, playerToken)
	if saveResp.StatusCode != http.StatusOK {
		t.Fatalf("save state status: %d", saveResp.StatusCode)
	}
	updatedSlot := decodeBody[service.SaveSlotDTO](t, saveResp)
	if updatedSlot.Revision != 2 {
		t.Fatalf("expected revision 2, got %d", updatedSlot.Revision)
	}

	// 再次用旧 revision=1 提交应返回 409 冲突
	conflictResp := reqJSON(t, app, http.MethodPut, "/api/progress/zelda-oot/slots/"+slots[0].ID.String()+"/state", map[string]any{
		"revision": 1,
		"progress": map[string]any{"currentChapter": "forest"},
		"notes":    map[string]string{},
	}, playerToken)
	conflictResp.Body.Close()
	if conflictResp.StatusCode != http.StatusConflict {
		t.Fatalf("expected 409 conflict, got %d", conflictResp.StatusCode)
	}

	// 普通用户访问管理员接口应返回 403
	forbiddenResp := reqJSON(t, app, http.MethodGet, "/api/admin/games", nil, playerToken)
	forbiddenResp.Body.Close()
	if forbiddenResp.StatusCode != http.StatusForbidden {
		t.Fatalf("expected 403 for non-admin, got %d", forbiddenResp.StatusCode)
	}
}

func TestAdminGameCMSAndBundleRoundtrip(t *testing.T) {
	app := setupIntegrationApp(t)

	adminLoginResp := reqJSON(t, app, http.MethodPost, "/api/auth/login", map[string]any{
		"username": service.DefaultAdminUsername,
		"password": service.DefaultAdminPassword,
	}, "")
	adminToken := decodeBody[auth.TokenResponse](t, adminLoginResp).Token

	// 创建草稿游戏
	createResp := reqJSON(t, app, http.MethodPost, "/api/admin/games", map[string]any{
		"slug":        "hollow-knight",
		"title":       "空洞骑士",
		"subtitle":    "圣巢漫游指南",
		"description": "收集护符、面具碎片与全成就",
		"platforms":   "PC / Switch",
		"status":      "draft",
		"sortOrder":   30,
		"modulesConfig": map[string]any{
			"route":       true,
			"tasks":       true,
			"collections": true,
			"trophies":    true,
			"eggs":        false,
			"gear":        false,
			"guides":      true,
		},
	}, adminToken)
	if createResp.StatusCode != http.StatusCreated {
		t.Fatalf("create draft game status: %d", createResp.StatusCode)
	}
	created := decodeBody[service.GameSummary](t, createResp)

	// 草稿不出现在公开列表
	pubResp := reqJSON(t, app, http.MethodGet, "/api/public/games", nil, "")
	pubGames := decodeBody[struct {
		Games []service.GameSummary `json:"games"`
	}](t, pubResp).Games
	if len(pubGames) != 2 {
		t.Fatalf("draft game leaked to public list: %d", len(pubGames))
	}

	// 管理员新增子资源章节，应递增 contentVersion
	chapResp := reqJSON(t, app, http.MethodPost, "/api/admin/games/"+created.ID.String()+"/chapters", map[string]any{
		"key":       "dirtmouth",
		"title":     "德特茅斯",
		"subtitle":  "地面小镇",
		"sortOrder": 0,
	}, adminToken)
	chapResp.Body.Close()
	if chapResp.StatusCode != http.StatusCreated {
		t.Fatalf("create chapter status: %d", chapResp.StatusCode)
	}

	// 上架游戏并导出再覆盖导入校验幂等性
	updateMeta := map[string]any{
		"slug":          "hollow-knight",
		"title":         "空洞骑士",
		"subtitle":      "圣巢漫游指南",
		"platforms":     "PC / Switch",
		"status":        "published",
		"sortOrder":     30,
		"modulesConfig": created.ModulesConfig,
		"themeConfig":   created.ThemeConfig,
		"stateAxes":     created.StateAxes,
	}
	updResp := reqJSON(t, app, http.MethodPut, "/api/admin/games/"+created.ID.String(), updateMeta, adminToken)
	if updResp.StatusCode != http.StatusOK {
		t.Fatalf("publish game status: %d", updResp.StatusCode)
	}
	updatedSummary := decodeBody[service.GameSummary](t, updResp)
	if updatedSummary.ContentVersion < 3 {
		t.Fatalf("expected contentVersion >= 3, got %d", updatedSummary.ContentVersion)
	}

	exportResp := reqJSON(t, app, http.MethodGet, "/api/admin/games/"+created.ID.String()+"/bundle", nil, adminToken)
	bundle := decodeBody[service.GameBundle](t, exportResp)
	if len(bundle.Chapters) != 1 || bundle.Chapters[0].Key != "dirtmouth" {
		t.Fatalf("unexpected exported chapters: %+v", bundle.Chapters)
	}

	importResp := reqJSON(t, app, http.MethodPost, "/api/admin/games/import-bundle", map[string]any{
		"overwrite": true,
		"bundle":    bundle,
	}, adminToken)
	importResp.Body.Close()
	if importResp.StatusCode != http.StatusOK {
		t.Fatalf("re-import bundle status: %d", importResp.StatusCode)
	}
}

func TestAdminSecuritySettingsAndTurnstilePublicSafety(t *testing.T) {
	app := setupIntegrationApp(t)

	// 启动模拟 Turnstile 验证服务
	turnstileSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		ok := r.FormValue("secret") == "cf-secret-123" && r.FormValue("response") == "valid-cf-token"
		_ = json.NewEncoder(w).Encode(map[string]any{"success": ok})
	}))
	defer turnstileSrv.Close()
	restoreTurnstile := service.SetTurnstileVerifyURLForTest(turnstileSrv.URL)
	defer restoreTurnstile()

	adminLoginResp := reqJSON(t, app, http.MethodPost, "/api/auth/login", map[string]any{
		"username": service.DefaultAdminUsername,
		"password": service.DefaultAdminPassword,
	}, "")
	adminToken := decodeBody[auth.TokenResponse](t, adminLoginResp).Token

	// 管理员切换为 Turnstile 模式并写入密钥
	updSettings := reqJSON(t, app, http.MethodPut, "/api/admin/settings", map[string]any{
		"siteTitle":          "QuestGlass",
		"siteNotice":         "",
		"allowRegistration":  true,
		"captchaProvider":    "turnstile",
		"turnstileSiteKey":   "cf-site-123",
		"turnstileSecretKey": "cf-secret-123",
	}, adminToken)
	if updSettings.StatusCode != http.StatusOK {
		t.Fatalf("update admin settings status: %d", updSettings.StatusCode)
	}
	adminCfg := decodeBody[admin.SettingsDTO](t, updSettings)
	if adminCfg.CaptchaProvider != "turnstile" || !adminCfg.TurnstileSecretConfigured || adminCfg.TurnstileSecretKey != "" {
		t.Fatalf("unexpected admin settings response: %+v", adminCfg)
	}

	// 公开配置接口绝不能泄露 Secret Key
	pubCfgResp := reqJSON(t, app, http.MethodGet, "/api/public/site-config", nil, "")
	rawPub, _ := io.ReadAll(pubCfgResp.Body)
	pubCfgResp.Body.Close()
	if strings.Contains(string(rawPub), "cf-secret-123") {
		t.Fatalf("public config leaked turnstile secret key: %s", string(rawPub))
	}
	if !strings.Contains(string(rawPub), `"captchaProvider":"turnstile"`) || !strings.Contains(string(rawPub), `"turnstileSiteKey":"cf-site-123"`) {
		t.Fatalf("unexpected public config: %s", string(rawPub))
	}

	// 伪造 Turnstile Token 注册应被拒绝，合法 Token 应通过
	badReg := reqJSON(t, app, http.MethodPost, "/api/auth/register", map[string]any{
		"username":       "cf_player",
		"password":       "password123",
		"turnstileToken": "bad-token",
	}, "")
	badReg.Body.Close()
	if badReg.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 on invalid turnstile token, got %d", badReg.StatusCode)
	}

	okReg := reqJSON(t, app, http.MethodPost, "/api/auth/register", map[string]any{
		"username":       "cf_player",
		"password":       "password123",
		"turnstileToken": "valid-cf-token",
	}, "")
	okReg.Body.Close()
	if okReg.StatusCode != http.StatusCreated {
		t.Fatalf("expected 201 on valid turnstile token, got %d", okReg.StatusCode)
	}
}

func TestCustomInputToggleBlocksAndAllowsNotesAndSlotNames(t *testing.T) {
	app := setupIntegrationApp(t)

	// 1. 默认公开配置应关闭玩家自定义输入
	pubResp := reqJSON(t, app, http.MethodGet, "/api/public/site-config", nil, "")
	pubCfg := decodeBody[public.SiteConfigResponse](t, pubResp)
	if pubCfg.AllowUserCustomInput {
		t.Fatal("expected allowUserCustomInput to be false by default")
	}

	// 2. 注册普通玩家并尝试写入笔记、创建自定义存档名与重命名存档（默认关闭时均被拦截/自动命名）
	regResp := reqJSON(t, app, http.MethodPost, "/api/auth/register", map[string]any{
		"username":    "note_player",
		"displayName": "恶意文本",
		"password":    "password123",
	}, "")
	regResp.Body.Close()
	loginResp := reqJSON(t, app, http.MethodPost, "/api/auth/login", map[string]any{
		"username": "note_player",
		"password": "password123",
	}, "")
	playerTok := decodeBody[auth.TokenResponse](t, loginResp).Token

	slotsResp := reqJSON(t, app, http.MethodGet, "/api/progress/zelda-oot/slots", nil, playerTok)
	slots := decodeBody[struct {
		Slots []service.SaveSlotDTO `json:"slots"`
	}](t, slotsResp).Slots
	slotID := slots[0].ID.String()

	saveBlocked := reqJSON(t, app, http.MethodPut, "/api/progress/zelda-oot/slots/"+slotID+"/state", map[string]any{
		"revision": 1,
		"progress": map[string]any{"currentChapter": "castle"},
		"notes":    map[string]string{"castle": "不应保存的笔记"},
	}, playerTok)
	savedSlot := decodeBody[service.SaveSlotDTO](t, saveBlocked)
	if len(savedSlot.Notes) != 0 {
		t.Fatalf("expected notes to be ignored when disabled, got %+v", savedSlot.Notes)
	}

	createBlocked := reqJSON(t, app, http.MethodPost, "/api/progress/zelda-oot/slots", map[string]any{
		"slotName":  "自定义非法存档名",
		"setActive": false,
	}, playerTok)
	createdSlot := decodeBody[service.SaveSlotDTO](t, createBlocked)
	if createdSlot.SlotName != "存档 2" {
		t.Fatalf("expected auto-generated slot name '存档 2', got %q", createdSlot.SlotName)
	}

	// 3. 管理员开启后，个人笔记与自定义改名立即生效
	adminLogin := reqJSON(t, app, http.MethodPost, "/api/auth/login", map[string]any{
		"username": service.DefaultAdminUsername,
		"password": service.DefaultAdminPassword,
	}, "")
	adminTok := decodeBody[auth.TokenResponse](t, adminLogin).Token

	enableResp := reqJSON(t, app, http.MethodPut, "/api/admin/settings", map[string]any{
		"siteTitle":            "QuestGlass",
		"siteNotice":           "",
		"allowRegistration":    true,
		"allowUserCustomInput": true,
		"captchaProvider":      "off",
	}, adminTok)
	enableResp.Body.Close()

	saveAllowed := reqJSON(t, app, http.MethodPut, "/api/progress/zelda-oot/slots/"+slotID+"/state", map[string]any{
		"revision": 2,
		"progress": map[string]any{"currentChapter": "castle"},
		"notes":    map[string]string{"castle": "记得拿心之碎片"},
	}, playerTok)
	savedAllowed := decodeBody[service.SaveSlotDTO](t, saveAllowed)
	if savedAllowed.Notes["castle"] != "记得拿心之碎片" {
		t.Fatalf("expected note saved when enabled, got %+v", savedAllowed.Notes)
	}
}
