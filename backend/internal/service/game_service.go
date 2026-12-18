package service

import (
	"errors"
	"fmt"
	"strings"

	gameModel "questglass/internal/model/game"
	"questglass/pkg/db"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

var (
	ErrGameNotFound   = errors.New("游戏不存在")
	ErrGameSlugExists = errors.New("游戏标识 slug 已存在")
)

// ListGames 查询游戏摘要列表；publishedOnly 为 true 时仅返回已上架游戏
func ListGames(publishedOnly bool) ([]GameSummary, error) {
	var games []gameModel.Game
	query := db.DB.Model(&gameModel.Game{}).Order("sort_order ASC, created_at ASC")
	if publishedOnly {
		query = query.Where("status = ?", gameModel.StatusPublished)
	}
	if err := query.Find(&games).Error; err != nil {
		return nil, err
	}

	summaries := make([]GameSummary, 0, len(games))
	for _, g := range games {
		counts := loadResourceCounts(g.Id)
		summaries = append(summaries, toGameSummary(g, counts))
	}
	return summaries, nil
}

func loadResourceCounts(gameID uuid.UUID) GameResourceCounts {
	var counts GameResourceCounts
	db.DB.Model(&gameModel.GameChapter{}).Where("game_id = ?", gameID).Count(&counts.Chapters)
	db.DB.Model(&gameModel.GameTask{}).Where("game_id = ?", gameID).Count(&counts.Tasks)
	db.DB.Model(&gameModel.GameCollectible{}).Where("game_id = ?", gameID).Count(&counts.Collectibles)
	db.DB.Model(&gameModel.GameTrophy{}).Where("game_id = ?", gameID).Count(&counts.Trophies)
	db.DB.Model(&gameModel.GameEasterEgg{}).Where("game_id = ?", gameID).Count(&counts.Eggs)
	return counts
}

func toGameSummary(g gameModel.Game, counts GameResourceCounts) GameSummary {
	ruleMeta := unmarshalJSON(g.RuleMetaJSON, map[string]any{})
	return GameSummary{
		ID:             g.Id,
		Slug:           g.Slug,
		Title:          g.Title,
		Subtitle:       g.Subtitle,
		Description:    g.Description,
		Platforms:      g.Platforms,
		CoverURL:       g.CoverURL,
		Status:         g.Status,
		SortOrder:      g.SortOrder,
		ThemeConfig:    unmarshalJSON(g.ThemeConfigJSON, gameModel.ThemeConfig{}),
		ModulesConfig:  unmarshalJSON(g.ModulesConfigJSON, gameModel.ModulesConfig{Route: true, Tasks: true}),
		StateAxes:      unmarshalJSON(g.StateAxesJSON, []gameModel.StateAxisConfig{}),
		ContentVersion: g.ContentVersion,
		SeedVersion:    extractMetaSeedVersion(ruleMeta),
		Counts:         counts,
	}
}

func extractMetaSeedVersion(meta map[string]any) int {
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

// GetGameBundleBySlug 按 slug 获取完整游戏攻略包
func GetGameBundleBySlug(slug string, includeDraft bool) (GameBundle, error) {
	var g gameModel.Game
	if err := db.DB.Where("slug = ?", strings.TrimSpace(slug)).First(&g).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return GameBundle{}, ErrGameNotFound
		}
		return GameBundle{}, err
	}
	if !includeDraft && g.Status != gameModel.StatusPublished {
		return GameBundle{}, ErrGameNotFound
	}
	return buildGameBundle(g)
}

// ExportGameBundle 按游戏 ID 导出完整攻略包（不限状态）
func ExportGameBundle(gameID uuid.UUID) (GameBundle, error) {
	var g gameModel.Game
	if err := db.DB.First(&g, "id = ?", gameID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return GameBundle{}, ErrGameNotFound
		}
		return GameBundle{}, err
	}
	return buildGameBundle(g)
}

// BundleETag 生成供前端缓存校验的 ETag
func BundleETag(slug string, version int) string {
	return fmt.Sprintf(`"g-%s-v%d"`, slug, version)
}

