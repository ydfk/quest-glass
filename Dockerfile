# 阶段一：构建 React 前端静态产物
FROM node:22-alpine AS frontend-builder

WORKDIR /app/frontend
RUN corepack enable

COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY frontend/ ./
RUN pnpm build

# 阶段二：嵌入前端产物并编译 Go 单二进制
FROM golang:1.25-alpine AS backend-builder

ARG GOPROXY=https://goproxy.cn,direct
ARG APK_MIRROR=mirrors.aliyun.com
ENV GOPROXY=$GOPROXY

WORKDIR /app/backend
RUN sed -i "s/dl-cdn.alpinelinux.org/${APK_MIRROR}/g" /etc/apk/repositories && \
    apk add --no-cache build-base

COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ ./
COPY --from=frontend-builder /app/frontend/dist ./internal/webdist/dist

RUN CGO_ENABLED=1 GOOS=linux go build -trimpath -ldflags="-s -w" -o questglass ./cmd

# 阶段三：精简运行镜像
FROM alpine:3.23

ARG APK_MIRROR=mirrors.aliyun.com
RUN sed -i "s/dl-cdn.alpinelinux.org/${APK_MIRROR}/g" /etc/apk/repositories && \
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

CMD ["./questglass"]
