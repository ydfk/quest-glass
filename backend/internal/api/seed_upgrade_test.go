package api_test

import (
	"testing"

	gameModel "questglass/internal/model/game"
	progressModel "questglass/internal/model/progress"
	"questglass/internal/seed"
	"questglass/pkg/db"

	"github.com/google/uuid"
)

// 验证线上数据保护与按需同步机制：
// 1. 启动/重启执行 SeedDefaultGames() 时，绝不自动覆盖已存在于数据库的游戏（哪怕数据库 seedVersion 更低或内容已修改）
// 2. 管理员主动调用 SyncBuiltInSeed 后，完整恢复内置数据包，且保留 Game.Id 与玩家存档
func TestSeedDoesNotAutoOverwriteAndManualSyncKeepsSaveSlots(t *testing.T) {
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

	// 模拟线上管理员修改过内容，且数据库 seedVersion 低于镜像内置版本
	if err := db.DB.Model(&gta).Update("rule_meta_json", `{"engine":"standard","seedVersion":1}`).Error; err != nil {
		t.Fatalf("downgrade rule meta: %v", err)
	}
	if err := db.DB.Where("game_id = ? AND task_type = ?", gta.Id, "stranger").Delete(&gameModel.GameTask{}).Error; err != nil {
		t.Fatalf("delete stranger tasks: %v", err)
	}
	var modifiedTaskCount int64
	db.DB.Model(&gameModel.GameTask{}).Where("game_id = ?", gta.Id).Count(&modifiedTaskCount)
	if modifiedTaskCount >= 149 {
		t.Fatalf("expected reduced task count after manual edit, got %d", modifiedTaskCount)
	}

	slot := progressModel.UserSaveSlot{
		UserID:       uuid.New(),
		GameID:       gta.Id,
		GameSlug:     "gta6",
		SlotName:     "线上玩家存档",
		IsActive:     true,
		Revision:     3,
		ProgressJSON: `{"checkedTasks":{"m001":true}}`,
		NotesJSON:    "{}",
	}
	if err := db.DB.Create(&slot).Error; err != nil {
		t.Fatalf("create slot: %v", err)
	}

	// 1. 再次运行 SeedDefaultGames（模拟镜像升级重启）：绝不自动覆盖线上修改
	versionBeforeRestart := gta.ContentVersion
	if err := seed.SeedDefaultGames(); err != nil {
		t.Fatalf("reseed on restart: %v", err)
	}

	var afterRestart gameModel.Game
	if err := db.DB.Where("slug = ?", "gta6").First(&afterRestart).Error; err != nil {
		t.Fatalf("find gta6 after restart: %v", err)
	}
	if afterRestart.ContentVersion != versionBeforeRestart {
		t.Fatalf("SeedDefaultGames should not overwrite existing game: contentVersion %d -> %d", versionBeforeRestart, afterRestart.ContentVersion)
	}
	db.DB.Model(&gameModel.GameTask{}).Where("game_id = ?", gta.Id).Count(&taskCount)
	if taskCount != modifiedTaskCount {
		t.Fatalf("SeedDefaultGames overwrote live tasks: got %d, want %d", taskCount, modifiedTaskCount)
	}

	// 2. 验证内置种子版本探测正常
	builtInVer, exists := seed.BuiltInSeedVersion("gta6")
	if !exists || builtInVer < 3 {
		t.Fatalf("expected built-in gta6 seed version >= 3, got exists=%v ver=%d", exists, builtInVer)
	}

	// 3. 管理员显式触发按需同步：恢复全部任务且保留 Game.Id 与玩家存档
	synced, err := seed.SyncBuiltInSeed("gta6")
	if err != nil {
		t.Fatalf("manual sync built-in seed: %v", err)
	}
	if synced.Id != gta.Id {
		t.Fatalf("game id changed during manual seed sync")
	}
	db.DB.Model(&gameModel.GameTask{}).Where("game_id = ?", gta.Id).Count(&taskCount)
	if taskCount != 149 {
		t.Fatalf("manual seed sync did not restore tasks: %d", taskCount)
	}

	var kept progressModel.UserSaveSlot
	if err := db.DB.Where("id = ?", slot.Id).First(&kept).Error; err != nil {
		t.Fatalf("save slot lost: %v", err)
	}
	if kept.ProgressJSON != slot.ProgressJSON || kept.Revision != 3 {
		t.Fatalf("save slot modified during manual seed sync")
	}
}
