<div align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/public/logo.svg">
    <source media="(prefers-color-scheme: light)" srcset="frontend/public/logo.svg">
    <img src="frontend/public/logo.svg" width="88" alt="琉璃路书的玻璃罗盘与折页地图">
  </picture>
  <h1>QuestGlass（琉璃路书）</h1>
</div>

QuestGlass 是一款可自托管的游戏攻略与进度手册。你可以跟着章节推进主线，在离开一个地区前找出漏掉的收集品，二周目再开独立存档。游客可以直接勾选，登录后能跨设备同步手册进度。

[快速部署](#快速部署) · [使用攻略](#使用攻略) · [迁移进度](#迁移进度) · [维护攻略](#维护攻略) · [本地开发](#本地开发)

## 快速部署

准备好 Git、Docker 和 Docker Compose。在一台能使用 `25610` 端口的主机上获取源码。默认使用 SQLite，前端和 API 由同一个容器提供。

```bash
git clone https://github.com/ydfk/quest-glass.git
cd quest-glass
```

### 首次配置

在部署副本的 [docker-compose.yml](docker-compose.yml) 中修改 `services.questglass.environment`。下表中的变量在文件里直接赋值，仅在宿主机设置同名变量不会替换它们。

| 变量 | 启动前要做的事 |
| --- | --- |
| `QUESTGLASS_JWT_SECRET` | 为本站生成独立的随机密钥，替换示例值。 |
| `QUESTGLASS_ADMIN_USERNAME` | 确认初始管理员用户名。 |
| `QUESTGLASS_ADMIN_PASSWORD` | 设置独立的管理员密码。用户名和密码都要填写，否则系统会回退到内置账号。 |
| `QUESTGLASS_TRUSTED_PROXIES` | 直连时设为 `""`。使用反向代理时，仅填写可信代理的 IP 或 CIDR，多个值用逗号分隔。 |

> [!IMPORTANT]
> 不要提交填入真实凭据的部署文件。系统仅在数据库中没有管理员时初始化账号。已有管理员请登录后从「账号与修改密码」修改密码，重启容器不会重置密码。

### 启动与验证

```bash
docker compose up -d --build
```

首次启动会载入两本手册。在部署主机上打开[游戏大厅](http://localhost:25610/)，进入《侠盗猎车手 6》，在「路线与章节」勾选一条任务。刷新页面后，勾选记录应当保留。远程访问时，将 `localhost` 换成部署主机的地址。

| 宿主机路径 | 用途 |
| --- | --- |
| `./data/questglass.sqlite` | 默认数据库，保存站点设置、账号、攻略和云端存档。 |
| `./log/` | 服务日志。 |

升级前请备份数据库。游客进度保存在浏览器的 `localStorage` 中，清理站点数据或更换设备前请先[导出进度](#迁移进度)。

## 使用攻略

在游戏大厅按名称或平台搜索，选择一本手册开始记录。

| 手册 | 游玩时可以做什么 |
| --- | --- |
| **《塞尔达传说：时之笛》** · 海拉鲁旅程手册 | 登记道具与乐曲，查看当前地区能拿到的收集品。解锁时空穿梭后切换少年或成年时期，查看哪些地区值得回访。 |
| **《侠盗猎车手 6》** · 雷奥奈达游玩手册 | 从序幕跟到终章，切换主线、支线、本章收集和易错过节点，核对限时彩蛋、55 项奖杯与 100% 完成度目标。 |

- **防剧透模式默认开启**，会隐藏尚未到达的章节。GTA 6 切换章节后回到主线第一页，列表底部显示当前页、总页数和任务范围。
- 在 GTA 6 任务卡上**直接勾选关联条目**。金色标记表示关联奖杯，红色标记表示影响结局。全部核对后，完成任务时会跳过重复确认。
- 到达 GTA 6 第 1 章后，试着在「收集进度 → 收集点位」**搜索「荣光余烬」**。输入英文名 `Ashes of Glory` 也能找到它，还可以按地区、类别缩小范围。
- 对照游戏内统计，在「收集进度 → **100% 手动计数**」搜索目标，分别查看达成 100% 所需数量和全收集上限。标有「勾选点位自动计数」的项目会随点位进度更新。

手册会随游戏切换主题。Firefox、Safari 或系统开启「减少动态效果」时，界面会[自动关闭液态玻璃折射](frontend/src/components/glass/glass-context.tsx)。

## 迁移进度

登录后可以按周目或平台建立多个云端存档槽。检测到游客进度时，按你想保留的内容选择迁移方式。

| 需求 | 操作与结果 |
| --- | --- |
| 把游客记录补到当前周目 | 选择「合并到当前云端激活存档」。两边勾选过的条目都会保留，手动计数取较大值，笔记沿用云端版本。 |
| 把游客记录单独保存 | 选择「另存为独立的新云端存档槽」，将游客进度和笔记一起迁入。 |
| 备份当前进度 | 在对应游戏的「技巧与设置」点击「导出进度 JSON」。游客也可导出。 |
| 恢复备份或迁移旧版手册 | 先选对游戏和存档槽，点击「导入 / 迁移旧版 JSON」。**确认后会覆盖当前存档的进度和笔记**，建议先导出备份。 |

支持 QuestGlass 进度备份、时之笛单机手册的 `ocarina_progress.json`（v1 至 v5）和 GTA 6 单机手册的 `gta6_progress.json`（v1）。

## 维护攻略

管理员从「管理后台 → 游戏与攻略管理」维护游戏的上架状态、主题和功能模块。玩家导出的 JSON 保存个人进度，后台导出的 `GameBundle` 保存攻略内容，两种文件各有导入入口。

| 维护任务 | 操作 |
| --- | --- |
| 修改单条攻略 | 打开「内容编辑器」，编辑章节、地区、任务、道具条件、收集分类与点位、奖杯、彩蛋或技巧资料。 |
| 批量更新现有游戏 | 先「导出」保留原包。修改副本后点「上传 JSON」，文件中的 `game.slug` 必须与目标游戏一致。尽量保留已有条目的 `key`，以便存档继续匹配。 |
| 新增游戏 | 参考[内置攻略包](backend/internal/seed/data/)，为游戏设置独立的 `game.slug`，通过「导入攻略 JSON 包」上传文件或粘贴内容。 |

> [!WARNING]
> 镜像升级或重启只会补入数据库里缺少的游戏。若要采用新版内置攻略，先导出当前攻略，再点「同步内置包」或「恢复内置包」。这会覆盖后台修改，保留游戏 ID 和玩家云端存档。相关行为由[升级测试](backend/internal/api/seed_upgrade_test.go)覆盖。

### 站点与账号

- 首次安装默认**开放注册**。管理员可在「站点设置」调整注册开关、站点名称、公告与备案信息，在「用户权限」管理账号角色和状态。
- 要启用**章节笔记**，请在「站点设置」开启「允许玩家手动输入自定义内容」。此项默认关闭，开启后也允许登录玩家自定义昵称和存档槽名称。
- **人机验证**默认使用内置图形验证码，也可切换到 Cloudflare Turnstile。关闭验证码后仍保留 IP 限流和登录锁定。

[账号防护规则](backend/internal/service/auth_security.go)按 IP 限制注册（10 分钟 5 次、24 小时 15 次）、登录（5 分钟 15 次）和修改密码（10 分钟 10 次）。默认验证模式下，15 分钟内同一账号或 IP 登录失败 3 次触发人机验证，同一账号失败 5 次后锁定 15 分钟。

## 本地开发

前端使用 React 19、TypeScript、Vite 8 和 Tailwind CSS 4，后端使用 Go、Fiber、Huma 和 GORM。开发工具版本见 [frontend/mise.toml](frontend/mise.toml) 和 [backend/go.mod](backend/go.mod)。

准备 Go 1.25、Node.js 26.3.1 和 pnpm 11.8.0。默认 SQLite 驱动需要 CGO，Windows 下请确保 `gcc.exe` 在 `PATH` 中。Docker 构建和发布工作流使用 Node.js 22。

### 配置与联调

从仓库根目录开始。将 [config.local.yaml.example](backend/config/config.local.yaml.example) 复制为 `backend/config/config.local.yaml`，设置 `jwt.secret`、`admin.username` 和 `admin.password`。数据库路径相对于后端工作目录，默认与 Compose 的数据目录分开。

第一个终端启动 API。

```bash
cd backend
go run ./cmd
```

第二个终端安装依赖并启动前端。

```bash
cd frontend
pnpm install
pnpm dev
```

打开 Vite 输出的地址，默认是 [localhost:5173](http://localhost:5173/)。[Vite 配置](frontend/vite.config.ts)将 `/api`、`/docs` 和 `/openapi` 代理到后端。也可以直接访问后端的 [OpenAPI 接口文档](http://localhost:25610/docs)。

### 后端配置

[配置加载器](backend/pkg/config/config.go)从工作目录读取 `config/config.yaml`，按基础配置的 `app.env` 依次合并 `config.<env>.yaml`、`config.local.yaml`、`config.<env>.local.yaml`。最后应用非空环境变量。

| YAML 配置 | 对应环境变量 | 用途 |
| --- | --- | --- |
| `app.port`、`app.env` | `QUESTGLASS_PORT`、`QUESTGLASS_ENV` | 监听端口与运行环境。 |
| `app.serve_static` | — | 默认启用 Go 内嵌前端。 |
| `app.trusted_proxies` | `QUESTGLASS_TRUSTED_PROXIES` | 仅信任指定代理传入的客户端地址。 |
| `jwt.secret` | `QUESTGLASS_JWT_SECRET` | JWT 签名密钥。 |
| `database.driver`、`database.path` | `QUESTGLASS_DB_DRIVER`、`QUESTGLASS_DB_PATH` | 默认使用 `sqlite` 和 `data/questglass.sqlite`。 |
| `database.dsn` | `QUESTGLASS_DB_DSN` | 切换到 `postgres` 或 `mysql` 时填写连接字符串。 |
| `admin.username`、`admin.password` | `QUESTGLASS_ADMIN_USERNAME`、`QUESTGLASS_ADMIN_PASSWORD` | 初始化管理员凭据。 |
| `site.allow_registration` | — | 初始化注册开关，之后通过后台调整。 |

### 测试与构建

安装前端依赖后，在仓库根目录运行与[发布工作流](.github/workflows/docker-publish.yml)相同的检查命令。

```bash
pnpm --dir frontend lint
pnpm --dir frontend test:run
pnpm --dir frontend build
go -C backend vet ./...
go -C backend test ./...
```

Windows 下可运行 [PowerShell 打包脚本](scripts/build-all.ps1)。脚本会清空并重新填充 `backend/internal/webdist/dist/`，然后在仓库根目录生成 `questglass.exe`。从 `backend/` 目录启动该程序，确保它能读到 `config/config.yaml`。

```powershell
.\scripts\build-all.ps1
```

## 镜像发布

[Dockerfile](Dockerfile) 分阶段构建前端与 Go 服务。构建时可通过 `GOPROXY` 和 `APK_MIRROR` 指定依赖源。

[GitHub Actions](.github/workflows/docker-publish.yml) 支持手动触发，也会在推送 `v*` 标签时运行。发布到 Docker Hub 需要配置仓库 Secrets `DOCKERHUB_USERNAME` 和 `DOCKERHUB_TOKEN`。校验通过后将 `linux/amd64` 镜像推送到该账号的 `quest-glass` 仓库。以稳定标签 `v1.3.0` 为例，镜像标签为 `v1.3.0`、`1.3.0`、`1.3` 和 `latest`。

## 许可证

后端目录包含 [MIT 许可证](backend/LICENSE)。
