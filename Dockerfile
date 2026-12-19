# 阶段一：构建 React 前端静态产物
FROM node:22-alpine AS frontend-builder

WORKDIR /app/frontend
RUN npm install -g pnpm@11.8.0

COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY frontend/ ./
RUN pnpm build

# 阶段二：嵌入前端产物并编译 Go 单二进制
FROM golang:1.25-alpine AS backend-builder

ARG GOPROXY=https://proxy.golang.org,direct
ARG APK_MIRROR=dl-cdn.alpinelinux.org
ARG APP_VERSION=v1.3.0
ENV GOPROXY=$GOPROXY

WORKDIR /app/backend
RUN if [ "$APK_MIRROR" != "dl-cdn.alpinelinux.org" ]; then \
      sed -i "s/dl-cdn.alpinelinux.org/${APK_MIRROR}/g" /etc/apk/repositories; \
    fi && \
    apk add --no-cache build-base

COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ ./
COPY --from=frontend-builder /app/frontend/dist ./internal/webdist/dist

RUN CGO_ENABLED=1 GOOS=linux go build -trimpath -ldflags="-s -w -X questglass/internal/service.AppVersion=${APP_VERSION}" -o questglass ./cmd

# 阶段三：精简运行镜像
FROM alpine:3.23

LABEL org.opencontainers.image.title="QuestGlass" \
      org.opencontainers.image.description="QuestGlass（琉璃路书）- 多游戏任务路线、全收集与奖杯进度平台" \
      org.opencontainers.image.source="https://github.com/ydfk/quest-glass"

ARG APK_MIRROR=dl-cdn.alpinelinux.org
RUN if [ "$APK_MIRROR" != "dl-cdn.alpinelinux.org" ]; then \
      sed -i "s/dl-cdn.alpinelinux.org/${APK_MIRROR}/g" /etc/apk/repositories; \
    fi && \
    apk --no-cache add ca-certificates tzdata && \
    cp /usr/share/zoneinfo/Asia/Shanghai /etc/localtime && \
    echo "Asia/Shanghai" > /etc/timezone && \
    addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

COPY --from=backend-builder /app/backend/questglass .
COPY --from=backend-builder /app/backend/config ./config

RUN mkdir -p /app/data /app/log && chown -R appuser:appgroup /app

USER appuser
EXPOSE 25610

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:25610/api/public/site-config >/dev/null || exit 1

CMD ["./questglass"]
