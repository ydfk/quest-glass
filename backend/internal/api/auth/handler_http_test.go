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

	if err := service.BootstrapSystem(); err != nil {
		t.Fatalf("bootstrap system: %v", err)
	}

	t.Cleanup(func() {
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
