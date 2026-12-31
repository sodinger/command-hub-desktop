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
| `CommandHub-1.0.0-portable.exe` | Windows x64 单文件便携版（内置初始命令库） | `19C9B39F558917EABB77F4BCCF8AC00C5065F27BD6A7399E910638739340DDF3` |
| `command-hub-data.json` | 初始命令库（10 分类 / 39 命令，可单独导入） | `52E3AA152230EA9BEEEEDE735715987DB656301E1086C34C22D03804431B999D` |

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

项目根目录的 `command-hub-data.json` 是随源码与便携版一起发布的**初始命令库**（含分类、命令与参数示例）。首次启动、本地数据文件不存在或损坏时，应用会将它复制到上述用户数据目录作为初始数据；已存在的数据不会被覆盖。发布新版本时如需更新默认命令库，直接更新该 JSON（保持 `categories` / `commands` 两个数组结构）并重新打包即可。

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

## 项目结构

```
main.js            窗口与菜单、开发模式文件监听
preload.js         安全 IPC 桥接
ipc.js             数据读写与导入导出（原子写入）
command-hub-data.json  随应用发布的初始命令库（首次启动复制到用户数据目录）
seed.js            代码内置兜底示例数据（初始 JSON 不可用时使用）
renderer/          界面（index.html / style.css / app.js，纯原生 JS 无构建步骤）
scripts/start.js   跨平台启动器（含 dev / verify 模式）
scripts/verify.js  Electron 自动化功能自检
scripts/build.js   electron-builder 打包入口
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
