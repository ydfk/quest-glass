package service

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	gameModel "questglass/internal/model/game"
	progressModel "questglass/internal/model/progress"
	"questglass/pkg/db"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

var (
	ErrSlotNotFound     = errors.New("存档槽不存在")
	ErrRevisionConflict = errors.New("存档版本已更新，请刷新或导出备份后重试")
)

type SaveSlotDTO struct {
	ID        uuid.UUID      `json:"id"`
	GameID    uuid.UUID      `json:"gameId"`
	GameSlug  string         `json:"gameSlug"`
	SlotName  string         `json:"slotName"`
	IsActive  bool           `json:"isActive"`
	Revision  int            `json:"revision"`
	Progress  map[string]any `json:"progress"`
	Notes     map[string]string `json:"notes"`
	UpdatedAt string         `json:"updatedAt"`
}

type GameProgressOverviewItem struct {
	GameSlug          string `json:"gameSlug"`
	SlotID            string `json:"slotId"`
	SlotName          string `json:"slotName"`
	TasksDone         int    `json:"tasksDone"`
	TasksTotal        int64  `json:"tasksTotal"`
	CollectiblesDone  int    `json:"collectiblesDone"`
	CollectiblesTotal int64  `json:"collectiblesTotal"`
	TrophiesDone      int    `json:"trophiesDone"`
	TrophiesTotal     int64  `json:"trophiesTotal"`
	EggsDone          int    `json:"eggsDone"`
	EggsTotal         int64  `json:"eggsTotal"`
}

// GetProgressOverview 统计玩家在各款游戏激活存档上的完成概览
func GetProgressOverview(userID uuid.UUID) ([]GameProgressOverviewItem, error) {
	var slots []progressModel.UserSaveSlot
	if err := db.DB.Where("user_id = ? AND is_active = ?", userID, true).Find(&slots).Error; err != nil {
		return nil, err
	}

	items := make([]GameProgressOverviewItem, 0, len(slots))
	for _, slot := range slots {
		counts := loadResourceCounts(slot.GameID)
		prog := unmarshalJSON(slot.ProgressJSON, map[string]any{})
		items = append(items, GameProgressOverviewItem{
			GameSlug:          slot.GameSlug,
			SlotID:            slot.Id.String(),
			SlotName:          slot.SlotName,
			TasksDone:         countTrueInMap(prog["checkedTasks"]),
			TasksTotal:        counts.Tasks,
			CollectiblesDone:  countTrueInMap(prog["checkedCollectibles"]),
			CollectiblesTotal: counts.Collectibles,
			TrophiesDone:      countTrueInMap(prog["checkedTrophies"]),
			TrophiesTotal:     counts.Trophies,
			EggsDone:          countTrueInMap(prog["checkedEggs"]),
			EggsTotal:         counts.Eggs,
		})
	}
	return items, nil
}

func countTrueInMap(raw any) int {
	m, ok := raw.(map[string]any)
	if !ok {
		return 0
	}
	count := 0
	for _, v := range m {
		if b, ok := v.(bool); ok && b {
			count++
		}
	}
	return count
}

// ListOrInitSlots 获取玩家在指定游戏的所有存档槽，无存档时自动创建默认周目槽位
func ListOrInitSlots(userID uuid.UUID, slug string) ([]SaveSlotDTO, error) {
	g, err := findGameBySlug(slug)
	if err != nil {
		return nil, err
	}

	var slots []progressModel.UserSaveSlot
	if err := db.DB.Where("user_id = ? AND game_id = ?", userID, g.Id).
		Order("is_active DESC, created_at ASC").
		Find(&slots).Error; err != nil {
		return nil, err
	}

	if len(slots) == 0 {
		defaultProg := extractDefaultProgressJSON(g.RuleMetaJSON)
		slot := progressModel.UserSaveSlot{
			UserID:       userID,
			GameID:       g.Id,
			GameSlug:     g.Slug,
			SlotName:     "默认存档（一周目）",
			IsActive:     true,
			Revision:     1,
			ProgressJSON: defaultProg,
			NotesJSON:    "{}",
		}
		if err := db.DB.Create(&slot).Error; err != nil {
			return nil, err
		}
		slots = append(slots, slot)
	}

	out := make([]SaveSlotDTO, 0, len(slots))
	for _, s := range slots {
		out = append(out, toSlotDTO(s))
	}
	return out, nil
}

// CreateSlot 创建新的周目存档槽并可设为激活
func CreateSlot(userID uuid.UUID, slug string, slotName string, setActive bool, progressData map[string]any, notes map[string]string) (SaveSlotDTO, error) {
	g, err := findGameBySlug(slug)
	if err != nil {
		return SaveSlotDTO{}, err
	}
	allowCustom := IsUserCustomInputAllowed()
	name := strings.TrimSpace(slotName)
	if !allowCustom || name == "" {
		var count int64
		db.DB.Model(&progressModel.UserSaveSlot{}).Where("user_id = ? AND game_id = ?", userID, g.Id).Count(&count)
		name = fmt.Sprintf("存档 %d", count+1)
	}

	progJSON := extractDefaultProgressJSON(g.RuleMetaJSON)
	if progressData != nil {
		progJSON = marshalJSONString(progressData, progJSON)
	}
	notesJSON := "{}"
	if allowCustom && notes != nil {
		notesJSON = marshalJSONString(notes, "{}")
	}

	var created progressModel.UserSaveSlot
	err = db.DB.Transaction(func(tx *gorm.DB) error {
		if setActive {
			if err := tx.Model(&progressModel.UserSaveSlot{}).
				Where("user_id = ? AND game_id = ?", userID, g.Id).
				Update("is_active", false).Error; err != nil {
				return err
			}
		}
		created = progressModel.UserSaveSlot{
			UserID:       userID,
			GameID:       g.Id,
			GameSlug:     g.Slug,
			SlotName:     name,
			IsActive:     setActive,
			Revision:     1,
			ProgressJSON: progJSON,
			NotesJSON:    notesJSON,
		}
		return tx.Create(&created).Error
	})
	return toSlotDTO(created), err
}

