# QuestGlass（琉璃路书）

面向多款游戏的主支线任务路线、全收集点位、白金奖杯、彩蛋事件与个人旅程进度记录在线平台。

## 项目简介

QuestGlass（琉璃路书）将原本分散的纯前端单机 HTML 游戏攻略升级为完整的多游戏全栈网站：

- **免登录即开即用**：游客可直接浏览所有已上架游戏、搜索任务、在浏览器本地临时勾选进度并导入/导出备份 JSON。
- **登录后云端同步**：支持账号注册登录，解锁跨设备进度同步、多周目独立存档槽、章节个人笔记及「本地游客进度一键合并上云」。
- **多游戏模块化扩展**：管理员可在后台直接配置游戏上架状态、专属主题配色、开启的功能模块，既支持网页端可视化逐条增删改，也支持整包 JSON 导入导出。
- **首发内置两款游戏攻略**：开箱自带《塞尔达传说：时之笛（Switch 2 重制版）》与《GTA 6（雷奥奈达游玩手册）》，并原生兼容导入旧版单机手册导出的 `ocarina_progress.json` 与 `gta6_progress.json`。

## 功能特性

- **动静分层液态玻璃界面**：导航栏、游戏切换器与状态胶囊采用 `liquid-glass-react` 光学折射效果；长列表与阅读卡片采用高性能轻量毛玻璃，并随所选游戏自动切换专属极光氛围色。
- **多引擎攻略支持**：
  - **条件规则联动引擎**（适用于《塞尔达：时之笛》）：支持少年/成年双时期切换、前置道具与乐曲条件实时推导、防剧透渐进阶段展示与区域可收集计数。
  - **章节与防漏确认引擎**（适用于《GTA 6》）：支持序幕至终章分级路线、转场前手动存档提示、易错过任务勾选前防漏核对、100% 完成度双阈值计数器、隐藏奖杯防剧透开关与彩蛋追踪。
- **完整权限与管理后台**：
  - 区分普通玩家（`user`）与管理员（`admin`）。
  - 管理员后台支持：公开注册开关、站点公告配置、用户角色与状态管理、游戏上下架、9 大子模块可视化编辑器、GameBundle JSON 导入导出。

## 技术栈

- **前端**：React 19、Vite 8、TypeScript、Tailwind CSS v4、shadcn/ui（Radix UI）、`liquid-glass-react`、Zustand v5、Alova v3、React Router v7
- **后端**：Go 1.25、Fiber v3、Huma v2（Code-First OpenAPI 3.1，内置 `/docs` 文档）、GORM、JWT Bearer、Viper、Zap
- **数据库**：默认 SQLite 开箱即用，通过配置支持切换 PostgreSQL / MySQL
- **静态资源托管**：生产模式通过 Go `embed.FS` 将前端产物内嵌为单二进制运行

## 快速开始

### 方式一：本地开发联调

前置要求：Go 1.25+（Windows 下需启用 CGO 且系统 `PATH` 包含 `gcc`）、Node.js 22+ 与 pnpm。

1. 启动后端 API 服务（默认监听 `25610` 端口）：

```bash
cd backend
go run ./cmd
```

2. 新开终端安装前端依赖并启动 Vite 开发服务器（已配置 `/api` 代理到 `127.0.0.1:25610`）：

```bash
cd frontend
pnpm install
pnpm dev
```

3. 打开浏览器访问前端开发地址（默认 `http://localhost:5173`），后端 OpenAPI 3.1 接口文档位于 `http://localhost:25610/docs`。

### 方式二：单二进制一键打包（Windows PowerShell）

```powershell
.\scripts\build-all.ps1
```

打包完成后直接运行生成的 `questglass.exe`（需确保同级或工作目录下有 `backend\config\config.yaml`，或在 `backend/` 目录下运行）。

## 配置说明

配置文件位于 `backend/config/config.yaml`，支持通过 `config.local.yaml` 或环境变量覆盖。本地私有配置可复制 `backend/config/config.local.yaml.example` 为 `backend/config/config.local.yaml` 后修改。

| 配置项 / 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `app.port` / `QUESTGLASS_PORT` | `25610` | HTTP 服务监听端口 |
| `app.env` / `QUESTGLASS_ENV` | `development` | 运行环境（`development` / `production`） |
| `app.serve_static` | `true` | 是否由后端直接托管内嵌的前端静态资源 |
| `app.trusted_proxies` / `QUESTGLASS_TRUSTED_PROXIES` | 空 | 受信任反向代理 IP/CIDR（如 `127.0.0.1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16`） |
| `jwt.secret` / `QUESTGLASS_JWT_SECRET` | 示例值 | JWT 签名密钥，生产环境务必更换为随机强密钥 |
| `database.driver` / `QUESTGLASS_DB_DRIVER` | `sqlite` | 数据库驱动（`sqlite` / `postgres` / `mysql`） |
| `database.path` / `QUESTGLASS_DB_PATH` | `data/questglass.sqlite` | SQLite 数据库文件路径 |
| `database.dsn` / `QUESTGLASS_DB_DSN` | 空 | PostgreSQL 或 MySQL 连接字符串 |
| `admin.username` / `QUESTGLASS_ADMIN_USERNAME` | 空 | 首次启动初始管理员用户名（留空则默认 `admin`） |
| `admin.password` / `QUESTGLASS_ADMIN_PASSWORD` | 空 | 首次启动初始管理员密码（留空则默认内置初始密码） |
| `site.allow_registration` | `true` | 是否默认允许公开注册（后续可在后台动态切换） |

