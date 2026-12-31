// 生成 Command Hub 可导入的 Linux Shell 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-linux-import.js          生成 data/ 目录下的 linux-commands-import.json
//   node scripts/gen-linux-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_linux_hub_* / cmd_linux_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观
//   - 危险命令（rm -rf / mkfs / dd / chmod 777 / shutdown / userdel 等）在用途说明中标注风险

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'linux-commands-import.json');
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

const PARENT = 'cat_linux_hub';
const C_FILE = 'cat_linux_hub_file';
const C_TEXT = 'cat_linux_hub_text';
const C_PERM = 'cat_linux_hub_perm';
const C_PROC = 'cat_linux_hub_proc';
const C_SYS = 'cat_linux_hub_sys';
const C_DISK = 'cat_linux_hub_disk';
const C_ARCHIVE = 'cat_linux_hub_archive';
const C_NET = 'cat_linux_hub_net';
const C_SHELL = 'cat_linux_hub_shell';
const C_SCRIPT = 'cat_linux_hub_script';
const C_SERVICE = 'cat_linux_hub_service';

const categories = [
  cat(PARENT, 'Linux Shell 常用命令', null, 11, '#22c55e'),
  cat(C_FILE, '文件与目录操作', PARENT, 0, '#22c55e'),
  cat(C_TEXT, '文件内容查看与文本处理', PARENT, 1, '#84cc16'),
  cat(C_PERM, '权限、用户与归属', PARENT, 2, '#eab308'),
  cat(C_PROC, '进程与作业管理', PARENT, 3, '#f97316'),
  cat(C_SYS, '系统信息与性能监控', PARENT, 4, '#ef4444'),
  cat(C_DISK, '磁盘、分区与挂载', PARENT, 5, '#ec4899'),
  cat(C_ARCHIVE, '压缩归档与文件传输', PARENT, 6, '#a855f7'),
  cat(C_NET, '网络与远程连接', PARENT, 7, '#6366f1'),
  cat(C_SHELL, 'Shell 环境、变量与帮助', PARENT, 8, '#3b82f6'),
  cat(C_SCRIPT, 'Shell 脚本编程与流程控制', PARENT, 9, '#06b6d4'),
  cat(C_SERVICE, '定时任务、服务与软件包', PARENT, 10, '#14b8a6')
];

// ==================== man 风格选项说明（仅展示，不插入命令） ====================
const P_LS = [
  ['-l', '长格式输出，含权限、属主、大小、修改时间'],
  ['-a', '显示隐藏文件（以 . 开头），包含 . 与 ..'],
  ['-h', '以人类可读方式显示大小（K / M / G）'],
  ['-t / -S', '按修改时间 / 文件大小排序'],
  ['-r', '逆序排列'],
  ['-R', '递归列出子目录内容'],
  ['-d', '只显示目录本身，不展开内容'],
  ['--color=auto', '按文件类型着色']
];
const P_FIND = [
  ['-name <pattern>', '按文件名匹配（区分大小写，支持通配符）'],
  ['-iname <pattern>', '按文件名匹配（忽略大小写）'],
  ['-type <f|d|l>', '按类型筛选：普通文件 / 目录 / 符号链接'],
  ['-size <+100M|-10k>', '按大小筛选，+ 表示大于，- 表示小于'],
  ['-mtime <-n|+n|n>', '按修改天数筛选：-7 最近 7 天内，+30 超过 30 天'],
  ['-user <name>', '按属主筛选'],
  ['-perm <mode>', '按权限筛选，如 -perm 644'],
  ['-maxdepth <n>', '最多向下递归 n 层目录'],
  ['-exec <cmd> {} \\;', '对每个匹配项执行命令，{} 为当前路径'],
  ['-delete', '⚠️ 直接删除匹配文件，务必先不带 -delete 预览']
];
const P_RM = [
  ['-r / -R', '递归删除目录及其内容'],
  ['-f', '忽略不存在的文件且不提示确认'],
  ['-i', '删除前逐个确认（推荐交互使用）'],
  ['-v', '显示每个被删除的文件'],
  ['--preserve-root', '禁止对根目录执行递归删除（默认开启）']
];
const P_CP = [
  ['-r / -R', '递归复制目录'],
  ['-a', '归档模式，保留权限、属主、时间戳与符号链接（等价 -dR --preserve=all）'],
  ['-p', '保留模式、属主与时间戳'],
  ['-f', '目标存在时强制覆盖'],
  ['-n', '不覆盖已存在的目标文件'],
  ['-u', '仅当源文件更新或目标不存在时复制'],
  ['-v', '显示复制过程']
];
const P_RSYNC = [
  ['-a', '归档模式，递归并保留权限、属主、时间、链接等'],
  ['-v', '详细输出传输清单'],
  ['-z', '传输时压缩，适合跨网络同步'],
  ['-P', '等同 --partial --progress，显示进度并支持断点续传'],
  ['-n / --dry-run', '仅预演不实际写入，强烈建议先用'],
  ['--delete', '⚠️ 删除目标端多余的文件，使两端完全一致'],
  ['--exclude=<pattern>', '排除匹配路径，如 --exclude="*.log"'],
  ['-e "ssh -p 2222"', '指定远程 Shell 与 SSH 端口']
];
const P_GREP = [
  ['-i', '忽略大小写'],
  ['-n', '显示匹配行号'],
  ['-r / -R', '递归搜索目录（-R 跟随符号链接）'],
  ['-v', '反向匹配，输出不含关键字的行'],
  ['-l', '只输出包含匹配的文件名'],
  ['-c', '统计每个文件的匹配行数'],
  ['-E', '使用扩展正则表达式'],
  ['-F', '按固定字符串匹配（不解析正则，更快）'],
  ['-A <n> / -B <n> / -C <n>', '同时显示匹配行之后 / 之前 / 前后 n 行'],
  ['--exclude=<glob>', '排除指定文件，如 --exclude="*.log"']
];
const P_SED = [
  ['-n', '静默模式，仅输出经 p 命令明确打印的行'],
  ['-i', '⚠️ 原地修改文件；macOS 需 -i ""，建议先备份'],
  ['-e <script>', '指定编辑脚本，可多次使用'],
  ['-f <file>', '从脚本文件读取 sed 命令'],
  ['s/old/new/g', '全局替换；加 & 表示引用原匹配内容'],
  ['-E', '使用扩展正则表达式']
];
const P_AWK = [
  ['-F <sep>', '指定字段分隔符，如 -F: 或 -F ","'],
  ['-v <var>=<val>', '在执行前传入变量'],
  ['NR', '当前记录（行）号，跨文件累加'],
  ['NF', '当前行的字段数'],
  ['$0 / $1 / $n', '整行 / 第 1 字段 / 第 n 字段'],
  ['BEGIN {...} / END {...}', '处理前 / 处理后执行的块']
];
const P_TAR = [
  ['-c', '创建归档'],
  ['-x', '解包归档'],
  ['-t', '列出归档内容'],
  ['-f <file>', '指定归档文件名'],
  ['-z / -j / -J', '使用 gzip / bzip2 / xz 压缩或解压'],
  ['-v', '显示处理的文件列表'],
  ['-C <dir>', '切换到指定目录后再操作（常用于解压到目标目录）'],
  ['--exclude=<pattern>', '排除匹配路径']
];
const P_CHMOD = [
  ['u / g / o / a', '属主 / 属组 / 其他人 / 所有人'],
  ['+ / - / =', '增加 / 移除 / 精确设置权限'],
  ['r / w / x', '读(4) / 写(2) / 执行(1)'],
  ['-R', '递归作用于目录及子内容'],
  ['--reference=<file>', '沿用参考文件的权限']
];
const P_PS = [
  ['-e / -A', '显示所有进程'],
  ['-f', '完整格式（含 PPID、启动时间、命令行）'],
  ['-u <user>', '按用户筛选'],
  ['-p <pid>', '按 PID 筛选'],
  ['--forest', '以树状缩进显示父子进程关系'],
  ['-o <fields>', '自定义输出列，如 -o pid,ppid,cmd,%cpu,%mem']
];
const P_KILL = [
  ['-l', '列出全部信号名称与编号'],
  ['-9 / SIGKILL', '⚠️ 强制终止，进程无法捕获清理，仅作最后手段'],
  ['-15 / SIGTERM', '默认信号，请求进程优雅退出'],
  ['-HUP / SIGHUP', '挂起信号，常用于让守护进程重载配置'],
  ['-<pid>', '负 PID 表示向整个进程组发信号']
];
const P_SYSTEMCTL = [
  ['start / stop / restart / reload', '启动 / 停止 / 重启 / 重载配置'],
  ['enable / disable', '设置 / 取消开机自启'],
  ['enable --now', '设置自启并立即启动'],
  ['status', '查看运行状态、PID 与最近日志'],
  ['is-active / is-enabled', '检查是否运行 / 是否自启（脚本判断常用）'],
  ['list-units --type=service', '列出当前服务单元'],
  ['daemon-reload', '修改 unit 文件后重新加载 systemd 配置']
];
const P_CRONTAB = [
  ['-l', '列出当前用户的定时任务'],
  ['-e', '编辑定时任务（首次会提示选择编辑器）'],
  ['-r', '⚠️ 删除当前用户全部定时任务'],
  ['-u <user>', '指定其他用户（需 root）'],
  ['分 时 日 月 周 命令', '五段调度表达式：0 2 * * * 表示每天 02:00']
];
const P_SSH = [
  ['-p <port>', '指定 SSH 端口（默认 22）'],
  ['-i <keyfile>', '指定私钥文件'],
  ['-v / -vvv', '调试输出，排查连接与认证问题'],
  ['-N', '不执行远程命令，仅建立连接（常用于端口转发）'],
  ['-L <local:host:remote>', '本地端口转发'],
  ['-R <remote:host:local>', '远程端口转发'],
  ['-o <option=value>', '临时覆盖 SSH 配置，如 StrictHostKeyChecking=no']
];
const P_CURL = [
  ['-X <METHOD>', '指定 HTTP 方法（GET / POST / PUT / DELETE）'],
  ['-H <header>', '添加请求头，如 -H "Content-Type: application/json"'],
  ['-d <data>', '发送 POST 请求体'],
  ['-i / -I', '显示响应头 / 仅请求 HEAD'],
  ['-v', '输出完整握手与请求细节，接口排查常用'],
  ['-o <file> / -O', '保存到指定文件 / 保留远端文件名'],
  ['-L', '跟随 3xx 重定向'],
  ['-k', '⚠️ 跳过 TLS 证书校验，仅测试环境使用'],
  ['--connect-timeout <s> / --max-time <s>', '连接超时 / 总超时秒数']
];
const P_ENV = [
  ['export VAR=value', '设置环境变量并导出给子进程'],
  ['unset VAR', '删除环境变量或 Shell 变量'],
  ['source <file> / . <file>', '在当前 Shell 中执行脚本（常用于使配置立即生效）'],
  ['env', '查看或在新环境中执行命令'],
  ['readonly VAR=value', '设为只读变量'],
  ['declare -a / -i / -A', '声明数组 / 整数 / 关联数组']
];
const P_APT = [
  ['update', '刷新软件包索引（安装前建议先执行）'],
  ['upgrade', '升级已安装软件包'],
  ['install <pkg>', '安装软件包，可加 -y 自动确认'],
  ['remove / purge <pkg>', '卸载 / 连配置文件一并清除'],
  ['autoremove', '清理不再被依赖的孤立包'],
  ['search <kw> / list --upgradable', '搜索软件包 / 列出可升级项'],
  ['show <pkg>', '查看软件包版本与依赖详情']
];
const P_DU = [
  ['-h', '人类可读大小'],
  ['-s', '只汇总每个参数的总大小'],
  ['--max-depth=<n>', '限制统计深度'],
  ['-a', '包含所有文件（默认只统计目录）'],
  ['--exclude=<pattern>', '排除指定路径']
];
const P_DF = [
  ['-h', '人类可读大小'],
  ['-T', '显示文件系统类型（ext4 / xfs / tmpfs 等）'],
  ['-i', '显示 inode 使用情况'],
  ['-P', 'POSIX 单行格式，便于脚本解析']
];
const P_JQ = [
  ['.', '原样格式化输出 JSON'],
  ['.key / .a.b', '提取字段'],
  ['.[]', '遍历数组元素'],
  ['-r', '输出原始字符串（去掉外层引号）'],
  ['select(.x > 10)', '按条件过滤'],
  ['length / keys', '获取长度 / 键列表']
];
const P_XARGS = [
  ['-n <n>', '每次传递最多 n 个参数'],
  ['-I {}', '用占位符替换每次传入的参数'],
  ['-0', '配合 find -print0 处理含空格 / 换行文件名'],
  ['-P <n>', '并行执行 n 个进程'],
  ['-r', '无输入时不执行命令']
];

