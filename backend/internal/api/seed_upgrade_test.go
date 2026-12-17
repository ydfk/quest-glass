package api_test

import (
	"testing"

	gameModel "questglass/internal/model/game"
	progressModel "questglass/internal/model/progress"
	"questglass/internal/seed"
	"questglass/pkg/db"

	"github.com/google/uuid"
)

// 验证内置种子 seedVersion 升高时会无损热更新攻略内容，且不影响玩家存档
func TestSeedVersionUpgradeKeepsSaveSlots(t *testing.T) {
	_ = setupIntegrationApp(t)

	var gta gameModel.Game
	if err := db.DB.Where("slug = ?", "gta6").First(&gta).Error; err != nil {
		t.Fatalf("find gta6: %v", err)
	}

	var taskCount int64
	db.DB.Model(&gameModel.GameTask{}).Where("game_id = ?", gta.Id).Count(&taskCount)
	if taskCount != 149 {
		t.Fatalf("unexpected gta6 task count after seed: %d", taskCount)
	}

	// 模拟旧版本数据库：回退 seedVersion 并删除部分任务
	if err := db.DB.Model(&gta).Update("rule_meta_json", `{"engine":"standard"}`).Error; err != nil {
		t.Fatalf("downgrade rule meta: %v", err)
	}
	if err := db.DB.Where("game_id = ? AND task_type = ?", gta.Id, "stranger").Delete(&gameModel.GameTask{}).Error; err != nil {
		t.Fatalf("delete stranger tasks: %v", err)
	}

	slot := progressModel.UserSaveSlot{
		UserID:       uuid.New(),
		GameID:       gta.Id,
		GameSlug:     "gta6",
		SlotName:     "旧存档",
		IsActive:     true,
		Revision:     3,
		ProgressJSON: `{"checkedTasks":{"m001":true}}`,
		NotesJSON:    "{}",
	}
	if err := db.DB.Create(&slot).Error; err != nil {
		t.Fatalf("create slot: %v", err)
	}

	if err := seed.SeedDefaultGames(); err != nil {
		t.Fatalf("reseed: %v", err)
	}

	var upgraded gameModel.Game
	if err := db.DB.Where("slug = ?", "gta6").First(&upgraded).Error; err != nil {
		t.Fatalf("find upgraded gta6: %v", err)
	}
	if upgraded.Id != gta.Id {
		t.Fatalf("game id changed during upgrade")
	}
	db.DB.Model(&gameModel.GameTask{}).Where("game_id = ?", gta.Id).Count(&taskCount)
	if taskCount != 149 {
		t.Fatalf("seed upgrade did not restore tasks: %d", taskCount)
	}

	var kept progressModel.UserSaveSlot
	if err := db.DB.Where("id = ?", slot.Id).First(&kept).Error; err != nil {
		t.Fatalf("save slot lost: %v", err)
	}
	if kept.ProgressJSON != slot.ProgressJSON || kept.Revision != 3 {
		t.Fatalf("save slot modified during upgrade")
	}

	// 同版本再次启动不应重复导入
	versionBefore := upgraded.ContentVersion
	if err := seed.SeedDefaultGames(); err != nil {
		t.Fatalf("reseed same version: %v", err)
	}
	var again gameModel.Game
	db.DB.Where("slug = ?", "gta6").First(&again)
	if again.ContentVersion != versionBefore {
		t.Fatalf("same seed version should not reimport")
	}
}