func buildGameBundle(g gameModel.Game) (GameBundle, error) {
	bundle := GameBundle{
		Game: GameMetaBundle{
			ID:             g.Id,
			Slug:           g.Slug,
			Title:          g.Title,
			Subtitle:       g.Subtitle,
			Description:    g.Description,
			Platforms:      g.Platforms,
			CoverURL:       g.CoverURL,
			Status:         g.Status,
			SortOrder:      g.SortOrder,
			ThemeConfig:    unmarshalJSON(g.ThemeConfigJSON, gameModel.ThemeConfig{}),
			ModulesConfig:  unmarshalJSON(g.ModulesConfigJSON, gameModel.ModulesConfig{}),
			StateAxes:      unmarshalJSON(g.StateAxesJSON, []gameModel.StateAxisConfig{}),
			RuleMeta:       unmarshalJSON(g.RuleMetaJSON, map[string]any{}),
			ContentVersion: g.ContentVersion,
		},
	}

	var chapters []gameModel.GameChapter
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, key ASC").Find(&chapters).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Chapters = make([]ChapterItem, 0, len(chapters))
	for _, c := range chapters {
		bundle.Chapters = append(bundle.Chapters, ChapterItem{
			ID:           c.Id,
			Key:          c.Key,
			Title:        c.Title,
			Subtitle:     c.Subtitle,
			Summary:      c.Summary,
			Kind:         c.Kind,
			SideAfterKey: c.SideAfterKey,
			SideReq:      c.SideReq,
			Defer:        c.Defer,
			UnlockNextOn: c.UnlockNextOn,
			MapAreaKey:   c.MapAreaKey,
			SourceURL:    c.SourceURL,
			AreaKeys:     unmarshalJSON(c.AreaKeysJSON, []string{}),
			Checkpoint:   unmarshalJSON[*ChapterCheckpoint](c.CheckpointJSON, nil),
			SortOrder:    c.SortOrder,
		})
	}

	var areas []gameModel.GameArea
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, key ASC").Find(&areas).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Areas = make([]AreaItem, 0, len(areas))
	for _, a := range areas {
		bundle.Areas = append(bundle.Areas, AreaItem{
			ID:              a.Id,
			Key:             a.Key,
			Title:           a.Title,
			EnglishTitle:    a.EnglishTitle,
			Summary:         a.Summary,
			FirstChapterKey: a.FirstChapterKey,
			Age:             a.Age,
			Req:             a.Req,
			ChildReq:        a.ChildReq,
			AdultReq:        a.AdultReq,
			RevealReq:       a.RevealReq,
			SortOrder:       a.SortOrder,
		})
	}

	var caps []gameModel.GameCapability
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, key ASC").Find(&caps).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Capabilities = make([]CapabilityItem, 0, len(caps))
	for _, item := range caps {
		bundle.Capabilities = append(bundle.Capabilities, CapabilityItem{
			ID:              item.Id,
			Key:             item.Key,
			Name:            item.Name,
			FirstChapterKey: item.FirstChapterKey,
			Category:        item.Category,
			SortOrder:       item.SortOrder,
		})
	}

	var cats []gameModel.GameCollectibleCategory
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, key ASC").Find(&cats).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Categories = make([]CategoryItem, 0, len(cats))
	for _, item := range cats {
		bundle.Categories = append(bundle.Categories, CategoryItem{
			ID:                item.Id,
			Key:               item.Key,
			Title:             item.Title,
			Mode:              item.Mode,
			TargetCount:       item.TargetCount,
			MaxCount:          item.MaxCount,
			DefaultVisible:    item.DefaultVisible,
			Relevant:          item.Relevant,
			ParentCategoryKey: item.ParentCategoryKey,
			LinkedTrophyKey:   item.LinkedTrophyKey,
			SortOrder:         item.SortOrder,
		})
	}

	var cols []gameModel.GameCollectible
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, key ASC").Find(&cols).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Collectibles = make([]CollectibleItem, 0, len(cols))
	for _, item := range cols {
		bundle.Collectibles = append(bundle.Collectibles, CollectibleItem{
			ID:           item.Id,
			Key:          item.Key,
			CategoryKey:  item.CategoryKey,
			AreaKey:      item.AreaKey,
			ChapterKey:   item.ChapterKey,
			Title:        item.Title,
			EnglishTitle: item.EnglishTitle,
			TypeLabel:    item.TypeLabel,
			Hint:         item.Hint,
			Age:          item.Age,
			Period:       item.Period,
			Req:          item.Req,
			ChildReq:     item.ChildReq,
			AdultReq:     item.AdultReq,
			AbilityKey:   item.AbilityKey,
			IsMissable:   item.IsMissable,
			SourceURL:    item.SourceURL,
			SortOrder:    item.SortOrder,
		})
	}

	var tasks []gameModel.GameTask
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, key ASC").Find(&tasks).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Tasks = make([]TaskItem, 0, len(tasks))
	for _, item := range tasks {
		bundle.Tasks = append(bundle.Tasks, TaskItem{
			ID:           item.Id,
			Key:          item.Key,
			ChapterKey:   item.ChapterKey,
			AreaKey:      item.AreaKey,
			TaskType:     item.TaskType,
			Title:        item.Title,
			Introduction: item.Introduction,
			Hint:         item.Hint,
			SourceURL:    item.SourceURL,
			IsMissable:   item.IsMissable,
			RulePayload:  unmarshalJSON(item.RulePayloadJSON, map[string]any{}),
			SortOrder:    item.SortOrder,
		})
	}

	var trophies []gameModel.GameTrophy
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, number ASC").Find(&trophies).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Trophies = make([]TrophyItem, 0, len(trophies))
	for _, item := range trophies {
		bundle.Trophies = append(bundle.Trophies, TrophyItem{
			ID:         item.Id,
			Key:        item.Key,
			Number:     item.Number,
			Title:      item.Title,
			GroupKey:   item.GroupKey,
			GroupLabel: item.GroupLabel,
			Hint:       item.Hint,
			IsHidden:   item.IsHidden,
			SourceURL:  item.SourceURL,
			SortOrder:  item.SortOrder,
		})
	}

	var eggs []gameModel.GameEasterEgg
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, key ASC").Find(&eggs).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Eggs = make([]EggItem, 0, len(eggs))
	for _, item := range eggs {
		bundle.Eggs = append(bundle.Eggs, EggItem{
			ID:           item.Id,
			Key:          item.Key,
			ProgressKey:  item.ProgressKey,
			ChapterKey:   item.ChapterKey,
			Title:        item.Title,
			Region:       item.Region,
			Status:       item.Status,
			Introduction: item.Introduction,
			Reward:       item.Reward,
			Deadline:     item.Deadline,
			Trigger:      item.Trigger,
			Deadlines:    unmarshalJSON(item.DeadlinesJSON, []string{}),
			TrophyKeys:   unmarshalJSON(item.TrophyKeysJSON, []string{}),
			Sources:      unmarshalJSON(item.SourcesJSON, []ExternalLink{}),
			SortOrder:    item.SortOrder,
		})
	}

	var guides []gameModel.GameGuide
	if err := db.DB.Where("game_id = ?", g.Id).Order("sort_order ASC, key ASC").Find(&guides).Error; err != nil {
		return GameBundle{}, err
	}
	bundle.Guides = make([]GuideItem, 0, len(guides))
	for _, item := range guides {
		bundle.Guides = append(bundle.Guides, GuideItem{
			ID:        item.Id,
			Key:       item.Key,
			Section:   item.Section,
			Title:     item.Title,
			Content:   item.Content,
			Links:     unmarshalJSON(item.LinksJSON, []ExternalLink{}),
			SortOrder: item.SortOrder,
		})
	}

	return bundle, nil
}