const commands = [
  // ==================== 文件与目录操作 ====================
  cmd('cmd_linux_hub_ls', '列出目录内容', 'ls -lah',
    '长格式列出当前目录全部文件（含隐藏项），大小以 K/M/G 显示；排查目录内容与权限最常用的命令。',
    C_FILE, ['ls', '目录'], P_LS),
  cmd('cmd_linux_hub_ls_sort', '按时间/大小排序查看', 'ls -lht',
    '按修改时间倒序列出文件，快速找出最新变更的日志或产物；把 -t 换成 -S 则按大小排序。',
    C_FILE, ['ls', '排序'], []),
  cmd('cmd_linux_hub_pwd', '显示当前工作目录', 'pwd',
    '输出当前所在目录的绝对路径；pwd -P 显示解析符号链接后的真实物理路径。',
    C_FILE, ['pwd', '路径'], []),
  cmd('cmd_linux_hub_cd', '切换目录', 'cd /var/log',
    '切换到指定目录；cd 无参数回 HOME，cd - 返回上一个目录，cd ~ 回到用户主目录。',
    C_FILE, ['cd', '导航'], []),
  cmd('cmd_linux_hub_mkdir', '创建目录（含多级父目录）', 'mkdir -p /opt/app/logs',
    '使用 -p 递归创建多级目录且父目录已存在时不报错；-m 755 可同时指定权限。',
    C_FILE, ['mkdir', '目录'], []),
  cmd('cmd_linux_hub_rmdir', '删除空目录', 'rmdir /opt/app/empty',
    '仅能删除空目录，目录非空时会报错，比 rm -r 更安全；一次可指定多个空目录。',
    C_FILE, ['rmdir', '目录'], []),
  cmd('cmd_linux_hub_touch', '创建空文件或更新时间戳', 'touch app.log',
    '文件不存在时创建空文件，已存在时仅更新访问/修改时间；-d "2026-01-01" 可自定义时间。',
    C_FILE, ['touch', '时间戳'], []),
  cmd('cmd_linux_hub_cp', '复制文件并保留属性', 'cp -a /opt/app/config /opt/app/config.bak',
    '归档模式复制，完整保留权限、属主、时间戳与符号链接，常用于配置备份；复制目录时 -a 已包含递归。',
    C_FILE, ['cp', '备份'], P_CP),
  cmd('cmd_linux_hub_cp_dir', '递归复制目录', 'cp -r src/ dist/',
    '递归复制目录；注意目标目录已存在时行为与末尾斜杠有关，建议配合 -av 观察复制过程。',
    C_FILE, ['cp', '目录'], []),
  cmd('cmd_linux_hub_mv', '移动或重命名文件', 'mv app.log app.log.1',
    '同分区内移动为原子重命名，开销极低；-i 覆盖前确认，-n 不覆盖已有目标。',
    C_FILE, ['mv', '重命名'], []),
  cmd('cmd_linux_hub_rm', '删除文件（危险）', 'rm -i app.log',
    '⚠️ 删除后不进回收站，无法恢复。默认加 -i 逐个确认；rm -rf 威力极大，执行前务必核对路径。',
    C_FILE, ['rm', '危险'], P_RM),
  cmd('cmd_linux_hub_rm_rf', '强制递归删除目录（极危险）', 'rm -rf /tmp/build-cache',
    '⚠️⚠️ 无提示强制递归删除，务必确认变量已展开且路径不是 /、$HOME 或空字符串；生产环境优先用 mv 到回收目录。',
    C_FILE, ['rm', '危险'], []),
  cmd('cmd_linux_hub_tree', '树状显示目录结构', 'tree -L 2 -h /opt/app',
    '以树形结构展示目录层级，-L 限制深度，-h 显示文件大小，-d 只显示目录，-a 包含隐藏文件。',
    C_FILE, ['tree', '目录'], []),
  cmd('cmd_linux_hub_find', '按条件查找文件', 'find /opt -name "*.log" -type f -mtime -7',
    '在 /opt 下查找最近 7 天修改过的 .log 普通文件；先不带 -exec/-delete 预览结果，确认后再执行动作。',
    C_FILE, ['find', '搜索'], P_FIND),
  cmd('cmd_linux_hub_find_exec', '查找并批量处理', 'find /var/log -name "*.log" -mtime +30 -exec rm -f {} \\;',
    '⚠️ 删除 30 天前的日志。先去掉 -exec 部分预览匹配列表；更推荐 -print0 | xargs -0 处理含空格文件名。',
    C_FILE, ['find', '危险'], []),
  cmd('cmd_linux_hub_find_large', '查找大于 100MB 的文件', 'find / -type f -size +100M -exec ls -lh {} \\; 2>/dev/null',
    '定位磁盘大文件；2>/dev/null 屏蔽权限不足的报错，常配合 sort -k5 按大小排序。',
    C_FILE, ['find', '磁盘'], []),
  cmd('cmd_linux_hub_locate', '快速按文件名索引查找', 'locate nginx.conf',
    '基于 updatedb 数据库检索，速度远快于 find；新建文件可能尚未入库，可先执行 sudo updatedb。',
    C_FILE, ['locate', '搜索'], []),
  cmd('cmd_linux_hub_ln', '创建符号链接', 'ln -s /opt/app/current /usr/local/bin/app',
    '创建软链接（符号链接）；省略 -s 则创建硬链接。ln -sfn 可强制替换已存在的软链接。',
    C_FILE, ['ln', '链接'], []),
  cmd('cmd_linux_hub_stat', '查看文件详细元数据', 'stat /etc/hosts',
    '显示 inode、权限、属主、大小、Access/Modify/Change 三种时间戳与硬链接数，排查文件变更时间更精确。',
    C_FILE, ['stat', '元数据'], []),
  cmd('cmd_linux_hub_file', '识别文件类型', 'file /opt/app/data.bin',
    '通过文件头魔数判断实际类型（文本 / ELF / gzip / JPEG 等），不依赖扩展名。',
    C_FILE, ['file', '类型'], []),
  cmd('cmd_linux_hub_realpath', '解析绝对路径', 'realpath -m ./conf/../app.yml',
    '展开相对路径与 .. 并返回规范绝对路径；-m 允许路径中部分组件不存在。',
    C_FILE, ['realpath', '路径'], []),
  cmd('cmd_linux_hub_basename_dirname', '拆分路径的文件名与目录名', 'basename /opt/app/app.log && dirname /opt/app/app.log',
    'Shell 脚本中常配合变量使用：name=$(basename "$f")、dir=$(dirname "$f")。',
    C_FILE, ['basename', 'dirname'], []),
  cmd('cmd_linux_hub_du_h', '查看目录占用大小', 'du -sh /var/log/*',
    '统计各子项磁盘占用，排查日志膨胀与目录体积；加 --max-depth=1 控制层级。',
    C_FILE, ['du', '磁盘'], P_DU),
  cmd('cmd_linux_hub_du_top', '找出当前目录最大的 10 项', 'du -ah . | sort -rh | head -20',
    '按大小降序输出前 20 项，快速定位占空间最多的文件或子目录。',
    C_FILE, ['du', '排序'], []),

  // ==================== 文件内容查看与文本处理 ====================
  cmd('cmd_linux_hub_cat', '查看文件内容', 'cat /etc/os-release',
    '输出文件全部内容；-n 显示行号，-b 仅对非空行编号。大文件请用 less 或 head/tail 避免刷屏。',
    C_TEXT, ['cat', '查看'], []),
  cmd('cmd_linux_hub_less', '分页查看长文件', 'less +G /var/log/syslog',
    '支持上下翻页与搜索：/关键字 向下搜、?关键字 向上搜、n 下一个、q 退出；+G 直接跳到末尾。',
    C_TEXT, ['less', '分页'], []),
  cmd('cmd_linux_hub_tail_f', '实时跟踪日志尾部', 'tail -n 100 -f /var/log/nginx/access.log',
    '显示最后 100 行并持续跟随新增内容，查日志最常用；-F 会在文件轮转后重新打开，--pid=<pid> 随进程退出。',
    C_TEXT, ['tail', '日志'], []),
  cmd('cmd_linux_hub_head', '查看文件前 N 行', 'head -n 20 /etc/passwd',
    '默认输出前 10 行；-n 20 指定行数，也常用于截取 CSV 表头或快速预览大文件。',
    C_TEXT, ['head', '预览'], []),
  cmd('cmd_linux_hub_nl', '带行号查看文件', 'nl -ba app.conf',
    '为所有行（含空行）编号；-ba 编号全部行，-bt 仅编号非空行，便于按行号定位配置问题。',
    C_TEXT, ['nl', '行号'], []),
  cmd('cmd_linux_hub_wc', '统计行数、词数与字节数', 'wc -l access.log',
    '-l 统计行数，-w 词数，-c 字节数，-m 字符数；管道中统计匹配条数常写 grep ... | wc -l。',
    C_TEXT, ['wc', '统计'], []),
  cmd('cmd_linux_hub_grep', '在文件中搜索关键字', 'grep -n "ERROR" /var/log/app.log',
    '输出包含 ERROR 的行及行号；-i 忽略大小写，-C 3 显示上下文 3 行，排查日志首选。',
    C_TEXT, ['grep', '搜索'], P_GREP),
  cmd('cmd_linux_hub_grep_recursive', '递归搜索目录', 'grep -rn --include="*.java" "TODO" ./src',
    '在 src 目录下只搜索 .java 文件中的 TODO；--exclude-dir=target 可跳过构建产物目录。',
    C_TEXT, ['grep', '递归'], []),
  cmd('cmd_linux_hub_grep_invert', '排除含关键字的行', 'grep -v "^#" /etc/ssh/sshd_config | grep -v "^$"',
    '先过滤注释行再过滤空行，快速查看配置文件中真正生效的条目；-E 可合并多个条件。',
    C_TEXT, ['grep', '过滤'], []),
  cmd('cmd_linux_hub_sed_replace', '批量替换文本', 'sed -i "s/localhost/127.0.0.1/g" app.yml',
    '⚠️ 原地替换文件中所有 localhost 为 127.0.0.1；生产环境建议先 sed "s/..." app.yml > app.yml.new 核对再覆盖。',
    C_TEXT, ['sed', '替换'], P_SED),
  cmd('cmd_linux_hub_sed_print', '打印指定行范围', 'sed -n "10,30p" app.conf',
    '仅输出第 10 到 30 行而不修改文件；-n 必须配合 p 命令，否则会重复输出全文。',
    C_TEXT, ['sed', '行范围'], []),
  cmd('cmd_linux_hub_sed_delete', '删除匹配行', 'sed -i "/^#/d" app.conf',
    '⚠️ 原地删除所有以 # 开头的注释行；修改前先 cp 备份。',
    C_TEXT, ['sed', '删除'], []),
  cmd('cmd_linux_hub_awk_cols', '按分隔符提取列', "awk -F: '{print $1, $3, $7}' /etc/passwd",
    '以冒号分隔提取用户名、UID 与登录 Shell；awk 擅长结构化列处理，常与 sort/uniq 组合统计。',
    C_TEXT, ['awk', '列处理'], P_AWK),
  cmd('cmd_linux_hub_awk_sum', '按列求和统计', "awk '{sum += $1} END {print sum}' numbers.txt",
    '累加第一列数值并在结束时输出总和；BEGIN 块可用于打印表头或设置分隔符。',
    C_TEXT, ['awk', '统计'], []),
  cmd('cmd_linux_hub_awk_filter', '按条件筛选行', "awk '$3 > 100 {print $1, $3}' metrics.txt",
    '输出第三列大于 100 的行的第一、三列；支持 &&、||、~ 正则匹配等条件表达式。',
    C_TEXT, ['awk', '筛选'], []),
  cmd('cmd_linux_hub_cut', '按分隔符切分字段', "cut -d: -f1,3 /etc/passwd",
    '提取以冒号分隔的第 1、3 字段；-c 1-10 可按字符位置截取，适合固定宽度文本。',
    C_TEXT, ['cut', '字段'], []),
  cmd('cmd_linux_hub_sort', '排序并去重统计', 'sort access.log | uniq -c | sort -rn | head -20',
    '经典「频次统计」管道：排序 → 相邻去重计数 → 按次数倒序 → 取前 20；-k2 可按第 2 列排序。',
    C_TEXT, ['sort', 'uniq', '统计'], []),
  cmd('cmd_linux_hub_uniq', '去除相邻重复行', 'sort names.txt | uniq',
    'uniq 只比较相邻行，因此通常先 sort；-c 显示重复次数，-d 只显示重复行，-u 只显示唯一行。',
    C_TEXT, ['uniq', '去重'], []),
  cmd('cmd_linux_hub_tr', '字符转换与删除', 'tr "a-z" "A-Z" < input.txt',
    '将小写转大写；tr -d "\\r" 去除 Windows 换行符，tr -s " " 压缩连续空格。',
    C_TEXT, ['tr', '转换'], []),
  cmd('cmd_linux_hub_tee', '同时输出到屏幕与文件', 'make build 2>&1 | tee build.log',
    '把标准输出（含 2>&1 合并的错误）一方面打印到终端，一方面写入 build.log；tee -a 追加写入。',
    C_TEXT, ['tee', '日志'], []),
  cmd('cmd_linux_hub_diff', '比较两个文件差异', 'diff -u app.conf app.conf.bak',
    '-u 输出统一格式差异，便于阅读和生成补丁；-r 递归比较两个目录，-q 只报告是否不同。',
    C_TEXT, ['diff', '对比'], []),
  cmd('cmd_linux_hub_paste', '按列合并文件', 'paste -d "," a.txt b.txt > merged.csv',
    '按行把两个文件并列拼接，-d 指定分隔符；常用于把两列数据合成 CSV。',
    C_TEXT, ['paste', '合并'], []),
  cmd('cmd_linux_hub_split', '按行数拆分大文件', 'split -l 100000 big.log part_',
    '每 10 万行拆成一个 part_aa / part_ab 文件；-b 100M 可按大小拆分，配合 cat part_* > big.log 还原。',
    C_TEXT, ['split', '拆分'], []),
  cmd('cmd_linux_hub_xargs', '将标准输出转为命令参数', 'find . -name "*.log" -print0 | xargs -0 -n 10 rm -f',
    '⚠️ -print0 与 -0 配对可安全处理含空格的文件名；-n 10 每次传 10 个参数，-P 4 并行 4 个进程。',
    C_TEXT, ['xargs', '批处理'], P_XARGS),
  cmd('cmd_linux_hub_echo_printf', '格式化输出文本', 'printf "%-15s %8d\\n" "items" 42',
    'printf 比 echo 更可控，支持宽度对齐、转义与格式化；Shell 脚本生成报表时优先使用 printf。',
    C_TEXT, ['echo', 'printf'], []),
  cmd('cmd_linux_hub_jq', '解析与格式化 JSON', 'curl -s https://api.example.com/status | jq -r ".data[].name"',
    'jq 是命令行 JSON 处理利器；-r 输出纯字符串，select() 过滤，可用 jq . file.json 格式化输出。',
    C_TEXT, ['jq', 'json'], P_JQ),
  cmd('cmd_linux_hub_base64', 'Base64 编码与解码', 'echo "hello" | base64 && echo "aGVsbG8=" | base64 -d',
    '常用于配置文件或接口载荷的编码转换；-w 0 可关闭编码结果自动换行。',
    C_TEXT, ['base64', '编码'], []),
  cmd('cmd_linux_hub_sha256sum', '计算文件 SHA256 校验值', 'sha256sum CommandHub-1.0.0-portable.exe',
    '输出文件 SHA256 摘要，下载包完整性校验常用；批量校验用 sha256sum -c checksums.txt，md5sum 同理。',
    C_TEXT, ['sha256sum', '校验'], []),

  // ==================== 权限、用户与归属 ====================
  cmd('cmd_linux_hub_chmod', '修改文件权限', 'chmod 755 /opt/app/start.sh',
    '755 = rwxr-xr-x（属主可读写执行，其余可读执行）；脚本赋予执行权限常用 chmod +x file。',
    C_PERM, ['chmod', '权限'], P_CHMOD),
  cmd('cmd_linux_hub_chmod_recursive', '递归修改目录权限', 'chmod -R 750 /opt/app',
    '⚠️ 递归修改会影响目录下所有文件与子目录；对含可执行脚本的目录慎用，避免误删 x 位。',
    C_PERM, ['chmod', '危险'], []),
  cmd('cmd_linux_hub_chown', '修改文件属主与属组', 'sudo chown -R app:app /opt/app',
    '递归把 /opt/app 下所有文件的属主和属组改为 app；仅改属组用 chgrp，-R 表示递归。',
    C_PERM, ['chown', '归属'], []),
  cmd('cmd_linux_hub_umask', '查看或设置默认权限掩码', 'umask 027',
    '新建文件默认权限 = 666 - umask，目录 = 777 - umask；027 表示新文件 640、新目录 750。',
    C_PERM, ['umask', '权限'], []),
  cmd('cmd_linux_hub_id', '查看当前用户身份与所属组', 'id',
    '输出 uid、gid 以及所属全部附加组；排查文件权限或 sudo 组问题时先看这条。',
    C_PERM, ['id', '用户'], []),
  cmd('cmd_linux_hub_sudo', '以超级用户权限执行命令', 'sudo systemctl restart nginx',
    '临时提权执行单条命令；sudo -i 切换为 root 登录 Shell，sudo -u app 以指定用户执行。',
    C_PERM, ['sudo', '提权'], []),
  cmd('cmd_linux_hub_su', '切换用户', 'su - app',
    '加 - 会加载目标用户的登录环境与 HOME；不加 - 仅切换身份而保留当前环境变量。',
    C_PERM, ['su', '用户'], []),
  cmd('cmd_linux_hub_useradd', '创建系统用户', 'sudo useradd -m -s /bin/bash -d /home/app app',
    '-m 自动创建主目录，-s 指定登录 Shell，-d 指定 HOME；创建后通常再用 passwd app 设置密码。',
    C_PERM, ['useradd', '用户'], []),
  cmd('cmd_linux_hub_usermod', '修改用户属性', 'sudo usermod -aG docker app',
    '-aG 追加用户到附加组（务必带 -a，否则会覆盖原有附加组）；-L 锁定账号，-U 解锁。',
    C_PERM, ['usermod', '用户组'], []),
  cmd('cmd_linux_hub_userdel', '删除用户（危险）', 'sudo userdel -r app',
    '⚠️ -r 会连同主目录和邮件目录一并删除且不可恢复；删除前确认无运行中进程与待保留数据。',
    C_PERM, ['userdel', '危险'], []),
  cmd('cmd_linux_hub_passwd', '修改用户密码', 'passwd',
    '修改当前用户密码；root 可执行 passwd app 重设他人密码，passwd -l app 锁定账号。',
    C_PERM, ['passwd', '密码'], []),
  cmd('cmd_linux_hub_getent', '查询用户/组/服务数据库', 'getent passwd app',
    '统一查询 /etc/passwd、/etc/group、/etc/services 等（含 LDAP/SSSD 用户），比直接 cat 更准确。',
    C_PERM, ['getent', '查询'], []),
  cmd('cmd_linux_hub_visudo', '安全编辑 sudoers 配置', 'sudo visudo -c',
    'visudo 编辑 /etc/sudoers 时会做语法校验，避免写错导致无法 sudo；-c 仅检查语法。',
    C_PERM, ['visudo', 'sudo'], []),
  cmd('cmd_linux_hub_acl', '查看与设置文件 ACL', 'setfacl -m u:app:rwx /opt/app && getfacl /opt/app',
    '在基础 ugo 权限之外为指定用户/组细粒度授权；-R 递归，-x 删除某条 ACL 规则。',
    C_PERM, ['setfacl', 'getfacl'], []),

  // ==================== 进程与作业管理 ====================
  cmd('cmd_linux_hub_ps', '查看所有进程详情', 'ps -ef',
    '显示 UID、PID、PPID、启动时间与完整命令行；排查服务是否启动、父子进程关系的基本命令。',
    C_PROC, ['ps', '进程'], P_PS),
  cmd('cmd_linux_hub_ps_tree', '树状查看进程父子关系', 'ps -ef --forest',
    '以缩进树形展示进程派生关系，定位某个守护进程由哪个父进程拉起时非常直观。',
    C_PROC, ['ps', '进程树'], []),
  cmd('cmd_linux_hub_top', '动态查看系统负载与进程', 'top',
    '实时显示 CPU、内存、负载与进程排名；交互按键：P 按 CPU 排序、M 按内存排序、k 杀进程、q 退出。',
    C_PROC, ['top', '监控'], []),
  cmd('cmd_linux_hub_htop', '增强版交互式进程查看器', 'htop',
    '支持彩色显示、鼠标操作、F4 过滤、F6 排序、F9 发信号；未安装时可用 apt install htop。',
    C_PROC, ['htop', '监控'], []),
  cmd('cmd_linux_hub_pgrep', '按名称查找进程 PID', 'pgrep -af java',
    '-f 匹配完整命令行，-a 同时输出 PID 与命令，-u 按用户筛选；常作为 kill 的前置确认。',
    C_PROC, ['pgrep', 'PID'], []),
  cmd('cmd_linux_hub_pstree', '以树形显示进程', 'pstree -ap',
    '-a 显示命令行参数，-p 显示 PID；快速看清 systemd → 服务 → 子进程的层级。',
    C_PROC, ['pstree', '进程树'], []),
  cmd('cmd_linux_hub_kill', '优雅终止指定进程', 'kill -15 12345',
    '默认发 SIGTERM(15)，给进程留下保存数据与清理资源的机会；无效时再考虑 SIGKILL。',
    C_PROC, ['kill', '进程'], P_KILL),
  cmd('cmd_linux_hub_kill9', '强制终止进程（危险）', 'kill -9 12345',
    '⚠️ SIGKILL 无法被捕获或忽略，进程没有清理机会，可能导致文件损坏或锁残留；仅当 SIGTERM 无效时使用。',
    C_PROC, ['kill', '危险'], []),
  cmd('cmd_linux_hub_pkill', '按名称终止进程（危险）', 'pkill -f "java -jar app.jar"',
    '⚠️ -f 会匹配整条命令行，可能误伤包含相同字符串的进程；先执行 pgrep -af 相同条件确认范围。',
    C_PROC, ['pkill', '危险'], []),
  cmd('cmd_linux_hub_killall', '按进程名终止全部实例', 'sudo killall nginx',
    '向所有名为 nginx 的进程发 SIGTERM；比 pkill -f 更精确（只匹配进程名），但同样建议先确认。',
    C_PROC, ['killall', '危险'], []),
  cmd('cmd_linux_hub_jobs', '查看当前 Shell 的后台作业', 'jobs -l',
    '显示作业编号、PID 与运行状态；配合 %1 引用作业，仅对当前 Shell 启动的后台任务有效。',
    C_PROC, ['jobs', '后台'], []),
  cmd('cmd_linux_hub_bg_fg', '后台运行或调回前台', 'fg %1',
    'Ctrl+Z 暂停任务后，bg %1 让其在后台继续，fg %1 调回前台；%1 为 jobs 显示的作业号。',
    C_PROC, ['bg', 'fg'], []),
  cmd('cmd_linux_hub_nohup', '退出终端后仍保持运行', 'nohup java -jar app.jar > app.log 2>&1 &',
    '忽略 SIGHUP 并放入后台，关闭 SSH 后进程继续运行；生产环境更推荐 systemd 或 tmux 托管。',
    C_PROC, ['nohup', '后台'], []),
  cmd('cmd_linux_hub_disown', '脱离 Shell 作业管理', 'disown -h %1',
    '让后台作业不再受当前 Shell 的 SIGHUP 影响；-h 标记忽略挂起，-a 作用于全部作业。',
    C_PROC, ['disown', '后台'], []),
  cmd('cmd_linux_hub_nice_renice', '调整进程优先级', 'sudo renice -n 10 -p 12345',
    'nice 值范围 -20（最高）到 19（最低），值越大越谦让；renice 修改已运行进程的优先级。',
    C_PROC, ['nice', 'renice'], []),
  cmd('cmd_linux_hub_lsof_port', '查看占用端口的进程', 'sudo lsof -i :8080 -sTCP:LISTEN',
    '列出监听 8080 端口的进程 PID 与用户；lsof -p <pid> 可反查某进程打开的所有文件与连接。',
    C_PROC, ['lsof', '端口'], []),
  cmd('cmd_linux_hub_timeout', '限制命令最长执行时间', 'timeout 30s curl -s https://api.example.com/health',
    '超过 30 秒自动终止命令；-s 指定终止信号，脚本中防止网络请求长期卡死时很有用。',
    C_PROC, ['timeout', '脚本'], []),

  // ==================== 系统信息与性能监控 ====================
  cmd('cmd_linux_hub_uname', '查看内核与系统架构', 'uname -a',
    '输出内核版本、主机名、架构等信息；uname -m 查看 x86_64/aarch64，uname -r 查看内核版本。',
    C_SYS, ['uname', '系统'], []),
  cmd('cmd_linux_hub_os_release', '查看发行版信息', 'cat /etc/os-release',
    '查看 CentOS / Ubuntu / Debian 等发行版名称与版本号；cat /etc/issue 可作补充。',
    C_SYS, ['os-release', '系统'], []),
  cmd('cmd_linux_hub_uptime', '查看运行时长与系统负载', 'uptime',
    '输出当前时间、已运行天数、在线用户数与 1/5/15 分钟平均负载；负载超过 CPU 核数需关注。',
    C_SYS, ['uptime', '负载'], []),
  cmd('cmd_linux_hub_free', '查看内存使用情况', 'free -h',
    '以人类可读单位显示物理内存与 swap；available 列才是真正可用内存，buffers/cache 可被回收。',
    C_SYS, ['free', '内存'], []),
  cmd('cmd_linux_hub_df', '查看各挂载点磁盘空间', 'df -hT',
    '显示文件系统类型、容量、已用、可用、使用率与挂载点；df -i 查看 inode 是否耗尽。',
    C_SYS, ['df', '磁盘'], P_DF),
  cmd('cmd_linux_hub_vmstat', '查看 CPU、内存与 IO 综合状态', 'vmstat 1 5',
    '每 1 秒采样共 5 次；重点看 si/so（swap 换入换出）、wa（IO 等待）、r（运行队列）。',
    C_SYS, ['vmstat', '性能'], []),
  cmd('cmd_linux_hub_iostat', '查看磁盘 IO 统计', 'iostat -xhz 1',
    '-x 输出扩展指标，%util 接近 100% 表示磁盘饱和，await 反映 IO 延迟；需安装 sysstat。',
    C_SYS, ['iostat', 'IO'], []),
  cmd('cmd_linux_hub_mpstat', '查看每个 CPU 核的使用率', 'mpstat -P ALL 1',
    '按核展示 user/system/iowait/idle，排查单核打满或中断分布不均；属于 sysstat 工具包。',
    C_SYS, ['mpstat', 'CPU'], []),
  cmd('cmd_linux_hub_sar', '查看历史性能数据', 'sar -u 1 3',
    '实时采样或读取 /var/log/sa/ 下的历史记录：-u CPU、-r 内存、-n DEV 网络、-d 磁盘。',
    C_SYS, ['sar', '性能'], []),
  cmd('cmd_linux_hub_lscpu', '查看 CPU 硬件信息', 'lscpu',
    '显示架构、CPU 核数、线程数、插槽数、缓存与虚拟化支持；nproc 可只输出逻辑核数。',
    C_SYS, ['lscpu', 'CPU'], []),
  cmd('cmd_linux_hub_dmesg', '查看内核环形日志', 'dmesg -T | tail -100',
    '-T 显示人类可读时间戳；排查 OOM Kill、磁盘错误、网卡异常与驱动问题时必看。',
    C_SYS, ['dmesg', '内核'], []),
  cmd('cmd_linux_hub_journalctl', '查看 systemd 服务日志', 'journalctl -u nginx -n 100 --no-pager',
    '-u 按服务过滤，-n 限制行数，-f 实时跟随，--since "1 hour ago" 按时间筛选。',
    C_SYS, ['journalctl', '日志'], []),
  cmd('cmd_linux_hub_journalctl_err', '查看本次启动的错误日志', 'journalctl -b -p err --no-pager',
    '-b 限定当前启动周期，-p err 只显示 error 及以上级别，快速定位服务启动失败原因。',
    C_SYS, ['journalctl', '排障'], []),
  cmd('cmd_linux_hub_env', '查看全部环境变量', 'env | sort',
    '按名称排序输出环境变量；排查 PATH、JAVA_HOME、LANG 异常时常用，grep 过滤具体变量。',
    C_SYS, ['env', '变量'], []),
  cmd('cmd_linux_hub_date', '查看或格式化系统时间', 'date "+%Y-%m-%d %H:%M:%S %Z"',
    '输出格式化当前时间；date -d "2026-12-31" +%s 换算时间戳，date -s 需 root 修改系统时间。',
    C_SYS, ['date', '时间'], []),
  cmd('cmd_linux_hub_timedatectl', '查看时区与 NTP 同步状态', 'timedatectl status',
    '检查系统时间、时区与网络时间同步是否开启；timedatectl set-timezone Asia/Shanghai 设置时区。',
    C_SYS, ['timedatectl', '时区'], []),
  cmd('cmd_linux_hub_watch', '周期性重复执行命令', 'watch -n 2 "df -h /"',
    '每 2 秒刷新一次命令输出，用于持续观察磁盘、队列或连接数变化；Ctrl+C 退出。',
    C_SYS, ['watch', '监控'], []),
  cmd('cmd_linux_hub_who_last', '查看登录用户与历史登录', 'who && last -n 10',
    'who 显示当前在线会话，last 显示最近登录记录，lastb 可查看失败登录尝试（安全排查）。',
    C_SYS, ['who', 'last'], []),

  // ==================== 磁盘、分区与挂载 ====================
  cmd('cmd_linux_hub_lsblk', '查看块设备与分区树', 'lsblk -f',
    '以树形列出磁盘、分区、文件系统类型与 UUID；-f 显示 FSTYPE/LABEL/UUID，挂载前先看。',
    C_DISK, ['lsblk', '分区'], []),
  cmd('cmd_linux_hub_mount', '查看已挂载文件系统', 'mount | column -t',
    '列出当前所有挂载点及其选项；按类型过滤可写 mount -t ext4 或 mount | grep /data。',
    C_DISK, ['mount', '挂载'], []),
  cmd('cmd_linux_hub_mount_disk', '挂载分区到目录', 'sudo mount /dev/sdb1 /data',
    '将分区挂载到已存在的空目录；指定类型与选项可写 mount -t ext4 -o noatime /dev/sdb1 /data。',
    C_DISK, ['mount', '挂载'], []),
  cmd('cmd_linux_hub_umount', '卸载挂载点（危险）', 'sudo umount /data',
    '⚠️ 卸载前确保无进程正在使用该目录（否则报 target is busy）；fuser -vm /data 可查占用进程。',
    C_DISK, ['umount', '危险'], []),
  cmd('cmd_linux_hub_findmnt', '按挂载点或设备查询', 'findmnt -T /data',
    '查询指定路径所在的挂载点与挂载选项，比解析 mount 输出更清晰；-t xfs 按类型筛选。',
    C_DISK, ['findmnt', '挂载'], []),
  cmd('cmd_linux_hub_blkid', '查看分区 UUID 与文件系统', 'sudo blkid',
    '输出各分区的 UUID、TYPE 与 LABEL；配置 /etc/fstab 时推荐使用 UUID 而非 /dev/sdX。',
    C_DISK, ['blkid', 'UUID'], []),
  cmd('cmd_linux_hub_fdisk', '查看与编辑 MBR 分区表（危险）', 'sudo fdisk -l',
    '⚠️ 不带参数的 fdisk /dev/sdb 进入交互分区编辑，误操作会破坏分区表；仅查看时加 -l。',
    C_DISK, ['fdisk', '危险'], []),
  cmd('cmd_linux_hub_mkfs', '格式化分区（极危险）', 'sudo mkfs.ext4 -F /dev/sdb1',
    '⚠️⚠️ 格式化会清空分区全部数据且不可恢复，执行前必须反复核对设备名（sdb 还是 sda）。',
    C_DISK, ['mkfs', '危险'], []),
  cmd('cmd_linux_hub_fsck', '检查并修复文件系统（危险）', 'sudo fsck -f /dev/sdb1',
    '⚠️ 修复前须先卸载分区；-f 强制检查，-y 自动确认。对根分区应在单用户模式或救援环境执行。',
    C_DISK, ['fsck', '危险'], []),
  cmd('cmd_linux_hub_dd', '底层按块复制/写盘（极危险）', 'sudo dd if=/dev/zero of=/tmp/testfile bs=1M count=100 oflag=direct',
    '⚠️⚠️ if 输入、of 输出，写错设备名会瞬间摧毁系统；常用于测盘速或制作启动盘，务必核对三遍。',
    C_DISK, ['dd', '危险'], []),
  cmd('cmd_linux_hub_fstab', '查看开机自动挂载配置', 'cat /etc/fstab',
    '每行六字段：设备/UUID、挂载点、类型、选项、dump、fsck 顺序；改错可能导致系统无法启动，先 mount -a 验证。',
    C_DISK, ['fstab', '挂载'], []),
  cmd('cmd_linux_hub_sync', '强制刷写磁盘缓存', 'sync',
    '把内存中的脏数据立即写入磁盘；拔盘或断电前执行，也常用于基准测试前清空缓存影响。',
    C_DISK, ['sync', '磁盘'], []),
  cmd('cmd_linux_hub_xxd', '以十六进制查看二进制文件', 'xxd -l 256 /opt/app/data.bin',
    '查看文件头魔数或二进制内容；xxd -r 可把十六进制还原为二进制，hexdump -C 为同类工具。',
    C_DISK, ['xxd', '二进制'], []),

  // ==================== 压缩归档与文件传输 ====================
  cmd('cmd_linux_hub_tar_create', '打包并用 gzip 压缩', 'tar -czvf app-$(date +%F).tar.gz /opt/app',
    '创建 .tar.gz 归档；-c 创建、-z gzip、-v 显示过程、-f 指定文件名；排除日志可加 --exclude="*.log"。',
    C_ARCHIVE, ['tar', '打包'], P_TAR),
  cmd('cmd_linux_hub_tar_extract', '解压到指定目录', 'tar -xzvf app.tar.gz -C /opt/restore',
    '解压 .tar.gz 到 /opt/restore（目录需预先存在）；.tar.bz2 用 -j，.tar.xz 用 -J。',
    C_ARCHIVE, ['tar', '解压'], []),
  cmd('cmd_linux_hub_tar_list', '查看归档内容而不解压', 'tar -tzf app.tar.gz | head -30',
    '先列出归档内路径结构，确认没有绝对路径或意外目录后再解压，避免覆盖系统文件。',
    C_ARCHIVE, ['tar', '查看'], []),
  cmd('cmd_linux_hub_gzip', '压缩/解压单个文件', 'gzip -k app.log && gunzip -k app.log.gz',
    'gzip 默认删除原文件，加 -k 保留；-d 等同于 gunzip，zcat 可直接查看压缩文本内容。',
    C_ARCHIVE, ['gzip', '压缩'], []),
  cmd('cmd_linux_hub_xz', 'xz 高压缩比压缩', 'xz -k -T 0 large.dump',
    'xz 压缩比通常高于 gzip，适合大文件归档；-T 0 使用全部 CPU 核心加速，解压用 unxz 或 xz -d。',
    C_ARCHIVE, ['xz', '压缩'], []),
  cmd('cmd_linux_hub_zip', '打包为 zip 归档', 'zip -r app.zip /opt/app -x "*.log"',
    '-r 递归打包，-x 排除匹配文件；解压用 unzip app.zip -d /opt/restore，兼容 Windows。',
    C_ARCHIVE, ['zip', '压缩'], []),
  cmd('cmd_linux_hub_unzip', '解压 zip 并查看目录', 'unzip -l app.zip',
    '-l 列出内容、-d 指定解压目录、-o 覆盖不提示；unzip -t 可测试归档完整性。',
    C_ARCHIVE, ['unzip', '解压'], []),
  cmd('cmd_linux_hub_rsync_local', '本地目录增量同步', 'rsync -av --delete /opt/app/ /backup/app/',
    '⚠️ 源目录末尾斜杠表示同步目录内容；--delete 会删除目标端多余文件，先加 -n 预演。',
    C_ARCHIVE, ['rsync', '同步'], P_RSYNC),
  cmd('cmd_linux_hub_rsync_remote', '通过 SSH 同步到远程主机', 'rsync -avz -P -e "ssh -p 22" /opt/app/ user@host:/opt/app/',
    '增量传输只同步变化部分，适合大目录发布与备份；-P 显示进度并支持断点续传。',
    C_ARCHIVE, ['rsync', '远程'], []),
  cmd('cmd_linux_hub_scp', '通过 SSH 复制文件', 'scp -P 22 app.tar.gz user@192.168.1.10:/tmp/',
    '基于 SSH 的安全拷贝；从远程拉回只需调换源与目标位置，大文件建议用 rsync 以支持续传。',
    C_ARCHIVE, ['scp', '传输'], []),
  cmd('cmd_linux_hub_sftp', '交互式安全文件传输', 'sftp user@192.168.1.10',
    '进入交互后可用 put/get/ls/cd/mkdir/rm；适合临时上传下载且需要浏览远端目录的场景。',
    C_ARCHIVE, ['sftp', '传输'], []),
  cmd('cmd_linux_hub_shred', '安全覆写敏感文件（危险）', 'shred -u -z -n 3 secret.key',
    '⚠️ 多次随机覆写再删除，防止数据恢复；对 SSD / 日志型文件系统效果有限，执行不可撤销。',
    C_ARCHIVE, ['shred', '危险'], []),

  // ==================== 网络与远程连接 ====================
  cmd('cmd_linux_hub_ssh', 'SSH 登录远程主机', 'ssh -p 22 app@192.168.1.10',
    '首次连接会确认主机指纹；~/.ssh/config 可为常用主机配置别名、端口、用户与私钥。',
    C_NET, ['ssh', '远程'], P_SSH),
  cmd('cmd_linux_hub_ssh_copy_id', '复制公钥实现免密登录', 'ssh-copy-id -i ~/.ssh/id_ed25519.pub app@192.168.1.10',
    '把本机公钥追加到远端 ~/.ssh/authorized_keys；执行前先用 ssh-keygen 生成密钥对。',
    C_NET, ['ssh', '免密'], []),
  cmd('cmd_linux_hub_ssh_keygen', '生成 SSH 密钥对', 'ssh-keygen -t ed25519 -C "396732521@qq.com"',
    '生成 ed25519 公私钥（推荐）；-f 指定路径，-N "" 设置空密码，私钥务必妥善保管。',
    C_NET, ['ssh-keygen', '密钥'], []),
  cmd('cmd_linux_hub_ssh_tunnel', '本地端口转发访问内网服务', 'ssh -N -L 18080:127.0.0.1:8080 app@jump-host',
    '把远端内网 8080 映射到本地 18080，浏览器访问 localhost:18080 即可；-R 为反向转发。',
    C_NET, ['ssh', '端口转发'], []),
  cmd('cmd_linux_hub_ssh_config', '配置 SSH 免密与别名', 'cat ~/.ssh/config',
    '可配置 Host 别名、HostName、User、Port、IdentityFile 与 ServerAliveInterval，简化长命令。',
    C_NET, ['ssh', '配置'], []),
  cmd('cmd_linux_hub_wget', '命令行下载文件', 'wget -c -O app.tar.gz https://example.com/app.tar.gz',
    '-c 断点续传，-O 指定输出名，-q 静默；批量镜像站点可用 wget -r -np。',
    C_NET, ['wget', '下载'], []),
  cmd('cmd_linux_hub_curl_head', '查看 HTTP 响应头', 'curl -sI https://example.com',
    '-I 只发 HEAD 请求，-s 静默进度；检查状态码、重定向与缓存头时非常快。',
    C_NET, ['curl', 'HTTP'], P_CURL),
  cmd('cmd_linux_hub_curl_post', '发送 POST JSON 请求', 'curl -s -X POST -H "Content-Type: application/json" -d \'{"name":"test"}\' https://api.example.com/items',
    '调试 REST 接口常用；加上 -v 可查看完整请求与响应头，-i 显示响应头。',
    C_NET, ['curl', '接口'], []),
  cmd('cmd_linux_hub_nc', 'netcat 端口探测与临时传输', 'nc -vz 192.168.1.10 8080',
    '-v 详细输出、-z 只扫描不发送数据；nc -l 8080 可临时监听端口接收数据，排障后及时关闭。',
    C_NET, ['nc', '端口'], []),
  cmd('cmd_linux_hub_ip', '查看与配置网卡地址', 'ip -br addr',
    '简洁列出所有网卡与 IP；ip route 查看路由，ip link set eth0 up/down 启停网卡（需 root）。',
    C_NET, ['ip', '网卡'], []),
  cmd('cmd_linux_hub_ss', '查看监听端口与连接', 'ss -tlnp',
    '-t TCP、-l 监听、-n 数字端口、-p 显示进程；排查端口占用比 netstat 更快。',
    C_NET, ['ss', '端口'], []),
  cmd('cmd_linux_hub_ufw', 'Ubuntu 防火墙放行端口', 'sudo ufw allow 8080/tcp',
    '放行 TCP 8080；ufw status numbered 查看规则编号，ufw delete <编号> 删除规则。修改前确认 SSH 端口已放行。',
    C_NET, ['ufw', '防火墙'], []),
  cmd('cmd_linux_hub_firewalld', 'CentOS/RHEL 防火墙放行端口', 'sudo firewall-cmd --permanent --add-port=8080/tcp && sudo firewall-cmd --reload',
    '--permanent 永久生效，改完必须 --reload；--list-ports 查看已开放端口。',
    C_NET, ['firewall-cmd', '防火墙'], []),
  cmd('cmd_linux_hub_tmux', '创建持久会话防止断连中断', 'tmux new -s deploy',
    'Ctrl+B 再按 D 脱离会话，tmux attach -t deploy 重新接入；比 nohup 更适合长时间交互操作。',
    C_NET, ['tmux', '会话'], []),

  // ==================== Shell 环境、变量与帮助 ====================
  cmd('cmd_linux_hub_bash', '以调试模式运行脚本', 'bash -x deploy.sh',
    '-x 逐条打印展开后的执行命令，定位脚本逻辑错误最有效；-n 只检查语法不执行。',
    C_SHELL, ['bash', '调试'], []),
  cmd('cmd_linux_hub_set_strict', '开启严格脚本模式', 'set -euo pipefail',
    '-e 遇错即退、-u 引用未定义变量即报错、-o pipefail 管道任一环节失败即失败；生产脚本强烈建议放在开头。',
    C_SHELL, ['set', '脚本'], []),
  cmd('cmd_linux_hub_source', '使配置文件立即生效', 'source ~/.bashrc',
    '在当前 Shell 中读取并执行脚本（也可用 . ~/.bashrc）；新开终端会自动加载，无需重复执行。',
    C_SHELL, ['source', '环境变量'], P_ENV),
  cmd('cmd_linux_hub_export', '设置并导出环境变量', 'export JAVA_HOME=/usr/lib/jvm/java-17-openjdk',
    '导出的变量对子进程可见；仅当前 Shell 使用可不加 export，写入 ~/.bashrc 才能永久生效。',
    C_SHELL, ['export', '环境变量'], []),
  cmd('cmd_linux_hub_path', '追加目录到 PATH', 'export PATH="$PATH:/opt/app/bin"',
    '临时追加可执行程序搜索路径；永久生效写入 ~/.bashrc 或 /etc/profile.d/*.sh。',
    C_SHELL, ['PATH', '环境变量'], []),
  cmd('cmd_linux_hub_alias', '查看或定义命令别名', 'alias ll="ls -lah"',
    '不带参数列出全部别名；alias 仅当前会话有效，写入 ~/.bashrc 永久生效，unalias ll 取消。',
    C_SHELL, ['alias', '快捷'], []),
  cmd('cmd_linux_hub_history', '查看命令历史', 'history | tail -50',
    '显示带编号的历史命令；!123 重新执行第 123 条，!! 重复上一条，Ctrl+R 反向搜索历史。',
    C_SHELL, ['history', '历史'], []),
  cmd('cmd_linux_hub_type', '判断命令来源', 'type ls',
    '显示命令是别名、Shell 内建、函数还是外部可执行文件；which 只查外部路径，type 更全面。',
    C_SHELL, ['type', 'which'], []),
  cmd('cmd_linux_hub_man', '查看命令手册', 'man find',
    '打开 man 手册页：空格翻页、/关键字 搜索、q 退出；man 5 passwd 查看配置文件格式说明。',
    C_SHELL, ['man', '帮助'], []),
  cmd('cmd_linux_hub_help', '查看 Shell 内建命令帮助', 'help read',
    'man 通常只有外部命令手册，cd / export / read 等内建命令用 help 查看用法。',
    C_SHELL, ['help', '帮助'], []),
  cmd('cmd_linux_hub_apropos', '按关键字搜索手册页', 'apropos "compress"',
    '在全部 man 手册的简介中检索关键字，忘记具体命令名时用来查找相关工具。',
    C_SHELL, ['apropos', '帮助'], []),
  cmd('cmd_linux_hub_shellcheck', '静态检查 Shell 脚本', 'shellcheck -x deploy.sh',
    '检测未加引号的变量、未检查返回值、常见语法陷阱等；-x 跟随 source 的外部脚本。',
    C_SHELL, ['shellcheck', '静态检查'], []),
  cmd('cmd_linux_hub_locale', '查看与设置字符编码', 'locale',
    '确认 LANG/LC_ALL 是否为 UTF-8；中文乱码时可临时 export LANG=C.UTF-8 或安装语言包。',
    C_SHELL, ['locale', '编码'], []),

  // ==================== Shell 脚本编程与流程控制 ====================
  cmd('cmd_linux_hub_if', '条件判断语法模板', 'if [ -f "/etc/hosts" ]; then echo "exists"; else echo "missing"; fi',
    '常用测试：-f 文件存在、-d 目录存在、-n 字符串非空、-z 字符串为空、-eq 数值相等；推荐用 [[ ]] 避免空变量问题。',
    C_SCRIPT, ['if', 'test'], []),
  cmd('cmd_linux_hub_for', '遍历文件列表循环', 'for f in *.log; do echo "== $f =="; wc -l "$f"; done',
    '遍历通配符结果时务必给变量加双引号，避免文件名含空格被拆词；也可写 for i in {1..10}。',
    C_SCRIPT, ['for', '循环'], []),
  cmd('cmd_linux_hub_while_read', '按行读取文件', 'while IFS= read -r line; do echo "$line"; done < input.txt',
    '逐行处理文本的标准写法：IFS= 保留行首行尾空白，-r 阻止反斜杠转义，重定向放在 done 后避免子 Shell 问题。',
    C_SCRIPT, ['while', 'read'], []),
  cmd('cmd_linux_hub_case', '多分支匹配', 'case "$1" in start) echo "starting";; stop) echo "stopping";; *) echo "usage";; esac',
    '适合参数分发与文件扩展名判断，每个分支以 ;; 结束，*) 为默认分支。',
    C_SCRIPT, ['case', '分支'], []),
  cmd('cmd_linux_hub_function', '定义并调用函数', 'greet() { echo "Hello, $1"; }; greet World',
    '函数内 $1/$2 为位置参数，$@ 为全部参数（推荐用 "$@" 保留空格）；local 声明局部变量。',
    C_SCRIPT, ['function', '函数'], []),
  cmd('cmd_linux_hub_arithmetic', '整数算术运算', 'echo $(( (10 + 5) * 2 ))',
    'Bash 仅支持整数运算，浮点计算需借助 awk 或 bc；((i++)) 用于自增，let 也可求值。',
    C_SCRIPT, ['算术', 'expr'], []),
  cmd('cmd_linux_hub_heredoc', '多行文本块输入', 'cat <<EOF > app.conf\nserver_port=8080\nEOF',
    'here-doc 常用于生成配置文件；用 <<\'EOF\' 加引号可关闭变量展开，保留 $VAR 原文。',
    C_SCRIPT, ['heredoc', '配置'], []),
  cmd('cmd_linux_hub_trap', '捕获信号做清理', 'trap "echo cleanup; rm -f /tmp/lock" EXIT INT TERM',
    '脚本退出或被 Ctrl+C/terminate 时自动释放锁文件、临时目录等资源，避免残留。',
    C_SCRIPT, ['trap', '清理'], []),
  cmd('cmd_linux_hub_getopts', '解析脚本命令行选项', 'while getopts ":f:o:" opt; do case "$opt" in f) FILE="$OPTARG";; o) OUT="$OPTARG";; esac; done',
    '标准选项解析模板：选项字母后带冒号表示该选项需要参数，":f:" 开头的冒号启用静默错误处理。',
    C_SCRIPT, ['getopts', '参数'], []),
  cmd('cmd_linux_hub_read', '读取用户输入', 'read -r -p "Continue? [y/N] " ans',
    '-p 显示提示，-r 保留反斜杠，-s 隐藏输入（密码场景），-t 5 设置 5 秒超时。',
    C_SCRIPT, ['read', '交互'], []),
  cmd('cmd_linux_hub_exit_code', '检查上一条命令返回值', 'command || { echo "failed" >&2; exit 1; }',
    '$? 为上一条命令退出码，0 成功、非 0 失败；>&2 把错误提示输出到 stderr，配合 set -e 使用。',
    C_SCRIPT, ['exit', '错误码'], []),
  cmd('cmd_linux_hub_regex', 'Bash 正则匹配', 'if [[ "app-1.2.3.tar.gz" =~ ^app-([0-9.]+)\.tar\.gz$ ]]; then echo "${BASH_REMATCH[1]}"; fi',
    '[[ str =~ regex ]] 做正则匹配，捕获组结果保存在 BASH_REMATCH 数组；注意正则右侧不要加引号。',
    C_SCRIPT, ['regex', '正则'], []),
  cmd('cmd_linux_hub_array', '数组定义与遍历', 'items=("a" "b" "c"); for x in "${items[@]}"; do echo "$x"; done',
    '${#items[@]} 获取长度，${items[0]} 取首个元素；遍历务必使用 "${items[@]}" 加双引号。',
    C_SCRIPT, ['array', '数组'], []),

  // ==================== 定时任务、服务与软件包 ====================
  cmd('cmd_linux_hub_crontab_list', '查看定时任务', 'crontab -l',
    '列出当前用户的 crontab；-u app 查看指定用户，root 可管理系统级 /etc/crontab 与 /etc/cron.d/。',
    C_SERVICE, ['crontab', '定时'], P_CRONTAB),
  cmd('cmd_linux_hub_crontab_edit', '编辑定时任务', 'crontab -e',
    '五段cron表达式示例：0 2 * * * /opt/app/backup.sh >> /var/log/backup.log 2>&1；注意 cron 的 PATH 极简，脚本建议写绝对路径。',
    C_SERVICE, ['crontab', '定时'], []),
  cmd('cmd_linux_hub_systemctl_status', '查看服务运行状态', 'systemctl status nginx',
    '显示 active(running)/inactive/failed、主进程 PID 与最近日志；按 q 退出分页。',
    C_SERVICE, ['systemctl', '服务'], P_SYSTEMCTL),
  cmd('cmd_linux_hub_systemctl_restart', '重启服务并设置自启', 'sudo systemctl enable --now nginx',
    'enable --now 一步完成开机自启与立即启动；修改配置后先 systemctl reload nginx 优雅重载更稳妥。',
    C_SERVICE, ['systemctl', '服务'], []),
  cmd('cmd_linux_hub_systemctl_list', '列出所有运行中的服务', 'systemctl list-units --type=service --state=running',
    '查看当前活动服务；--failed 列出失败单元，配合 systemctl reset-failed 清理失败计数。',
    C_SERVICE, ['systemctl', '服务'], []),
  cmd('cmd_linux_hub_systemctl_daemon', '重载 systemd 单元配置', 'sudo systemctl daemon-reload',
    '修改 /etc/systemd/system/*.service 后必须执行，否则 start/enable 仍使用旧配置；再 restart 生效。',
    C_SERVICE, ['systemctl', '配置'], []),
  cmd('cmd_linux_hub_service', '兼容旧版 SysV 服务管理', 'sudo service nginx restart',
    '在无 systemd 的老系统或容器中可用；等价 /etc/init.d/nginx restart。',
    C_SERVICE, ['service', '服务'], []),
  cmd('cmd_linux_hub_systemd_analyze', '分析系统启动耗时', 'systemd-analyze blame | head -20',
    '按耗时排序列出启动最慢的服务，systemd-analyze critical-chain 查看关键启动链。',
    C_SERVICE, ['systemd-analyze', '性能'], []),
  cmd('cmd_linux_hub_logrotate', '手动触发日志轮转', 'sudo logrotate -f /etc/logrotate.d/nginx',
    '-f 强制轮转，-d 调试预演不实际改动；/etc/logrotate.conf 配置全局轮转周期与保留份数。',
    C_SERVICE, ['logrotate', '日志'], []),
  cmd('cmd_linux_hub_apt_update', '刷新 apt 软件源索引', 'sudo apt update',
    'Debian/Ubuntu 安装软件前先执行；sudo apt list --upgradable 查看可升级包。',
    C_SERVICE, ['apt', '软件包'], P_APT),
  cmd('cmd_linux_hub_apt_install', '安装软件包', 'sudo apt install -y vim curl jq',
    '-y 自动确认；安装指定版本可写 apt install -y nginx=1.24.*。',
    C_SERVICE, ['apt', '软件包'], []),
  cmd('cmd_linux_hub_apt_clean', '清理 apt 缓存与无用依赖', 'sudo apt autoremove -y && sudo apt clean',
    'autoremove 删除不再被依赖的包，clean 清空 /var/cache/apt/archives 中的下载缓存，释放磁盘空间。',
    C_SERVICE, ['apt', '清理'], []),
  cmd('cmd_linux_hub_dpkg', '查询或安装本地 deb 包', 'dpkg -l | grep nginx',
    'dpkg -l 列出已安装包，-i 安装本地 .deb，-L 列出包内文件，-S 查询文件属于哪个包。',
    C_SERVICE, ['dpkg', '软件包'], []),
  cmd('cmd_linux_hub_yum_dnf', 'RHEL/CentOS 安装软件包', 'sudo dnf install -y vim curl',
    'CentOS 8+/Rocky/Alma 用 dnf（兼容 yum 别名）；yum/dnf clean all 清理缓存，dnf update 升级全部包。',
    C_SERVICE, ['dnf', 'yum'], []),
  cmd('cmd_linux_hub_rpm', '查询 RPM 包信息', 'rpm -qa | grep nginx',
    '-qa 列出全部已安装包，-ql 列出包内文件，-qf 查询文件归属；安装本地包用 rpm -ivh。',
    C_SERVICE, ['rpm', '软件包'], []),
  cmd('cmd_linux_hub_make', '按 Makefile 编译项目', 'make -j$(nproc)',
    '-j 指定并行编译任务数，$(nproc) 取 CPU 核数可显著加速；make clean 清理构建产物。',
    C_SERVICE, ['make', '编译'], []),
  cmd('cmd_linux_hub_shutdown', '定时重启或关机（危险）', 'sudo shutdown -r +5',
    '⚠️ +5 表示 5 分钟后重启并通知已登录用户；sudo shutdown -c 取消计划，now 立即执行。生产环境先摘流量。',
    C_SERVICE, ['shutdown', '危险'], [])
];

function currentSettings() {
  try {
    if (fs.existsSync(USER_DATA)) {
      const local = JSON.parse(fs.readFileSync(USER_DATA, 'utf8'));
      if (local.settings && local.settings.theme && local.settings.bg) {
        return { theme: local.settings.theme, bg: local.settings.bg };
      }
    }
  } catch (_) {}
  return { theme: 'dark', bg: 'default' };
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
