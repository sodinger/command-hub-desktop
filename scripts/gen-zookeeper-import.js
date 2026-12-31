// 生成 Command Hub 可导入的 ZooKeeper 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-zookeeper-import.js          生成 data/ 目录下的 zookeeper-commands-import.json
//   node scripts/gen-zookeeper-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_zk_hub_* / cmd_zk_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观
//   - 危险命令（deleteall / rmr / setAcl / zkCleanup 等）在用途说明中明确标注风险

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'zookeeper-commands-import.json');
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

const PARENT = 'cat_zk_hub';
const C_SERVER = 'cat_zk_hub_server';
const C_CLIENT = 'cat_zk_hub_client';
const C_READ = 'cat_zk_hub_read';
const C_WRITE = 'cat_zk_hub_write';
const C_ACL = 'cat_zk_hub_acl';
const C_QUOTA = 'cat_zk_hub_quota';
const C_FOUR = 'cat_zk_hub_fourlw';
const C_CLUSTER = 'cat_zk_hub_cluster';
const C_LOG = 'cat_zk_hub_log';
const C_TROUBLE = 'cat_zk_hub_trouble';

const categories = [
  cat(PARENT, 'ZooKeeper 常用命令', null, 10, '#17a673'),
  cat(C_SERVER, '服务端启动与运维', PARENT, 0, '#17a673'),
  cat(C_CLIENT, '客户端连接与会话', PARENT, 1, '#0ea5e9'),
  cat(C_READ, 'znode 查询与监听', PARENT, 2, '#38bdf8'),
  cat(C_WRITE, 'znode 创建与修改', PARENT, 3, '#818cf8'),
  cat(C_ACL, 'ACL 权限与安全', PARENT, 4, '#a78bfa'),
  cat(C_QUOTA, '配额与子节点限制', PARENT, 5, '#c084fc'),
  cat(C_FOUR, '四字命令与监控', PARENT, 6, '#fbbf24'),
  cat(C_CLUSTER, '集群与选举运维', PARENT, 7, '#fb923c'),
  cat(C_LOG, '事务日志与快照维护', PARENT, 8, '#2dd4bf'),
  cat(C_TROUBLE, '故障排查与自动化', PARENT, 9, '#fb7185')
];

const P_ZKCLI = [
  ['-server <host:port>', '指定服务端地址，可逗号分隔多个地址实现故障切换'],
  ['-timeout <ms>', '会话超时毫秒数，默认 10000'],
  ['-D <property=value>', '传递 JVM 系统属性，如 -Dzookeeper.sasl.client=false'],
  ['-cp <path>', '追加 classpath（加载 JAAS 配置或依赖包）']
];
const P_CREATE = [
  ['-e', '创建临时（ephemeral）节点，会话结束自动删除，不能有子节点'],
  ['-s', '创建顺序（sequential）节点，自动在路径后追加 10 位递增序号'],
  ['-e -s', '临时顺序节点，分布式锁 / Leader 选举的基础原语'],
  ['-c', '容器节点（3.5+），最后一个子节点删除后自动清理'],
  ['-t <ttlMs>', 'TTL 节点（3.6+，需开启 extendedTypesEnabled），到期且无子节点时自动删除']
];
const P_SET = [
  ['-s', '输出更新后节点的 stat 信息（含新 version / czxid / mzxid）'],
  ['-v <version>', '按版本号做 CAS 更新，版本不匹配报 BadVersion，防止并发覆盖']
];
const P_GET = [
  ['-s', '同时输出节点 stat 元数据（czxid / mzxid / version / ctime / ephemeralOwner 等）'],
  ['-w', '对该节点设置一次性数据变更 watch，变更时打印 WATCHER 事件'],
  ['-e', '使用编码格式输出（zkCli 3.6+）']
];
const P_LS = [
  ['-s', '同时输出每个子节点的 stat 摘要'],
  ['-R', '递归列出整棵子树（3.5+）'],
  ['-w', '对子节点列表设置一次性 watch']
];
const P_FOURLW = [
  ['ruok', '返回 imok 表示进程存活（不代表可正常选举）'],
  ['stat', '输出版本、延迟、连接数、收发包与大致 Leader/Follower 角色'],
  ['mntr', 'Prometheus 友好的监控指标：zk_avg_latency、zk_outstanding_requests、zk_znode_count 等'],
  ['srvr', '输出服务端详细状态且不带客户端连接明细'],
  ['conf', '输出生效的 zoo.cfg 配置'],
  ['cons', '列出所有客户端连接的 IP、会话 ID 与待处理请求数'],
  ['crst', '重置所有连接的统计信息'],
  ['dump', '输出 Leader 的未提交提案与会话信息（仅 Leader 可用，量大慎用）'],
  ['envi', '输出服务端进程环境变量'],
  ['wchs / wchc / wchp', '分别输出 watch 汇总 / 按会话分组 / 按路径分组']
];
const P_QUOTA = [
  ['-n <n>', '设置子节点数量软限制（超限仅记日志不阻止写入）'],
  ['-b <bytes>', '设置节点数据总字节软限制'],
  ['-N <n>', '子节点数量硬限制（3.5+，超限抛 QuotaExceededException）'],
  ['-B <bytes>', '数据字节硬限制（3.5+）'],
  ['listquota <path>', '查看指定路径配额'],
  ['delquota [-n|-b|-N|-B] <path>', '删除全部或指定类型配额']
];
const P_ACL = [
  ['scheme:id:perm', 'ACL 三元组格式：scheme（world/ip/auth/digest/x509）、id、权限 cd rwa'],
  ['c / d / r / w / a', 'CREATE / DELETE / READ / WRITE / ADMIN 权限位'],
  ['world:anyone:cdrwa', '所有人可读写（默认，生产环境不推荐）'],
  ['auth::cdrwa', '授予已通过 addauth 认证的所有用户（需先 addauth）'],
  ['digest:<user>:<base64sha1>:cdrwa', '按用户摘要精确授权'],
  ['ip:<ip或网段>:cdrwa', '按来源 IP 授权，如 ip:10.0.0.0/8:cdrwa']
];
const P_SERVER = [
  ['start', '后台启动 ZooKeeper 服务'],
  ['start-foreground', '前台启动并直接输出日志，便于排查启动失败'],
  ['stop', '停止服务'],
  ['restart', '重启服务'],
  ['status', '查看角色（leader / follower / standalone / not running）'],
  ['version', '输出 ZooKeeper 版本信息']
];

