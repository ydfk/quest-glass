package auth

import (
	"net/http"

	"github.com/danielgtaylor/huma/v2"
)

func RegisterRoutes(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-auth-captcha",
		Method:      http.MethodGet,
		Path:        "/api/auth/captcha",
		Summary:     "获取内置图形验证码",
		Tags:        []string{"认证"},
		Errors:      []int{http.StatusTooManyRequests, http.StatusInternalServerError},
	}, GetCaptcha)

	huma.Register(api, huma.Operation{
		OperationID:   "register-user",
		Method:        http.MethodPost,
		Path:          "/api/auth/register",
		Summary:       "注册用户",
		Tags:          []string{"认证"},
		DefaultStatus: http.StatusCreated,
		Errors:        []int{http.StatusBadRequest, http.StatusForbidden, http.StatusConflict, http.StatusUnprocessableEntity, http.StatusTooManyRequests, http.StatusInternalServerError},
	}, Register)

	huma.Register(api, huma.Operation{
		OperationID: "login-user",
		Method:      http.MethodPost,
		Path:        "/api/auth/login",
		Summary:     "用户登录",
		Tags:        []string{"认证"},
		Errors:      []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusForbidden, http.StatusTooManyRequests, http.StatusInternalServerError},
	}, Login)

	huma.Register(api, huma.Operation{
		OperationID: "get-user-profile",
		Method:      http.MethodGet,
		Path:        "/api/auth/profile",
		Summary:     "获取当前用户",
		Tags:        []string{"认证"},
		Security: []map[string][]string{
			{BearerAuthScheme: {}},
		},
		Errors: []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound, http.StatusInternalServerError},
	}, Profile)

	huma.Register(api, huma.Operation{
		OperationID: "update-user-profile",
		Method:      http.MethodPatch,
		Path:        "/api/auth/profile",
		Summary:     "更新个人昵称",
		Tags:        []string{"认证"},
		Security: []map[string][]string{
			{BearerAuthScheme: {}},
		},
		Errors: []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusUnprocessableEntity, http.StatusInternalServerError},
	}, UpdateProfile)

	huma.Register(api, huma.Operation{
		OperationID: "change-user-password",
		Method:      http.MethodPut,
		Path:        "/api/auth/password",
		Summary:     "修改登录密码",
		Tags:        []string{"认证"},
		Security: []map[string][]string{
			{BearerAuthScheme: {}},
		},
		Errors: []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusInternalServerError},
	}, ChangePassword)
}