// ImportGameBundle 在事务内导入或覆盖整款游戏及其全部子资源
func ImportGameBundle(bundle GameBundle, overwrite bool) (gameModel.Game, error) {
	slug := strings.TrimSpace(bundle.Game.Slug)
	if slug == "" || strings.TrimSpace(bundle.Game.Title) == "" {
		return gameModel.Game{}, errors.New("游戏 slug 与 title 不能为空")
	}

	status := strings.TrimSpace(bundle.Game.Status)
	if status == "" {
		status = gameModel.StatusDraft
	}

	var saved gameModel.Game
	err := db.DB.Transaction(func(tx *gorm.DB) error {
		var existing gameModel.Game
		findErr := tx.Where("slug = ?", slug).First(&existing).Error
		if findErr != nil && !errors.Is(findErr, gorm.ErrRecordNotFound) {
			return findErr
		}

		if findErr == nil {
			if !overwrite {
				return ErrGameSlugExists
			}
			if err := clearGameChildren(tx, existing.Id); err != nil {
				return err
			}
			existing.Title = strings.TrimSpace(bundle.Game.Title)
			existing.Subtitle = bundle.Game.Subtitle
			existing.Description = bundle.Game.Description
			existing.Platforms = bundle.Game.Platforms
			existing.CoverURL = bundle.Game.CoverURL
			existing.Status = status
			existing.SortOrder = bundle.Game.SortOrder
			existing.ThemeConfigJSON = marshalJSONString(bundle.Game.ThemeConfig, "{}")
			existing.ModulesConfigJSON = marshalJSONString(bundle.Game.ModulesConfig, "{}")
			existing.StateAxesJSON = marshalJSONString(bundle.Game.StateAxes, "[]")
			existing.RuleMetaJSON = marshalJSONString(bundle.Game.RuleMeta, "{}")
			existing.ContentVersion = existing.ContentVersion + 1
			if err := tx.Save(&existing).Error; err != nil {
				return err
			}
			saved = existing
		} else {
			newGame := gameModel.Game{
				Slug:              slug,
				Title:             strings.TrimSpace(bundle.Game.Title),
				Subtitle:          bundle.Game.Subtitle,
				Description:       bundle.Game.Description,
				Platforms:         bundle.Game.Platforms,
				CoverURL:          bundle.Game.CoverURL,
				Status:            status,
				SortOrder:         bundle.Game.SortOrder,
				ThemeConfigJSON:   marshalJSONString(bundle.Game.ThemeConfig, "{}"),
				ModulesConfigJSON: marshalJSONString(bundle.Game.ModulesConfig, "{}"),
				StateAxesJSON:     marshalJSONString(bundle.Game.StateAxes, "[]"),
				RuleMetaJSON:      marshalJSONString(bundle.Game.RuleMeta, "{}"),
				ContentVersion:    1,
			}
			if err := tx.Create(&newGame).Error; err != nil {
				return err
			}
			saved = newGame
		}

		return insertGameChildren(tx, saved.Id, bundle)
	})
	return saved, err
}

