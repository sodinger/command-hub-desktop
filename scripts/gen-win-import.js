// 生成 Command Hub 可导入的 Windows 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-win-import.js          生成 data/ 目录下的 win-commands-import.json
//   node scripts/gen-win-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_win_hub_* / cmd_win_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'win-commands-import.json');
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

const PARENT = 'cat_win_hub';
const C_FILE = 'cat_win_hub_file';
const C_PROC = 'cat_win_hub_process';
const C_NET = 'cat_win_hub_network';
const C_SYS = 'cat_win_hub_system';
const C_DISK = 'cat_win_hub_disk';
const C_USER = 'cat_win_hub_user';
const C_PS = 'cat_win_hub_powershell';
const C_PKG = 'cat_win_hub_package';
const C_TROUBLE = 'cat_win_hub_trouble';
const C_DEV = 'cat_win_hub_dev';

const categories = [
  cat(PARENT, 'Windows 常用命令', null, 10, '#0078d4'),
  cat(C_FILE, '文件与目录操作', PARENT, 0, '#0078d4'),
  cat(C_PROC, '进程与服务管理', PARENT, 1, '#38bdf8'),
  cat(C_NET, '网络与端口排查', PARENT, 2, '#60a5fa'),
  cat(C_SYS, '系统信息与环境变量', PARENT, 3, '#818cf8'),
  cat(C_DISK, '磁盘与存储', PARENT, 4, '#34d399'),
  cat(C_USER, '用户权限与账户', PARENT, 5, '#fbbf24'),
  cat(C_PS, 'PowerShell 常用操作', PARENT, 6, '#c084fc'),
  cat(C_PKG, '软件与开发工具', PARENT, 7, '#fb923c'),
  cat(C_TROUBLE, '故障排查与维护', PARENT, 8, '#fb7185'),
  cat(C_DEV, '实用技巧与脚本', PARENT, 9, '#94a3b8')
];

const P_DIR = [
  ['/a', '显示所有文件，含隐藏与系统文件'],
  ['/b', '简洁格式，只列文件名'],
  ['/s', '递归显示子目录中的文件'],
  ['/o:d', '按日期排序；/o:s 按大小排序'],
  ['/t:w', '按最后修改时间排序显示'],
  ['/q', '显示文件所有者']
];
const P_ROBOCOPY = [
  ['/E', '复制所有子目录，包含空目录'],
  ['/S', '复制子目录，不含空目录'],
  ['/MIR', '镜像同步（会删除目标端多余文件，谨慎）'],
  ['/XD <dir>', '排除指定目录'],
  ['/XF <file>', '排除指定文件'],
  ['/R:2 /W:2', '失败重试 2 次、每次等待 2 秒'],
  ['/LOG:<file>', '输出日志到文件'],
  ['退出码 0~7', '表示成功；>=8 表示复制出错']
];
const P_TASKLIST = [
  ['/FI "<filter>"', '按条件筛选，如 IMAGENAME eq java.exe / STATUS eq RUNNING'],
  ['/IM <image>', '按进程名筛选，如 java.exe'],
  ['/SVCHOST', '列出 svchost 承载的具体服务'],
  ['/V', '显示详细信息（含命令行与用户名）'],
  ['/FO CSV', '输出为 CSV 格式，便于脚本解析']
];
const P_TASKKILL = [
  ['/F', '强制终止进程（不提示确认）'],
  ['/IM <image>', '按镜像名终止，如 /IM java.exe'],
  ['/PID <id>', '按进程 PID 终止'],
  ['/T', '同时终止该进程启动的子进程树'],
  ['/FI "<filter>"', '按条件批量终止，如 USERNAME eq admin']
];
const P_NETSTAT = [
  ['-a', '显示所有连接与监听端口'],
  ['-n', '以数字形式显示地址和端口，避免 DNS 解析'],
  ['-o', '显示每个连接对应的进程 PID'],
  ['-p <proto>', '只显示指定协议 TCP / UDP'],
  ['-b', '显示连接对应的可执行程序（需管理员权限）'],
  ['-r', '显示路由表']
];
const P_IPCONFIG = [
  ['/all', '显示完整网络配置：MAC、IP、DNS、DHCP、租约时间'],
  ['/flushdns', '清空 DNS 解析缓存'],
  ['/registerdns', '重新向 DNS 服务器注册本机名称'],
  ['/release', '释放 DHCP 租约（IPv4）'],
  ['/renew', '重新获取 DHCP 地址（IPv4）'],
  ['/displaydns', '查看当前 DNS 缓存内容']
];
const P_PING = [
  ['-n <count>', '发送次数，默认 4'],
  ['-t', '持续 ping 直到 Ctrl+C 中断'],
  ['-l <size>', '设置数据包大小（字节）'],
  ['-a', '将 IP 反解析为主机名'],
  ['-f', '禁止分片，用于探测 MTU']
];
const P_SETX = [
  ['/M', '设置为系统级（全局）环境变量，需管理员权限'],
  ['（默认）', '设置为当前用户级环境变量'],
  ['%VAR%', '在 CMD 中引用变量，如 echo %JAVA_HOME%'],
  ['$env:VAR', '在 PowerShell 中引用变量，如 $env:JAVA_HOME']
];
const P_WINGET = [
  ['-e, --exact', '精确匹配包名'],
  ['-i, --id', '按包 ID 匹配'],
  ['--version <v>', '安装指定版本'],
  ['-g, --global', '安装到 PATH 全局可用'],
  ['--silent', '静默安装，不弹交互界面'],
  ['-s, --source=<name>', '指定源，如 winget / msstore']
];
const P_ICACLS = [
  ['/grant <user>:(<perm>)', '授予权限，如 /grant Users:(RX)'],
  ['/grant:r <user>:(<perm>)', '替换此前对该用户的显式权限'],
  ['/deny <user>:(<perm>)', '拒绝指定权限'],
  ['/remove <user>', '移除用户的所有 ACE'],
  ['/inheritance:r', '移除继承的权限'],
  ['/T', '递归处理子目录与文件'],
  ['/verify', '校验 ACL 顺序与完整性']
];
const P_SC = [
  ['query', '查询服务状态，可加服务名查单个'],
  ['query type= service state= all', '列出所有服务及其状态'],
  ['start <name>', '启动服务'],
  ['stop <name>', '停止服务'],
  ['config <name> start= auto', '设置服务开机自启（等号后必须有空格）'],
  ['delete <name>', '删除服务（需先停止）']
];
const P_GETCHILD = [
  ['-Force', '显示隐藏与系统文件'],
  ['-Recurse', '递归列出子目录'],
  ['-File / -Directory', '只列出文件或只列出目录'],
  ['-Filter <pattern>', '按通配符筛选，如 -Filter *.log'],
  ['| Select-Object Name,Length', '只输出指定列']
];
const P_DISM = [
  ['/Online', '针对当前正在运行的 Windows 系统'],
  ['/Cleanup-Image', '执行映像清理与修复'],
  ['/RestoreHealth', '使用 Windows Update 修复组件存储'],
  ['/Source:<path>', '指定本地修复源（离线修复时使用）']
];

