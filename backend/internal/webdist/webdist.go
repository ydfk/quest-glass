package webdist

import (
	"embed"
	"io/fs"
	"mime"
	"net/http"
	"path"
	"strings"

	"github.com/gofiber/fiber/v3"
)

//go:embed all:dist
var embeddedFiles embed.FS

// RegisterSPA 托管内嵌的前端静态产物，并为非 API 路由提供 SPA index.html 回退
func RegisterSPA(app *fiber.App) {
	subFS, err := fs.Sub(embeddedFiles, "dist")
	if err != nil {
		return
	}

	app.Use(func(c fiber.Ctx) error {
		method := c.Method()
		if method != fiber.MethodGet && method != fiber.MethodHead {
			return c.Next()
		}

		reqPath := c.Path()
		if isReservedBackendPath(reqPath) {
			return c.Next()
		}

		cleanPath := strings.TrimPrefix(path.Clean(reqPath), "/")
		if cleanPath == "" || cleanPath == "." {
			return serveEmbeddedFile(c, subFS, "index.html")
		}

		if info, statErr := fs.Stat(subFS, cleanPath); statErr == nil && !info.IsDir() {
			return serveEmbeddedFile(c, subFS, cleanPath)
		}

		// 带扩展名的静态资源不存在时返回 404，其余路径作为前端路由回退到 index.html
		if path.Ext(cleanPath) != "" {
			return c.SendStatus(http.StatusNotFound)
		}
		return serveEmbeddedFile(c, subFS, "index.html")
	})
}

func isReservedBackendPath(reqPath string) bool {
	return reqPath == "/api" ||
		strings.HasPrefix(reqPath, "/api/") ||
		reqPath == "/docs" ||
		strings.HasPrefix(reqPath, "/docs/") ||
		strings.HasPrefix(reqPath, "/openapi")
}

func serveEmbeddedFile(c fiber.Ctx, fileSystem fs.FS, name string) error {
	content, err := fs.ReadFile(fileSystem, name)
	if err != nil {
		return c.Next()
	}
	if ext := path.Ext(name); ext != "" {
		if contentType := mime.TypeByExtension(ext); contentType != "" {
			c.Set(fiber.HeaderContentType, contentType)
		}
	}
	if strings.HasPrefix(name, "assets/") {
		c.Set(fiber.HeaderCacheControl, "public, max-age=31536000, immutable")
	} else {
		c.Set(fiber.HeaderCacheControl, "no-cache")
	}
	return c.Send(content)
}
