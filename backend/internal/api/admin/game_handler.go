package admin

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"questglass/internal/api/auth"
	gameModel "questglass/internal/model/game"
	progressModel "questglass/internal/model/progress"
	"questglass/internal/seed"
	"questglass/internal/service"
	"questglass/pkg/db"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

func ListAllGames(ctx context.Context, _ *struct{}) (*GamesOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	games, err := service.ListGames(false)
	if err != nil {
		return nil, huma.Error500InternalServerError("查询游戏列表失败")
	}
	for i := range games {
		enrichGameSummaryWithSeed(&games[i])
	}
	out := &GamesOutput{}
	out.Body.Games = games
	return out, nil
}

func CreateGame(ctx context.Context, input *SaveGameMetaInput) (*GameSummaryOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	slug := strings.TrimSpace(input.Body.Slug)
	title := strings.TrimSpace(input.Body.Title)
	if slug == "" || title == "" {
		return nil, huma.Error422UnprocessableEntity("游戏 slug 与 title 不能为空")
	}

	bundle := service.GameBundle{
		Game: input.Body,
	}
	if bundle.Game.Status == "" {
		bundle.Game.Status = gameModel.StatusDraft
	}
	saved, err := service.ImportGameBundle(bundle, false)
	if err != nil {
		if errors.Is(err, service.ErrGameSlugExists) {
			return nil, huma.Error409Conflict("游戏 slug 已存在")
		}
		return nil, huma.Error500InternalServerError("创建游戏失败")
	}
	return summaryOutputByID(saved.Id)
}

func UpdateGame(ctx context.Context, input *UpdateGameMetaInput) (*GameSummaryOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	gameID, err := uuid.Parse(input.ID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的游戏 ID")
	}

	var g gameModel.Game
	if err := db.DB.First(&g, "id = ?", gameID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, huma.Error404NotFound("游戏不存在")
		}
		return nil, huma.Error500InternalServerError("查询游戏失败")
	}

	newSlug := strings.TrimSpace(input.Body.Slug)
	if newSlug == "" {
		newSlug = g.Slug
	}
	newTitle := strings.TrimSpace(input.Body.Title)
	if newTitle == "" {
		return nil, huma.Error422UnprocessableEntity("游戏名称不能为空")
	}
	status := strings.TrimSpace(input.Body.Status)
	if status == "" {
		status = g.Status
	}

	err = db.DB.Transaction(func(tx *gorm.DB) error {
		oldSlug := g.Slug
		g.Slug = newSlug
		g.Title = newTitle
		g.Subtitle = input.Body.Subtitle
		g.Description = input.Body.Description
		g.Platforms = input.Body.Platforms
		g.CoverURL = input.Body.CoverURL
		g.Status = status
		g.SortOrder = input.Body.SortOrder
		g.ThemeConfigJSON = mustJSON(input.Body.ThemeConfig, "{}")
		g.ModulesConfigJSON = mustJSON(input.Body.ModulesConfig, "{}")
		g.StateAxesJSON = mustJSON(input.Body.StateAxes, "[]")
		if input.Body.RuleMeta != nil {
			g.RuleMetaJSON = mustJSON(input.Body.RuleMeta, "{}")
		}
		g.ContentVersion++
		if err := tx.Save(&g).Error; err != nil {
			return err
		}
		if oldSlug != newSlug {
			if err := tx.Model(&progressModel.UserSaveSlot{}).Where("game_id = ?", g.Id).Update("game_slug", newSlug).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		if errors.Is(err, gorm.ErrDuplicatedKey) || strings.Contains(strings.ToLower(err.Error()), "unique") {
			return nil, huma.Error409Conflict("游戏 slug 冲突")
		}
		return nil, huma.Error500InternalServerError("更新游戏配置失败")
	}

	return summaryOutputByID(g.Id)
}

func DeleteGame(ctx context.Context, input *GameIDInput) (*AdminMessageOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	gameID, err := uuid.Parse(input.ID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的游戏 ID")
	}

	var g gameModel.Game
	if err := db.DB.First(&g, "id = ?", gameID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, huma.Error404NotFound("游戏不存在")
		}
		return nil, huma.Error500InternalServerError("查询游戏失败")
	}

	err = db.DB.Transaction(func(tx *gorm.DB) error {
		tables := []any{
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
		}
		for _, m := range tables {
			if err := tx.Where("game_id = ?", gameID).Delete(m).Error; err != nil {
				return err
			}
		}
		return tx.Delete(&g).Error
	})
	if err != nil {
		return nil, huma.Error500InternalServerError("删除游戏失败")
	}

	out := &AdminMessageOutput{}
	out.Body.Message = "游戏及其关联攻略数据已删除"
	return out, nil
}

