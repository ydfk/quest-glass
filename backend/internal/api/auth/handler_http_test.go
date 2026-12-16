package auth

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"

	"questglass/internal/model/setting"
	model "questglass/internal/model/user"
	"questglass/internal/service"
	"questglass/pkg/config"
	"questglass/pkg/db"
)

func setupTestApp(t *testing.T) *fiber.App {
	t.Helper()

	prevConfig := config.Current
	config.Current.Jwt.Secret = "test-secret"
	config.Current.Jwt.Expiration = 3600
	config.Current.App.Env = "test"
	config.Current.App.Port = "0"
	config.Current.Database.Path = ""
	config.Current.Admin.Username = ""
	config.Current.Admin.Password = ""
	config.Current.Site.AllowRegistration = true
	config.IsProduction = false

	prevDB := db.DB
	dsn := "file:" + uuid.NewString() + "?mode=memory&cache=shared"
	gormDB, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{TranslateError: true})
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	if err := gormDB.AutoMigrate(&model.User{}, &setting.SystemSetting{}); err != nil {
		t.Fatalf("auto migrate: %v", err)
	}
	closeSQLDB(t, gormDB)
	db.DB = gormDB

	service.ResetAuthSecurityForTest()
	if err := service.BootstrapSystem(); err != nil {
		t.Fatalf("bootstrap system: %v", err)
	}
	// 默认基础测试关闭验证码，专门的安全测试会显式开启并核验
	if err := service.UpsertSetting(setting.KeyCaptchaProvider, "off"); err != nil {
		t.Fatalf("disable captcha for base tests: %v", err)
	}

	t.Cleanup(func() {
		service.ResetAuthSecurityForTest()
		config.Current = prevConfig
		db.DB = prevDB
	})

	app := fiber.New()
	humaConfig := huma.DefaultConfig("Test API", "1.0.0")
	humaConfig.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		BearerAuthScheme: {
			Type:         "http",
			Scheme:       "bearer",
			BearerFormat: "JWT",
		},
	}
	api := humafiber.New(app, humaConfig)
	api.UseMiddleware(NewAuthMiddleware(api))
	RegisterRoutes(api)

	return app
}

func closeSQLDB(t *testing.T, gormDB *gorm.DB) {
	t.Helper()
	sqlDB, err := gormDB.DB()
	if err != nil {
		t.Fatalf("get sql db: %v", err)
	}
	t.Cleanup(func() {
		_ = sqlDB.Close()
	})
}

func doJSONRequest(t *testing.T, app *fiber.App, method, path string, body any, headers map[string]string) *http.Response {
	t.Helper()

	var payload []byte
	if body != nil {
		var err error
		payload, err = json.Marshal(body)
		if err != nil {
			t.Fatalf("marshal body: %v", err)
		}
	}

	req := httptest.NewRequest(method, path, bytes.NewReader(payload))
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	for key, value := range headers {
		req.Header.Set(key, value)
	}

	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("request error: %v", err)
	}
	return resp
}

func decodeJSON[T any](t *testing.T, resp *http.Response) T {
	t.Helper()
	defer resp.Body.Close()
	var payload T
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	return payload
}

func TestDefaultAdminBootstrapAndPasswordChange(t *testing.T) {
	app := setupTestApp(t)

	loginResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/login", fiber.Map{
		"username": service.DefaultAdminUsername,
		"password": service.DefaultAdminPassword,
	}, nil)
	if loginResp.StatusCode != http.StatusOK {
		t.Fatalf("default admin login status: %d", loginResp.StatusCode)
	}
	tokenPayload := decodeJSON[TokenResponse](t, loginResp)
	if tokenPayload.User.Role != model.RoleAdmin {
		t.Fatalf("expected admin role, got %s", tokenPayload.User.Role)
	}

	changeResp := doJSONRequest(t, app, http.MethodPut, "/api/auth/password", fiber.Map{
		"currentPassword": service.DefaultAdminPassword,
		"newPassword":     "NewSecure@2026",
	}, map[string]string{
		"Authorization": "Bearer " + tokenPayload.Token,
	})
	defer changeResp.Body.Close()
	if changeResp.StatusCode != http.StatusOK {
		t.Fatalf("change password status: %d", changeResp.StatusCode)
	}

	reloginResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/login", fiber.Map{
		"username": service.DefaultAdminUsername,
		"password": "NewSecure@2026",
	}, nil)
	defer reloginResp.Body.Close()
	if reloginResp.StatusCode != http.StatusOK {
		t.Fatalf("relogin with new password failed: %d", reloginResp.StatusCode)
	}
}

