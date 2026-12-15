package auth

import (
	"context"
	"net/http"
	"strings"

	model "questglass/internal/model/user"
	"questglass/internal/service"
	"questglass/pkg/config"
	"questglass/pkg/db"
	"questglass/pkg/logger"

	"github.com/danielgtaylor/huma/v2"
)

const BearerAuthScheme = "bearerAuth"

type userIDContextKey struct{}
type userContextKey struct{}
type clientIPContextKey struct{}

func NewAuthMiddleware(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		clientIP := service.ResolveClientIP(
			ctx.RemoteAddr(),
			ctx.Header("CF-Connecting-IP"),
			ctx.Header("X-Forwarded-For"),
			ctx.Header("X-Real-IP"),
			config.Current.App.TrustedProxies,
		)
		ctx = huma.WithValue(ctx, clientIPContextKey{}, clientIP)

		if !requiresBearerAuth(ctx.Operation()) {
			// 非强制认证接口：若客户端携带合法 Token，也尝试解析用户以支持管理员预览草稿等场景
			if token := bearerToken(ctx.Header("Authorization")); token != "" {
				if userID, err := service.AuthenticateJWT(token); err == nil && db.DB != nil {
					if current, err := db.GetUserById(userID); err == nil && current.IsActive() {
						ctx = huma.WithValue(ctx, userIDContextKey{}, userID)
						ctx = huma.WithValue(ctx, userContextKey{}, current)
					}
				}
			}
			next(ctx)
			return
		}

		token := bearerToken(ctx.Header("Authorization"))
		if token == "" {
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "请提供 Bearer Token")
			return
		}

		userID, err := service.AuthenticateJWT(token)
		if err != nil {
			logger.Error("JWT 验证失败: %v", err)
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "认证失败，请重新登录")
			return
		}

		current, err := db.GetUserById(userID)
		if err != nil {
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "用户不存在或登录已失效")
			return
		}
		if !current.IsActive() {
			_ = huma.WriteErr(api, ctx, http.StatusForbidden, "账号已被禁用")
			return
		}

		ctx = huma.WithValue(ctx, userIDContextKey{}, userID)
		ctx = huma.WithValue(ctx, userContextKey{}, current)
		next(ctx)
	}
}

func requiresBearerAuth(operation *huma.Operation) bool {
	if operation == nil {
		return false
	}
	for _, security := range operation.Security {
		if _, ok := security[BearerAuthScheme]; ok {
			return true
		}
	}
	return false
}

func bearerToken(header string) string {
	scheme, token, ok := strings.Cut(strings.TrimSpace(header), " ")
	if !ok || !strings.EqualFold(scheme, "Bearer") {
		return ""
	}
	return strings.TrimSpace(token)
}

func UserIDFromContext(ctx context.Context) (string, bool) {
	userID, ok := ctx.Value(userIDContextKey{}).(string)
	return userID, ok && userID != ""
}

// ClientIPFromContext 获取经过受信任代理校验后的客户端真实 IP
func ClientIPFromContext(ctx context.Context) string {
	ip, ok := ctx.Value(clientIPContextKey{}).(string)
	if !ok || ip == "" {
		return "127.0.0.1"
	}
	return ip
}

func CurrentUser(ctx context.Context) (model.User, bool) {
	u, ok := ctx.Value(userContextKey{}).(model.User)
	return u, ok
}

// RequireUser 获取当前登录用户，未认证时返回 401
func RequireUser(ctx context.Context) (model.User, error) {
	u, ok := CurrentUser(ctx)
	if !ok {
		return model.User{}, huma.Error401Unauthorized("请先登录")
	}
	return u, nil
}

// RequireAdmin 校验管理员身份，非管理员返回 403
func RequireAdmin(ctx context.Context) (model.User, error) {
	u, err := RequireUser(ctx)
	if err != nil {
		return model.User{}, err
	}
	if !u.IsAdmin() {
		return model.User{}, huma.Error403Forbidden("需要管理员权限")
	}
	return u, nil
}
