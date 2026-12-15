package progress

import "questglass/internal/service"

type OverviewOutput struct {
	Body struct {
		Items []service.GameProgressOverviewItem `json:"items"`
	}
}

type ListSlotsInput struct {
	Slug string `path:"slug" doc:"游戏标识"`
}

type SlotsOutput struct {
	Body struct {
		Slots []service.SaveSlotDTO `json:"slots"`
	}
}

type SlotOutput struct {
	Body service.SaveSlotDTO
}

type CreateSlotInput struct {
	Slug string `path:"slug" doc:"游戏标识"`
	Body struct {
		SlotName  string            `json:"slotName" minLength:"1" maxLength:"64"`
		SetActive bool              `json:"setActive"`
		Progress  map[string]any    `json:"progress,omitempty"`
		Notes     map[string]string `json:"notes,omitempty"`
	}
}

type UpdateSlotMetaInput struct {
	Slug   string `path:"slug" doc:"游戏标识"`
	SlotID string `path:"slotId" doc:"存档槽 ID"`
	Body   struct {
		SlotName *string `json:"slotName,omitempty" minLength:"1" maxLength:"64"`
		IsActive *bool   `json:"isActive,omitempty"`
	}
}

type DeleteSlotInput struct {
	Slug   string `path:"slug" doc:"游戏标识"`
	SlotID string `path:"slotId" doc:"存档槽 ID"`
}

type SaveSlotStateInput struct {
	Slug   string `path:"slug" doc:"游戏标识"`
	SlotID string `path:"slotId" doc:"存档槽 ID"`
	Body   struct {
		Revision int               `json:"revision" minimum:"1"`
		Progress map[string]any    `json:"progress"`
		Notes    map[string]string `json:"notes"`
	}
}

type ProgressMessageOutput struct {
	Body struct {
		Message string `json:"message" doc:"操作结果说明"`
	}
}
