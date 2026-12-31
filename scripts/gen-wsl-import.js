// 生成 Command Hub 可导入的 Windows WSL 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-wsl-import.js          生成 data/ 目录下的 wsl-commands-import.json
//   node scripts/gen-wsl-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_wsl_hub_* / cmd_wsl_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'wsl-commands-import.json');
const USER_DATA = path.join(process.env.APPDATA || '', 'command-hub-desktop', 'command-hub-data.json');

const cat = (id, name, parentId, order, color) => ({ id, name, parentId, order, color });
const cmd = (id, name, command, description, categoryId, tags, params = []) => ({
  id, name, command, description, categoryId, tags,
  params: params.map(([pname, pdesc]) => ({ name: pname, desc: pdesc })),
  pinned: false,
  favorite: false,
  useCount: 0,
  lastUsedAt: null
});

const PARENT = 'cat_wsl_hub';
const C_INSTALL = 'cat_wsl_hub_install';
const C_LAUNCH = 'cat_wsl_hub_launch';
const C_FS = 'cat_wsl_hub_fs';
const C_NET = 'cat_wsl_hub_network';
const C_CONFIG = 'cat_wsl_hub_config';
const C_PKG = 'cat_wsl_hub_package';
const C_BACKUP = 'cat_wsl_hub_backup';
const C_SYSTEMD = 'cat_wsl_hub_systemd';
const C_DEV = 'cat_wsl_hub_dev';
const C_TROUBLE = 'cat_wsl_hub_trouble';

const categories = [
  cat(PARENT, 'WSL 常用命令', null, 10, '#1f6feb'),
  cat(C_INSTALL, '安装与发行版管理', PARENT, 0, '#1f6feb'),
  cat(C_LAUNCH, '启动进入与执行', PARENT, 1, '#38bdf8'),
  cat(C_FS, '文件系统与 Windows 互访', PARENT, 2, '#60a5fa'),
  cat(C_NET, '网络与端口访问', PARENT, 3, '#34d399'),
  cat(C_CONFIG, '配置与资源限制', PARENT, 4, '#fbbf24'),
  cat(C_PKG, 'Linux 包管理与环境', PARENT, 5, '#818cf8'),
  cat(C_BACKUP, '维护备份与迁移', PARENT, 6, '#fb923c'),
  cat(C_SYSTEMD, 'systemd 与服务管理', PARENT, 7, '#c084fc'),
  cat(C_DEV, '开发工具与集成', PARENT, 8, '#2dd4bf'),
  cat(C_TROUBLE, '故障排查与重置', PARENT, 9, '#fb7185')
];

const P_WSL_INSTALL = [
  ['-d, --distribution <name>', '指定要安装的发行版，如 Ubuntu-22.04'],
  ['--web-download', '直接从微软 CDN 下载，绕过 Microsoft Store（适合内网/无商店环境）'],
  ['--no-launch', '只安装不立即启动发行版'],
  ['--enable-wsl1', '同时启用 WSL1（默认仅启用 WSL2）']
];
const P_WSL_LIST = [
  ['-l, --list', '列出已安装发行版'],
  ['-o, --online', '列出可从商店安装的在线发行版'],
  ['-v, --verbose', '显示发行版名称、WSL 版本与运行状态'],
  ['-q, --quiet', '只输出发行版名称，便于脚本处理'],
  ['--running', '只列出正在运行的发行版']
];
const P_WSL_EXEC = [
  ['-d, --distribution <name>', '指定发行版，不写则用默认发行版'],
  ['-u, --user <user>', '以指定用户执行，如 -u root'],
  ['-e, --exec <cmd>', '直接执行 Linux 命令而非登录 Shell'],
  ['--cd <dir>', '指定进入后的工作目录'],
  ['--system', '进入 WSL 专用的内部系统发行版']
];
const P_EXPORT = [
  ['<distro>', '要导出的发行版名称'],
  ['<tar-file>', '导出的 tar 归档路径'],
  ['--vhd', '导出为 .vhdx 虚拟磁盘格式（新版支持）']
];
const P_IMPORT = [
  ['<distro>', '新发行版名称，可自定义'],
  ['<install-path>', '存放 ext4.vhdx 的本地目录'],
  ['<tar-file>', '由 wsl --export 生成的归档'],
  ['--version <1|2>', '指定 WSL 版本，推荐 2'],
  ['--vhd', '导入 .vhdx 格式镜像']
];
const P_APT = [
  ['update', '刷新软件包索引'],
  ['upgrade -y', '升级所有已安装包（-y 自动确认）'],
  ['install <pkg>', '安装软件包'],
  ['remove <pkg>', '卸载软件包（保留配置）'],
  ['purge <pkg>', '卸载并删除配置文件'],
  ['autoremove', '清理不再需要的依赖'],
  ['search <keyword>', '搜索可用软件包'],
  ['list --upgradable', '列出可升级的包']
];
const P_SYSTEMCTL = [
  ['status <service>', '查看服务运行状态'],
  ['start <service>', '启动服务'],
  ['stop <service>', '停止服务'],
  ['restart <service>', '重启服务'],
  ['enable --now <service>', '设置开机自启并立即启动'],
  ['disable <service>', '取消开机自启'],
  ['--no-pager', '不分页输出，适合脚本']
];
const P_WSLCONFIG = [
  ['memory=<size>', 'WSL2 最大内存，如 8GB / 4096MB'],
  ['processors=<n>', '分配的逻辑 CPU 核数'],
  ['swap=<size>', '交换文件大小，如 2GB；swap=0 禁用'],
  ['networkingMode=mirrored', '镜像网络模式：WSL 与 Windows 共享 localhost 与网络'],
  ['localhostForwarding=true', '允许 Windows 通过 localhost 访问 WSL 端口（默认 true）'],
  ['nestedVirtualization=true', '启用嵌套虚拟化（运行 Docker/KVM 需要）']
];

