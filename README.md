# Command Hub · 命令管理中心

基于 Electron 的离线命令管理桌面客户端，用于整理常用命令、分类与参数说明，支持搜索与一键复制。数据保存在本地 JSON 文件，无需联网、无需后端。

## 功能特性

- **分类管理**：多级分类树（新建、子分类、重命名、删除），同级上移 / 下移排序；删除分类时其下命令自动迁移到「未分类」，不会误删数据
- **命令录入与编辑**：名称、所属分类、多行命令内容、多行用途说明、多标签、置顶 / 收藏；命令与说明在查看页面完整保留换行
- **参数选项**：按 man 手册双列清单维护选项名与说明，仅作说明用途，不改动命令正文
- **检索与复制**：全文实时搜索（名称、命令、说明、标签、分类名、参数名与说明，支持多关键词空格组合）、标签筛选、按置顶 / 使用频次 / 更新时间 / 名称排序；一键复制或双击卡片直接复制，自动统计使用次数
- **外观**：深浅主题切换，标题栏提供 5 种背景色快捷预设（默认背景、深海蓝、松墨绿、暮夜紫、暖沙米），深浅主题各有一套配色
- **备份迁移**：JSON 导出与合并导入（按 ID 合并，冲突以导入文件为准）
- **独立 exe**：可打包为单文件便携版，双击即开

## 快速开始

需要 Node.js 18+（打包需要联网下载 Electron 二进制）。

```bash
npm install
npm start          # 正式运行
npm run dev        # 开发模式：改 renderer/* 自动刷新，改主进程文件自动重启
npm run verify     # 自动化功能自检（32 项）
npm run build      # 构建 Windows 单文件便携版 exe -> dist/CommandHub-1.0.0-portable.exe
```

`scripts/start.js` 会自动清理宿主环境可能注入的 `ELECTRON_RUN_AS_NODE` 等变量，因此直接运行 `npm start` 即可，无需手动设置环境变量。

## 下载与校验

