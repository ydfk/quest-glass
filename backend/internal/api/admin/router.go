package admin

import (
	"net/http"

	"questglass/internal/api/auth"

	"github.com/danielgtaylor/huma/v2"
)

func RegisterRoutes(api huma.API) {
	sec := []map[string][]string{{auth.BearerAuthScheme: {}}}

	// 系统设置与用户管理
	huma.Register(api, huma.Operation{
		OperationID: "admin-get-settings",
		Method:      http.MethodGet,
		Path:        "/api/admin/settings",
		Summary:     "获取站点管理配置",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, GetSettings)

	huma.Register(api, huma.Operation{
		OperationID: "admin-update-settings",
		Method:      http.MethodPut,
		Path:        "/api/admin/settings",
		Summary:     "更新站点配置与注册开关",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, UpdateSettings)

	huma.Register(api, huma.Operation{
		OperationID: "admin-list-users",
		Method:      http.MethodGet,
		Path:        "/api/admin/users",
		Summary:     "获取平台用户列表",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, ListUsers)

	huma.Register(api, huma.Operation{
		OperationID: "admin-update-user",
		Method:      http.MethodPatch,
		Path:        "/api/admin/users/{id}",
		Summary:     "更新用户角色或状态",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, UpdateUser)

	// 游戏配置与整包导入导出
	huma.Register(api, huma.Operation{
		OperationID: "admin-list-games",
		Method:      http.MethodGet,
		Path:        "/api/admin/games",
		Summary:     "获取全部游戏（含草稿与隐藏）",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, ListAllGames)

	huma.Register(api, huma.Operation{
		OperationID:   "admin-create-game",
		Method:        http.MethodPost,
		Path:          "/api/admin/games",
		Summary:       "创建新游戏",
		Tags:          []string{"管理后台"},
		Security:      sec,
		DefaultStatus: http.StatusCreated,
	}, CreateGame)

	huma.Register(api, huma.Operation{
		OperationID: "admin-update-game",
		Method:      http.MethodPut,
		Path:        "/api/admin/games/{id}",
		Summary:     "更新游戏元数据、上架状态与开启模块",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, UpdateGame)

	huma.Register(api, huma.Operation{
		OperationID: "admin-delete-game",
		Method:      http.MethodDelete,
		Path:        "/api/admin/games/{id}",
		Summary:     "删除游戏及其全部攻略数据",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, DeleteGame)

	huma.Register(api, huma.Operation{
		OperationID: "admin-export-game-bundle",
		Method:      http.MethodGet,
		Path:        "/api/admin/games/{id}/bundle",
		Summary:     "导出单款游戏完整攻略 JSON 包",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, ExportBundle)

	huma.Register(api, huma.Operation{
		OperationID: "admin-import-game-bundle",
		Method:      http.MethodPost,
		Path:        "/api/admin/games/import-bundle",
		Summary:     "导入或覆盖整款游戏 JSON 攻略包",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, ImportBundle)

	huma.Register(api, huma.Operation{
		OperationID: "admin-sync-built-in-seed",
		Method:      http.MethodPost,
		Path:        "/api/admin/games/{id}/sync-seed",
		Summary:     "按镜像内置种子包手动覆盖同步指定游戏",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, SyncBuiltInSeed)

	// 游戏子资源可视化 CRUD
	huma.Register(api, huma.Operation{
		OperationID:   "admin-create-game-resource",
		Method:        http.MethodPost,
		Path:          "/api/admin/games/{id}/{resource}",
		Summary:       "新增游戏子模块条目",
		Tags:          []string{"管理后台"},
		Security:      sec,
		DefaultStatus: http.StatusCreated,
	}, CreateResource)

	huma.Register(api, huma.Operation{
		OperationID: "admin-update-game-resource",
		Method:      http.MethodPut,
		Path:        "/api/admin/games/{id}/{resource}/{itemId}",
		Summary:     "修改游戏子模块条目",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, UpdateResource)

	huma.Register(api, huma.Operation{
		OperationID: "admin-delete-game-resource",
		Method:      http.MethodDelete,
		Path:        "/api/admin/games/{id}/{resource}/{itemId}",
		Summary:     "删除游戏子模块条目",
		Tags:        []string{"管理后台"},
		Security:    sec,
	}, DeleteResource)
}
