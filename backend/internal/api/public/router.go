package public

import (
	"net/http"

	"github.com/danielgtaylor/huma/v2"
)

func RegisterRoutes(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-site-config",
		Method:      http.MethodGet,
		Path:        "/api/public/site-config",
		Summary:     "获取站点公开配置",
		Tags:        []string{"公开"},
	}, GetSiteConfig)

	huma.Register(api, huma.Operation{
		OperationID: "list-public-games",
		Method:      http.MethodGet,
		Path:        "/api/public/games",
		Summary:     "获取游戏列表",
		Tags:        []string{"公开"},
		Errors:      []int{http.StatusInternalServerError},
	}, ListGames)

	huma.Register(api, huma.Operation{
		OperationID: "get-game-bundle",
		Method:      http.MethodGet,
		Path:        "/api/public/games/{slug}/bundle",
		Summary:     "获取单款游戏完整攻略数据包",
		Tags:        []string{"公开"},
		Errors:      []int{http.StatusNotFound, http.StatusInternalServerError},
	}, GetGameBundle)
}
