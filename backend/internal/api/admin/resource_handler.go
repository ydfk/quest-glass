package admin

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"questglass/internal/api/auth"
	gameModel "questglass/internal/model/game"
	"questglass/internal/service"
	"questglass/pkg/db"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

func CreateResource(ctx context.Context, input *ResourceCreateInput) (*ResourceItemOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	gameID, err := parseExistingGameID(input.ID)
	if err != nil {
		return nil, err
	}

	var result map[string]any
	err = db.DB.Transaction(func(tx *gorm.DB) error {
		var opErr error
		result, opErr = upsertResourceRecord(tx, gameID, uuid.Nil, input.Resource, input.Body, true)
		if opErr != nil {
			return opErr
		}
		return service.BumpGameContentVersion(tx, gameID)
	})
	if err != nil {
		return nil, mapResourceError(err)
	}
	return &ResourceItemOutput{Body: result}, nil
}

func UpdateResource(ctx context.Context, input *ResourceUpdateInput) (*ResourceItemOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	gameID, err := parseExistingGameID(input.ID)
	if err != nil {
		return nil, err
	}
	itemID, err := uuid.Parse(input.ItemID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的条目 ID")
	}

	var result map[string]any
	err = db.DB.Transaction(func(tx *gorm.DB) error {
		var opErr error
		result, opErr = upsertResourceRecord(tx, gameID, itemID, input.Resource, input.Body, false)
		if opErr != nil {
			return opErr
		}
		return service.BumpGameContentVersion(tx, gameID)
	})
	if err != nil {
		return nil, mapResourceError(err)
	}
	return &ResourceItemOutput{Body: result}, nil
}

func DeleteResource(ctx context.Context, input *ResourceDeleteInput) (*AdminMessageOutput, error) {
	if _, err := auth.RequireAdmin(ctx); err != nil {
		return nil, err
	}
	gameID, err := parseExistingGameID(input.ID)
	if err != nil {
		return nil, err
	}
	itemID, err := uuid.Parse(input.ItemID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的条目 ID")
	}

	modelPtr, err := modelForResource(input.Resource)
	if err != nil {
		return nil, err
	}

	err = db.DB.Transaction(func(tx *gorm.DB) error {
		res := tx.Where("id = ? AND game_id = ?", itemID, gameID).Delete(modelPtr)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}
		return service.BumpGameContentVersion(tx, gameID)
	})
	if err != nil {
		return nil, mapResourceError(err)
	}

	out := &AdminMessageOutput{}
	out.Body.Message = "条目已删除"
	return out, nil
}

func parseExistingGameID(raw string) (uuid.UUID, error) {
	gameID, err := uuid.Parse(raw)
	if err != nil {
		return uuid.Nil, huma.Error400BadRequest("无效的游戏 ID")
	}
	var count int64
	if err := db.DB.Model(&gameModel.Game{}).Where("id = ?", gameID).Count(&count).Error; err != nil {
		return uuid.Nil, huma.Error500InternalServerError("查询游戏失败")
	}
	if count == 0 {
		return uuid.Nil, huma.Error404NotFound("游戏不存在")
	}
	return gameID, nil
}

func modelForResource(resource string) (any, error) {
	switch resource {
	case "chapters":
		return &gameModel.GameChapter{}, nil
	case "areas":
		return &gameModel.GameArea{}, nil
	case "capabilities":
		return &gameModel.GameCapability{}, nil
	case "categories":
		return &gameModel.GameCollectibleCategory{}, nil
	case "collectibles":
		return &gameModel.GameCollectible{}, nil
	case "tasks":
		return &gameModel.GameTask{}, nil
	case "trophies":
		return &gameModel.GameTrophy{}, nil
	case "eggs":
		return &gameModel.GameEasterEgg{}, nil
	case "guides":
		return &gameModel.GameGuide{}, nil
	default:
		return nil, huma.Error400BadRequest("不支持的资源类型")
	}
}