func ExportBundle(ctx context.Context, input *GameIDInput) (*BundleOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	gameID, err := uuid.Parse(input.ID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的游戏 ID")
	}
	bundle, err := service.ExportGameBundle(gameID)
	if err != nil {
		if errors.Is(err, service.ErrGameNotFound) {
			return nil, huma.Error404NotFound("游戏不存在")
		}
		return nil, huma.Error500InternalServerError("导出攻略包失败")
	}
	return &BundleOutput{Body: bundle}, nil
}

func ImportBundle(ctx context.Context, input *ImportBundleInput) (*ImportBundleOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	saved, err := service.ImportGameBundle(input.Body.Bundle, input.Body.Overwrite)
	if err != nil {
		if errors.Is(err, service.ErrGameSlugExists) {
			return nil, huma.Error409Conflict("相同 slug 的游戏已存在，请开启覆盖导入开关")
		}
		return nil, huma.Error400BadRequest("导入攻略包失败: " + err.Error())
	}
	summaryOut, err := summaryOutputByID(saved.Id)
	if err != nil {
		return nil, err
	}
	out := &ImportBundleOutput{}
	out.Body.Game = summaryOut.Body
	out.Body.Message = "游戏攻略数据包导入成功"
	return out, nil
}

func SyncBuiltInSeed(ctx context.Context, input *GameIDInput) (*ImportBundleOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	gameID, err := uuid.Parse(input.ID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的游戏 ID")
	}

	var g gameModel.Game
	if err := db.DB.First(&g, "id = ?", gameID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, huma.Error404NotFound("游戏不存在")
		}
		return nil, huma.Error500InternalServerError("查询游戏失败")
	}

	saved, err := seed.SyncBuiltInSeed(g.Slug)
	if err != nil {
		if errors.Is(err, seed.ErrBuiltInSeedNotFound) {
			return nil, huma.Error404NotFound("当前游戏没有对应的镜像内置攻略包")
		}
		return nil, huma.Error500InternalServerError("同步内置攻略包失败: " + err.Error())
	}

	summaryOut, err := summaryOutputByID(saved.Id)
	if err != nil {
		return nil, err
	}
	out := &ImportBundleOutput{}
	out.Body.Game = summaryOut.Body
	out.Body.Message = "已按镜像内置攻略包完成同步（玩家存档已完整保留）"
	return out, nil
}

func enrichGameSummaryWithSeed(summary *service.GameSummary) {
	if summary == nil {
		return
	}
	builtInVer, exists := seed.BuiltInSeedVersion(summary.Slug)
	summary.HasBuiltInSeed = exists
	summary.BuiltInSeedVersion = builtInVer
	summary.HasSeedUpdate = exists && builtInVer > summary.SeedVersion
}

func summaryOutputByID(gameID uuid.UUID) (*GameSummaryOutput, error) {
	games, err := service.ListGames(false)
	if err != nil {
		return nil, huma.Error500InternalServerError("读取游戏摘要失败")
	}
	for _, item := range games {
		if item.ID == gameID {
			enrichGameSummaryWithSeed(&item)
			return &GameSummaryOutput{Body: item}, nil
		}
	}
	return nil, huma.Error404NotFound("游戏不存在")
}

func mustJSON(v any, fallback string) string {
	if v == nil {
		return fallback
	}
	b, err := json.Marshal(v)
	if err != nil {
		return fallback
	}
	return string(b)
}
