package progress

import (
	"context"
	"errors"

	"questglass/internal/api/auth"
	"questglass/internal/service"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
)

func Overview(ctx context.Context, _ *struct{}) (*OverviewOutput, error) {
	u, err := auth.RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	items, err := service.GetProgressOverview(u.Id)
	if err != nil {
		return nil, huma.Error500InternalServerError("查询进度概览失败")
	}
	out := &OverviewOutput{}
	out.Body.Items = items
	return out, nil
}

func ListSlots(ctx context.Context, input *ListSlotsInput) (*SlotsOutput, error) {
	u, err := auth.RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	slots, err := service.ListOrInitSlots(u.Id, input.Slug)
	if err != nil {
		if errors.Is(err, service.ErrGameNotFound) {
			return nil, huma.Error404NotFound("游戏不存在")
		}
		return nil, huma.Error500InternalServerError("读取存档槽失败")
	}
	out := &SlotsOutput{}
	out.Body.Slots = slots
	return out, nil
}

func CreateSlot(ctx context.Context, input *CreateSlotInput) (*SlotOutput, error) {
	u, err := auth.RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	slot, err := service.CreateSlot(u.Id, input.Slug, input.Body.SlotName, input.Body.SetActive, input.Body.Progress, input.Body.Notes)
	if err != nil {
		if errors.Is(err, service.ErrGameNotFound) {
			return nil, huma.Error404NotFound("游戏不存在")
		}
		return nil, huma.Error500InternalServerError("创建存档槽失败")
	}
	return &SlotOutput{Body: slot}, nil
}

func UpdateSlotMeta(ctx context.Context, input *UpdateSlotMetaInput) (*SlotOutput, error) {
	u, err := auth.RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	slotID, err := uuid.Parse(input.SlotID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的存档槽 ID")
	}
	slot, err := service.UpdateSlotMeta(u.Id, input.Slug, slotID, input.Body.SlotName, input.Body.IsActive)
	if err != nil {
		if errors.Is(err, service.ErrSlotNotFound) {
			return nil, huma.Error404NotFound("存档槽不存在")
		}
		return nil, huma.Error500InternalServerError("更新存档槽失败")
	}
	return &SlotOutput{Body: slot}, nil
}

func DeleteSlot(ctx context.Context, input *DeleteSlotInput) (*ProgressMessageOutput, error) {
	u, err := auth.RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	slotID, err := uuid.Parse(input.SlotID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的存档槽 ID")
	}
	if err := service.DeleteSlot(u.Id, input.Slug, slotID); err != nil {
		if errors.Is(err, service.ErrSlotNotFound) {
			return nil, huma.Error404NotFound("存档槽不存在")
		}
		return nil, huma.Error500InternalServerError("删除存档槽失败")
	}
	out := &ProgressMessageOutput{}
	out.Body.Message = "存档槽已删除"
	return out, nil
}

func SaveSlotState(ctx context.Context, input *SaveSlotStateInput) (*SlotOutput, error) {
	u, err := auth.RequireUser(ctx)
	if err != nil {
		return nil, err
	}
	slotID, err := uuid.Parse(input.SlotID)
	if err != nil {
		return nil, huma.Error400BadRequest("无效的存档槽 ID")
	}
	slot, err := service.SaveSlotState(u.Id, input.Slug, slotID, input.Body.Revision, input.Body.Progress, input.Body.Notes)
	if err != nil {
		if errors.Is(err, service.ErrSlotNotFound) {
			return nil, huma.Error404NotFound("存档槽不存在")
		}
		if errors.Is(err, service.ErrRevisionConflict) {
			return nil, huma.Error409Conflict(err.Error())
		}
		return nil, huma.Error500InternalServerError("保存进度失败")
	}
	return &SlotOutput{Body: slot}, nil
}