func TestRegistrationSwitchBlocksPublicRegister(t *testing.T) {
	app := setupTestApp(t)
	if err := service.UpsertSetting(setting.KeyAllowRegistration, "false"); err != nil {
		t.Fatalf("disable registration: %v", err)
	}

	resp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
		"username": "bob",
		"password": "pass123",
	}, nil)
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("expected 403 when registration closed, got %d", resp.StatusCode)
	}
}

func TestAuthFlowRegisterLoginProfile(t *testing.T) {
	app := setupTestApp(t)
	if err := service.UpsertSetting(setting.KeyAllowUserCustomInput, "true"); err != nil {
		t.Fatalf("enable custom input: %v", err)
	}

	registerResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
		"username":    "alice",
		"displayName": "爱丽丝",
		"password":    "pass123",
	}, nil)
	if registerResp.StatusCode != http.StatusCreated {
		t.Fatalf("register status: %d", registerResp.StatusCode)
	}
	registeredUser := decodeJSON[UserResponse](t, registerResp)
	if registeredUser.Username != "alice" || registeredUser.Role != model.RoleUser {
		t.Fatalf("unexpected user: %+v", registeredUser)
	}

	loginResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/login", fiber.Map{
		"username": "alice",
		"password": "pass123",
	}, nil)
	if loginResp.StatusCode != http.StatusOK {
		t.Fatalf("login status: %d", loginResp.StatusCode)
	}
	token := decodeJSON[TokenResponse](t, loginResp)
	if token.Token == "" {
		t.Fatal("empty token")
	}

	profileResp := doJSONRequest(t, app, http.MethodGet, "/api/auth/profile", nil, map[string]string{
		"Authorization": "Bearer " + token.Token,
	})
	if profileResp.StatusCode != http.StatusOK {
		t.Fatalf("profile status: %d", profileResp.StatusCode)
	}
	profileUser := decodeJSON[UserResponse](t, profileResp)
	if profileUser.Username != "alice" || profileUser.DisplayName != "爱丽丝" {
		t.Fatalf("unexpected profile: %+v", profileUser)
	}
}

func TestProfileRequiresAuth(t *testing.T) {
	app := setupTestApp(t)

	resp := doJSONRequest(t, app, http.MethodGet, "/api/auth/profile", nil, nil)
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected unauthorized, got %d", resp.StatusCode)
	}
}

func TestOpenAPI31AndDocs(t *testing.T) {
	app := setupTestApp(t)

	specResp := doJSONRequest(t, app, http.MethodGet, "/openapi.yaml", nil, nil)
	defer specResp.Body.Close()
	if specResp.StatusCode != http.StatusOK {
		t.Fatalf("openapi status: %d", specResp.StatusCode)
	}
	spec, err := io.ReadAll(specResp.Body)
	if err != nil {
		t.Fatalf("read openapi: %v", err)
	}
	for _, expected := range []string{
		"openapi: 3.1.0",
		"/api/auth/captcha:",
		"/api/auth/register:",
		"/api/auth/login:",
		"/api/auth/profile:",
		"/api/auth/password:",
		"bearerAuth:",
	} {
		if !strings.Contains(string(spec), expected) {
			t.Fatalf("openapi missing %q", expected)
		}
	}

	docsResp := doJSONRequest(t, app, http.MethodGet, "/docs", nil, nil)
	defer docsResp.Body.Close()
	if docsResp.StatusCode != http.StatusOK {
		t.Fatalf("docs status: %d", docsResp.StatusCode)
	}
}