// UpdateSlotMeta 重命名存档槽或切换激活存档槽
func UpdateSlotMeta(userID uuid.UUID, slug string, slotID uuid.UUID, slotName *string, isActive *bool) (SaveSlotDTO, error) {
	var slot progressModel.UserSaveSlot
	if err := db.DB.Where("id = ? AND user_id = ? AND game_slug = ?", slotID, userID, slug).First(&slot).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return SaveSlotDTO{}, ErrSlotNotFound
		}
		return SaveSlotDTO{}, err
	}

	err := db.DB.Transaction(func(tx *gorm.DB) error {
		if isActive != nil && *isActive {
			if err := tx.Model(&progressModel.UserSaveSlot{}).
				Where("user_id = ? AND game_id = ?", userID, slot.GameID).
				Update("is_active", false).Error; err != nil {
				return err
			}
			slot.IsActive = true
		}
		if IsUserCustomInputAllowed() && slotName != nil && strings.TrimSpace(*slotName) != "" {
			slot.SlotName = strings.TrimSpace(*slotName)
		}
		return tx.Save(&slot).Error
	})
	return toSlotDTO(slot), err
}

// DeleteSlot 删除存档槽（至少保留一个或删除激活槽后自动激活第一个剩余槽）
func DeleteSlot(userID uuid.UUID, slug string, slotID uuid.UUID) error {
	var slot progressModel.UserSaveSlot
	if err := db.DB.Where("id = ? AND user_id = ? AND game_slug = ?", slotID, userID, slug).First(&slot).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrSlotNotFound
		}
		return err
	}

	return db.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Delete(&slot).Error; err != nil {
			return err
		}
		if slot.IsActive {
			var next progressModel.UserSaveSlot
			if err := tx.Where("user_id = ? AND game_id = ?", userID, slot.GameID).Order("created_at ASC").First(&next).Error; err == nil {
				return tx.Model(&next).Update("is_active", true).Error
			}
		}
		return nil
	})
}

// SaveSlotState 带 revision 乐观锁保存玩家勾选进度与章节笔记
func SaveSlotState(userID uuid.UUID, slug string, slotID uuid.UUID, expectedRevision int, progressData map[string]any, notes map[string]string) (SaveSlotDTO, error) {
	progJSON := marshalJSONString(progressData, "{}")
	updates := map[string]any{
		"progress_json": progJSON,
		"revision":      expectedRevision + 1,
	}
	if IsUserCustomInputAllowed() {
		updates["notes_json"] = marshalJSONString(notes, "{}")
	}

	res := db.DB.Model(&progressModel.UserSaveSlot{}).
		Where("id = ? AND user_id = ? AND game_slug = ? AND revision = ?", slotID, userID, slug, expectedRevision).
		Updates(updates)
	if res.Error != nil {
		return SaveSlotDTO{}, res.Error
	}
	if res.RowsAffected == 0 {
		var exists int64
		db.DB.Model(&progressModel.UserSaveSlot{}).
			Where("id = ? AND user_id = ? AND game_slug = ?", slotID, userID, slug).
			Count(&exists)
		if exists == 0 {
			return SaveSlotDTO{}, ErrSlotNotFound
		}
		return SaveSlotDTO{}, ErrRevisionConflict
	}

	var updated progressModel.UserSaveSlot
	if err := db.DB.First(&updated, "id = ?", slotID).Error; err != nil {
		return SaveSlotDTO{}, err
	}
	return toSlotDTO(updated), nil
}

func findGameBySlug(slug string) (gameModel.Game, error) {
	var g gameModel.Game
	if err := db.DB.Where("slug = ?", strings.TrimSpace(slug)).First(&g).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return gameModel.Game{}, ErrGameNotFound
		}
		return gameModel.Game{}, err
	}
	return g, nil
}

func extractDefaultProgressJSON(ruleMetaRaw string) string {
	meta := unmarshalJSON(ruleMetaRaw, map[string]any{})
	if def, ok := meta["defaultProgress"]; ok && def != nil {
		if b, err := json.Marshal(def); err == nil {
			return string(b)
		}
	}
	return "{}"
}

func toSlotDTO(s progressModel.UserSaveSlot) SaveSlotDTO {
	return SaveSlotDTO{
		ID:        s.Id,
		GameID:    s.GameID,
		GameSlug:  s.GameSlug,
		SlotName:  s.SlotName,
		IsActive:  s.IsActive,
		Revision:  s.Revision,
		Progress:  unmarshalJSON(s.ProgressJSON, map[string]any{}),
		Notes:     unmarshalJSON(s.NotesJSON, map[string]string{}),
		UpdatedAt: s.UpdatedAt.UTC().Format("2006-01-02T15:04:05Z07:00"),
	}
}