const commands = [
  // ==================== 服务端启动与运维 ====================
  cmd('cmd_zk_hub_server_start', '后台启动 ZooKeeper', 'zkServer.sh start',
    '使用默认 zoo.cfg 后台启动服务；集群模式需先确保各节点 dataDir 下的 myid 与 server.x 配置正确。',
    C_SERVER, ['zkServer', '启动'], P_SERVER),
  cmd('cmd_zk_hub_server_fg', '前台启动查看日志', 'zkServer.sh start-foreground',
    '前台运行并把日志直接打到控制台，启动失败、端口冲突或 Leader 选举异常时优先用此命令定位。',
    C_SERVER, ['zkServer', '启动', '调试'], []),
  cmd('cmd_zk_hub_server_stop', '停止 ZooKeeper', 'zkServer.sh stop',
    '优雅停止当前节点服务；集群中逐个滚动重启以避免多数派丢失。',
    C_SERVER, ['zkServer', '停止'], []),
  cmd('cmd_zk_hub_server_restart', '重启 ZooKeeper', 'zkServer.sh restart',
    '先 stop 再 start；⚠️ 集群环境请勿同时重启多数节点，否则服务不可用。',
    C_SERVER, ['zkServer', '重启'], []),
  cmd('cmd_zk_hub_server_status', '查看服务角色与状态', 'zkServer.sh status',
    '输出_MODE: leader / follower / standalone，或 ERROR: zookeeper not running；是确认节点角色的最快方式。',
    C_SERVER, ['zkServer', 'status', 'leader'], []),
  cmd('cmd_zk_hub_server_version', '查看 ZooKeeper 版本', 'zkServer.sh version',
    '输出客户端与服务端版本、构建信息，排查客户端/服务端版本不兼容问题。',
    C_SERVER, ['zkServer', '版本'], []),
  cmd('cmd_zk_hub_server_config', '指定配置文件启动', 'zkServer.sh start /etc/zookeeper/conf/zoo.cfg',
    '显式传入 zoo.cfg 路径，适用于单机启动多个实例或自定义配置目录。',
    C_SERVER, ['zkServer', '配置'], []),
  cmd('cmd_zk_hub_zoo_cfg', '查看核心配置 zoo.cfg', 'cat conf/zoo.cfg | grep -v "^#"',
    '查看 tickTime、dataDir、clientPort、initLimit、syncLimit 与 server.x 集群清单（过滤注释行）。',
    C_SERVER, ['zoo.cfg', '配置', 'linux'], []),
  cmd('cmd_zk_hub_myid', '查看节点 myid', 'cat /var/lib/zookeeper/myid',
    'myid 文件内容必须与 zoo.cfg 中 server.<id> 的编号一致，是集群选举的关键标识。',
    C_SERVER, ['myid', '集群'], []),
  cmd('cmd_zk_hub_set_myid', '写入节点 myid', 'echo 1 > /var/lib/zookeeper/myid',
    '为当前节点设置 myid=1；⚠️ 每个节点编号必须唯一，且对应 zoo.cfg 中的 server.1。',
    C_SERVER, ['myid', '配置', '危险'], []),
  cmd('cmd_zk_hub_log_tail', '查看运行日志', 'tail -f logs/zookeeper.out',
    '实时跟踪 ZooKeeper 启动与运行日志，定位 BINDING TO PORT、选举超时与会话异常。',
    C_SERVER, ['日志', 'linux'], []),
  cmd('cmd_zk_hub_port_win', 'Windows 检查 2181 端口', 'netstat -ano | findstr :2181',
    '确认客户端端口 2181 是否被监听，以及是否被其他进程占用。',
    C_SERVER, ['端口', 'windows'], []),
  cmd('cmd_zk_hub_port_linux', 'Linux 检查 2181 端口', 'ss -tlnp | grep 2181',
    '查看 2181 客户端端口监听情况；集群还需检查 2888（数据同步）与 3888（选举）端口。',
    C_SERVER, ['端口', 'linux'], []),

  // ==================== 客户端连接与会话 ====================
  cmd('cmd_zk_hub_cli_local', '连接本地 ZooKeeper', 'zkCli.sh -server 127.0.0.1:2181',
    '启动交互式客户端并连接本机 2181 端口；看到 WATCHER:: / Welcome to ZooKeeper! 表示会话建立成功。',
    C_CLIENT, ['zkCli', '连接'], P_ZKCLI),
  cmd('cmd_zk_hub_cli_remote', '连接远程 ZooKeeper', 'zkCli.sh -server 10.0.0.1:2181,10.0.0.2:2181,10.0.0.3:2181',
    '逗号分隔多个集群地址，客户端会自动尝试下一个可用节点，适合集群环境。',
    C_CLIENT, ['zkCli', '集群', '连接'], []),
  cmd('cmd_zk_hub_cli_timeout', '自定义会话超时连接', 'zkCli.sh -server 127.0.0.1:2181 -timeout 30000',
    '把会话超时设为 30 秒；网络不稳定或服务端负载高时可避免频繁 SESSIONEXPIRED。',
    C_CLIENT, ['zkCli', 'timeout'], []),
  cmd('cmd_zk_hub_cli_no_sasl', '跳过 SASL 连接（排查认证问题）', 'zkCli.sh -server 127.0.0.1:2181 -Dzookeeper.sasl.client=false',
    '关闭客户端 SASL 认证，用于确认连接失败是否由 Kerberos/JAAS 配置引起。',
    C_CLIENT, ['zkCli', 'sasl', '排查'], []),
  cmd('cmd_zk_hub_connect', '会话内切换服务端', 'connect 10.0.0.2:2181',
    '在已打开的 zkCli 会话中切换到另一台服务器，无需退出重进。',
    C_CLIENT, ['connect', '会话'], []),
  cmd('cmd_zk_hub_close', '关闭当前会话', 'close',
    '关闭与服务端连接但不退出 zkCli 进程，之后可用 connect 重新连接。',
    C_CLIENT, ['close', '会话'], []),
  cmd('cmd_zk_hub_quit', '退出客户端', 'quit',
    '关闭会话并退出 zkCli。',
    C_CLIENT, ['quit', '退出'], []),
  cmd('cmd_zk_hub_history', '查看历史命令', 'history',
    '列出本次会话执行过的命令及编号，配合 redo <n> 可快速重放。',
    C_CLIENT, ['history', '会话'], []),
  cmd('cmd_zk_hub_redo', '重放指定编号命令', 'redo 3',
    '重新执行 history 中编号为 3 的命令，适合反复调试同一条操作。',
    C_CLIENT, ['redo', '历史'], []),
  cmd('cmd_zk_hub_printwatches', '查看或开关 Watch 输出', 'printwatches on',
    '设置 on/off 控制是否打印 WATCHER 触发事件，默认 on；不带参数时显示当前状态。',
    C_CLIENT, ['printwatches', 'watch'], []),
  cmd('cmd_zk_hub_sync', '强制同步至 Leader', 'sync /config',
    '让所连接 Follower 与 Leader 同步到最新 zxid，读取强一致数据前可先执行（读操作默认可能读到旧副本）。',
    C_CLIENT, ['sync', '一致性'], []),

  // ==================== znode 查询与监听 ====================
  cmd('cmd_zk_hub_ls', '列出子节点', 'ls /',
    '列出指定路径下的直接子节点名称；根节点 / 下常见 zookeeper 与业务节点。',
    C_READ, ['ls', '查询'], P_LS),
  cmd('cmd_zk_hub_ls_recursive', '递归列出整棵子树', 'ls -R /',
    'ZooKeeper 3.5+ 支持 -R 递归列出所有层级节点，快速盘点命名空间。',
    C_READ, ['ls', '递归'], []),
  cmd('cmd_zk_hub_ls_stat', '列出子节点及状态', 'ls -s /service',
    '同时显示每个子节点的 stat 摘要（含 czxid / mzxid / version / dataLength）。',
    C_READ, ['ls', 'stat'], []),
  cmd('cmd_zk_hub_stat', '查看节点元数据', 'stat /service/node1',
    '显示 czxid / mzxid / version / cversion / aclVersion / ephemeralOwner / dataLength / numChildren 等；节点不存在报 NoNode。',
    C_READ, ['stat', '元数据'], []),
  cmd('cmd_zk_hub_get', '读取节点数据', 'get /config/app',
    '返回节点存储的字符串数据以及末尾 stat 信息；ZooKeeper 不适合存大对象，单节点数据上限由 jute.maxbuffer 控制（默认 1MB）。',
    C_READ, ['get', '读取'], P_GET),
  cmd('cmd_zk_hub_get_watch', '读取数据并设置 Watch', 'get -w /config/app',
    '一次性 watch：当该节点数据被修改或删除时，客户端收到 NodeDataChanged / NodeDeleted 通知，watch 触发后自动失效需重新注册。',
    C_READ, ['get', 'watch', '监听'], []),
  cmd('cmd_zk_hub_ls_watch', '监听子节点变化', 'ls -w /service',
    '一次性监听子节点增删（NodeChildrenChanged），常用于服务发现列表刷新。',
    C_READ, ['ls', 'watch', '服务发现'], []),
  cmd('cmd_zk_hub_find', '按名称查找节点', 'find / -name "*.json"',
    'ZooKeeper 3.6+ 的 find 命令，递归搜索匹配名称的节点路径，比手工 ls -R 更方便。',
    C_READ, ['find', '搜索'], [
      ['-name <pattern>', '按节点名 glob 匹配'],
      ['-type <p|d>', '按节点类型匹配：persistent / ephemeral'],
      ['-maxdepth <n>', '限制递归深度']
    ]),
  cmd('cmd_zk_hub_getacl', '查看节点 ACL', 'getAcl /config/app',
    '显示节点的世界权限与 scheme:id:perms 列表，排查无权限写入（NoAuth）问题。',
    C_READ, ['getAcl', '权限'], []),

  // ==================== znode 创建与修改 ====================
  cmd('cmd_zk_hub_create', '创建持久节点', 'create /app "hello"',
    '创建持久（persistent）节点并写入初始数据；父节点必须已存在，否则报 NoNode。',
    C_WRITE, ['create', 'znode'], P_CREATE),
  cmd('cmd_zk_hub_create_ephemeral', '创建临时节点', 'create -e /service/node1 "10.0.0.1:8080"',
    '临时节点绑定客户端会话，会话断开或过期后自动删除；常用于服务注册与存活探测，且不能创建子节点。',
    C_WRITE, ['create', '临时节点', '服务发现'], []),
  cmd('cmd_zk_hub_create_seq', '创建顺序节点', 'create -s /queue/job- "task1"',
    '自动追加 10 位单调递增序号，如 /queue/job-0000000000，适合有序任务队列。',
    C_WRITE, ['create', '顺序节点'], []),
  cmd('cmd_zk_hub_create_lock', '创建临时顺序节点（分布式锁）', 'create -e -s /locks/order-1001/lock- ""',
    '临时 + 顺序的组合是公平分布式锁的基础：会话崩溃自动释放锁，序号最小者获得锁。',
    C_WRITE, ['create', '分布式锁', '临时顺序节点'], []),
  cmd('cmd_zk_hub_create_container', '创建容器节点', 'create -c /containers/job1 ""',
    '3.5+ 容器节点，当最后一个子节点被删除后服务端会自动清理该容器，适合动态目录。',
    C_WRITE, ['create', '容器节点'], []),
  cmd('cmd_zk_hub_create_ttl', '创建 TTL 节点', 'create -t 60000 /ttl/temp "auto-expire"',
    '3.6+ TTL 节点（需在 zoo.cfg 开启 extendedTypesEnabled=true），60 秒且无子节点时自动删除。',
    C_WRITE, ['create', 'ttl'], []),
  cmd('cmd_zk_hub_set', '修改节点数据', 'set /config/app "new-value"',
    '覆盖写入节点数据，返回更新后的 stat；写入是无条件覆盖，并发场景建议用 -v 做 CAS。',
    C_WRITE, ['set', '修改'], P_SET),
  cmd('cmd_zk_hub_set_cas', '按版本号 CAS 更新', 'set -v 3 /config/app "new-value"',
    '仅当当前 dataVersion 等于 3 时才写入，否则报 BadVersion；可避免多客户端并发覆盖。',
    C_WRITE, ['set', 'cas', '乐观锁'], []),
  cmd('cmd_zk_hub_delete', '删除叶子节点', 'delete /app/node1',
    '删除指定节点；若该节点还有子节点会报 NotEmpty，需先删子节点或用 deleteall。',
    C_WRITE, ['delete', '删除'], [['-v <version>', '按版本号 CAS 删除，版本不匹配报 BadVersion']]),
  cmd('cmd_zk_hub_deleteall', '递归删除整棵子树（危险）', 'deleteall /app',
    '⚠️ 递归删除节点及其所有子节点且不可恢复；老版本命令为 rmr /app，执行前务必确认路径。',
    C_WRITE, ['deleteall', '递归删除', '危险'], []),
  cmd('cmd_zk_hub_removewatches', '移除节点 Watch', 'removewatches /config/app -c',
    '3.5+ 按类型移除 watch：-c 子节点监听、-d 数据监听、-a 全部；不加路径则移除当前连接所有 watch。',
    C_WRITE, ['removewatches', 'watch'], []),

  // ==================== ACL 权限与安全 ====================
  cmd('cmd_zk_hub_addauth_digest', '添加 digest 认证', 'addauth digest admin:secret123',
    '在客户端会话中登记用户名密码，后续 setAcl auth::cdrwa 会为该用户生成摘要授权；⚠️ 注意命令会留在 history 中。',
    C_ACL, ['addauth', 'digest', '认证'], []),
  cmd('cmd_zk_hub_addauth_ip', '按 IP 授权示例', 'setAcl /service ip:10.0.0.0/8:cdrwa',
    '只允许指定网段访问 /service 节点；常与 world:anyone:r（所有人只读）配合实现读写分离。',
    C_ACL, ['setAcl', 'ip', '安全'], P_ACL),
  cmd('cmd_zk_hub_setacl_readonly', '设置所有人只读', 'setAcl /config world:anyone:r',
    '把配置节点改为全局只读，防止误写；管理员仍可通过 auth 或 digest 单独授权写权限。',
    C_ACL, ['setAcl', '只读', '安全'], []),
  cmd('cmd_zk_hub_setacl_auth', '授权给已认证用户', 'setAcl /config auth::cdrwa',
    '⚠️ 需先执行 addauth；把读写管理权限授予当前会话已认证的用户身份。',
    C_ACL, ['setAcl', 'auth', '权限'], []),
  cmd('cmd_zk_hub_setacl_digest', '按 digest 精确授权', 'setAcl /config digest:admin:<base64sha1>:cdrwa',
    '摘要算法为 Base64(SHA1(user:password))，可用 zkCli 的 digest 认证后 getAcl 查看生成的摘要字符串。',
    C_ACL, ['setAcl', 'digest'], []),
  cmd('cmd_zk_hub_setacl_open', '恢复所有人可读写（危险）', 'setAcl /config world:anyone:cdrwa',
    '⚠️ 恢复默认开放权限，生产环境慎用，会取消所有访问限制。',
    C_ACL, ['setAcl', '危险'], []),
  cmd('cmd_zk_hub_super_digest', '配置超级管理员绕过 ACL', '-Dzookeeper.DigestAuthenticationProvider.superDigest=admin:<base64sha1>',
    '在 zkServer.sh 的 JVM 参数中配置 superDigest，拥有该身份的客户端可绕过所有 ACL（用于紧急恢复丢失权限的节点）。',
    C_ACL, ['superDigest', '应急'], []),

  // ==================== 配额与子节点限制 ====================
  cmd('cmd_zk_hub_setquota_nodes', '设置子节点数软配额', 'setquota -n 100 /app',
    '限制 /app 的子节点数量软上限为 100，超出仅记录 WARN 日志不会拒绝写入。',
    C_QUOTA, ['setquota', '配额'], P_QUOTA),
  cmd('cmd_zk_hub_setquota_bytes', '设置数据量软配额', 'setquota -b 1048576 /config',
    '限制 /config 子树数据总量软上限 1MB，超出时服务端打印警告。',
    C_QUOTA, ['setquota', '字节'], []),
  cmd('cmd_zk_hub_setquota_hard', '设置硬配额（3.5+）', 'setquota -N 50 -B 1048576 /app',
    '⚠️ 硬配额会直接拒绝超限写入并抛 QuotaExceededException，-N 子节点数、-B 数据字节数。',
    C_QUOTA, ['setquota', '硬限制', '危险'], []),
  cmd('cmd_zk_hub_listquota', '查看节点配额', 'listquota /app',
    '显示 absolute path、counter（当前子节点数 / 数据字节数）与 limit（设置的配额上限）。',
    C_QUOTA, ['listquota', '配额'], []),
  cmd('cmd_zk_hub_delquota', '删除节点配额', 'delquota /app',
    '删除 /app 上所有配额；可加 -n / -b / -N / -B 只删除指定类型。',
    C_QUOTA, ['delquota', '配额'], []),

  // ==================== 四字命令与监控 ====================
  cmd('cmd_zk_hub_4lw_ruok', '存活探测 ruok', 'echo ruok | nc 127.0.0.1 2181',
    '返回 imok 表示进程存活；无响应可能是端口不通、防火墙拦截或 4lw 白名单未开启。',
    C_FOUR, ['四字命令', 'ruok', '探活'], P_FOURLW),
  cmd('cmd_zk_hub_4lw_stat', '查看服务端概况 stat', 'echo stat | nc 127.0.0.1 2181',
    '输出版本、延迟、收发包、连接数、znode 数与大致角色；注意不区分 Leader/Follower 时以 Mode 字段为准。',
    C_FOUR, ['四字命令', 'stat', '监控'], []),
  cmd('cmd_zk_hub_4lw_mntr', '监控指标 mntr', 'echo mntr | nc 127.0.0.1 2181',
    '返回适合采集的键值指标：zk_avg_latency、zk_max_latency、zk_packets_received、zk_outstanding_requests、zk_znode_count、zk_server_state 等。',
    C_FOUR, ['四字命令', 'mntr', 'prometheus'], []),
  cmd('cmd_zk_hub_4lw_srvr', '服务端详细状态 srvr', 'echo srvr | nc 127.0.0.1 2181',
    '输出版本、延迟、收发包、连接数、znode 数、Mode（leader/follower/standalone）与节点数，不含客户端明细。',
    C_FOUR, ['四字命令', 'srvr'], []),
  cmd('cmd_zk_hub_4lw_conf', '查看生效配置 conf', 'echo conf | nc 127.0.0.1 2181',
    '输出服务端当前生效的 clientPort、dataDir、tickTime、initLimit、syncLimit 与集群配置。',
    C_FOUR, ['四字命令', 'conf'], []),
  cmd('cmd_zk_hub_4lw_cons', '查看客户端连接 cons', 'echo cons | nc 127.0.0.1 2181',
    '列出每个客户端的 IP、端口、会话 ID、queued、outstanding 与 last_op，定位连接泄漏或慢客户端。',
    C_FOUR, ['四字命令', 'cons', '连接'], []),
  cmd('cmd_zk_hub_4lw_crst', '重置连接统计 crst', 'echo crst | nc 127.0.0.1 2181',
    '重置 cons 中每个客户端的收发包统计，便于观察某段时间窗口内的增量流量。',
    C_FOUR, ['四字命令', 'crst'], []),
  cmd('cmd_zk_hub_4lw_dump', '查看未提交提案 dump', 'echo dump | nc 127.0.0.1 2181',
    '⚠️ 仅 Leader 可用，输出会话与未提交提案，大型集群输出可能非常大，生产慎用。',
    C_FOUR, ['四字命令', 'dump', '危险'], []),
  cmd('cmd_zk_hub_4lw_envi', '查看环境变量 envi', 'echo envi | nc 127.0.0.1 2181',
    '输出服务端进程环境变量（含 java.version、os.name、HOSTNAME 等），均分集群排查环境差异。',
    C_FOUR, ['四字命令', 'envi'], []),
  cmd('cmd_zk_hub_4lw_wchs', 'Watch 数量汇总 wchs', 'echo wchs | nc 127.0.0.1 2181',
    '输出 connections、watches 与 path-based watches 数量，排查 Watch 泄漏。',
    C_FOUR, ['四字命令', 'wchs', 'watch'], []),
  cmd('cmd_zk_hub_4lw_wchc', '按会话列出 Watch wchc', 'echo wchc | nc 127.0.0.1 2181',
    '按会话 ID 分组列出监听的路径，定位哪个客户端注册了过多 watch。',
    C_FOUR, ['四字命令', 'wchc'], []),
  cmd('cmd_zk_hub_4lw_wchp', '按路径列出 Watch wchp', 'echo wchp | nc 127.0.0.1 2181',
    '按节点路径分组列出监听的会话 ID，定位热点路径。',
    C_FOUR, ['四字命令', 'wchp'], []),
  cmd('cmd_zk_hub_4lw_isro', '是否只读模式 isro', 'echo isro | nc 127.0.0.1 2181',
    '返回 ro 表示只读模式（与 Leader 失联且开启 readOnlyMode），rw 表示可读写。',
    C_FOUR, ['四字命令', 'isro'], []),
  cmd('cmd_zk_hub_4lw_dirs', '查看数据目录大小 dirs', 'echo dirs | nc 127.0.0.1 2181',
    '输出 dataDir 与 dataLogDir 的字节大小，排查磁盘写满风险。',
    C_FOUR, ['四字命令', 'dirs', '磁盘'], []),
  cmd('cmd_zk_hub_admin_http', 'AdminServer HTTP 查询四字命令', 'curl http://127.0.0.1:8080/commands/stat',
    '3.5+ 内置 AdminServer（默认 8080）支持通过 HTTP 执行四字命令，返回 JSON；/commands 列出全部可用命令。',
    C_FOUR, ['adminserver', 'http', '监控'], []),
  cmd('cmd_zk_hub_whitelist', '开启四字命令白名单', 'echo "4lw.commands.whitelist=*" >> conf/zoo.cfg',
    '3.5+ 默认只开放少数安全四字命令；需监控采集 mntr/stat 等时须显式配置白名单后重启。',
    C_FOUR, ['4lw', '白名单', '配置'], []),

  // ==================== 集群与选举运维 ====================
  cmd('cmd_zk_hub_cluster_cfg', '查看集群 server 配置', 'grep "^server\\." conf/zoo.cfg',
    '列出 server.1=host:2888:3888;2181 形式的集群成员；2888 为 Leader 同步端口，3888 为选举端口。',
    C_CLUSTER, ['集群', 'zoo.cfg'], []),
  cmd('cmd_zk_hub_quorum_check', '检查集群多数派是否健康', 'for h in zk1 zk2 zk3; do echo "== $h =="; echo srvr | nc $h 2181 | grep Mode; done',
    '逐台查看 Mode，确认存在 Leader 且 Follower 数量满足多数派（N/2+1）；这是服务不可用时最先做的检查。',
    C_CLUSTER, ['集群', '多数派', '排查'], []),
  cmd('cmd_zk_hub_leader_check', '找出当前 Leader', 'for h in zk1 zk2 zk3; do echo ruok | nc $h 2181 | grep -q imok && echo srvr | nc $h 2181 | grep -q leader && echo "LEADER: $h"; done',
    '遍历集群节点，输出当前承担 Leader 角色的主机，便于定向连接 Leader 做 dump 或故障处理。',
    C_CLUSTER, ['leader', '集群'], []),
  cmd('cmd_zk_hub_reconfig_add', '动态添加集群节点（3.5+）', 'reconfig -add server.4=10.0.0.4:2888:3888:participant;2181',
    '需在 zkCli 连接 Leader 且开启 reconfigEnabled=true 时执行；新节点先启动并配置 myid=4 后再加入。',
    C_CLUSTER, ['reconfig', '扩容'], []),
  cmd('cmd_zk_hub_reconfig_remove', '动态移除集群节点（3.5+）', 'reconfig -remove 4',
    '⚠️ 移除编号为 4 的节点，执行前需确保剩余节点仍满足多数派，避免破坏集群可用性。',
    C_CLUSTER, ['reconfig', '缩容', '危险'], []),
  cmd('cmd_zk_hub_reconfig_members', '查看动态集群成员', 'reconfig -members',
    '输出当前动态配置中的服务器列表与版本，确认扩容/缩容已生效。',
    C_CLUSTER, ['reconfig', '查询'], []),
  cmd('cmd_zk_hub_leader_election_log', '查看选举日志', 'grep -i "LOOKING\\|LEADING\\|FOLLOWING\\|election" logs/zookeeper.log | tail -50',
    '筛选最近 50 条选举状态切换日志，排查频繁选主、无法选出 Leader 的问题。',
    C_CLUSTER, ['选举', '日志'], []),

  // ==================== 事务日志与快照维护 ====================
  cmd('cmd_zk_hub_data_dirs', '查看数据与事务日志目录', 'ls -lh /var/lib/zookeeper/version-2/',
    'version-2 下包含 snapshot.<zxid> 快照与 log.<zxid> 事务日志；检查文件增长与磁盘剩余空间。',
    C_LOG, ['version-2', '快照', '日志'], []),
  cmd('cmd_zk_hub_cleanup', '清理旧快照与日志', 'zkCleanup.sh -n 10',
    '⚠️ 只保留最近 10 个快照及对应事务日志，删除更早文件；务必确认备份完整后再执行，通常也可由 zoo.cfg 的 autopurge 自动完成。',
    C_LOG, ['zkCleanup', '清理', '危险'], [
      ['-n <count>', '保留最近 N 个快照文件'],
      ['-dataDir <dir>', '指定快照目录'],
      ['-dataLogDir <dir>', '指定事务日志目录']
    ]),
  cmd('cmd_zk_hub_autopurge', '配置自动清理', 'echo -e "autopurge.snapRetainCount=10\\nautopurge.purgeInterval=24" >> conf/zoo.cfg',
    '每 24 小时自动清理，保留最近 10 个快照；推荐代替手工 zkCleanup，避免磁盘被事务日志打满。',
    C_LOG, ['autopurge', '配置'], []),
  cmd('cmd_zk_hub_txn_tool', '查看事务日志内容', 'zkTxnLogToolkit.sh -d /var/lib/zookeeper/version-2/log.<zxid>',
    '解码并打印事务日志中的每条操作（create / setData / createSession），用于审计与丢失数据回溯。',
    C_LOG, ['zkTxnLogToolkit', '事务日志'], []),
  cmd('cmd_zk_hub_snap_tool', '查看快照内容', 'zkSnapShotToolkit.sh -d /var/lib/zookeeper/version-2/snapshot.<zxid>',
    '解码快照中的 znode 树与会话信息，确认备份快照包含目标数据。',
    C_LOG, ['zkSnapShotToolkit', '快照'], []),
  cmd('cmd_zk_hub_backup', '备份快照与事务日志', 'tar -czf zk-backup-$(date +%F).tar.gz /var/lib/zookeeper/version-2/ /etc/zookeeper/conf/zoo.cfg',
    '同时打包数据目录与配置文件；建议在从节点执行以减少对 Leader 的影响，恢复时需保证 myid 与快照归属节点一致。',
    C_LOG, ['备份', 'tar'], []),
  cmd('cmd_zk_hub_disk_usage', '查看数据目录磁盘占用', 'du -sh /var/lib/zookeeper/version-2/ && df -h /var/lib/zookeeper',
    '核对事务日志增长与磁盘剩余空间；dataLogDir 建议单独挂在 SSD 且与快照盘分离以降低写放大。',
    C_LOG, ['磁盘', '排查'], []),

  // ==================== 故障排查与自动化 ====================
  cmd('cmd_zk_hub_err_noconn', '排查 CONNECTIONLOSS / SESSIONEXPIRED', 'echo mntr | nc 127.0.0.1 2181 | grep -E "zk_avg_latency|zk_outstanding_requests|zk_server_state"',
    '连接丢失多由网络抖动、Full GC 或磁盘 IO 慢导致会话超时；先看平均延迟、堆积请求与节点角色。',
    C_TROUBLE, ['排查', '会话过期'], []),
  cmd('cmd_zk_hub_err_noauth', '排查 NoAuth / NoNode', 'getAcl /',
    'NoAuth 先查看节点 ACL 并确认已 addauth；NoNode 先用 ls -R 确认路径拼写与父节点是否存在。',
    C_TROUBLE, ['排查', 'acl'], []),
  cmd('cmd_zk_hub_err_badversion', '排查 BadVersion', 'stat /config/app | grep version',
    'BadVersion 表示并发写入导致 dataVersion 变化；重新 get -s 获取最新 version 后重试，或改用无需版本的 set。',
    C_TROUBLE, ['排查', 'cas'], []),
  cmd('cmd_zk_hub_batch_delete', '批量删除指定前缀节点（危险）', 'find / -name "tmp-*" | xargs -I{} zkCli.sh -server 127.0.0.1:2181 deleteall "{}"',
    '⚠️ 逐条启动客户端删除匹配节点，效率较低且不可恢复；大量节点建议用 Curator / kazoo 单会话批量处理。',
    C_TROUBLE, ['批量', '危险'], []),
  cmd('cmd_zk_hub_python_kazoo', 'Python 读取节点（kazoo）', 'python -c "from kazoo.client import KazooClient; z=KazooClient(hosts=\'127.0.0.1:2181\'); z.start(); print(z.get(\'/config/app\')[0]); z.stop()"',
    '命令行一次性读取节点数据，适合脚本巡检；需先 pip install kazoo。',
    C_TROUBLE, ['python', 'kazoo', '脚本'], []),
  cmd('cmd_zk_hub_python_watch', 'Python 监听节点变更（kazoo）', 'python -c "from kazoo.client import KazooClient; z=KazooClient(\'127.0.0.1:2181\'); z.start(); z.DataWatch(\'/config/app\')(lambda d,s: print(d)); import time; time.sleep(60)"',
    '使用 DataWatch 持续监听配置节点，变更时即时打印新值，60 秒后退出。',
    C_TROUBLE, ['python', 'watch', '脚本'], []),
  cmd('cmd_zk_hub_jstack', '查看服务端 JVM 线程栈', 'jstack -l $(pgrep -f ZooKeeperServerMain) | grep -A20 "main\\|NIOServerCnxnFactory"',
    '怀疑 Full GC、IO 线程卡死或连接线程堆积时，抓取线程栈定位阻塞点。',
    C_TROUBLE, ['jstack', 'jvm', '排查'], []),
  cmd('cmd_zk_hub_jstat', '查看服务端 GC 情况', 'jstat -gcutil $(pgrep -f ZooKeeperServerMain) 1000 5',
    '每秒采样一次 GC 统计共 5 次；如果 Full GC 频繁会导致心跳超时、会话大面积过期与 Leader 切换。',
    C_TROUBLE, ['jstat', 'gc', '排查'], [])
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