func TestBuiltinCaptchaRegisterAndReplayPrevention(t *testing.T) {
	app := setupTestApp(t)
	if err := service.UpsertSetting(setting.KeyCaptchaProvider, "builtin"); err != nil {
		t.Fatalf("enable builtin captcha: %v", err)
	}

	// 1. 缺少验证码注册应返回 400
	missingResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
		"username": "bob_cap",
		"password": "password123",
	}, nil)
	missingResp.Body.Close()
	if missingResp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 without captcha, got %d", missingResp.StatusCode)
	}

	// 2. 获取图形验证码，输错一次后立即销毁防重放
	capResp := doJSONRequest(t, app, http.MethodGet, "/api/auth/captcha", nil, nil)
	if capResp.StatusCode != http.StatusOK {
		t.Fatalf("get captcha status: %d", capResp.StatusCode)
	}
	capData := decodeJSON[struct {
		ID           string `json:"id"`
		ImageDataURL string `json:"imageDataUrl"`
	}](t, capResp)
	if capData.ID == "" || !strings.HasPrefix(capData.ImageDataURL, "data:image/svg+xml;base64,") {
		t.Fatalf("unexpected captcha payload: %+v", capData)
	}
	answer, ok := service.PeekCaptchaAnswerForTest(capData.ID)
	if !ok {
		t.Fatal("expected captcha answer in memory")
	}

	wrongResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
		"username":    "bob_cap",
		"password":    "password123",
		"captchaId":   capData.ID,
		"captchaCode": "ZZZZ",
	}, nil)
	wrongResp.Body.Close()
	if wrongResp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for wrong captcha, got %d", wrongResp.StatusCode)
	}

	// 重用同一 ID（即使这次传对答案）也必须失败
	replayResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
		"username":    "bob_cap",
		"password":    "password123",
		"captchaId":   capData.ID,
		"captchaCode": answer,
	}, nil)
	replayResp.Body.Close()
	if replayResp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 on replayed captcha id, got %d", replayResp.StatusCode)
	}

	// 3. 重新获取验证码并正确提交应注册成功
	capResp2 := doJSONRequest(t, app, http.MethodGet, "/api/auth/captcha", nil, nil)
	capData2 := decodeJSON[struct {
		ID string `json:"id"`
	}](t, capResp2)
	answer2, _ := service.PeekCaptchaAnswerForTest(capData2.ID)
	okResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
		"username":    "bob_cap",
		"password":    "password123",
		"captchaId":   capData2.ID,
		"captchaCode": strings.ToLower(answer2),
	}, nil)
	okResp.Body.Close()
	if okResp.StatusCode != http.StatusCreated {
		t.Fatalf("expected 201 with valid captcha, got %d", okResp.StatusCode)
	}
}