func clearGameChildren(tx *gorm.DB, gameID uuid.UUID) error {
	models := []any{
		&gameModel.GameChapter{},
		&gameModel.GameArea{},
		&gameModel.GameCapability{},
		&gameModel.GameCollectibleCategory{},
		&gameModel.GameCollectible{},
		&gameModel.GameTask{},
		&gameModel.GameTrophy{},
		&gameModel.GameEasterEgg{},
		&gameModel.GameGuide{},
	}
	for _, m := range models {
		if err := tx.Where("game_id = ?", gameID).Delete(m).Error; err != nil {
			return err
		}
	}
	return nil
}

func insertGameChildren(tx *gorm.DB, gameID uuid.UUID, bundle GameBundle) error {
	if len(bundle.Chapters) > 0 {
		rows := make([]gameModel.GameChapter, 0, len(bundle.Chapters))
		for i, c := range bundle.Chapters {
			order := c.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			kind := c.Kind
			if kind == "" {
				kind = "main"
			}
			rows = append(rows, gameModel.GameChapter{
				GameID:         gameID,
				Key:            c.Key,
				Title:          c.Title,
				Subtitle:       c.Subtitle,
				Summary:        c.Summary,
				Kind:           kind,
				SideAfterKey:   c.SideAfterKey,
				SideReq:        c.SideReq,
				Defer:          c.Defer,
				UnlockNextOn:   c.UnlockNextOn,
				MapAreaKey:     c.MapAreaKey,
				SourceURL:      c.SourceURL,
				AreaKeysJSON:   marshalJSONString(c.AreaKeys, "[]"),
				CheckpointJSON: marshalJSONString(c.Checkpoint, "null"),
				SortOrder:      order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	if len(bundle.Areas) > 0 {
		rows := make([]gameModel.GameArea, 0, len(bundle.Areas))
		for i, a := range bundle.Areas {
			order := a.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			rows = append(rows, gameModel.GameArea{
				GameID:          gameID,
				Key:             a.Key,
				Title:           a.Title,
				EnglishTitle:    a.EnglishTitle,
				Summary:         a.Summary,
				FirstChapterKey: a.FirstChapterKey,
				Age:             a.Age,
				Req:             a.Req,
				ChildReq:        a.ChildReq,
				AdultReq:        a.AdultReq,
				RevealReq:       a.RevealReq,
				SortOrder:       order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	if len(bundle.Capabilities) > 0 {
		rows := make([]gameModel.GameCapability, 0, len(bundle.Capabilities))
		for i, c := range bundle.Capabilities {
			order := c.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			rows = append(rows, gameModel.GameCapability{
				GameID:          gameID,
				Key:             c.Key,
				Name:            c.Name,
				FirstChapterKey: c.FirstChapterKey,
				Category:        c.Category,
				SortOrder:       order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	if len(bundle.Categories) > 0 {
		rows := make([]gameModel.GameCollectibleCategory, 0, len(bundle.Categories))
		for i, c := range bundle.Categories {
			order := c.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			mode := c.Mode
			if mode == "" {
				mode = "point_check"
			}
			rows = append(rows, gameModel.GameCollectibleCategory{
				GameID:            gameID,
				Key:               c.Key,
				Title:             c.Title,
				Mode:              mode,
				TargetCount:       c.TargetCount,
				MaxCount:          c.MaxCount,
				DefaultVisible:    c.DefaultVisible,
				Relevant:          c.Relevant,
				ParentCategoryKey: c.ParentCategoryKey,
				LinkedTrophyKey:   c.LinkedTrophyKey,
				SortOrder:         order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	if len(bundle.Collectibles) > 0 {
		rows := make([]gameModel.GameCollectible, 0, len(bundle.Collectibles))
		for i, c := range bundle.Collectibles {
			order := c.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			rows = append(rows, gameModel.GameCollectible{
				GameID:       gameID,
				Key:          c.Key,
				CategoryKey:  c.CategoryKey,
				AreaKey:      c.AreaKey,
				ChapterKey:   c.ChapterKey,
				Title:        c.Title,
				EnglishTitle: c.EnglishTitle,
				TypeLabel:    c.TypeLabel,
				Hint:         c.Hint,
				Age:          c.Age,
				Period:       c.Period,
				Req:          c.Req,
				ChildReq:     c.ChildReq,
				AdultReq:     c.AdultReq,
				AbilityKey:   c.AbilityKey,
				IsMissable:   c.IsMissable,
				SourceURL:    c.SourceURL,
				SortOrder:    order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	if len(bundle.Tasks) > 0 {
		rows := make([]gameModel.GameTask, 0, len(bundle.Tasks))
		for i, t := range bundle.Tasks {
			order := t.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			taskType := t.TaskType
			if taskType == "" {
				taskType = "story"
			}
			rows = append(rows, gameModel.GameTask{
				GameID:          gameID,
				Key:             t.Key,
				ChapterKey:      t.ChapterKey,
				AreaKey:         t.AreaKey,
				TaskType:        taskType,
				Title:           t.Title,
				Introduction:    t.Introduction,
				Hint:            t.Hint,
				SourceURL:       t.SourceURL,
				IsMissable:      t.IsMissable,
				RulePayloadJSON: marshalJSONString(t.RulePayload, "{}"),
				SortOrder:       order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	if len(bundle.Trophies) > 0 {
		rows := make([]gameModel.GameTrophy, 0, len(bundle.Trophies))
		for i, tr := range bundle.Trophies {
			order := tr.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			rows = append(rows, gameModel.GameTrophy{
				GameID:     gameID,
				Key:        tr.Key,
				Number:     tr.Number,
				Title:      tr.Title,
				GroupKey:   tr.GroupKey,
				GroupLabel: tr.GroupLabel,
				Hint:       tr.Hint,
				IsHidden:   tr.IsHidden,
				SourceURL:  tr.SourceURL,
				SortOrder:  order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	if len(bundle.Eggs) > 0 {
		rows := make([]gameModel.GameEasterEgg, 0, len(bundle.Eggs))
		for i, e := range bundle.Eggs {
			order := e.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			pKey := e.ProgressKey
			if pKey == "" {
				pKey = e.Key
			}
			rows = append(rows, gameModel.GameEasterEgg{
				GameID:         gameID,
				Key:            e.Key,
				ProgressKey:    pKey,
				ChapterKey:     e.ChapterKey,
				Title:          e.Title,
				Region:         e.Region,
				Status:         e.Status,
				Introduction:   e.Introduction,
				Reward:         e.Reward,
				Deadline:       e.Deadline,
				Trigger:        e.Trigger,
				DeadlinesJSON:  marshalJSONString(e.Deadlines, "[]"),
				TrophyKeysJSON: marshalJSONString(e.TrophyKeys, "[]"),
				SourcesJSON:    marshalJSONString(e.Sources, "[]"),
				SortOrder:      order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	if len(bundle.Guides) > 0 {
		rows := make([]gameModel.GameGuide, 0, len(bundle.Guides))
		for i, g := range bundle.Guides {
			order := g.SortOrder
			if order == 0 && i > 0 {
				order = i
			}
			rows = append(rows, gameModel.GameGuide{
				GameID:    gameID,
				Key:       g.Key,
				Section:   g.Section,
				Title:     g.Title,
				Content:   g.Content,
				LinksJSON: marshalJSONString(g.Links, "[]"),
				SortOrder: order,
			})
		}
		if err := tx.CreateInBatches(&rows, 100).Error; err != nil {
			return err
		}
	}

	return nil
}

// BumpGameContentVersion 递增游戏内容修订号，使客户端缓存失效
func BumpGameContentVersion(tx *gorm.DB, gameID uuid.UUID) error {
	return tx.Model(&gameModel.Game{}).
		Where("id = ?", gameID).
		UpdateColumn("content_version", gorm.Expr("content_version + 1")).Error
}
