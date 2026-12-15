package user

import (
	"questglass/internal/model/base"
)

const (
	RoleUser  = "user"
	RoleAdmin = "admin"

	StatusActive   = "active"
	StatusDisabled = "disabled"
)

// User 平台账号模型，区分普通玩家与管理员角色
type User struct {
	base.BaseModel
	Username    string `gorm:"uniqueIndex;size:64;not null" json:"username" example:"admin"`
	DisplayName string `gorm:"size:64" json:"displayName" example:"海拉鲁旅人"`
	Password    string `gorm:"not null" json:"-"`
	Role        string `gorm:"size:20;default:user;index" json:"role" example:"user"`
	Status      string `gorm:"size:20;default:active;index" json:"status" example:"active"`
}

func (u User) IsAdmin() bool {
	return u.Role == RoleAdmin
}

func (u User) IsActive() bool {
	return u.Status == "" || u.Status == StatusActive
}
