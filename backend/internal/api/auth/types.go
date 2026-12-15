package auth

import (
	"time"

	model "questglass/internal/model/user"

	"github.com/google/uuid"
)

type RegisterInput struct {
	Body RegisterRequest
}

type RegisterRequest struct {
	Username       string `json:"username" minLength:"3" maxLength:"32" example:"link" doc:"用户名"`
	DisplayName    string `json:"displayName,omitempty" maxLength:"64" example:"海拉鲁旅人" doc:"显示昵称"`
	Password       string `json:"password" minLength:"6" maxLength:"72" example:"change-me" doc:"密码"`
	CaptchaID      string `json:"captchaId,omitempty" doc:"内置图形验证码 ID"`
	CaptchaCode    string `json:"captchaCode,omitempty" doc:"内置图形验证码答案"`
	TurnstileToken string `json:"turnstileToken,omitempty" doc:"Cloudflare Turnstile 验证令牌"`
}

type CredentialsInput struct {
	Body Credentials
}

type Credentials struct {
	Username       string `json:"username" minLength:"1" maxLength:"64" example:"admin" doc:"用户名"`
	Password       string `json:"password" minLength:"6" maxLength:"72" example:"Admin@123456" doc:"密码"`
	CaptchaID      string `json:"captchaId,omitempty" doc:"内置图形验证码 ID"`
	CaptchaCode    string `json:"captchaCode,omitempty" doc:"内置图形验证码答案"`
	TurnstileToken string `json:"turnstileToken,omitempty" doc:"Cloudflare Turnstile 验证令牌"`
}

type CaptchaOutput struct {
	Body struct {
		ID               string `json:"id" doc:"验证码 ID"`
		ImageDataURL     string `json:"imageDataUrl" doc:"SVG Base64 图片 DataURL"`
		ExpiresInSeconds int    `json:"expiresInSeconds" doc:"有效时间（秒）"`
	}
}

type UpdateProfileInput struct {
	Body struct {
		DisplayName string `json:"displayName" minLength:"1" maxLength:"64" doc:"显示昵称"`
	}
}

type ChangePasswordInput struct {
	Body struct {
		CurrentPassword string `json:"currentPassword" minLength:"6" maxLength:"72" doc:"当前密码"`
		NewPassword     string `json:"newPassword" minLength:"6" maxLength:"72" doc:"新密码"`
	}
}

type UserResponse struct {
	ID          uuid.UUID `json:"id" doc:"用户 ID"`
	Username    string    `json:"username" doc:"用户名"`
	DisplayName string    `json:"displayName" doc:"显示昵称"`
	Role        string    `json:"role" doc:"角色（user / admin）"`
	Status      string    `json:"status" doc:"状态（active / disabled）"`
	CreatedAt   time.Time `json:"createdAt" doc:"创建时间"`
	UpdatedAt   time.Time `json:"updatedAt" doc:"更新时间"`
}

type UserOutput struct {
	Body UserResponse
}

type TokenResponse struct {
	Token string       `json:"token" doc:"JWT 访问令牌"`
	User  UserResponse `json:"user" doc:"当前登录用户信息"`
}

type TokenOutput struct {
	Body TokenResponse
}

type MessageOutput struct {
	Body struct {
		Message string `json:"message" doc:"操作结果说明"`
	}
}

func ToUserResponse(u model.User) UserResponse {
	displayName := u.DisplayName
	if displayName == "" {
		displayName = u.Username
	}
	role := u.Role
	if role == "" {
		role = model.RoleUser
	}
	status := u.Status
	if status == "" {
		status = model.StatusActive
	}
	return UserResponse{
		ID:          u.Id,
		Username:    u.Username,
		DisplayName: displayName,
		Role:        role,
		Status:      status,
		CreatedAt:   u.CreatedAt,
		UpdatedAt:   u.UpdatedAt,
	}
}

func newUserOutput(u model.User) *UserOutput {
	return &UserOutput{Body: ToUserResponse(u)}
}