func upsertResourceRecord(tx *gorm.DB, gameID, itemID uuid.UUID, resource string, body map[string]any, isCreate bool) (map[string]any, error) {
	switch resource {
	case "chapters":
		var dto service.ChapterItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameChapter
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.Title = dto.Title
		rec.Subtitle = dto.Subtitle
		rec.Summary = dto.Summary
		rec.Kind = defaultStr(dto.Kind, "main")
		rec.SideAfterKey = dto.SideAfterKey
		rec.SideReq = dto.SideReq
		rec.Defer = dto.Defer
		rec.UnlockNextOn = dto.UnlockNextOn
		rec.MapAreaKey = dto.MapAreaKey
		rec.SourceURL = dto.SourceURL
		rec.AreaKeysJSON = mustJSON(dto.AreaKeys, "[]")
		rec.CheckpointJSON = mustJSON(dto.Checkpoint, "null")
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	case "areas":
		var dto service.AreaItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameArea
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.Title = dto.Title
		rec.EnglishTitle = dto.EnglishTitle
		rec.Summary = dto.Summary
		rec.FirstChapterKey = dto.FirstChapterKey
		rec.Age = dto.Age
		rec.Req = dto.Req
		rec.ChildReq = dto.ChildReq
		rec.AdultReq = dto.AdultReq
		rec.RevealReq = dto.RevealReq
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	case "capabilities":
		var dto service.CapabilityItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameCapability
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.Name = dto.Name
		rec.FirstChapterKey = dto.FirstChapterKey
		rec.Category = dto.Category
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	case "categories":
		var dto service.CategoryItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameCollectibleCategory
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.Title = dto.Title
		rec.Mode = defaultStr(dto.Mode, "point_check")
		rec.TargetCount = dto.TargetCount
		rec.MaxCount = dto.MaxCount
		rec.DefaultVisible = dto.DefaultVisible
		rec.Relevant = dto.Relevant
		rec.ParentCategoryKey = dto.ParentCategoryKey
		rec.LinkedTrophyKey = dto.LinkedTrophyKey
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	case "collectibles":
		var dto service.CollectibleItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameCollectible
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.CategoryKey = dto.CategoryKey
		rec.AreaKey = dto.AreaKey
		rec.ChapterKey = dto.ChapterKey
		rec.Title = dto.Title
		rec.EnglishTitle = dto.EnglishTitle
		rec.TypeLabel = dto.TypeLabel
		rec.Hint = dto.Hint
		rec.Age = dto.Age
		rec.Period = dto.Period
		rec.Req = dto.Req
		rec.ChildReq = dto.ChildReq
		rec.AdultReq = dto.AdultReq
		rec.AbilityKey = dto.AbilityKey
		rec.IsMissable = dto.IsMissable
		rec.SourceURL = dto.SourceURL
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	case "tasks":
		var dto service.TaskItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameTask
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.ChapterKey = dto.ChapterKey
		rec.AreaKey = dto.AreaKey
		rec.TaskType = defaultStr(dto.TaskType, "story")
		rec.Title = dto.Title
		rec.Introduction = dto.Introduction
		rec.Hint = dto.Hint
		rec.SourceURL = dto.SourceURL
		rec.IsMissable = dto.IsMissable
		rec.RulePayloadJSON = mustJSON(dto.RulePayload, "{}")
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	case "trophies":
		var dto service.TrophyItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameTrophy
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.Number = dto.Number
		rec.Title = dto.Title
		rec.GroupKey = dto.GroupKey
		rec.GroupLabel = dto.GroupLabel
		rec.Hint = dto.Hint
		rec.IsHidden = dto.IsHidden
		rec.SourceURL = dto.SourceURL
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	case "eggs":
		var dto service.EggItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameEasterEgg
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.ProgressKey = defaultStr(dto.ProgressKey, rec.Key)
		rec.ChapterKey = dto.ChapterKey
		rec.Title = dto.Title
		rec.Region = dto.Region
		rec.Status = defaultStr(dto.Status, "unknown")
		rec.Introduction = dto.Introduction
		rec.Reward = dto.Reward
		rec.Deadline = dto.Deadline
		rec.Trigger = dto.Trigger
		rec.DeadlinesJSON = mustJSON(dto.Deadlines, "[]")
		rec.TrophyKeysJSON = mustJSON(dto.TrophyKeys, "[]")
		rec.SourcesJSON = mustJSON(dto.Sources, "[]")
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	case "guides":
		var dto service.GuideItem
		if err := decodeMap(body, &dto); err != nil {
			return nil, err
		}
		var rec gameModel.GameGuide
		if !isCreate {
			if err := tx.First(&rec, "id = ? AND game_id = ?", itemID, gameID).Error; err != nil {
				return nil, err
			}
		}
		rec.GameID = gameID
		rec.Key = ensureKey(dto.Key, rec.Key)
		rec.Section = defaultStr(dto.Section, "tips")
		rec.Title = dto.Title
		rec.Content = dto.Content
		rec.LinksJSON = mustJSON(dto.Links, "[]")
		rec.SortOrder = dto.SortOrder
		if err := saveRecord(tx, &rec, isCreate); err != nil {
			return nil, err
		}
		dto.ID = rec.Id
		dto.Key = rec.Key
		return encodeMap(dto)

	default:
		return nil, errors.New("不支持的资源类型")
	}
}

func saveRecord(tx *gorm.DB, rec any, isCreate bool) error {
	if isCreate {
		return tx.Create(rec).Error
	}
	return tx.Save(rec).Error
}

func ensureKey(inputKey, existingKey string) string {
	trimmed := strings.TrimSpace(inputKey)
	if trimmed != "" {
		return trimmed
	}
	if existingKey != "" {
		return existingKey
	}
	return "item-" + uuid.NewString()[:8]
}

func defaultStr(val, fallback string) string {
	if strings.TrimSpace(val) == "" {
		return fallback
	}
	return val
}

func decodeMap(m map[string]any, dst any) error {
	b, err := json.Marshal(m)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, dst)
}

func encodeMap(src any) (map[string]any, error) {
	b, err := json.Marshal(src)
	if err != nil {
		return nil, err
	}
	var out map[string]any
	if err := json.Unmarshal(b, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func mapResourceError(err error) error {
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return huma.Error404NotFound("子资源记录不存在")
	}
	if errors.Is(err, gorm.ErrDuplicatedKey) || strings.Contains(strings.ToLower(err.Error()), "unique") {
		return huma.Error409Conflict("同一游戏下的条目 key 不能重复")
	}
	return huma.Error400BadRequest(err.Error())
}