从 [v1.0.0 Release](https://github.com/sodinger/command-hub-desktop/releases/tag/v1.0.0) 下载：

| 文件 | 说明 | SHA256 |
|---|---|---|
| `CommandHub-1.0.0-portable.exe` | Windows x64 单文件便携版（内置 `data/command-hub-data.json` 初始命令库） | `38ECC93662436D351199F853AF8080799329D63A799E450E1DEF2E308D69451C` |
| `command-hub-data.json` | 初始命令库（10 分类 / 39 命令，可单独导入） | `52E3AA152230EA9BEEEEDE735715987DB656301E1086C34C22D03804431B999D` |

> 其余 12 套专题命令导入库（npm / Git / Docker / K8s / Windows / WSL / Maven / 网络诊断 / Redis / ZooKeeper / Kafka / Linux Shell）均位于仓库 `data/` 目录，详见下方 [命令库与分类总览](#命令库与分类总览)。

下载后可用 PowerShell 校验（把路径换成实际文件位置）：

```powershell
(Get-FileHash -Algorithm SHA256 -Path ".\CommandHub-1.0.0-portable.exe").Hash
```

**首次运行提示「Windows 已保护你的电脑 / Microsoft Defender SmartScreen 阻止了无法识别的应用」怎么办？**
这是因为便携版 exe 未购买代码签名证书、尚无可信信誉，并非病毒。核对上方 SHA256 一致后，点击 **「更多信息」→「仍要运行」** 即可；若已点过「不运行」，可在「Windows 安全中心 → 应用和浏览器控制 → SmartScreen 筛选器 → 查看历史记录」中取消阻止。

## 快捷键

| 快捷键 | 功能 |
|---|---|
| `Ctrl + K` | 聚焦搜索框 |
| `Ctrl + N` | 录入新命令 |
| `Ctrl + Shift + N` | 新建分类 |
| `Ctrl + E` | 导出命令库 |
| `Ctrl + I` | 导入命令库 |
| `Esc` | 取消编辑 / 关闭弹窗 |

## 数据存储

命令与分类保存在：

```
%APPDATA%\command-hub-desktop\command-hub-data.json
```

源码运行与打包后的便携版 exe 共用同一份数据文件，来回切换不会丢数据。换机或备份时拷贝该文件，或用界面内的导出 / 导入功能即可。

`data/command-hub-data.json` 是随源码与便携版一起发布的**初始命令库**（含分类、命令与参数示例）。首次启动、本地数据文件不存在或损坏时，应用会将它复制到上述用户数据目录作为初始数据；已存在的数据不会被覆盖。发布新版本时如需更新默认命令库，直接更新该 JSON（保持 `categories` / `commands` 两个数组结构）并重新打包即可。

所有随项目发布的数据文件统一放在 `data/` 目录（初始命令库 + 12 套专题导入库），代码与生成脚本均已指向该目录。

## 导入说明

应用底部固定栏提供「导入说明」入口，导入确认弹窗中也可随时查看。要点如下：

1. **导入前先备份**：点击标题栏「导出」（`Ctrl+E`）保存当前命令库，避免误操作覆盖。
2. **选择文件**：点击标题栏「导入」（`Ctrl+I`），选择由本应用导出的 `.json` 备份文件；文件需包含 `categories` 与 `commands` 两个数组字段。
3. **确认合并**：核对弹窗中的分类数与命令数后点击「合并导入」。
4. **合并规则**：按分类 / 命令的 `id` 合并——ID 相同则以导入文件为准覆盖，ID 不同则追加保留，**不会清空现有数据**；若备份中含 `settings`（主题、背景色）会一并应用。

最小 JSON 示例（只需 `categories` 与 `commands` 两个数组，其余字段可省略；应用内「导入说明」弹窗也提供可一键复制的完整示例）：

```json
{
  "version": 1,
  "settings": { "theme": "dark", "bg": "default" },
  "categories": [
    { "id": "cat_custom", "name": "我的命令", "parentId": null, "order": 0, "color": "#5b8cff" }
  ],
  "commands": [
    {
      "id": "cmd_custom_1",
      "name": "查看端口占用",
      "command": "lsof -i :8080",
      "description": "列出占用 8080 端口的进程",
      "categoryId": "cat_custom",
      "tags": ["端口", "排查"],
      "params": [{ "name": "-i", "desc": "指定要查询的端口号" }],
      "pinned": false,
      "favorite": true,
      "useCount": 0
    }
  ]
}
```

## 命令库与分类总览

所有随项目发布的数据文件都在 `data/` 目录，共 **13 个 JSON、143 个分类、1413 条命令、360 条 man 风格参数说明**。其中 `command-hub-data.json` 为首次启动自动加载的初始命令库，其余 12 套为按需合并导入的专题库。

| 数据文件（`data/`） | 专题 | 分类数 | 命令数 | 带参数说明 | 生成脚本 |
|---|---|---:|---:|---:|---|
| `command-hub-data.json` | 初始命令库 | 10 | 39 | 2 | — |
| `npm-commands-import.json` | npm | 9（1 父 + 8 子） | 65 | 38 | `scripts/gen-npm-import.js` |
| `git-commands-import.json` | Git | 11（1 父 + 10 子） | 91 | 38 | `scripts/gen-git-import.js` |
| `docker-commands-import.json` | Docker | 11（1 父 + 10 子） | 105 | 49 | `scripts/gen-docker-import.js` |
| `k8s-commands-import.json` | Kubernetes | 11（1 父 + 10 子） | 121 | 39 | `scripts/gen-k8s-import.js` |
| `win-commands-import.json` | Windows | 11（1 父 + 10 子） | 138 | 44 | `scripts/gen-win-import.js` |
| `wsl-commands-import.json` | Windows WSL | 11（1 父 + 10 子） | 91 | 21 | `scripts/gen-wsl-import.js` |
| `maven-commands-import.json` | Maven | 11（1 父 + 10 子） | 91 | 40 | `scripts/gen-maven-import.js` |
| `network-commands-import.json` | 网络诊断 | 12（1 父 + 11 子） | 150 | 23 | `scripts/gen-network-import.js` |
| `redis-commands-import.json` | Redis | 12（1 父 + 11 子） | 161 | 15 | `scripts/gen-redis-import.js` |
| `zookeeper-commands-import.json` | ZooKeeper | 11（1 父 + 10 子） | 94 | 12 | `scripts/gen-zookeeper-import.js` |
| `kafka-commands-import.json` | Kafka | 11（1 父 + 10 子） | 84 | 17 | `scripts/gen-kafka-import.js` |
| `linux-commands-import.json` | Linux Shell | 12（1 父 + 11 子） | 183 | 22 | `scripts/gen-linux-import.js` |

### 初始命令库（10 分类 / 39 命令）

Git 版本控制(17)、Linux / Shell(4)、K8s(5)、npm(5)、Docker 容器(2)、数据库(2)、开发构建(2)、网络诊断(2)、Windows(0)、未分类(0)。

### 专题导入库分类明细

#### npm 常用命令（9 分类 / 65 命令）
安装与依赖(11)、脚本与运行(12)、查询与信息(10)、发布与包管理(11)、配置与镜像(8)、缓存与清理(5)、审计与安全(3)、工作区与 Monorepo(5)。

#### Git 常用命令（11 分类 / 91 命令）
初始化与状态(6)、暂存与提交(11)、日志与差异对比(12)、分支与合并(13)、远程与同步(13)、撤销与回退(6)、储藏与补丁(10)、标签与版本(5)、配置与凭证(8)、排查与高级(7)。

#### Docker 常用命令（11 分类 / 105 命令）
容器生命周期(19)、进入容器与文件传输(7)、镜像与构建(14)、仓库与登录(7)、网络管理(8)、数据卷与存储(8)、Docker Compose(13)、日志与监控排查(11)、系统信息与清理(8)、Swarm 集群与运维(10)。

#### Kubernetes 常用命令（11 分类 / 121 命令）
查询与资源查看(17)、创建更新与删除(18)、Pod 调试与日志(15)、工作负载与发布(13)、配置与密钥(9)、命名空间与上下文(10)、服务与网络(8)、存储与卷(5)、集群与节点运维(8)、Helm 与集群引导(18)。覆盖 `kubectl` / Helm / kubeadm / minikube。

#### Windows 常用命令（11 分类 / 138 命令）
文件与目录操作(21)、进程与服务管理(16)、网络与端口排查(17)、系统信息与环境变量(13)、磁盘与存储(8)、用户权限与账户(9)、PowerShell 常用操作(15)、软件与开发工具(11)、故障排查与维护(14)、实用技巧与脚本(14)。覆盖 CMD / PowerShell / winget / choco / msiexec。

#### Windows WSL 常用命令（11 分类 / 91 命令）
安装与发行版管理(13)、启动进入与执行(11)、文件系统与 Windows 互访(9)、网络与端口访问(9)、配置与资源限制(7)、Linux 包管理与环境(10)、维护备份与迁移(8)、systemd 与服务管理(6)、开发工具与集成(9)、故障排查与重置(9)。

#### Maven 常用命令（11 分类 / 91 命令）
构建生命周期(13)、依赖管理与排查(11)、多模块与构建参数(13)、测试与覆盖率(9)、Spring Boot 与运行(8)、仓库与 Setting 配置(8)、POM 解析与插件帮助(6)、代码质量与文档(6)、版本与发布管理(7)、调试与网络排查(10)。

#### 网络诊断常用命令（12 分类 / 150 命令）
连通性与延迟探测(13)、IP 与网卡配置(14)、DNS 与域名解析(16)、端口与连接排查(17)、路由与链路追踪(14)、抓包与协议分析(13)、HTTP 与接口调试(14)、带宽与质量测试(10)、无线、代理与网络重置(14)、防火墙与安全策略(12)、网络统计与故障排查(13)。同时覆盖 Windows 与 Linux。

#### Redis 常用命令（12 分类 / 161 命令）
连接与客户端管理(13)、Key 操作与过期(17)、String 与原子计数(18)、Hash 哈希(13)、List 列表(15)、Set 集合(11)、ZSet 有序集合(14)、事务、Lua 与发布订阅(11)、持久化与备份(10)、主从、集群与哨兵(16)、监控、性能与运维排查(23)。

#### ZooKeeper 常用命令（11 分类 / 94 命令）
服务端启动与运维(13)、客户端连接与会话(11)、znode 查询与监听(9)、znode 创建与修改(11)、ACL 权限与安全(7)、配额与子节点限制(5)、四字命令与监控(16)、集群与选举运维(7)、事务日志与快照维护(7)、故障排查与自动化(8)。

#### Kafka 常用命令（11 分类 / 84 命令）
服务端启动与配置(9)、Topic 管理(9)、生产与消费调试(10)、Consumer Group 管理(11)、分区、副本与负载均衡(8)、动态配置与限流(6)、ACL 权限与安全(8)、性能压测(4)、集群、元数据与 Broker 排查(9)、运维故障排查与清理(10)。

#### Linux Shell 常用命令（12 分类 / 183 命令）
文件与目录操作(24)、文件内容查看与文本处理(28)、权限、用户与归属(14)、进程与作业管理(17)、系统信息与性能监控(18)、磁盘、分区与挂载(13)、压缩归档与文件传输(12)、网络与远程连接(14)、Shell 环境、变量与帮助(13)、Shell 脚本编程与流程控制(13)、定时任务、服务与软件包(17)。覆盖 `ls/find/grep/sed/awk/tar/rsync/ssh/systemctl/crontab` 等核心命令与 Shell 脚本模板，危险操作均标注风险。

### 专题库导入方式

- **界面导入**：按 `Ctrl+I` 选择 `data/` 下任意 `*-commands-import.json`，核对分类与命令数后点「合并导入」。
- **脚本生成 / 导入**：`node scripts/gen-<专题>-import.js` 重新生成对应 JSON；加 `--apply` 直接按 ID 合并进本地用户数据（自动先备份为 `.bak-<时间戳>`）。
- **零冲突设计**：每个专题库都有独立的分类 ID 前缀与命令 ID 前缀，彼此及与初始库均不冲突，可按任意顺序依次导入；`params` 仅作选项说明、不插入命令正文，危险操作在用途说明中单独标注。

### ID 前缀对照表

| 数据文件（`data/`） | 分类 ID 前缀 | 命令 ID 前缀 |
|---|---|---|
| `command-hub-data.json` | `cat_*`（无固定专题前缀） | `cmd_*`（无固定专题前缀） |
| `npm-commands-import.json` | `cat_npm_*` | `cmd_npm_*` |
| `git-commands-import.json` | `cat_git_hub_*` | `cmd_git_hub_*` |
| `docker-commands-import.json` | `cat_docker_hub_*` | `cmd_docker_hub_*` |
| `k8s-commands-import.json` | `cat_k8s_hub_*` | `cmd_k8s_hub_*` |
| `win-commands-import.json` | `cat_win_hub_*` | `cmd_win_hub_*` |
| `wsl-commands-import.json` | `cat_wsl_hub_*` | `cmd_wsl_hub_*` |
| `maven-commands-import.json` | `cat_mvn_hub_*` | `cmd_mvn_hub_*` |
| `network-commands-import.json` | `cat_net_hub_*` | `cmd_net_hub_*` |
| `redis-commands-import.json` | `cat_redis_hub_*` | `cmd_redis_hub_*` |
| `zookeeper-commands-import.json` | `cat_zk_hub_*` | `cmd_zk_hub_*` |
| `kafka-commands-import.json` | `cat_kafka_hub_*` | `cmd_kafka_hub_*` |
| `linux-commands-import.json` | `cat_linux_hub_*` | `cmd_linux_hub_*` |

导入时按 ID 合并：同 ID 覆盖、新 ID 追加，因此不同前缀的专题库不会互相覆盖；如需重新生成某一专题库，运行对应脚本后再次导入即可更新该专题的命令。

## 项目结构

```
main.js            窗口与菜单、开发模式文件监听
preload.js         安全 IPC 桥接
ipc.js             数据读写与导入导出（原子写入）
seed.js            代码内置兜底示例数据（初始 JSON 不可用时使用）
data/              全部发布数据文件（初始命令库 + 12 套专题导入库）
  command-hub-data.json        随应用打包的初始命令库（首次启动复制到用户数据目录）
  *-commands-import.json       12 套专题命令库，可按需合并导入
renderer/          界面（index.html / style.css / app.js，纯原生 JS 无构建步骤）
scripts/start.js   跨平台启动器（含 dev / verify 模式）
scripts/verify.js  Electron 自动化功能自检
scripts/build.js   electron-builder 打包入口
scripts/gen-*-import.js  各专题命令库生成 / 导入脚本
assets/icon.png    应用图标
```

## 修改功能

开发时运行 `npm run dev`，保存即生效；改完执行 `npm run verify` 回归自检，确认无误后执行 `npm run build` 重新生成 exe。

`ipc.js` 直接读写整份 JSON，不校验字段结构，因此给命令新增字段无需改动主进程与数据层，只需在 `renderer/app.js` 的 `renderDetail()` / `collectDraft()` 与列表渲染中处理即可。

## 作者与联系

- 作者：Sodinger
- 邮箱：396732521@qq.com
- GitHub：https://github.com/sodinger/command-hub-desktop
- 更新日志：[CHANGELOG.md](./CHANGELOG.md)

## 许可

[MIT](./LICENSE)