const commands = [
  // ---------- 安装与发行版管理 ----------
  cmd('cmd_wsl_hub_install', '一键安装 WSL 与 Ubuntu', 'wsl --install',
    '在 Windows 10 2004+ / Windows 11 上一键启用 WSL2 并安装默认 Ubuntu 发行版，执行后需重启。\n需以管理员身份打开 PowerShell 或终端。',
    C_INSTALL, ['wsl', '安装'], P_WSL_INSTALL),
  cmd('cmd_wsl_hub_install_distro', '安装指定 Linux 发行版', 'wsl --install -d Ubuntu-22.04',
    '指定发行版名称安装，例如 Debian、Ubuntu-24.04、openSUSE-Tumbleweed。',
    C_INSTALL, ['wsl', '安装', '发行版'], P_WSL_INSTALL),
  cmd('cmd_wsl_hub_install_web', '绕过商店在线安装', 'wsl --install -d Ubuntu-22.04 --web-download',
    '直接从微软 CDN 下载发行版，适合 Microsoft Store 被限制或下载失败的环境。',
    C_INSTALL, ['wsl', '安装', '离线替代'], []),
  cmd('cmd_wsl_hub_list_online', '查看可安装的在线发行版', 'wsl --list --online',
    '列出 Microsoft Store 中可供安装的所有 WSL 发行版名称。',
    C_INSTALL, ['wsl', '查询'], P_WSL_LIST),
  cmd('cmd_wsl_hub_list', '查看已安装发行版', 'wsl --list --verbose',
    '列出本机所有已安装发行版及其 WSL 版本（1/2）与运行状态（Running/Stopped）。',
    C_INSTALL, ['wsl', '查询'], P_WSL_LIST),
  cmd('cmd_wsl_hub_version', '查看 WSL 版本信息', 'wsl --version',
    '显示 WSL 内核、WSLg、MSRDC 与 Direct3D 等组件版本；旧版 WSL 可能不支持该参数。',
    C_INSTALL, ['wsl', '版本', '查询'], []),
  cmd('cmd_wsl_hub_status', '查看 WSL 运行状态', 'wsl --status',
    '显示默认发行版、默认 WSL 版本与内核版本，排查安装是否完整。',
    C_INSTALL, ['wsl', '状态', '查询'], []),
  cmd('cmd_wsl_hub_set_default_version', '设置默认 WSL 版本为 2', 'wsl --set-default-version 2',
    '让之后新安装的发行版默认使用 WSL2（需开启「虚拟机平台」与「适用于 Linux 的 Windows 子系统」功能）。',
    C_INSTALL, ['wsl', '配置'], []),
  cmd('cmd_wsl_hub_set_version', '切换发行版 WSL 版本', 'wsl --set-version Ubuntu-22.04 2',
    '把已有发行版在 WSL1 与 WSL2 之间转换，大发行版转换耗时较长，转换前建议先导出备份。',
    C_INSTALL, ['wsl', '版本', '迁移'], []),
  cmd('cmd_wsl_hub_set_default', '设置默认启动发行版', 'wsl --set-default Ubuntu-22.04',
    '直接执行 wsl 时默认进入该发行版。',
    C_INSTALL, ['wsl', '配置'], []),
  cmd('cmd_wsl_hub_update', '更新 WSL 内核与组件', 'wsl --update',
    '从 Microsoft Store 更新 WSL2 内核与组件；加 --pre-release 可安装预览版。',
    C_INSTALL, ['wsl', '更新'], [
      ['--pre-release', '安装预发布版本'],
      ['--web-download', '绕过 Microsoft Store 下载更新']
    ]),
  cmd('cmd_wsl_hub_update_pre', '安装 WSL 预览版', 'wsl --update --pre-release',
    '尝鲜最新内核与功能（如新版网络模式），稳定性不如正式版。',
    C_INSTALL, ['wsl', '更新'], []),
  cmd('cmd_wsl_hub_uninstall', '卸载指定发行版', 'wsl --unregister Ubuntu-22.04',
    '彻底删除该发行版及其全部 Linux 文件与数据，不可恢复，执行前务必先 wsl --export 备份。',
    C_INSTALL, ['wsl', '卸载', '危险'], []),

  // ---------- 启动进入与执行 ----------
  cmd('cmd_wsl_hub_enter', '进入默认发行版', 'wsl',
    '启动并进入默认 Linux 发行版，退出 Linux Shell 用 exit。',
    C_LAUNCH, ['wsl', '启动'], P_WSL_EXEC),
  cmd('cmd_wsl_hub_enter_distro', '进入指定发行版', 'wsl -d Ubuntu-22.04',
    '启动并进入指定名称的发行版。',
    C_LAUNCH, ['wsl', '启动'], []),
  cmd('cmd_wsl_hub_enter_root', '以 root 用户进入', 'wsl -u root',
    '以 root 身份登录，适合修改系统配置或修复权限；日常开发建议用普通用户。',
    C_LAUNCH, ['wsl', 'root', '运维'], []),
  cmd('cmd_wsl_hub_enter_dir', '进入指定 Linux 目录', 'wsl --cd ~/projects',
    '登录后直接切换到指定 Linux 路径，省去再次 cd。',
    C_LAUNCH, ['wsl', '目录'], []),
  cmd('cmd_wsl_hub_exec', '单行执行 Linux 命令', 'wsl --exec uname -a',
    '在 Windows 终端中直接执行一条 Linux 命令并返回结果，无需进入交互 Shell。',
    C_LAUNCH, ['wsl', '脚本', '执行'], P_WSL_EXEC),
  cmd('cmd_wsl_hub_exec_distro', '在指定发行版执行命令', 'wsl -d Ubuntu-22.04 -e bash -lc "ls -la ~"',
    '指定发行版并以登录 Shell 执行复杂命令，适合批处理与 CI 脚本。',
    C_LAUNCH, ['wsl', '脚本'], []),
  cmd('cmd_wsl_hub_exec_from_linux', '在 Linux 中调用 Windows 命令', 'powershell.exe -Command "Get-Date"',
    'WSL 内可直接调用 Windows 可执行文件（需带 .exe），如 cmd.exe /c、notepad.exe、explorer.exe。',
    C_LAUNCH, ['wsl', '互操作'], [
      ['explorer.exe .', '在 Windows 资源管理器中打开当前 Linux 目录'],
      ['cmd.exe /c <cmd>', '执行 Windows CMD 命令'],
      ['powershell.exe -Command "<cmd>"', '执行 PowerShell 命令']
    ]),
  cmd('cmd_wsl_hub_exit', '退出当前 WSL 会话', 'exit',
    '退出当前 Linux Shell 回到 Windows 终端；若该发行版无其他会话则自动停止。',
    C_LAUNCH, ['wsl', '退出'], []),
  cmd('cmd_wsl_hub_shutdown', '立即关闭所有 WSL 发行版', 'wsl --shutdown',
    '强制终止 WSL2 虚拟机与全部发行版。修改 .wslconfig、重置网络或释放内存后必须执行以生效。',
    C_LAUNCH, ['wsl', '关闭', '运维'], []),
  cmd('cmd_wsl_hub_terminate', '关闭指定发行版', 'wsl --terminate Ubuntu-22.04',
    '只停止指定发行版，不影响其他正在运行的发行版；短写 wsl -t <distro>。',
    C_LAUNCH, ['wsl', '关闭'], []),
  cmd('cmd_wsl_hub_system', '进入 WSL 系统发行版', 'wsl --system',
    '进入 WSL 内部系统发行版，用于查看 /mnt/wsl、/run/WSL 等底层挂载（勿随意修改）。',
    C_LAUNCH, ['wsl', '高级'], []),

  // ---------- 文件系统与 Windows 互访 ----------
  cmd('cmd_wsl_hub_win_to_linux', 'Windows 访问 Linux 文件', 'explorer.exe "\\\\wsl$\\Ubuntu-22.04\\home\\<user>"',
    '在 Windows 资源管理器地址栏输入 \\\\wsl$\\<发行版> 即可浏览 Linux 文件系统；也可用 \\\\wsl.localhost\\。',
    C_FS, ['wsl', '文件', '互访'], [
      ['\\\\wsl$\\<distro>\\', 'UNC 路径旧写法'],
      ['\\\\wsl.localhost\\<distro>\\', 'Windows 11 推荐的 UNC 路径']
    ]),
  cmd('cmd_wsl_hub_explorer_here', '从 WSL 打开当前目录窗口', 'explorer.exe .',
    '在 WSL 的当前 Linux 目录下执行，会在 Windows 资源管理器中打开对应目录。',
    C_FS, ['wsl', '文件', '互访'], []),
  cmd('cmd_wsl_hub_mnt_c', '在 WSL 中进入 Windows C 盘', 'cd /mnt/c',
    'WSL2 自动把 Windows 盘符挂载到 /mnt/c、/mnt/d 等位置。\n性能提示：开发项目建议放在 Linux 家目录 ~/ 下，避免 /mnt/c 跨文件系统 IO 慢。',
    C_FS, ['wsl', '挂载', '目录'], []),
  cmd('cmd_wsl_hub_wslpath_w', 'Linux 路径转 Windows 路径', 'wslpath -w ~/projects',
    '把 Linux 路径转换为 Windows 路径（如 C:\\Users\\...\\projects），传给 Windows 程序时用。',
    C_FS, ['wsl', '路径', '互访'], [
      ['-w', 'Linux 路径转 Windows 路径'],
      ['-u', 'Windows 路径转 Linux 路径'],
      ['-a', '强制输出绝对路径']
    ]),
  cmd('cmd_wsl_hub_wslpath_u', 'Windows 路径转 Linux 路径', 'wslpath -u "C:\\Users\\<user>\\Desktop"',
    '把 Windows 路径（含空格需加引号）转换为 /mnt/c/Users/... 形式。',
    C_FS, ['wsl', '路径', '互访'], []),
  cmd('cmd_wsl_hub_mount_disk', '在 WSL2 挂载物理磁盘', 'wsl --mount <disk-path>',
    '把 Windows 物理磁盘或 VHD 挂载到 WSL2（需管理员权限）；常用于挂载 ext4 数据盘。\n示例：wsl --mount \\\\.\\PHYSICALDRIVE1',
    C_FS, ['wsl', '磁盘', '挂载'], [
      ['--partition <n>', '挂载指定分区号'],
      ['--type <fs>', '指定文件系统类型，如 ext4'],
      ['--bare', '仅附加磁盘不自动挂载'],
      ['--unmount <disk>', '卸载已挂载磁盘']
    ]),
  cmd('cmd_wsl_hub_automount', '查看自动挂载配置', 'cat /etc/wsl.conf',
    '查看 /etc/wsl.conf 中的 [automount] 设置，控制 Windows 盘符挂载选项与权限映射。',
    C_FS, ['wsl', '挂载', '配置'], []),
  cmd('cmd_wsl_hub_df', '查看 Linux 磁盘空间', 'df -h',
    '查看 WSL 虚拟磁盘及各挂载点的使用率，确认是否快占满。',
    C_FS, ['wsl', '磁盘', '查询'], []),
  cmd('cmd_wsl_hub_copy_win', '从 WSL 复制文件到 Windows', 'cp <file> /mnt/c/Users/<user>/Desktop/',
    '直接把 Linux 文件复制到 Windows 盘符挂载目录，也可用 wsl --export 做整盘备份。',
    C_FS, ['wsl', '文件', '传输'], []),

  // ---------- 网络与端口访问 ----------
  cmd('cmd_wsl_hub_get_ip', '查看 WSL2 虚拟机 IP', 'hostname -I',
    '输出 WSL2 实例的内网 IP；WSL2 每次重启 IP 可能变化，端口代理脚本需注意。',
    C_NET, ['wsl', '网络', 'IP'], []),
  cmd('cmd_wsl_hub_localhost', 'Windows 通过 localhost 访问 WSL 服务', 'curl http://localhost:8080',
    'WSL2 默认开启 localhostForwarding，在 Windows 浏览器或终端访问 localhost:<port> 即可连通 WSL 内服务。\n若不通，检查服务是否监听 0.0.0.0 而非 127.0.0.1，或启用 .wslconfig 的镜像网络模式。',
    C_NET, ['wsl', '网络', '端口'], [
      ['localhostForwarding=true', '.wslconfig [wsl2] 中开启 localhost 端口转发'],
      ['networkingMode=mirrored', 'Win11 镜像网络模式，局域网也可直接访问 WSL 端口'],
      ['ss -tlnp', '在 WSL 内确认服务监听地址与端口']
    ]),
  cmd('cmd_wsl_hub_ss', '查看 WSL 内监听端口', 'ss -tlnp',
    '列出 WSL 内正在监听的 TCP 端口与进程，用于确认服务是否只绑定 127.0.0.1。\n若服务需 Windows 访问，建议监听 0.0.0.0。',
    C_NET, ['wsl', '端口', '排查'], [
      ['-t', '只显示 TCP 连接'],
      ['-l', '只显示监听状态'],
      ['-n', '不解析服务名'],
      ['-p', '显示进程名与 PID']
    ]),
  cmd('cmd_wsl_hub_resolv', '查看 WSL DNS 配置', 'cat /etc/resolv.conf',
    '查看 WSL2 自动生成的 nameserver；如公司内网 DNS 异常，可在 /etc/wsl.conf 设置 generateResolvConf=false 后手工指定。',
    C_NET, ['wsl', 'DNS', '排查'], []),
  cmd('cmd_wsl_hub_portproxy', '配置 Windows 端口转发到 WSL', 'netsh interface portproxy add v4tov4 listenport=8080 listenaddress=0.0.0.0 connectport=8080 connectaddress=<wsl-ip>',
    '把 Windows 端口转发到 WSL2 IP；适用于局域网其他机器访问 WSL 服务，WSL 重启 IP 变化后需更新。\n删除：netsh interface portproxy delete v4tov4 listenport=8080',
    C_NET, ['wsl', '端口转发', '网络'], []),
  cmd('cmd_wsl_hub_portproxy_del', '删除端口转发规则', 'netsh interface portproxy delete v4tov4 listenport=8080',
    '清理此前添加的 Windows→WSL 端口代理规则。',
    C_NET, ['wsl', '端口转发'], []),
  cmd('cmd_wsl_hub_firewall', '放行 Windows 防火墙端口', 'netsh advfirewall firewall add rule name="WSL 8080" dir=in action=allow protocol=TCP localport=8080',
    '局域网访问 WSL 服务时，还需在 Windows 防火墙放行对应入站端口（需管理员权限）。',
    C_NET, ['wsl', '防火墙', '网络'], []),
  cmd('cmd_wsl_hub_ping_win', '从 WSL 测试 Windows 网关连通性', 'ping $(cat /etc/resolv.conf | awk "/nameserver/{print \\$2}")',
    '测试 WSL 到 Windows 宿主机网关是否连通，排查网络完全不通的问题。',
    C_NET, ['wsl', '网络', '排查'], []),
  cmd('cmd_wsl_hub_mirrored', '启用镜像网络模式（.wslconfig）', '[wsl2]\nnetworkingMode=mirrored\nlocalhostForwarding=true',
    '写入 %USERPROFILE%\\.wslconfig 后执行 wsl --shutdown 重启生效。镜像模式下 WSL 与 Windows 共享网络与 localhost，局域网可直接访问（Win11 22H2+）。',
    C_NET, ['wsl', '网络', '配置'], []),

  // ---------- 配置与资源限制 ----------
  cmd('cmd_wsl_hub_open_wslconfig', '打开全局 .wslconfig', 'notepad %USERPROFILE%\\.wslconfig',
    '在 Windows 用户目录下编辑 WSL 全局配置；文件不存在时先新建，保存后需 wsl --shutdown 重启生效。',
    C_CONFIG, ['wsl', '配置', 'wslconfig'], P_WSLCONFIG),
  cmd('cmd_wsl_hub_wslconfig_sample', '全局配置示例（内存/CPU/镜像网络）', '[wsl2]\nmemory=8GB\nprocessors=4\nswap=2GB\nnetworkingMode=mirrored',
    '限制 WSL2 最多用 8GB 内存与 4 核 CPU，并开启镜像网络；写入 %USERPROFILE%\\.wslconfig 后需 wsl --shutdown。',
    C_CONFIG, ['wsl', '配置', '性能'], []),
  cmd('cmd_wsl_hub_open_wslconf', '编辑发行版内 /etc/wsl.conf', 'sudo nano /etc/wsl.conf',
    '配置单个发行版的自动挂载、默认用户、systemd 与网络行为，改完需 wsl --terminate 或 wsl --shutdown 生效。',
    C_CONFIG, ['wsl', '配置', 'wsl.conf'], [
      ['[automount]', '控制 Windows 盘符挂载与 metadata/uid/gid 选项'],
      ['[user] default=<name>', '设置进入发行版时的默认用户'],
      ['[network] generateResolvConf=false', '关闭自动生成 /etc/resolv.conf，便于自定义 DNS'],
      ['[boot] systemd=true', '启用 systemd 服务管理']
    ]),
  cmd('cmd_wsl_hub_automount_meta', '启用 Windows 挂载文件权限元数据', '[automount]\nenabled=true\noptions="metadata,uid=1000,gid=1000,umask=0022"',
    '写入 /etc/wsl.conf 后，/mnt/c 下文件可保留 Linux 权限位，避免 git 报 filemode 变更；需重启发行版。',
    C_CONFIG, ['wsl', '挂载', '权限'], []),
  cmd('cmd_wsl_hub_set_default_user', '设置发行版默认用户', 'wsl --set-default-user <distro> <user>',
    'Windows 11 / 新版 WSL 支持，无需编辑 /etc/wsl.conf 即可修改默认登录用户。',
    C_CONFIG, ['wsl', '用户', '配置'], []),
  cmd('cmd_wsl_hub_env_wsl', '查看 WSL 环境变量', 'env | grep -i wsl',
    '查看 WSL_DISTRO_NAME、WSL_INTEROP、IS_WSL 等环境变量，脚本中判断是否在 WSL 内运行。',
    C_CONFIG, ['wsl', '环境变量'], []),
  cmd('cmd_wsl_hub_interop', '禁用/启用 Windows 程序互操作', '[interop]\nenabled=false',
    '写入 /etc/wsl.conf 的 [interop] 节可禁止从 WSL 启动 .exe，提升隔离性；enabled=true 为默认。',
    C_CONFIG, ['wsl', '安全', '配置'], []),

  // ---------- Linux 包管理与环境 ----------
  cmd('cmd_wsl_hub_apt_update', '更新软件包索引并升级', 'sudo apt update && sudo apt upgrade -y',
    'Ubuntu / Debian 系发行版安装软件前先刷新索引并升级已安装包。',
    C_PKG, ['wsl', 'apt', 'linux'], P_APT),
  cmd('cmd_wsl_hub_apt_install', '安装 Linux 软件包', 'sudo apt install -y <package>',
    '安装指定包，-y 自动确认；常用如 build-essential、curl、git、vim、openjdk-17-jdk。',
    C_PKG, ['wsl', 'apt'], []),
  cmd('cmd_wsl_hub_apt_search', '搜索 Linux 软件包', 'apt-cache search <keyword>',
    '在 apt 索引中搜索可用包名。',
    C_PKG, ['wsl', 'apt', '查询'], []),
  cmd('cmd_wsl_hub_apt_clean', '清理 apt 缓存', 'sudo apt clean && sudo apt autoremove -y',
    '删除下载的 .deb 缓存与无用依赖，释放 WSL 虚拟磁盘空间。',
    C_PKG, ['wsl', 'apt', '清理'], []),
  cmd('cmd_wsl_hub_dpkg_list', '查看已安装包', 'dpkg -l | grep <keyword>',
    '列出已安装的 deb 包并筛选关键字。',
    C_PKG, ['wsl', '包管理', '查询'], []),
  cmd('cmd_wsl_hub_java', '安装 OpenJDK 17（Ubuntu）', 'sudo apt install -y openjdk-17-jdk && java -version',
    '安装常用 Java 开发环境并验证版本；多版本可用 sudo update-alternatives --config java 切换。',
    C_PKG, ['wsl', 'java', '开发'], []),
  cmd('cmd_wsl_hub_update_alternatives', '切换默认 Java 版本', 'sudo update-alternatives --config java',
    '交互式选择系统默认 java 版本，适合同时安装 JDK 8 / 17 / 21 的开发环境。',
    C_PKG, ['wsl', 'java', '开发'], []),
  cmd('cmd_wsl_hub_source_bashrc', '使 Shell 配置立即生效', 'source ~/.bashrc',
    '修改 ~/.bashrc 添加 PATH / 别名后执行，无需重新打开终端。',
    C_PKG, ['wsl', 'shell', '环境'], []),
  cmd('cmd_wsl_hub_check_os', '查看 Linux 发行版信息', 'cat /etc/os-release',
    '确认发行版名称与版本号，安装软件包前核对 apt 源是否匹配。',
    C_PKG, ['wsl', '系统', '查询'], []),
  cmd('cmd_wsl_hub_uname', '查看内核版本', 'uname -a',
    '输出 Linux 内核版本与架构，确认是否 WSL2 内核（含 Microsoft 标识）。',
    C_PKG, ['wsl', '内核', '查询'], []),

  // ---------- 维护备份与迁移 ----------
  cmd('cmd_wsl_hub_export', '导出发行版为 tar 备份', 'wsl --export Ubuntu-22.04 D:\\wsl-backup\\ubuntu.tar',
    '把整个发行版文件系统导出为 tar 归档，换机或重装系统前务必备份。\n建议先 wsl --shutdown 确保数据落盘。',
    C_BACKUP, ['wsl', '备份', '导出'], P_EXPORT),
  cmd('cmd_wsl_hub_import', '从 tar 备份恢复发行版', 'wsl --import Ubuntu-22.04 D:\\wsl\\ubuntu D:\\wsl-backup\\ubuntu.tar --version 2',
    '把备份 tar 导入为指定名称与安装目录的 WSL2 发行版；恢复后默认以 root 登录，可用 --set-default-user 改回普通用户。',
    C_BACKUP, ['wsl', '恢复', '导入'], P_IMPORT),
  cmd('cmd_wsl_hub_export_vhd', '导出为 VHDX 格式', 'wsl --export Ubuntu-22.04 D:\\backup\\ubuntu.vhdx --vhd',
    '新版 WSL 支持直接导出 .vhdx 虚拟磁盘，便于用 Hyper-V 挂载或迁移。',
    C_BACKUP, ['wsl', '备份', 'vhd'], []),
  cmd('cmd_wsl_hub_move', '把发行版迁移到其他磁盘', 'wsl --manage Ubuntu-22.04 --move D:\\wsl\\ubuntu',
    '把 ext4.vhdx 移动到空间更大的盘符（Windows 11 22H2+），无需手工 export/import。',
    C_BACKUP, ['wsl', '迁移', '磁盘'], []),
  cmd('cmd_wsl_hub_vhdx_path', '定位发行版 ext4.vhdx 文件', 'Get-ChildItem "$env:LOCALAPPDATA\\Packages" -Recurse -Filter ext4.vhdx | Select-Object FullName,Length',
    'PowerShell 查找所有 WSL 发行版的虚拟磁盘路径与大小，手工备份或压缩时要用。',
    C_BACKUP, ['wsl', '磁盘', 'powershell'], []),
  cmd('cmd_wsl_hub_compact_vhd', '压缩 ext4.vhdx 释放空间', 'Optimize-VHD -Path "<ext4.vhdx>" -Mode Full',
    'WSL 删除文件后虚拟磁盘不会自动缩小，需先 wsl --shutdown 再压缩 VHDX（需启用 Hyper-V 模块与管理员权限）。',
    C_BACKUP, ['wsl', '磁盘', '优化'], []),
  cmd('cmd_wsl_hub_reset_network', '重置 WSL 与 Windows 网络', 'wsl --shutdown && netsh winsock reset',
    'WSL 网络突然不通、DNS 失效时先执行，随后重启电脑（需管理员权限）。',
    C_BACKUP, ['wsl', '网络', '修复'], []),
  cmd('cmd_wsl_hub_repair', '修复 WSL 安装', 'wsl --repair',
    '修复 WSL2 组件与发行版注册信息（Windows 11 / 新版 WSL），安装损坏或启动报 0x80370102 时尝试。',
    C_BACKUP, ['wsl', '修复'], []),

  // ---------- systemd 与服务管理 ----------
  cmd('cmd_wsl_hub_enable_systemd', '启用 systemd 支持', '[boot]\nsystemd=true',
    '写入 /etc/wsl.conf 后执行 wsl --shutdown 再重新进入，即可使用 systemctl 管理 nginx / mysql / docker 等服务。',
    C_SYSTEMD, ['wsl', 'systemd', '配置'], []),
  cmd('cmd_wsl_hub_systemctl_status', '查看 systemd 服务状态', 'systemctl status <service>',
    '查看指定服务是否运行及最近日志；--no-pager 可避免分页。',
    C_SYSTEMD, ['wsl', 'systemd', '服务'], P_SYSTEMCTL),
  cmd('cmd_wsl_hub_systemctl_enable', '设置服务开机自启并启动', 'sudo systemctl enable --now <service>',
    'enable 设置开机自启，--now 同时立即启动；WSL 中「开机」指每次启动发行版时。',
    C_SYSTEMD, ['wsl', 'systemd', '服务'], P_SYSTEMCTL),
  cmd('cmd_wsl_hub_systemctl_list', '列出运行中的 systemd 服务', 'systemctl list-units --type=service --state=running',
    '查看当前所有活跃服务，确认 systemd 已正确启用。',
    C_SYSTEMD, ['wsl', 'systemd', '查询'], []),
  cmd('cmd_wsl_hub_journal', '查看 systemd 服务日志', 'journalctl -u <service> -n 50 --no-pager',
    '查看指定服务最近 50 行日志；-f 可持续跟踪。',
    C_SYSTEMD, ['wsl', 'systemd', '日志'], [
      ['-u <service>', '指定服务单元'],
      ['-n <count>', '显示最后 n 行'],
      ['-f', '持续跟踪输出'],
      ['--since "10 min ago"', '按时间筛选']
    ]),
  cmd('cmd_wsl_hub_docker_engine', '在 WSL2 内启动 Docker 服务', 'sudo systemctl enable --now docker && docker info',
    '启用 systemd 后可直接安装 Docker Engine 并在 WSL2 内运行容器，无需 Docker Desktop。',
    C_SYSTEMD, ['wsl', 'docker', '集成'], []),

  // ---------- 开发工具与集成 ----------
  cmd('cmd_wsl_hub_code', '用 VS Code 打开当前目录', 'code .',
    '在 WSL 中安装 VS Code 的 WSL 扩展后，直接打开当前 Linux 目录进行远程开发。',
    C_DEV, ['wsl', 'vscode', '开发'], []),
  cmd('cmd_wsl_hub_code_install', '在 WSL 中安装 VS Code 服务端', 'curl -fsSL https://code.visualstudio.com/sha/download?build=stable\\&os=linux-x64 -o code.deb',
    '手动安装 VS Code Linux 版；更推荐在 Windows 侧 VS Code 安装 Remote - WSL 扩展自动配置。',
    C_DEV, ['wsl', 'vscode', '安装'], []),
  cmd('cmd_wsl_hub_git_config', '在 WSL 中配置 Git 用户名', 'git config --global user.name "Sodinger"',
    'WSL 与 Windows 的 Git 配置相互独立，需在 WSL 内单独设置 user.name / user.email。',
    C_DEV, ['wsl', 'git', '开发'], []),
  cmd('cmd_wsl_hub_git_cred', 'WSL 复用 Windows Git 凭据', 'git config --global credential.helper "/mnt/c/Program\\ Files/Git/mingw64/bin/git-credential-manager.exe"',
    '让 WSL 调用 Windows 的 Git Credential Manager，免去重复输入 GitHub 账号密码。',
    C_DEV, ['wsl', 'git', '凭证'], []),
  cmd('cmd_wsl_hub_win_git_cred', '新版凭据共享配置', 'git config --global credential.helper wincred',
    'Win11 新版 WSL 可直接配合 Windows 凭据管理器；若失效可改用上面的 git-credential-manager.exe 路径。',
    C_DEV, ['wsl', 'git', '凭证'], []),
  cmd('cmd_wsl_hub_clipboard', 'WSL 与 Windows 剪贴板互通', 'cat <file> | clip.exe',
    'WSL 内把输出通过管道交给 clip.exe 写入 Windows 剪贴板；读取用 powershell.exe Get-Clipboard。',
    C_DEV, ['wsl', '剪贴板', '技巧'], []),
  cmd('cmd_wsl_hub_notepad', '用 Windows 记事本编辑 Linux 文件', 'notepad.exe <file>',
    '调用 Windows 记事本打开 WSL 文件，适合临时编辑配置文件。',
    C_DEV, ['wsl', '互操作'], []),
  cmd('cmd_wsl_hub_ssh_agent', 'WSL 使用 Windows OpenSSH Agent', 'export SSH_AUTH_SOCK=$(wslpath -u "\\\\\\\\.\\\\pipe\\\\openssh-ssh-agent")',
    '把 Windows 的 ssh-agent 管道共享给 WSL，可复用 Windows 中已加载的 SSH 私钥（需 Win11 及对应服务）。',
    C_DEV, ['wsl', 'ssh', '高级'], []),
  cmd('cmd_wsl_hub_systemd_docker_desktop', 'Docker Desktop 启用 WSL 集成', 'docker context ls',
    '在 Docker Desktop Settings → Resources → WSL Integration 中勾选发行版后，WSL 内可直接用 docker 命令连接 Windows 侧引擎。',
    C_DEV, ['wsl', 'docker', '集成'], []),

  // ---------- 故障排查与重置 ----------
  cmd('cmd_wsl_hub_err_0x80370102', '检查虚拟化是否已启用', 'systeminfo | findstr /i "Hyper-V"',
    '报 0x80370102 通常是 BIOS 未开启虚拟化或 Windows 未启用「虚拟机平台」；可在「启用或关闭 Windows 功能」勾选 Hyper-V / 虚拟机平台。',
    C_TROUBLE, ['wsl', '故障', '虚拟化'], []),
  cmd('cmd_wsl_hub_enable_features', '命令行启用 WSL 与虚拟机平台', 'dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart',
    '以管理员身份执行以启用「虚拟机平台」；同时确认 Microsoft-Windows-Subsystem-Linux 已启用，随后重启。',
    C_TROUBLE, ['wsl', '安装', '修复'], []),
  cmd('cmd_wsl_hub_dmesg', '查看内核日志定位故障', 'dmesg | tail -n 30',
    '查看最近 30 条内核日志，排查 OOM、文件系统或驱动相关异常。',
    C_TROUBLE, ['wsl', '日志', '排查'], []),
  cmd('cmd_wsl_hub_check_oom', '检查是否发生 OOM  killed', 'dmesg | grep -i "out of memory"',
    'WSL 内存超限被杀进程时，在内核日志中查找 oom-killer 记录，可通过 .wslconfig 调大 memory。',
    C_TROUBLE, ['wsl', '内存', '排查'], []),
  cmd('cmd_wsl_hub_win_event_wsl', '查看 Windows 侧 WSL 事件日志', 'wevtutil qe "Microsoft-Windows-WSL2/Operational" /c:10 /rd:true /f:text',
    '读取 WSL2 运行事件日志，定位启动失败、内核加载失败等 Windows 侧原因。',
    C_TROUBLE, ['wsl', '日志', 'windows'], []),
  cmd('cmd_wsl_hub_restart_distro', '重启单个发行版', 'wsl --terminate Ubuntu-22.04 && wsl -d Ubuntu-22.04',
    '关闭再重新进入指定发行版，使 /etc/wsl.conf 修改或网络状态重置生效。',
    C_TROUBLE, ['wsl', '重启'], []),
  cmd('cmd_wsl_hub_reset_password', '重置发行版 root 密码', 'wsl -u root passwd <user>',
    '忘记 Linux 用户密码时，以 root 身份进入重设普通用户密码。',
    C_TROUBLE, ['wsl', '密码', '恢复'], []),
  cmd('cmd_wsl_hub_check_in_wsl', '判断当前是否在 WSL 环境', 'grep -qi microsoft /proc/version && echo "WSL"',
    '在脚本中检测 /proc/version 是否含 microsoft 字样，区分 WSL 与原生 Linux。',
    C_TROUBLE, ['wsl', '脚本', '检测'], []),
  cmd('cmd_wsl_hub_clean_wsl', '释放 WSL 磁盘占用', 'wsl --shutdown && wsl -d Ubuntu-22.04 --exec sudo apt clean',
    '先关闭 WSL 让虚拟磁盘可回收，再清理 apt _CACHE 与临时文件，必要时配合 Optimize-VHD 压缩。',
    C_TROUBLE, ['wsl', '清理', '磁盘'], [])
];

