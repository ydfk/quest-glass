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

var ErrBuiltInSeedNotFound = errors.New("未找到对应游戏的内置攻略包")

// SeedDefaultGames 仅在对应游戏不存在时初始化导入内置数据包；
// 已存在于数据库的游戏绝不自动覆盖，避免镜像升级冲掉线上后台编辑内容。
func SeedDefaultGames() error {
	bundles, err := loadBuiltInBundles()
	if err != nil {
		return err
	}

	for _, bundle := range bundles {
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

// BuiltInSeedVersion 查询指定 slug 是否存在镜像内置攻略包及其 seedVersion
func BuiltInSeedVersion(slug string) (int, bool) {
	bundles, err := loadBuiltInBundles()
	if err != nil {
		return 0, false
	}
	for _, bundle := range bundles {
		if bundle.Game.Slug == slug {
			return extractSeedVersion(bundle.Game.RuleMeta), true
		}
	}
	return 0, false
}

// SyncBuiltInSeed 管理员主动触发：用镜像内置攻略包无损覆盖更新指定游戏（保留游戏 ID 与玩家存档）
func SyncBuiltInSeed(slug string) (gameModel.Game, error) {
	bundles, err := loadBuiltInBundles()
	if err != nil {
		return gameModel.Game{}, err
	}
	for _, bundle := range bundles {
		if bundle.Game.Slug == slug {
			saved, err := service.ImportGameBundle(bundle, true)
			if err != nil {
				return gameModel.Game{}, err
			}
			logger.Info("管理员已手动同步内置攻略数据包: %s (%s) seedVersion=%d", bundle.Game.Title, bundle.Game.Slug, extractSeedVersion(bundle.Game.RuleMeta))
			return saved, nil
		}
	}
	return gameModel.Game{}, ErrBuiltInSeedNotFound
}

func loadBuiltInBundles() ([]service.GameBundle, error) {
	entries, err := seedFS.ReadDir("data")
	if err != nil {
		return nil, err
	}

	sort.Slice(entries, func(i, j int) bool {
		return entries[i].Name() < entries[j].Name()
	})

	bundles := make([]service.GameBundle, 0, len(entries))
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		raw, err := seedFS.ReadFile("data/" + entry.Name())
		if err != nil {
			return nil, err
		}

		var bundle service.GameBundle
		if err := json.Unmarshal(raw, &bundle); err != nil {
			return nil, err
		}
		bundles = append(bundles, bundle)
	}
	return bundles, nil
}

func extractSeedVersion(meta map[string]any) int {
	if meta == nil {
		return 0
	}
	raw, ok := meta["seedVersion"]
	if !ok || raw == nil {
		return 0
	}
	switch v := raw.(type) {
	case float64:
		return int(v)
	case int:
		return v
	case int64:
		return int(v)
	default:
		return 0
	}
}