func TestLoginProgressiveCaptchaAndLockout(t *testing.T) {
	app := setupTestApp(t)
	if err := service.UpsertSetting(setting.KeyCaptchaProvider, "builtin"); err != nil {
		t.Fatalf("enable builtin captcha: %v", err)
	}

	// 连续输错 3 次密码
	for i := range 3 {
		r := doJSONRequest(t, app, http.MethodPost, "/api/auth/login", fiber.Map{
			"username": service.DefaultAdminUsername,
			"password": "WrongPassword!",
		}, nil)
		r.Body.Close()
		if r.StatusCode != http.StatusUnauthorized {
			t.Fatalf("attempt %d expected 401, got %d", i+1, r.StatusCode)
		}
	}

	// 第 4 次即使传正确密码但不带验证码，也必须先拦截要求人机验证
	needCapResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/login", fiber.Map{
		"username": service.DefaultAdminUsername,
		"password": service.DefaultAdminPassword,
	}, nil)
	needCapResp.Body.Close()
	if needCapResp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 requiring captcha after 3 failures, got %d", needCapResp.StatusCode)
	}

	// 再输错 2 次（带正确验证码）达到 5 次阈值后账号应被锁定 429
	for i := range 2 {
		cResp := doJSONRequest(t, app, http.MethodGet, "/api/auth/captcha", nil, nil)
		cData := decodeJSON[struct {
			ID string `json:"id"`
		}](t, cResp)
		ans, _ := service.PeekCaptchaAnswerForTest(cData.ID)

		r := doJSONRequest(t, app, http.MethodPost, "/api/auth/login", fiber.Map{
			"username":    service.DefaultAdminUsername,
			"password":    "WrongPassword!",
			"captchaId":   cData.ID,
			"captchaCode": ans,
		}, nil)
		r.Body.Close()
		if i == 0 && r.StatusCode != http.StatusUnauthorized {
			t.Fatalf("4th failure expected 401, got %d", r.StatusCode)
		}
		if i == 1 && r.StatusCode != http.StatusTooManyRequests {
			t.Fatalf("5th failure expected 429 lockout, got %d", r.StatusCode)
		}
	}

	// 锁定期内即使带正确密码与验证码仍被拦截
	cResp := doJSONRequest(t, app, http.MethodGet, "/api/auth/captcha", nil, nil)
	cData := decodeJSON[struct {
		ID string `json:"id"`
	}](t, cResp)
	ans, _ := service.PeekCaptchaAnswerForTest(cData.ID)
	lockedResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/login", fiber.Map{
		"username":    service.DefaultAdminUsername,
		"password":    service.DefaultAdminPassword,
		"captchaId":   cData.ID,
		"captchaCode": ans,
	}, nil)
	lockedResp.Body.Close()
	if lockedResp.StatusCode != http.StatusTooManyRequests {
		t.Fatalf("expected 429 while locked, got %d", lockedResp.StatusCode)
	}
}

func TestRegisterRateLimitReturns429(t *testing.T) {
	app := setupTestApp(t)

	for i := range 5 {
		resp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
			"username": "user_" + string(rune('a'+i)) + "_01",
			"password": "password123",
		}, nil)
		resp.Body.Close()
		if resp.StatusCode != http.StatusCreated {
			t.Fatalf("register %d expected 201, got %d", i+1, resp.StatusCode)
		}
	}

	// 第 6 次同 IP 注册应触发 10 分钟 5 次限流返回 429
	limitedResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
		"username": "user_f_01",
		"password": "password123",
	}, nil)
	limitedResp.Body.Close()
	if limitedResp.StatusCode != http.StatusTooManyRequests {
		t.Fatalf("expected 429 on 6th register, got %d", limitedResp.StatusCode)
	}
}

func TestUserCustomInputDisabledByDefault(t *testing.T) {
	app := setupTestApp(t)

	// 默认关闭自定义输入时，注册传入 displayName 应被忽略并回退为 username
	regResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/register", fiber.Map{
		"username":    "link_custom_test",
		"displayName": "违规自定义昵称",
		"password":    "pass123",
	}, nil)
	if regResp.StatusCode != http.StatusCreated {
		t.Fatalf("register status: %d", regResp.StatusCode)
	}
	u := decodeJSON[UserResponse](t, regResp)
	if u.DisplayName != "link_custom_test" {
		t.Fatalf("expected displayName fallback to username when disabled, got %q", u.DisplayName)
	}

	loginResp := doJSONRequest(t, app, http.MethodPost, "/api/auth/login", fiber.Map{
		"username": "link_custom_test",
		"password": "pass123",
	}, nil)
	tok := decodeJSON[TokenResponse](t, loginResp).Token

	// 默认关闭时 PATCH /api/auth/profile 应返回 403
	patchResp := doJSONRequest(t, app, http.MethodPatch, "/api/auth/profile", fiber.Map{
		"displayName": "新昵称",
	}, map[string]string{
		"Authorization": "Bearer " + tok,
	})
	patchResp.Body.Close()
	if patchResp.StatusCode != http.StatusForbidden {
		t.Fatalf("expected 403 when custom input disabled, got %d", patchResp.StatusCode)
	}
}
