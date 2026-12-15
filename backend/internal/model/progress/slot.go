package progress

import (
	"questglass/internal/model/base"

	"github.com/google/uuid"
)

// UserSaveSlot 登录玩家在某款游戏下的多周目存档槽位（含乐观锁 revision）
type UserSaveSlot struct {
	base.BaseModel
	UserID       uuid.UUID `gorm:"type:char(36);not null;index:idx_slot_user_game" json:"userId"`
	GameID       uuid.UUID `gorm:"type:char(36);not null;index:idx_slot_user_game" json:"gameId"`
	GameSlug     string    `gorm:"size:64;not null;index" json:"gameSlug"`
	SlotName     string    `gorm:"size:64;not null" json:"slotName"`
	IsActive     bool      `gorm:"default:false;index" json:"isActive"`
	Revision     int       `gorm:"default:1;not null" json:"revision"`
	ProgressJSON string    `gorm:"type:text;not null" json:"progressJson"`
	NotesJSON    string    `gorm:"type:text;not null" json:"notesJson"`
}
