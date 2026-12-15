package seed

import (
	"embed"
	"encoding/json"
	"errors"
	"sort"

	gameModel "questglass/internal/model/game"
	progressModel "questglass/internal/model/progress"
	"questglass/internal/service"
	"questglass/pkg/db"
	"questglass/pkg/logger"

	"gorm.io/gorm"
)

//go:embed data/*.json
var seedFS embed.FS

// RegisterGameModels 注册多游戏与进度相关的全部数据表模型
func RegisterGameModels() {
	db.RegisterModels(
		&gameModel.Game{},
		&gameModel.GameChapter{},
		&gameModel.GameArea{},
		&gameModel.GameCapability{},
		&gameModel.GameCollectibleCategory{},
		&gameModel.GameCollectible{},
		&gameModel.GameTask{},
		&gameModel.GameTrophy{},
		&gameModel.GameEasterEgg{},
		&gameModel.GameGuide{},
		&progressModel.UserSaveSlot{},
	)
}

// SeedDefaultGames 在对应游戏不存在时导入内置的《塞尔达：时之笛》与《GTA 6》种子数据包
func SeedDefaultGames() error {
	entries, err := seedFS.ReadDir("data")
	if err != nil {
		return err
	}

	sort.Slice(entries, func(i, j int) bool {
		return entries[i].Name() < entries[j].Name()
	})

	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		raw, err := seedFS.ReadFile("data/" + entry.Name())
		if err != nil {
			return err
		}

		var bundle service.GameBundle
		if err := json.Unmarshal(raw, &bundle); err != nil {
			return err
		}

		var existing gameModel.Game
		findErr := db.DB.Where("slug = ?", bundle.Game.Slug).First(&existing).Error
		if findErr == nil {
			continue
		}
		if !errors.Is(findErr, gorm.ErrRecordNotFound) {
			return findErr
		}

		if _, err := service.ImportGameBundle(bundle, false); err != nil {
			return err
		}
		logger.Info("已初始化默认游戏攻略数据包: %s (%s)", bundle.Game.Title, bundle.Game.Slug)
	}
	return nil
}