function currentSettings() {
  try {
    const local = JSON.parse(fs.readFileSync(USER_DATA, 'utf8'));
    return {
      theme: local.settings && local.settings.theme === 'light' ? 'light' : 'dark',
      bg: (local.settings && local.settings.bg) || 'default'
    };
  } catch (_) {
    return { theme: 'dark', bg: 'default' };
  }
}

function buildImportData() {
  return { version: 1, settings: currentSettings(), categories, commands };
}

function applyToLocal(data) {
  if (!fs.existsSync(USER_DATA)) {
    console.error('未找到本地数据文件：' + USER_DATA + '，请先启动一次应用');
    process.exitCode = 1;
    return;
  }
  const backup = USER_DATA + '.bak-' + new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(USER_DATA, backup);
  const local = JSON.parse(fs.readFileSync(USER_DATA, 'utf8'));
  const catMap = new Map(local.categories.map((c) => [c.id, c]));
  data.categories.forEach((c) => catMap.set(c.id, c));
  local.categories = [...catMap.values()];
  const cmdMap = new Map(local.commands.map((c) => [c.id, c]));
  data.commands.forEach((c) => cmdMap.set(c.id, c));
  local.commands = [...cmdMap.values()];
  local.settings = Object.assign({}, local.settings, data.settings);
  const tmp = USER_DATA + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(local, null, 2), 'utf8');
  fs.renameSync(tmp, USER_DATA);
  console.log('已合并到本地数据，自动备份：' + backup);
  console.log('当前命令总数：' + local.commands.length + '，分类总数：' + local.categories.length);
}

if (require.main === module) {
  const data = buildImportData();
  fs.writeFileSync(OUT_FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('已生成：' + OUT_FILE);
  console.log('分类 ' + data.categories.length + ' 个，命令 ' + data.commands.length + ' 条，settings=' + JSON.stringify(data.settings));
  if (process.argv.includes('--apply')) applyToLocal(data);
  else console.log('导入方式：应用内按 Ctrl+I 选择该文件合并导入；或加 --apply 直接合并到本地数据');
}

module.exports = { buildImportData, categories, commands };
