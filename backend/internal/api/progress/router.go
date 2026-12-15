package progress

import (
	"net/http"

	"questglass/internal/api/auth"

	"github.com/danielgtaylor/huma/v2"
)

func RegisterRoutes(api huma.API) {
	sec := []map[string][]string{{auth.BearerAuthScheme: {}}}

	huma.Register(api, huma.Operation{
		OperationID: "get-progress-overview",
		Method:      http.MethodGet,
		Path:        "/api/progress/overview",
		Summary:     "获取用户各游戏进度概览",
		Tags:        []string{"玩家进度"},
		Security:    sec,
	}, Overview)

	huma.Register(api, huma.Operation{
		OperationID: "list-game-slots",
		Method:      http.MethodGet,
		Path:        "/api/progress/{slug}/slots",
		Summary:     "获取指定游戏的存档槽列表",
		Tags:        []string{"玩家进度"},
		Security:    sec,
	}, ListSlots)

	huma.Register(api, huma.Operation{
		OperationID:   "create-game-slot",
		Method:        http.MethodPost,
		Path:          "/api/progress/{slug}/slots",
		Summary:       "创建新的游戏存档槽",
		Tags:          []string{"玩家进度"},
		Security:      sec,
		DefaultStatus: http.StatusCreated,
	}, CreateSlot)

	huma.Register(api, huma.Operation{
		OperationID: "update-game-slot-meta",
		Method:      http.MethodPatch,
		Path:        "/api/progress/{slug}/slots/{slotId}",
		Summary:     "重命名或切换激活存档槽",
		Tags:        []string{"玩家进度"},
		Security:    sec,
	}, UpdateSlotMeta)

	huma.Register(api, huma.Operation{
		OperationID: "delete-game-slot",
		Method:      http.MethodDelete,
		Path:        "/api/progress/{slug}/slots/{slotId}",
		Summary:     "删除存档槽",
		Tags:        []string{"玩家进度"},
		Security:    sec,
	}, DeleteSlot)

	huma.Register(api, huma.Operation{
		OperationID: "save-game-slot-state",
		Method:      http.MethodPut,
		Path:        "/api/progress/{slug}/slots/{slotId}/state",
		Summary:     "带乐观锁保存存档进度与笔记",
		Tags:        []string{"玩家进度"},
		Security:    sec,
		Errors:      []int{http.StatusConflict, http.StatusNotFound, http.StatusUnauthorized},
	}, SaveSlotState)
}