> [!IMPORTANT]
> 若配置文件与环境变量均未指定管理员凭证且数据库中尚无管理员账号，系统首次启动时会自动创建默认管理员账号 `admin`（默认初始密码 `Admin@123456`）。**公网部署时请务必通过环境变量提前指定强密码，或在首次登录后点击右上角「账号与修改密码」立即更换密码。**

### 防暴力破解与恶意注册说明

系统内置以下多层账号安全防护，默认即启用：

- **分级 IP 滑动窗口限流**：注册接口单 IP 10 分钟最多 5 次 / 24 小时最多 15 次；登录接口单 IP 5 分钟最多 15 次；修改密码 10 分钟最多 10 次。若部署在 Nginx / Caddy / Cloudflare 后方，请通过 `QUESTGLASS_TRUSTED_PROXIES` 配置反代网段以正确识别真实来源 IP。
- **渐进式人机校验与失败锁定**：连续登录失败 3 次起自动要求完成人机验证；连续输错 5 次后临时锁定该账号 15 分钟。
- **内置图形验证码 + Cloudflare Turnstile 后台切换**：默认开启零外部依赖的 4 位 SVG 图形验证码；可在 **管理后台 → 全局设置 → 安全防护与人机验证** 中切换为 `Cloudflare Turnstile`（填写 `Site Key` 与 `Secret Key`）或关闭验证码（仅保留限流与锁定），也可一键关闭公开注册。

## 部署方式

### Docker Compose 一键部署

1. 在运行前编辑 `docker-compose.yml` 中的敏感环境变量占位符：

```env
QUESTGLASS_JWT_SECRET=replace-with-your-jwt-secret
QUESTGLASS_ADMIN_PASSWORD=replace-with-strong-password
```

2. 构建并启动容器（国内网络环境下如需加速，构建时可附加 `--build-arg GOPROXY=https://goproxy.cn,direct --build-arg APK_MIRROR=mirrors.aliyun.com`）：

```bash
docker compose up -d --build
```

3. 访问 `http://127.0.0.1:25610` 即可使用，数据与日志持久化在当前目录 `./data` 和 `./log`。

### GitHub Actions 打 Tag 自动发布到 Docker Hub

仓库已包含 [.github/workflows/docker-publish.yml](.github/workflows/docker-publish.yml)，推送 `v*` 标签后会自动执行前后端测试门禁并构建推送 `linux/amd64` 镜像到 `<DOCKERHUB_USERNAME>/quest-glass`：

1. 在 GitHub 仓库进入 **Settings → Secrets and variables → Actions → Repository secrets**，新增两个密钥：
   - `DOCKERHUB_USERNAME`：你的 Docker Hub 用户名（例如 `ydfk`）
   - `DOCKERHUB_TOKEN`：在 Docker Hub **Account Settings → Personal access tokens** 创建的具备 Read & Write 权限的 Access Token
2. 在本地打版本标签并推送：

```bash
git tag v1.0.0
git push origin v1.0.0
```

流水线通过后会自动推送 `v1.0.0`、`1.0.0`、`1.0` 与 `latest` 标签镜像到 Docker Hub。

## 使用说明

### 导入旧版进度文件

进入对应游戏的工作台后，切换到 **「技巧与设置」** 标签页，点击 **「导入 / 迁移旧版 JSON」**：

- 《塞尔达传说：时之笛》支持直接选择原单机版导出的 `ocarina_progress.json`（v1 至 v5）。
- 《GTA 6》支持直接选择原单机版导出的 `gta6_progress.json`。

### 在线整理或新增游戏

1. 使用管理员账号登录，点击顶栏 **「管理后台」**。
2. 在 **「游戏与攻略管理」** 中点击某款游戏的 **「内容编辑器」**，即可按模块（章节、地区、任务、收集分类/计数、收集点位、奖杯、彩蛋、道具条件、技巧资料）逐条新增、补全或修改。
3. 如需批量迁移或备份，可使用后台的 **「导入攻略 JSON 包」** 与导出按钮。

## 开发说明

### 常用测试与校验命令

```bash
# 后端测试与静态检查
cd backend
go test ./...
go vet ./...

# 前端代码检查、单元测试与生产构建
cd frontend
pnpm lint
pnpm test:run
pnpm build
```

### 目录结构

```text
game-guide/
├── backend/                  # Go Fiber + Huma v2 + GORM 后端服务
│   ├── cmd/                  # 启动入口与路由装配
│   ├── config/               # 分层 YAML 配置
│   ├── internal/api/         # auth / public / progress / admin 接口层
│   ├── internal/model/       # 数据表模型
│   ├── internal/seed/        # 内嵌游戏种子包（zelda-oot / gta6）
│   ├── internal/service/     # 业务逻辑与事务导入导出
│   └── internal/webdist/     # Go embed 前端构建产物挂载点
├── frontend/                 # React 19 + Vite 8 + Tailwind v4 + LiquidGlass 前端
├── scripts/                  # 种子提取与一键打包脚本
├── Dockerfile                # 多阶段单镜像构建文件
└── docker-compose.yml        # 容器化部署编排
```

## 常见问题

1. **Windows 本地编译后端报 CGO / `gcc` 错误**：GORM 官方 SQLite 驱动需要 CGO，请确认本机已安装 MinGW-w64 且 `gcc.exe` 位于系统 `PATH` 中，或直接使用 `docker compose` 构建运行。
2. **在 Firefox 或 Safari 下看不到边缘折射波纹**：`liquid-glass-react` 的 SVG 位移滤镜主要在 Chromium 内核桌面浏览器呈现最佳折射效果，在 Firefox、Safari 或系统开启减少动画模式下会自动降级为高透毛玻璃样式以保证可用性与性能。

## License

MIT