const commands = [
  // ---------- 文件与目录操作 ----------
  cmd('cmd_win_hub_dir', '列出目录内容', 'dir',
    '显示当前目录的文件与子目录，含大小、日期与属性。',
    C_FILE, ['windows', 'cmd', '目录'], P_DIR),
  cmd('cmd_win_hub_dir_all', '列出含隐藏文件的详细信息', 'dir /a /o:d',
    '显示包括隐藏和系统文件在内的全部条目，按修改日期排序。',
    C_FILE, ['windows', '目录'], []),
  cmd('cmd_win_hub_cd', '切换当前目录', 'cd /d <path>',
    '切换到指定路径；/d 可跨盘符切换（例如从 C: 切到 D:）。',
    C_FILE, ['windows', '目录'], [
      ['/d', '跨驱动器切换目录'],
      ['..', '返回上一级目录'],
      ['\\', '切换到当前盘根目录']
    ]),
  cmd('cmd_win_hub_mkdir', '创建目录', 'mkdir <path>',
    '创建一个或多个目录；md 是同义命令，可一次创建多级路径。',
    C_FILE, ['windows', '目录'], []),
  cmd('cmd_win_hub_rmdir', '删除空目录', 'rd <path>',
    '删除空目录；目录非空时需先清空或改用 rd /s /q。',
    C_FILE, ['windows', '目录'], [
      ['/s', '递归删除目录及其中的全部文件与子目录'],
      ['/q', '静默模式，不再询问确认']
    ]),
  cmd('cmd_win_hub_rmdir_force', '强制删除整个目录树', 'rd /s /q <path>',
    '不进入回收站、无确认提示地永久删除目录及全部内容，执行前务必核对路径。',
    C_FILE, ['windows', '删除', '危险'], []),
  cmd('cmd_win_hub_copy', '复制文件', 'copy <src> <dst>',
    '复制一个或多个文件；合并二进制文件请优先用 robocopy 或 xcopy。',
    C_FILE, ['windows', '文件'], [
      ['/Y', '覆盖目标文件时不提示确认'],
      ['/-Y', '覆盖前提示确认'],
      ['/V', '校验复制是否成功']
    ]),
  cmd('cmd_win_hub_xcopy', '复制目录（含子目录）', 'xcopy <src> <dst> /E /I /Y',
    '复制目录树；/E 含空目录，/I 目标不存在时自动创建为目录。',
    C_FILE, ['windows', '复制'], []),
  cmd('cmd_win_hub_robocopy', '可靠复制与备份目录', 'robocopy <src> <dst> /E /R:2 /W:2',
    'Windows 内置的高可靠复制工具，支持断点续传、重试、排除规则与日志。\n退出码 0~7 均为成功，>=8 才是失败。',
    C_FILE, ['windows', '备份', '复制'], P_ROBOCOPY),
  cmd('cmd_win_hub_robocopy_mirror', '镜像同步两个目录', 'robocopy <src> <dst> /MIR /R:2 /W:2',
    '让目标目录与源目录完全一致，会删除目标端多出的文件，执行前先用 /L 预览。',
    C_FILE, ['windows', '同步', '危险'], [
      ['/L', '只列出将要执行的操作，不真正复制或删除']
    ]),
  cmd('cmd_win_hub_move', '移动或重命名文件', 'move <src> <dst>',
    '同一分区内移动是原子重命名，跨分区则复制后删除源文件。',
    C_FILE, ['windows', '文件'], [
      ['/Y', '覆盖已有目标不提示']
    ]),
  cmd('cmd_win_hub_ren', '重命名文件', 'ren <old> <new>',
    '重命名文件或目录；新名称不能包含路径。',
    C_FILE, ['windows', '文件'], []),
  cmd('cmd_win_hub_del', '删除文件', 'del /f /q <file>',
    '删除一个或多个文件；/f 强制删除只读文件，/q 静默不确认。',
    C_FILE, ['windows', '删除'], [
      ['/f', '强制删除只读文件'],
      ['/q', '静默删除，不提示确认'],
      ['/s', '从所有子目录删除匹配文件'],
      ['/a', '按属性筛选，如 /a:h 只删隐藏文件']
    ]),
  cmd('cmd_win_hub_type', '查看文本内容', 'type <file>',
    '在控制台输出文本文件的内容，等价于 Linux 的 cat。',
    C_FILE, ['windows', '文本'], []),
  cmd('cmd_win_hub_findstr', '在文件中搜索文本', 'findstr /n /i "<keyword>" <file>',
    '按关键字搜索文件内容；支持正则与多文件搜索，常配合 dir /s 管道使用。',
    C_FILE, ['windows', '搜索'], [
      ['/n', '显示匹配行号'],
      ['/i', '忽略大小写'],
      ['/s', '递归搜索当前目录及子目录'],
      ['/c:"<text>"', '按字面字符串搜索（含空格）'],
      ['/v', '反向匹配，只显示不含关键字的行']
    ]),
  cmd('cmd_win_hub_findstr_pipe', '递归搜索并输出匹配行', 'findstr /s /n /i "TODO" *.java',
    '在当前目录及所有子目录的 .java 文件中搜索 TODO 并带行号输出。',
    C_FILE, ['windows', '搜索', '开发'], []),
  cmd('cmd_win_hub_tree', '树状显示目录结构', 'tree <path> /f',
    '以树形图展示目录层级；/f 同时列出每个目录中的文件。',
    C_FILE, ['windows', '目录'], []),
  cmd('cmd_win_hub_attrib', '查看或修改文件属性', 'attrib <file>',
    '显示文件只读(R)、隐藏(H)、系统(S)、存档(A) 属性；+h 隐藏、-r 取消只读。',
    C_FILE, ['windows', '属性'], [
      ['+h / -h', '添加或取消隐藏属性'],
      ['+r / -r', '添加或取消只读属性'],
      ['/s /d', '递归处理子目录与目录本身']
    ]),
  cmd('cmd_win_hub_fc', '比较两个文件差异', 'fc <file1> <file2>',
    '逐行比较两个文件并输出差异；/b 按二进制字节比较。',
    C_FILE, ['windows', '对比'], [
      ['/b', '二进制比较'],
      ['/n', '显示行号'],
      ['/i', '忽略大小写']
    ]),
  cmd('cmd_win_hub_where', '查找可执行文件位置', 'where java',
    '按 PATH 顺序返回命令所在完整路径，排查多版本 JDK / Node 冲突时非常有用。',
    C_FILE, ['windows', '查询', '开发'], []),
  cmd('cmd_win_hub_mklink', '创建符号链接或目录联接', 'mklink /D <link> <target>',
    '创建目录符号链接；/J 创建目录联接（junction），适合把大目录映射到其他磁盘。',
    C_FILE, ['windows', '链接', '高级'], [
      ['/D', '创建目录符号链接'],
      ['/J', '创建目录联接（无需管理员权限）'],
      ['/H', '创建硬链接（仅文件）']
    ]),

  // ---------- 进程与服务管理 ----------
  cmd('cmd_win_hub_tasklist', '列出所有进程', 'tasklist',
    '显示当前运行的进程名、PID、会话名与内存占用。',
    C_PROC, ['windows', '进程'], P_TASKLIST),
  cmd('cmd_win_hub_tasklist_filter', '按名称筛选进程', 'tasklist /FI "IMAGENAME eq java.exe"',
    '查看指定程序的所有进程实例及其 PID。',
    C_PROC, ['windows', '进程', '筛选'], []),
  cmd('cmd_win_hub_tasklist_verbose', '查看进程命令行', 'tasklist /V /FO LIST /FI "PID eq <pid>"',
    '查看指定 PID 的详细信息，包括启动它的用户名与窗口标题。',
    C_PROC, ['windows', '进程', '排查'], []),
  cmd('cmd_win_hub_taskkill', '按进程名强制结束', 'taskkill /F /IM <name> /T',
    '强制终止指定镜像名的全部进程及其子进程树。\n示例：taskkill /F /IM java.exe /T',
    C_PROC, ['windows', '进程', '终止'], P_TASKKILL),
  cmd('cmd_win_hub_taskkill_pid', '按 PID 强制结束进程', 'taskkill /F /PID <pid>',
    '精确结束指定 PID 的进程，常与 netstat -ano 配合释放被占用的端口。',
    C_PROC, ['windows', '进程', '端口'], []),
  cmd('cmd_win_hub_start', '启动程序或打开文件', 'start "" "<path>"',
    '用关联程序打开文件或启动独立窗口进程；空引号 "" 用于避免带空格路径被当成窗口标题。',
    C_PROC, ['windows', '启动'], [
      ['/wait', '等待启动的程序退出后再继续'],
      ['/max / /min', '最大化或最小化窗口启动'],
      ['/d <dir>', '指定子进程的工作目录']
    ]),
  cmd('cmd_win_hub_sc_query', '查询服务状态', 'sc query',
    '列出所有 Windows 服务的状态（RUNNING / STOPPED）与服务名。',
    C_PROC, ['windows', '服务'], P_SC),
  cmd('cmd_win_hub_sc_query_all', '列出全部服务详细信息', 'sc query type= service state= all',
    '显示所有服务的完整状态，注意等号后必须带空格。',
    C_PROC, ['windows', '服务'], []),
  cmd('cmd_win_hub_sc_start', '启动 Windows 服务', 'sc start <service-name>',
    '按服务名启动服务，例如 sc start MySQL80；也可用 net start。',
    C_PROC, ['windows', '服务'], []),
  cmd('cmd_win_hub_sc_stop', '停止 Windows 服务', 'sc stop <service-name>',
    '按服务名停止服务；依赖该服务的其他服务可能一并停止。',
    C_PROC, ['windows', '服务'], []),
  cmd('cmd_win_hub_net_start', '启动服务（net）', 'net start <service-name>',
    '经典服务启动命令；不带参数时列出当前已启动的服务。',
    C_PROC, ['windows', '服务'], []),
  cmd('cmd_win_hub_net_stop', '停止服务（net）', 'net stop <service-name>',
    '停止指定服务，停止前会提示依赖服务。',
    C_PROC, ['windows', '服务'], []),
  cmd('cmd_win_hub_sc_config_auto', '设置服务开机自启', 'sc config <service-name> start= auto',
    '把服务启动类型设为自动；start= disabled 可禁用服务（需管理员权限）。',
    C_PROC, ['windows', '服务', '运维'], []),
  cmd('cmd_win_hub_schtasks', '查看计划任务', 'schtasks /query /fo TABLE /nh',
    '列出本机所有计划任务及下次运行时间，排查定时脚本是否配置成功。',
    C_PROC, ['windows', '计划任务'], [
      ['/Create', '创建计划任务，配合 /SC /TN /TR /ST'],
      ['/Delete /TN <name> /F', '删除计划任务'],
      ['/Run /TN <name>', '立即运行指定计划任务'],
      ['/Query /TN <name> /V', '查看单个任务详细配置']
    ]),
  cmd('cmd_win_hub_services_msc', '打开服务管理器', 'services.msc',
    '打开图形化 Windows 服务管理控制台。',
    C_PROC, ['windows', '服务', '图形界面'], []),
  cmd('cmd_win_hub_taskmgr', '打开任务管理器', 'taskmgr',
    '打开任务管理器，查看 CPU / 内存 / 磁盘占用与启动项。',
    C_PROC, ['windows', '进程', '图形界面'], []),

  // ---------- 网络与端口排查 ----------
  cmd('cmd_win_hub_ipconfig', '查看网络配置', 'ipconfig /all',
    '显示所有网卡的 MAC、IPv4/IPv6、子网掩码、网关、DHCP 与 DNS 服务器。',
    C_NET, ['windows', '网络', 'IP'], P_IPCONFIG),
  cmd('cmd_win_hub_flushdns', '清空 DNS 缓存', 'ipconfig /flushdns',
    '域名解析异常或切换代理/VPN 后刷新本机 DNS 缓存。',
    C_NET, ['windows', 'DNS', '网络'], []),
  cmd('cmd_win_hub_ping', '测试网络连通性', 'ping <host>',
    '向目标主机发送 ICMP 请求，验证连通性与延迟。\n示例：ping www.baidu.com',
    C_NET, ['windows', '网络', '排查'], P_PING),
  cmd('cmd_win_hub_tracert', '追踪路由跳点', 'tracert <host>',
    '逐跳显示数据包到达目标主机经过的路由器与每跳耗时，定位网络瓶颈。',
    C_NET, ['windows', '网络', '排查'], [
      ['-d', '不解析主机名，加快输出'],
      ['-h <max>', '最大跳数，默认 30'],
      ['-w <ms>', '每跳等待超时毫秒数']
    ]),
  cmd('cmd_win_hub_netstat_port', '查找端口占用与 PID', 'netstat -ano | findstr :<port>',
    '查某个端口被哪个进程占用，拿到 PID 后再用 taskkill /F /PID 释放。\n示例：netstat -ano | findstr :8080',
    C_NET, ['windows', '端口', '排查'], P_NETSTAT),
  cmd('cmd_win_hub_netstat_listen', '列出所有监听端口', 'netstat -ano -p TCP | findstr LISTENING',
    '列出所有处于 LISTENING 状态的 TCP 端口及对应 PID。',
    C_NET, ['windows', '端口', '查询'], []),
  cmd('cmd_win_hub_kill_port', '释放被占用的端口', 'for /f "tokens=5" %a in (\'netstat -ano ^| findstr :<port>\') do taskkill /F /PID %a',
    'CMD 一行命令查出占用指定端口的 PID 并强制结束进程（在 .bat 文件中 %%a 需写两个百分号）。',
    C_NET, ['windows', '端口', '危险'], []),
  cmd('cmd_win_hub_test_netconn', '测试端口连通性（PowerShell）', 'Test-NetConnection <host> -Port <port>',
    'PowerShell 版 telnet，同时测试 ICMP 与指定 TCP 端口是否可达，输出 TcpTestSucceeded。',
    C_NET, ['windows', '端口', 'powershell'], [
      ['-Port <port>', '目标 TCP 端口'],
      ['-InformationLevel Detailed', '显示详细路由与延迟信息'],
      ['-TraceRoute', '同时执行路由追踪']
    ]),
  cmd('cmd_win_hub_get_tcpconn', '按端口查占用进程（PowerShell）', 'Get-NetTCPConnection -LocalPort <port> | Select-Object LocalAddress,LocalPort,State,OwningProcess',
    'PowerShell 查询端口占用，比 netstat 输出更结构化，便于脚本处理。',
    C_NET, ['windows', '端口', 'powershell'], []),
  cmd('cmd_win_hub_nslookup', '查询域名 DNS 解析', 'nslookup <domain>',
    '查询域名对应的 IP 与 DNS 服务器；可指定服务器 nslookup <domain> 8.8.8.8 对比解析结果。',
    C_NET, ['windows', 'DNS'], []),
  cmd('cmd_win_hub_arp', '查看 ARP 缓存表', 'arp -a',
    '显示 IP 与 MAC 地址映射，排查局域网 IP 冲突或网关异常。',
    C_NET, ['windows', '网络', '排查'], []),
  cmd('cmd_win_hub_route', '查看路由表', 'route print',
    '显示本机路由表与默认网关；route add / delete 可手工增删静态路由。',
    C_NET, ['windows', '路由'], []),
  cmd('cmd_win_hub_netsh_winsock', '重置 Winsock 网络栈', 'netsh winsock reset',
    '网络协议栈异常、代理软件卸载后无法上网时执行，执行后需重启电脑生效。',
    C_NET, ['windows', '网络', '修复'], []),
  cmd('cmd_win_hub_netsh_ipreset', '重置 TCP/IP 协议栈', 'netsh int ip reset',
    '重置 TCP/IP 相关注册表项，配合 winsock reset 修复疑难网络故障，需管理员权限并重启。',
    C_NET, ['windows', '网络', '修复'], []),
  cmd('cmd_win_hub_firewall_rule', '查看防火墙入站规则', 'netsh advfirewall firewall show rule name=all dir=in',
    '列出所有入站防火墙规则，排查端口被拦截的问题。',
    C_NET, ['windows', '防火墙'], [
      ['dir=in / dir=out', '入站或出站规则'],
      ['name="<rule>"', '查看指定名称的规则'],
      ['netsh advfirewall set allprofiles state off', '临时关闭防火墙（不推荐）']
    ]),
  cmd('cmd_win_hub_net_use', '映射网络驱动器', 'net use Z: \\\\<server>\\<share> /user:<user>',
    '把局域网共享目录映射为本地盘符；net use 可查看现有映射，net use Z: /delete 断开。',
    C_NET, ['windows', '共享', '网络'], []),
  cmd('cmd_win_hub_curl', 'HTTP 请求调试', 'curl -i -X GET <url>',
    'Win10 1803+ 内置 curl（实际为 curl.exe），用于测试接口连通性与响应头。\nPowerShell 中 curl 是 Invoke-WebRequest 别名，需用 curl.exe。',
    C_NET, ['windows', 'HTTP', '调试'], [
      ['-i', '包含响应头'],
      ['-X POST -d "<json>"', '发送 POST 请求体'],
      ['-H "Content-Type: application/json"', '设置请求头'],
      ['-k', '忽略 HTTPS 证书校验']
    ]),

  // ---------- 系统信息与环境变量 ----------
  cmd('cmd_win_hub_systeminfo', '查看完整系统信息', 'systeminfo',
    '输出 OS 版本、补丁、CPU、内存、网卡与系统型号等详细信息。',
    C_SYS, ['windows', '系统', '查询'], []),
  cmd('cmd_win_hub_ver', '查看系统版本号', 'ver',
    '显示 Windows 版本号；winver 可打开图形化版本窗口。',
    C_SYS, ['windows', '版本'], []),
  cmd('cmd_win_hub_hostname', '查看计算机名', 'hostname',
    '输出本机 NetBIOS 计算机名。',
    C_SYS, ['windows', '系统'], []),
  cmd('cmd_win_hub_echo_var', '查看单个环境变量', 'echo %JAVA_HOME%',
    'CMD 中用 %变量名% 读取环境变量；PowerShell 用 $env:JAVA_HOME。',
    C_SYS, ['windows', '环境变量', '开发'], []),
  cmd('cmd_win_hub_set', '列出全部环境变量', 'set',
    '显示当前 CMD 会话的所有环境变量；set KEY=VALUE 仅对当前会话生效。',
    C_SYS, ['windows', '环境变量'], []),
  cmd('cmd_win_hub_setx', '永久设置用户环境变量', 'setx JAVA_HOME "C:\\Program Files\\Java\\jdk-17"',
    '把环境变量写入注册表永久生效；新开的终端才会读取到，已打开窗口需重启。',
    C_SYS, ['windows', '环境变量', '开发'], P_SETX),
  cmd('cmd_win_hub_setx_m', '永久设置系统环境变量', 'setx /M JAVA_HOME "C:\\Program Files\\Java\\jdk-17"',
    '设置所有用户共享的系统级环境变量，必须以管理员身份运行 CMD。',
    C_SYS, ['windows', '环境变量', '管理员'], []),
  cmd('cmd_win_hub_path', '查看 PATH 环境变量', 'echo %PATH%',
    '显示可执行文件搜索路径，排查命令找不到或 JDK/Node 版本冲突。',
    C_SYS, ['windows', '环境变量', 'PATH'], []),
  cmd('cmd_win_hub_whoami', '查看当前用户身份', 'whoami',
    '输出当前登录用户名；whoami /priv 查看特权，whoami /groups 查看所属组。',
    C_SYS, ['windows', '用户', '查询'], [
      ['/priv', '列出当前令牌的特权'],
      ['/groups', '列出所属用户组及 SID'],
      ['/all', '显示全部信息']
    ]),
  cmd('cmd_win_hub_msinfo32', '打开系统信息窗口', 'msinfo32',
    '打开图形化「系统信息」，查看硬件资源、组件与软件环境。',
    C_SYS, ['windows', '系统', '图形界面'], []),
  cmd('cmd_win_hub_chcp', '切换控制台编码为 UTF-8', 'chcp 65001',
    '解决 CMD 中文乱码；默认简体中文代码页为 936 (GBK)。',
    C_SYS, ['windows', '编码', '终端'], []),
  cmd('cmd_win_hub_cls', '清空控制台屏幕', 'cls',
    '清屏；PowerShell 对应命令为 cls 或 Clear-Host。',
    C_SYS, ['windows', '终端'], []),
  cmd('cmd_win_hub_title', '设置控制台窗口标题', 'title <name>',
    '为当前 CMD 窗口设置标题，便于多窗口区分环境。',
    C_SYS, ['windows', '终端'], []),

  // ---------- 磁盘与存储 ----------
  cmd('cmd_win_hub_wmic_disk', '查看磁盘容量', 'wmic logicaldisk get caption,freespace,size,drivetype',
    '列出各盘符的总容量与剩余空间；PowerShell 推荐 Get-Volume。',
    C_DISK, ['windows', '磁盘', '查询'], []),
  cmd('cmd_win_hub_get_volume', '查看卷与剩余空间（PowerShell）', 'Get-Volume | Select-Object DriveLetter,FileSystemLabel,SizeRemaining,Size',
    'PowerShell 查看所有卷的容量与剩余空间，输出比 wmic 更清晰。',
    C_DISK, ['windows', '磁盘', 'powershell'], []),
  cmd('cmd_win_hub_chkdsk', '检查并修复磁盘错误', 'chkdsk C: /f /r',
    '检查磁盘文件系统错误并修复坏扇区；系统盘通常需重启后执行，耗时较长。',
    C_DISK, ['windows', '磁盘', '修复'], [
      ['/f', '修复发现的文件系统错误'],
      ['/r', '定位坏扇区并恢复可读数据（含 /f）'],
      ['/x', '先强制卸载卷'],
      ['/scan', '在线扫描，不中断当前使用（Win8+）']
    ]),
  cmd('cmd_win_hub_diskpart', '打开磁盘分区工具', 'diskpart',
    '进入交互式磁盘分区工具，常用 list disk / select disk / list volume / clean。\nclean 会清空分区表，极其危险。',
    C_DISK, ['windows', '磁盘', '分区', '危险'], [
      ['list disk', '列出所有物理磁盘'],
      ['list volume', '列出所有卷'],
      ['select disk <n>', '选中第 n 块磁盘'],
      ['clean', '清空选中磁盘的分区表（数据全部丢失）']
    ]),
  cmd('cmd_win_hub_diskmgmt', '打开磁盘管理界面', 'diskmgmt.msc',
    '打开图形化磁盘管理，进行压缩、扩展、格式化与更改盘符操作。',
    C_DISK, ['windows', '磁盘', '图形界面'], []),
  cmd('cmd_win_hub_cleanmgr', '打开磁盘清理', 'cleanmgr /d C:',
    '启动磁盘清理向导，清除临时文件、回收站与系统更新缓存；/sageset:1 可预先勾选。',
    C_DISK, ['windows', '清理', '磁盘'], []),
  cmd('cmd_win_hub_fsutil', '查询 NTFS 使用量', 'fsutil volume diskfree C:',
    '显示指定卷的总字节数、可用字节数与可用配额。',
    C_DISK, ['windows', '磁盘', '查询'], []),
  cmd('cmd_win_hub_get_psdrive', '查看 PowerShell 驱动器', 'Get-PSDrive -PSProvider FileSystem',
    '列出文件系统驱动器的已用/可用空间，适合脚本统计。',
    C_DISK, ['windows', '磁盘', 'powershell'], []),

  // ---------- 用户权限与账户 ----------
  cmd('cmd_win_hub_net_user', '查看本地用户列表', 'net user',
    '列出本机所有用户账户；net user <name> 查看单个用户详情与所属组。',
    C_USER, ['windows', '用户', '查询'], [
      ['net user <name> <pwd> /add', '新建本地用户'],
      ['net user <name> /active:no', '禁用账户'],
      ['net user <name> /delete', '删除账户']
    ]),
  cmd('cmd_win_hub_net_localgroup', '查看管理员组', 'net localgroup administrators',
    '查看哪些本地账户拥有管理员权限。',
    C_USER, ['windows', '权限', '查询'], []),
  cmd('cmd_win_hub_runas', '以其他用户身份运行', 'runas /user:<user> "<command>"',
    '以指定账户启动程序，执行时会提示输入该账户密码。',
    C_USER, ['windows', '权限', '运行'], []),
  cmd('cmd_win_hub_icacls', '查看文件 ACL 权限', 'icacls <path>',
    '显示文件或目录的访问控制列表（用户/组及其权限）。',
    C_USER, ['windows', '权限', '文件'], P_ICACLS),
  cmd('cmd_win_hub_icacls_grant', '授予目录完全控制权限', 'icacls <path> /grant <user>:(OI)(CI)F /T',
    '递归授予用户对目录及其子文件的完全控制权限；(OI)(CI) 表示文件和子目录继承。',
    C_USER, ['windows', '权限', '修改'], []),
  cmd('cmd_win_hub_takeown', '获取文件所有权', 'takeown /f <path> /r /d y',
    '把文件或目录的所有权改为当前用户，常用于无权修改系统文件时先夺权再用 icacls 授权。',
    C_USER, ['windows', '权限', '运维'], [
      ['/f <path>', '目标文件或目录'],
      ['/r', '递归处理子目录'],
      ['/d y', '对目录所有者确认提示自动回答是']
    ]),
  cmd('cmd_win_hub_gpupdate', '强制刷新组策略', 'gpupdate /force',
    '立即重新应用本地与域组策略，无需等待后台刷新周期。',
    C_USER, ['windows', '组策略', '运维'], []),
  cmd('cmd_win_hub_gpresult', '查看组策略应用结果', 'gpresult /r',
    '显示当前用户与计算机已生效的组策略及last applied 时间。',
    C_USER, ['windows', '组策略', '查询'], []),
  cmd('cmd_win_hub_lusrmgr', '打开本地用户和组管理', 'lusrmgr.msc',
    '打开图形化本地用户与组管理控制台（专业版/企业版可用）。',
    C_USER, ['windows', '用户', '图形界面'], []),

  // ---------- PowerShell 常用操作 ----------
  cmd('cmd_win_hub_ps_version', '查看 PowerShell 版本', '$PSVersionTable',
    '在 PowerShell 中输出版本与运行环境信息；Windows PowerShell 5.1 vs PowerShell 7 差异较大。',
    C_PS, ['powershell', '版本'], []),
  cmd('cmd_win_hub_get_help', '查看命令帮助', 'Get-Help Get-Process -Examples',
    'PowerShell 内置帮助，加 -Examples 直接看用法示例，-Full 查看完整文档。',
    C_PS, ['powershell', '文档'], [
      ['-Examples', '只显示示例'],
      ['-Full', '显示完整帮助'],
      ['-Online', '打开在线帮助页面']
    ]),
  cmd('cmd_win_hub_get_command', '查找可用命令', 'Get-Command *Process*',
    '按通配符搜索 cmdlet、函数与别名，不确定命令名时很有用。',
    C_PS, ['powershell', '查询'], []),
  cmd('cmd_win_hub_gci', '列出目录内容（PowerShell）', 'Get-ChildItem -Force',
    '别名 ls / dir；-Force 显示隐藏文件，可配合 -Recurse 与 -Filter。',
    C_PS, ['powershell', '目录'], P_GETCHILD),
  cmd('cmd_win_hub_gc_tail', '实时查看日志尾部', 'Get-Content <file> -Tail 50 -Wait',
    '类似 Linux tail -f，持续跟踪日志文件新增内容，Ctrl+C 退出。',
    C_PS, ['powershell', '日志', '排查'], [
      ['-Tail <n>', '只读取最后 n 行'],
      ['-Wait', '持续等待文件新增内容'],
      ['-Encoding UTF8', '指定文件编码']
    ]),
  cmd('cmd_win_hub_select_string', '在文件中搜索文本（PowerShell）', 'Select-String -Path <file> -Pattern "<keyword>" -CaseSensitive:$false',
    'PowerShell 版 grep，支持正则与上下文行；别名 sls。',
    C_PS, ['powershell', '搜索'], [
      ['-Path <file>', '目标文件，支持通配符'],
      ['-Pattern <regex>', '搜索模式'],
      ['-Context <before>,<after>', '附带前后若干行'],
      ['-SimpleMatch', '按字面字符串而非正则匹配']
    ]),
  cmd('cmd_win_hub_where_object', '过滤对象集合', 'Get-Process | Where-Object { $_.WorkingSet64 -gt 100MB }',
    '按条件筛选管道对象，$_ 表示当前对象；别名 where / ?。',
    C_PS, ['powershell', '管道'], []),
  cmd('cmd_win_hub_for_each', '遍历处理集合', 'Get-ChildItem *.log | ForEach-Object { $_.Delete() }',
    '对管道中每个对象执行操作；别名 %。执行删除前建议先去掉 Delete() 预览。',
    C_PS, ['powershell', '管道', '脚本'], []),
  cmd('cmd_win_hub_sort_measure', '排序与统计', 'Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Name,WorkingSet64',
    '按内存降序取占用最高的前 10 个进程，快速定位内存泄漏。',
    C_PS, ['powershell', '统计'], []),
  cmd('cmd_win_hub_convert_json', '对象转 JSON', 'Get-Process | Select-Object -First 3 Name,Id | ConvertTo-Json -Depth 3',
    '把 PowerShell 对象序列化为 JSON，便于接口调用或日志输出。',
    C_PS, ['powershell', 'JSON'], []),
  cmd('cmd_win_hub_invoke_rest', '调用 REST API（PowerShell）', 'Invoke-RestMethod -Uri "<url>" -Method Get',
    '调用 HTTP 接口并自动把 JSON 解析为对象；-Method Post -Body 可提交数据。',
    C_PS, ['powershell', 'HTTP'], [
      ['-Uri <url>', '请求地址'],
      ['-Method <Get|Post|Put|Delete>', 'HTTP 方法'],
      ['-Headers @{ "Authorization" = "Bearer <token>" }', '请求头'],
      ['-Body <obj>', '请求体，JSON 字符串需配合 -ContentType "application/json"']
    ]),
  cmd('cmd_win_hub_exec_policy', '查看执行策略', 'Get-ExecutionPolicy -List',
    '查看各作用域的 PowerShell 脚本执行策略；限制严格时脚本无法运行。',
    C_PS, ['powershell', '策略'], []),
  cmd('cmd_win_hub_exec_policy_bypass', '临时允许运行脚本（当前进程）', 'Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass',
    '只对当前 PowerShell 窗口生效，不修改注册表，关闭窗口即恢复，比 RemoteSigned 更安全。',
    C_PS, ['powershell', '策略', '安全'], []),
  cmd('cmd_win_hub_stop_process', '按名称停止进程（PowerShell）', 'Get-Process java -ErrorAction SilentlyContinue | Stop-Process -Force',
    'PowerShell 方式强制结束所有 java 进程；-ErrorAction SilentlyContinue 避免进程不存在时报错。',
    C_PS, ['powershell', '进程'], []),
  cmd('cmd_win_hub_get_service', '查看服务状态（PowerShell）', 'Get-Service | Where-Object Status -eq Running',
    '列出所有正在运行的服务；配合 Start-Service / Stop-Service 管理服务。',
    C_PS, ['powershell', '服务'], []),

  // ---------- 软件与开发工具 ----------
  cmd('cmd_win_hub_winget_search', '搜索 winget 软件包', 'winget search <name>',
    '在 Windows 官方包管理器中搜索可安装软件，例如 winget search git。',
    C_PKG, ['winget', '软件'], [
      ['-e, --exact', '精确匹配'],
      ['--id <id>', '按包 ID 搜索'],
      ['--source <name>', '指定源']
    ]),
  cmd('cmd_win_hub_winget_install', '用 winget 安装软件', 'winget install --id <package-id> -e --accept-source-agreements --accept-package-agreements',
    '静默同意协议后安装指定软件；Win10 1709+ / Win11 内置，免去官网下载安装包。',
    C_PKG, ['winget', '安装'], P_WINGET),
  cmd('cmd_win_hub_winget_list', '列出已安装软件', 'winget list',
    '查看通过 winget 及部分已安装程序清单，核对版本与可用更新。',
    C_PKG, ['winget', '查询'], []),
  cmd('cmd_win_hub_winget_upgrade', '升级所有可更新软件', 'winget upgrade --all',
    '批量升级 winget 可管理的软件到最新版本；可先 winget upgrade 预览。',
    C_PKG, ['winget', '升级'], []),
  cmd('cmd_win_hub_winget_uninstall', '卸载软件', 'winget uninstall --id <package-id>',
    '通过包 ID 卸载软件，比手动找卸载程序更可靠。',
    C_PKG, ['winget', '卸载'], []),
  cmd('cmd_win_hub_choco', 'Chocolatey 安装软件', 'choco install <package> -y',
    '若已安装 Chocolatey，可用它批量安装开发工具；-y 跳过确认提示。',
    C_PKG, ['choco', '安装'], []),
  cmd('cmd_win_hub_msiexec', '静默安装 MSI 包', 'msiexec /i "<path>.msi" /qn /norestart',
    '无界面静默安装 MSI；/qn 不显示 UI，/norestart 不自动重启。',
    C_PKG, ['windows', '安装', '运维'], [
      ['/i <file>', '安装 MSI 包'],
      ['/x <file> 或 /x {GUID}', '卸载 MSI 包'],
      ['/qn /qb', '完全静默 / 仅显示进度条'],
      ['/L*v <log>', '输出详细安装日志'],
      ['/norestart', '安装后不自动重启']
    ]),
  cmd('cmd_win_hub_appwiz', '打开卸载程序面板', 'appwiz.cpl',
    '打开「程序和功能」，查看与卸载已安装软件。',
    C_PKG, ['windows', '软件', '图形界面'], []),
  cmd('cmd_win_hub_java_version', '查看 Java 版本', 'java -version',
    '确认当前 PATH 生效的 JDK 版本；配合 where java 检查多版本冲突。',
    C_PKG, ['java', '开发'], []),
  cmd('cmd_win_hub_mvn_version', '查看 Maven 版本', 'mvn -v',
    '输出 Maven 版本、Java 版本与 JAVA_HOME，排查构建环境问题的第一步。',
    C_PKG, ['maven', '开发'], []),
  cmd('cmd_win_hub_node_version', '查看 Node.js 与 npm 版本', 'node -v && npm -v',
    '同时确认 Node 与 npm 版本，配合 where node 检查安装路径。',
    C_PKG, ['node', '开发'], []),

  // ---------- 故障排查与维护 ----------
  cmd('cmd_win_hub_sfc', '扫描并修复系统文件', 'sfc /scannow',
    '扫描受保护的系统文件并用正确版本替换损坏文件，需管理员权限，耗时较长。',
    C_TROUBLE, ['windows', '修复', '系统'], [
      ['/scannow', '立即扫描并修复'],
      ['/verifyonly', '只扫描不修复'],
      ['/scanfile=<path>', '只扫描指定文件']
    ]),
  cmd('cmd_win_hub_dism', '修复 Windows 组件存储', 'DISM /Online /Cleanup-Image /RestoreHealth',
    '修复 WinSxS 组件存储；sfc /scannow 反复报无法修复时先执行此命令，再跑一次 sfc。',
    C_TROUBLE, ['windows', '修复', '系统'], P_DISM),
  cmd('cmd_win_hub_eventvwr', '打开事件查看器', 'eventvwr.msc',
    '打开图形化事件查看器，查看系统、应用程序与安全日志。',
    C_TROUBLE, ['windows', '日志', '图形界面'], []),
  cmd('cmd_win_hub_wevtutil', '查询最近系统错误日志', 'wevtutil qe System /c:20 /rd:true /f:text /q:"*[System[(Level=1 or Level=2)]]"',
    '命令行读取系统日志中最近 20 条错误与严重事件，适合远程或无界面排查。',
    C_TROUBLE, ['windows', '日志', '排查'], [
      ['/c:<n>', '返回条数'],
      ['/rd:true', '按最近时间倒序'],
      ['/f:text', '输出格式 text / xml'],
      ['/q:"<xpath>"', '按 XPath 过滤事件']
    ]),
  cmd('cmd_win_hub_get_winevent', 'PowerShell 查询错误事件', 'Get-WinEvent -FilterHashtable @{LogName="System"; Level=1,2; StartTime=(Get-Date).AddHours(-24)}',
    '查询最近 24 小时系统日志中的错误与严重事件，比 wevtutil 更易读写。',
    C_TROUBLE, ['powershell', '日志', '排查'], []),
  cmd('cmd_win_hub_resmon', '打开资源监视器', 'resmon',
    '查看各进程实时 CPU、内存、磁盘 I/O 与网络占用，定位资源瓶颈。',
    C_TROUBLE, ['windows', '性能', '图形界面'], []),
  cmd('cmd_win_hub_perfmon', '打开性能监视器', 'perfmon',
    '打开性能监控工具，查看计数器与性能报告。',
    C_TROUBLE, ['windows', '性能', '图形界面'], []),
  cmd('cmd_win_hub_reliability', '打开可靠性监视器', 'perfmon /rel',
    '查看系统稳定性历史与崩溃/应用程序失败记录，定位某天之后开始异常的原因。',
    C_TROUBLE, ['windows', '排查', '图形界面'], []),
  cmd('cmd_win_hub_msconfig', '打开系统配置', 'msconfig',
    '管理开机启动项、服务与引导选项，排查启动慢或干净启动。',
    C_TROUBLE, ['windows', '启动', '图形界面'], []),
  cmd('cmd_win_hub_shutdown', '立即重启计算机', 'shutdown /r /t 0',
    '立即重启；/t 60 表示 60 秒后重启，/s 关机，/a 取消已计划的关机。',
    C_TROUBLE, ['windows', '关机', '运维'], [
      ['/r', '重启'],
      ['/s', '关机'],
      ['/l', '注销'],
      ['/t <sec>', '倒计时秒数，默认 30'],
      ['/a', '取消待执行的关机/重启'],
      ['/c "<msg>"', '附带关机原因说明']
    ]),
  cmd('cmd_win_hub_shutdown_cancel', '取消计划关机', 'shutdown /a',
    '取消此前通过 shutdown /s /t 或 /r /t 设定的定时关机/重启。',
    C_TROUBLE, ['windows', '关机'], []),
  cmd('cmd_win_hub_powercfg', '查看电源与休眠配置', 'powercfg /a',
    '列出当前支持的睡眠/休眠状态；powercfg /hibernate off 可关闭休眠释放 hiberfil.sys 空间。',
    C_TROUBLE, ['windows', '电源'], []),
  cmd('cmd_win_hub_systemrestore', '打开系统还原', 'rstrui.exe',
    '打开系统还原向导，在系统更新或驱动安装导致故障后回滚到还原点。',
    C_TROUBLE, ['windows', '恢复', '图形界面'], []),
  cmd('cmd_win_hub_winver', '打开系统版本窗口', 'winver',
    '弹出图形化「关于 Windows」窗口，查看版本号与内部版本。',
    C_TROUBLE, ['windows', '版本', '图形界面'], []),

  // ---------- 实用技巧与脚本 ----------
  cmd('cmd_win_hub_hash', '校验文件 SHA256（CMD）', 'certutil -hashfile "<file>" SHA256',
    'Windows 自带哈希工具，用于校验下载包的 SHA256 是否与发布方一致。',
    C_DEV, ['windows', '校验', '安全'], [
      ['SHA256 / SHA1 / MD5', '指定哈希算法'],
      ['Get-FileHash -Algorithm SHA256 <file>', 'PowerShell 等价命令']
    ]),
  cmd('cmd_win_hub_get_filehash', '校验文件 SHA256（PowerShell）', 'Get-FileHash -Algorithm SHA256 "<file>" | Format-List',
    'PowerShell 计算文件哈希，输出 Hash 字段与算法。',
    C_DEV, ['powershell', '校验', '安全'], []),
  cmd('cmd_win_hub_clip', '把命令输出复制到剪贴板', 'ipconfig /all | clip',
    '管道末尾接 clip 即可把任意命令输出复制到剪贴板，方便贴给同事或工单。',
    C_DEV, ['windows', '剪贴板', '技巧'], []),
  cmd('cmd_win_hub_clip_get', '读取剪贴板内容（PowerShell）', 'Get-Clipboard',
    '获取剪贴板文本；Set-Clipboard -Value "text" 可写入剪贴板。',
    C_DEV, ['powershell', '剪贴板'], []),
  cmd('cmd_win_hub_hosts', '打开 hosts 文件', 'notepad C:\\Windows\\System32\\drivers\\etc\\hosts',
    '编辑本地域名映射；需管理员权限保存，改完可执行 ipconfig /flushdns 生效。',
    C_DEV, ['windows', 'hosts', '开发'], []),
  cmd('cmd_win_hub_explorer', '在当前目录打开资源管理器', 'explorer .',
    '从命令行快速打开当前工作目录的图形化文件窗口；explorer <path> 打开指定目录。',
    C_DEV, ['windows', '文件', '技巧'], []),
  cmd('cmd_win_hub_wt', '打开 Windows 终端', 'wt',
    '打开 Windows Terminal；wt -p "PowerShell" 可直接新建指定配置的标签页。',
    C_DEV, ['windows', '终端'], []),
  cmd('cmd_win_hub_iisreset', '重启 IIS 服务', 'iisreset',
    '重启 IIS（需管理员权限）；iisreset /stop 停止、iisreset /start 启动、/noforce 优雅重启。',
    C_DEV, ['windows', 'IIS', '运维'], []),
  cmd('cmd_win_hub_compress', '压缩为 ZIP（PowerShell）', 'Compress-Archive -Path <dir> -DestinationPath <out.zip>',
    'PowerShell 内置 ZIP 压缩；对应 Expand-Archive -Path <out.zip> -DestinationPath <dir> 解压。',
    C_DEV, ['powershell', '压缩', '备份'], []),
  cmd('cmd_win_hub_expand', '解压 ZIP（PowerShell）', 'Expand-Archive -Path <file.zip> -DestinationPath <dir> -Force',
    '-Force 表示目标目录已存在时覆盖文件。',
    C_DEV, ['powershell', '解压'], []),
  cmd('cmd_win_hub_tar', '打包与解包 tar.gz', 'tar -czf <out.tar.gz> <dir>',
    'Win10 1803+ 内置 bsdtar；解压用 tar -xzf <out.tar.gz>。',
    C_DEV, ['windows', '压缩'], []),
  cmd('cmd_win_hub_bat_echo', '批量删除指定后缀日志（BAT 写法）', 'for /r <dir> %%f in (*.log) do del /q "%%f"',
    '在 .bat 批处理文件中递归删除目录下所有 .log 文件；直接在 CMD 命令行执行时 %%f 改为 %f。',
    C_DEV, ['windows', '批处理', '清理'], []),
  cmd('cmd_win_hub_ps_profile', '打开 PowerShell 配置文件', 'notepad $PROFILE',
    '编辑 PowerShell 用户配置，可放别名、函数与常用环境变量；首次可能需先创建文件。',
    C_DEV, ['powershell', '配置'], []),
  cmd('cmd_win_hub_date', '查看当前日期时间', 'date /t && time /t',
    'CMD 显示当前日期与时间；PowerShell 用 Get-Date。',
    C_DEV, ['windows', '时间'], [])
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
