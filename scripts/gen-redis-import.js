// 生成 Command Hub 可导入的 Redis 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-redis-import.js          生成 data/ 目录下的 redis-commands-import.json
//   node scripts/gen-redis-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_redis_hub_* / cmd_redis_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观
//   - 危险命令（FLUSHALL / FLUSHDB / SHUTDOWN / KEYS * 等）在用途说明中明确标注风险

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'redis-commands-import.json');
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

const PARENT = 'cat_redis_hub';
const C_CONN = 'cat_redis_hub_conn';
const C_KEY = 'cat_redis_hub_key';
const C_STR = 'cat_redis_hub_string';
const C_HASH = 'cat_redis_hub_hash';
const C_LIST = 'cat_redis_hub_list';
const C_SET = 'cat_redis_hub_set';
const C_ZSET = 'cat_redis_hub_zset';
const C_TX = 'cat_redis_hub_tx';
const C_PERSIST = 'cat_redis_hub_persist';
const C_CLUSTER = 'cat_redis_hub_cluster';
const C_OPS = 'cat_redis_hub_ops';

const categories = [
  cat(PARENT, 'Redis 常用命令', null, 10, '#dc382d'),
  cat(C_CONN, '连接与客户端管理', PARENT, 0, '#dc382d'),
  cat(C_KEY, 'Key 操作与过期', PARENT, 1, '#f97316'),
  cat(C_STR, 'String 与原子计数', PARENT, 2, '#fbbf24'),
  cat(C_HASH, 'Hash 哈希', PARENT, 3, '#84cc16'),
  cat(C_LIST, 'List 列表', PARENT, 4, '#22c55e'),
  cat(C_SET, 'Set 集合', PARENT, 5, '#14b8a6'),
  cat(C_ZSET, 'ZSet 有序集合', PARENT, 6, '#06b6d4'),
  cat(C_TX, '事务、Lua 与发布订阅', PARENT, 7, '#3b82f6'),
  cat(C_PERSIST, '持久化与备份', PARENT, 8, '#8b5cf6'),
  cat(C_CLUSTER, '主从、集群与哨兵', PARENT, 9, '#c084fc'),
  cat(C_OPS, '监控、性能与运维排查', PARENT, 10, '#ec4899')
];

const P_CLI = [
  ['-h <host>', '服务器地址，默认 127.0.0.1'],
  ['-p <port>', '端口，默认 6379'],
  ['-a <password>', '密码认证（命令行明文有泄露风险，推荐用 REDISCLI_AUTH 环境变量）'],
  ['-n <db>', '指定数据库编号，默认 0'],
  ['--raw', '原始格式输出，便于脚本与管道处理'],
  ['--no-auth-warning', '抑制命令行密码警告'],
  ['--scan', '配合 --pattern 批量扫描匹配的 Key'],
  ['--rdb <file>', '从远端导出 RDB 快照到本地文件'],
  ['--pipe', '批量导入管道模式，配合 redis-check-rdb 或协议文件'],
  ['--bigkeys', '采样分析大 Key 分布'],
  ['--stat', '持续滚动显示每秒命令数与网络流量'],
  ['--latency', '持续测量客户端到服务端的响应延迟'],
  ['--eval <file>', '执行 Lua 脚本文件']
];
const P_KEY_EXPIRE = [
  ['EXPIRE <key> <sec>', '设置秒级过期时间'],
  ['PEXPIRE <key> <ms>', '设置毫秒级过期时间'],
  ['EXPIREAT <key> <timestamp>', '设置 Unix 秒级过期时间点'],
  ['PERSIST <key>', '移除过期时间，恢复永久有效'],
  ['TTL <key>', '查看剩余秒数：-1 永不过期，-2 Key 不存在'],
  ['PTTL <key>', '查看剩余毫秒数']
];
const P_SET = [
  ['EX <sec>', '设置秒级过期时间'],
  ['PX <ms>', '设置毫秒级过期时间'],
  ['NX', '仅当 Key 不存在时才写入'],
  ['XX', '仅当 Key 已存在时才写入'],
  ['KEEPTTL', '保留原 Key 的剩余过期时间（Redis 6.0+）'],
  ['GET', '写入前返回旧值（Redis 6.2+）']
];
const P_SCAN = [
  ['MATCH <pattern>', '按 glob 模式过滤，如 user:*'],
  ['COUNT <n>', '每次迭代建议扫描数量，默认 10'],
  ['TYPE <type>', '只返回指定类型的 Key（Redis 6.0+）'],
  ['NOVALUES', 'HSCAN / SSCAN / ZSCAN 只返回字段名或成员']
];
const P_SLOWLOG = [
  ['SLOWLOG GET [n]', '查看最近的慢查询记录，可指定条数'],
  ['SLOWLOG LEN', '查看慢查询日志条数'],
  ['SLOWLOG RESET', '清空慢查询日志'],
  ['CONFIG SET slowlog-log-slower-than <us>', '设置慢查询阈值（微秒）'],
  ['CONFIG SET slowlog-max-len <n>', '设置慢日志保留条数']
];
const P_INFO = [
  ['INFO server', '服务器版本、运行时间、端口、进程 ID'],
  ['INFO clients', '连接数、阻塞客户端、输出缓冲区'],
  ['INFO memory', '内存占用、碎片率、淘汰策略'],
  ['INFO stats', '总命令数、命中率、过期与淘汰 Key 数量'],
  ['INFO replication', '主从角色、复制偏移量与从节点列表'],
  ['INFO cpu / commandstats', 'CPU 消耗与各命令调用统计'],
  ['INFO keyspace', '各db的 Key 数、过期 Key 数与平均 TTL'],
  ['INFO persistence', 'RDB / AOF 持久化状态与上次保存时间']
];
const P_CLUSTER = [
  ['--cluster create <host:port...>', '创建集群，可加 --cluster-replicas <n> 指定副本数'],
  ['--cluster check <host:port>', '检查集群槽位分配与节点健康'],
  ['--cluster info <host:port>', '查看集群槽位覆盖与 Key 分布'],
  ['--cluster reshard <host:port>', '在线迁移哈希槽'],
  ['--cluster rebalance <host:port>', '重新平衡各节点槽位'],
  ['--cluster add-node <new> <existing>', '向集群添加节点'],
  ['--cluster del-node <host:port> <node-id>', '移除节点（需先迁移槽位）'],
  ['-c', 'redis-cli 启用集群模式，自动跟随 MOVED/ASK 重定向']
];

const commands = [
  // ==================== 连接与客户端管理 ====================
  cmd('cmd_redis_hub_cli', '连接本地 Redis', 'redis-cli',
    '默认连接 127.0.0.1:6379 的 0 号库，进入交互式命令行；连通则 PING 返回 PONG。',
    C_CONN, ['redis-cli', '连接'], P_CLI),
  cmd('cmd_redis_hub_cli_auth', '连接带密码的 Redis', 'redis-cli -h 127.0.0.1 -p 6379 -a <password>',
    '指定地址、端口与密码连接；⚠️ -a 会在命令行与进程列表中暴露明文密码，生产环境建议改用 REDISCLI_AUTH 环境变量后执行 redis-cli。',
    C_CONN, ['redis-cli', 'auth', '密码'], []),
  cmd('cmd_redis_hub_cli_env_auth', '环境变量方式安全认证', 'REDISCLI_AUTH=<password> redis-cli -h 127.0.0.1 -p 6379',
    '通过环境变量传密码，避免历史记录与 ps 输出泄露；Linux/macOS 写法，Windows PowerShell 用 $env:REDISCLI_AUTH="<password>" 先设置再执行。',
    C_CONN, ['redis-cli', 'auth', '安全'], []),
  cmd('cmd_redis_hub_cli_db', '连接指定数据库', 'redis-cli -n 2',
    '连接 2 号库（Redis 默认 16 个库，编号 0~15，由 databases 配置决定）；交互中也可 SELECT <db> 切换。',
    C_CONN, ['redis-cli', 'database'], []),
  cmd('cmd_redis_hub_cli_raw', '原始格式输出', 'redis-cli --raw GET user:1',
    '去掉引号与转义直接输出字符串，便于脚本、管道与换行文本查看。',
    C_CONN, ['redis-cli', 'raw', '脚本'], []),
  cmd('cmd_redis_hub_ping', '测试连通性', 'PING',
    '服务端正常返回 PONG；带参数时原样返回参数，如 PING hello 返回 "hello"。',
    C_CONN, ['ping', '连通性'], []),
  cmd('cmd_redis_hub_auth', '交互中认证', 'AUTH <password>',
    '在 redis-cli 交互界面内认证；若配置 requirepass 未认证执行命令会返回 NOAUTH。',
    C_CONN, ['auth', '密码'], []),
  cmd('cmd_redis_hub_select', '切换数据库', 'SELECT 1',
    '切换到 1 号库；注意 Redis Cluster 仅支持 0 号库，SELECT 会报错。',
    C_CONN, ['select', 'database'], []),
  cmd('cmd_redis_hub_hello', '查看协议与服务端信息', 'HELLO 3',
    '切换到 RESP3 协议并返回服务端版本、模式、角色等信息（Redis 6.0+）。',
    C_CONN, ['hello', 'resp3'], []),
  cmd('cmd_redis_hub_client_list', '查看客户端连接', 'CLIENT LIST',
    '列出所有连接的 IP、端口、db、空闲时长、命令缓冲与客户端名称，排查连接泄漏。',
    C_CONN, ['client', '连接数'], []),
  cmd('cmd_redis_hub_client_setname', '给当前连接命名', 'CLIENT SETNAME app-order-service',
    '为当前连接设置可识别的名称，便于在 CLIENT LIST 中定位是哪个服务占用了连接。',
    C_CONN, ['client', '命名'], []),
  cmd('cmd_redis_hub_client_kill', '踢掉指定客户端（危险）', 'CLIENT KILL ADDR 10.0.0.5:54321',
    '按地址断开客户端连接，也可用 ID <id> / TYPE normal / SKIPME yes 过滤；⚠️ 会强制中断业务连接，请确认目标。',
    C_CONN, ['client', 'kill', '危险'], [
      ['ADDR <ip:port>', '按客户端地址匹配'],
      ['ID <id>', '按 CLIENT ID 匹配'],
      ['TYPE <type>', 'normal / replica / pubsub'],
      ['SKIPME yes/no', '是否跳过当前连接']
    ]),
  cmd('cmd_redis_hub_quit', '退出客户端', 'QUIT',
    '正常关闭与 Redis 的连接并退出 redis-cli。',
    C_CONN, ['quit', '退出'], []),

  // ==================== Key 操作与过期 ====================
  cmd('cmd_redis_hub_keys', '模式匹配查找 Key（危险）', 'KEYS user:*',
    '⚠️ KEYS 会阻塞主线程遍历整个键空间，生产环境大数据量下严禁使用，请改用 SCAN 迭代。',
    C_KEY, ['keys', '查找', '危险'], []),
  cmd('cmd_redis_hub_scan', '安全迭代扫描 Key', 'SCAN 0 MATCH user:* COUNT 100',
    '基于游标分批扫描，不阻塞主线程；首次游标为 0，返回值第一个元素为下次游标，为 0 表示遍历结束。',
    C_KEY, ['scan', '遍历', '推荐'], P_SCAN),
  cmd('cmd_redis_hub_cli_scan', '命令行批量扫描 Key', 'redis-cli --scan --pattern "user:*"',
    '封装了 SCAN 迭代，一行一个 Key 输出，适合与 xargs 等管道配合做批量处理。',
    C_KEY, ['redis-cli', 'scan', '脚本'], []),
  cmd('cmd_redis_hub_exists', '判断 Key 是否存在', 'EXISTS user:1',
    '存在返回 1，不存在返回 0；可传多个 Key 返回存在的总数，如 EXISTS k1 k2 k3。',
    C_KEY, ['exists', '查询'], []),
  cmd('cmd_redis_hub_type', '查看 Key 数据类型', 'TYPE user:1',
    '返回 string / hash / list / set / zstream / stream / none（不存在）。',
    C_KEY, ['type', '数据类型'], []),
  cmd('cmd_redis_hub_del', '删除 Key（同步）', 'DEL user:1',
    '删除一个或多个 Key，返回实际删除数量；大 Key 同步释放内存可能造成短暂阻塞，建议优先 UNLINK。',
    C_KEY, ['del', '删除'], []),
  cmd('cmd_redis_hub_unlink', '异步删除 Key（推荐）', 'UNLINK big:cache:1',
    'Redis 4.0+ 把内存释放放到后台线程异步执行，避免删除大 Key 阻塞主线程，生产环境推荐替代 DEL。',
    C_KEY, ['unlink', '异步删除', '推荐'], []),
  cmd('cmd_redis_hub_expire', '设置秒级过期', 'EXPIRE session:123 3600',
    '设置 Key 在 3600 秒后过期，返回 1 表示成功、0 表示 Key 不存在。',
    C_KEY, ['expire', '过期', 'ttl'], P_KEY_EXPIRE),
  cmd('cmd_redis_hub_pexpire', '设置毫秒级过期', 'PEXPIRE lock:order 30000',
    '毫秒级过期，常用于分布式锁与短时限流计数，避免秒级精度不足。',
    C_KEY, ['pexpire', '过期', '锁'], []),
  cmd('cmd_redis_hub_ttl', '查看剩余过期时间', 'TTL session:123',
    '返回剩余秒数；-1 表示永不过期，-2 表示 Key 不存在。配合 PTTL 可看毫秒精度。',
    C_KEY, ['ttl', '过期', '排查'], []),
  cmd('cmd_redis_hub_persist', '移除过期时间', 'PERSIST config:global',
    '取消 Key 的过期设置使其永久有效，返回 1 成功、0 表示 Key 不存在或本就无过期时间。',
    C_KEY, ['persist', '过期'], []),
  cmd('cmd_redis_hub_rename', '重命名 Key', 'RENAME user:old user:new',
    '若目标 Key 已存在会被覆盖；生产环境推荐 RENAMENX（仅目标不存在时才重命名）避免误覆盖。',
    C_KEY, ['rename', '重命名'], []),
  cmd('cmd_redis_hub_randomkey', '随机返回一个 Key', 'RANDOMKEY',
    '从当前库中随机取出一个 Key，用于抽样查看键空间内容。',
    C_KEY, ['randomkey', '抽样'], []),
  cmd('cmd_redis_hub_dbsize', '查看当前库 Key 总数', 'DBSIZE',
    '返回当前数据库 Key 数量；各库分布可用 INFO keyspace 一次查看。',
    C_KEY, ['dbsize', '统计'], []),
  cmd('cmd_redis_hub_memory_usage', '估算 Key 内存占用', 'MEMORY USAGE user:1',
    '返回指定 Key 及其值占用的字节数；加 SAMPLES 0 可精确统计嵌套结构（较慢）。',
    C_KEY, ['memory', '大key', '内存'], []),
  cmd('cmd_redis_hub_object_encoding', '查看底层编码', 'OBJECT ENCODING user:1',
    '返回 embstr / raw / int / hashtable / listpack / quicklist / skiplist 等，排查内存优化与编码转换。',
    C_KEY, ['object', '编码', '内存'], []),
  cmd('cmd_redis_hub_touch', '更新 Key 最近访问时间', 'TOUCH user:1',
    '刷新 LRU/LFU 访问时间，返回被触碰的 Key 数量；不影响值本身。',
    C_KEY, ['touch', 'lru'], []),

  // ==================== String 与原子计数 ====================
  cmd('cmd_redis_hub_set', '设置字符串值', 'SET user:1 "alice"',
    '最基础的写入命令；可组合 EX / PX / NX / XX / KEEPTTL 实现缓存、分布式锁等常见语义。',
    C_STR, ['set', 'string'], P_SET),
  cmd('cmd_redis_hub_set_nx_ex', '分布式锁 / 防重复写入', 'SET lock:order:1001 "owner-a" NX EX 30',
    '仅当 Key 不存在时写入并设 30 秒过期，是经典的分布式锁获取写法；释放锁应用 Lua 校验 value 后再 DEL，防止误删他人锁。',
    C_STR, ['set', 'nx', '分布式锁'], []),
  cmd('cmd_redis_hub_get', '读取字符串值', 'GET user:1',
    'Key 不存在或非 string 类型时返回 nil / WRONGTYPE 错误。',
    C_STR, ['get', 'string'], []),
  cmd('cmd_redis_hub_getex', '读取并设置新过期时间', 'GETEX user:1 EX 3600',
    'Redis 6.2+ 一次命令完成读取与续期，省去 GET + EXPIRE 两次往返；可加 PERSIST 移除过期。',
    C_STR, ['getex', '续期', 'string'], []),
  cmd('cmd_redis_hub_getdel', '读取并删除（原子）', 'GETDEL token:abc',
    'Redis 6.2+ 原子地读取并删除，适合一次性令牌消费，避免 GET 与 DEL 之间的并发重复消费。',
    C_STR, ['getdel', '原子', '令牌'], []),
  cmd('cmd_redis_hub_mset', '批量设置多个 Key', 'MSET user:1 "alice" user:2 "bob"',
    '原子地写入多个 Key，会覆盖已有值；如需全部不存在才写入用 MSETNX。',
    C_STR, ['mset', '批量'], []),
  cmd('cmd_redis_hub_mget', '批量读取多个 Key', 'MGET user:1 user:2 user:3',
    '一次网络往返读取多个 string，按请求顺序返回结果，不存在的位返回 nil；可大幅降低 RTT。',
    C_STR, ['mget', '批量'], []),
  cmd('cmd_redis_hub_setex', '写入并设秒级过期', 'SETEX cache:homepage 300 "html-content"',
    '等价于 SET key value EX seconds，老版本 Redis 常用写法。',
    C_STR, ['setex', '过期'], []),
  cmd('cmd_redis_hub_setnx', '仅不存在时写入', 'SETNX lock:init "1"',
    '存在时不改动并返回 0；由于无法同时设过期时间，分布式锁更推荐 SET ... NX EX。',
    C_STR, ['setnx', '原子'], []),
  cmd('cmd_redis_hub_getset', '设置新值并返回旧值', 'GETSET counter:day 0',
    '原子地读取旧值并设置新值，常用于按天重置计数并取走前一日结果。',
    C_STR, ['getset', '原子'], []),
  cmd('cmd_redis_hub_incr', '原子自增 1', 'INCR page:view:1',
    '值不存在时先初始化为 0 再自增；非整数会报错，可用于并发计数、ID 生成。',
    C_STR, ['incr', '计数', '原子'], []),
  cmd('cmd_redis_hub_decr', '原子自减 1', 'DECR stock:item:1',
    '原子减 1，可用于库存扣减；注意可能减成负数，需按业务校验或配合 Lua 控制。',
    C_STR, ['decr', '计数', '原子'], []),
  cmd('cmd_redis_hub_incrby', '按步长自增', 'INCRBY page:view:1 10',
    '按指定整数步长增减（负数即减），仍是单命令原子操作。',
    C_STR, ['incrby', '计数'], []),
  cmd('cmd_redis_hub_incrbyfloat', '按浮点步长自增', 'INCRBYFLOAT account:balance 0.5',
    '支持浮点数增减，适合金额/评分等小数累加；浮点精度场景建议仍以分为单位用整数。',
    C_STR, ['incrbyfloat', '浮点'], []),
  cmd('cmd_redis_hub_append', '追加字符串', 'APPEND log:tail "line1\\n"',
    'Key 不存在则新建；返回追加后的总字节长度。',
    C_STR, ['append', 'string'], []),
  cmd('cmd_redis_hub_strlen', '查看字符串长度', 'STRLEN user:1',
    '返回值的字节长度（非字符数），UTF-8 中文一个汉字占 3 字节。',
    C_STR, ['strlen', '长度'], []),
  cmd('cmd_redis_hub_bitcount', '统计位图中 1 的数量', 'BITCOUNT sign:2026-12-31',
    '常用于日活/签到统计；可加起止字节范围，配合 BITOP 做多日 AND/OR 聚合。',
    C_STR, ['bitmap', 'bitcount', '统计'], [
      ['start end', '只统计指定字节区间，支持负数索引'],
      ['BYTE / BIT', '区间单位按字节或按位解释']
    ]),
  cmd('cmd_redis_hub_setbit', '设置位图指定位', 'SETBIT sign:2026-12-31 100 1',
    '把偏移 100 的 bit 置 1，返回该位原来的值；偏移量从 0 开始，用户 ID 较大时注意内存占用。',
    C_STR, ['bitmap', 'setbit'], []),

  // ==================== Hash 哈希 ====================
  cmd('cmd_redis_hub_hset', '设置哈希字段', 'HSET user:1 name "alice" age 30',
    'Redis 4.0+ 支持一次设置多个 field-value，返回新增字段数（更新已有字段返回 0）。',
    C_HASH, ['hset', 'hash'], []),
  cmd('cmd_redis_hub_hget', '读取哈希单个字段', 'HGET user:1 name',
    '读取指定 field 的值；字段或 Key 不存在返回 nil。',
    C_HASH, ['hget', 'hash'], []),
  cmd('cmd_redis_hub_hmget', '批量读取哈希字段', 'HMGET user:1 name age email',
    '一次读取多个字段，按请求顺序返回数组，不存在的字段为 nil。',
    C_HASH, ['hmget', 'hash', '批量'], []),
  cmd('cmd_redis_hub_hgetall', '读取整个哈希', 'HGETALL user:1',
    '返回所有 field 与 value 的扁平列表；字段极多时请改用 HSCAN，避免大响应阻塞。',
    C_HASH, ['hgetall', 'hash'], []),
  cmd('cmd_redis_hub_hscan', '迭代扫描哈希字段', 'HSCAN user:1 0 MATCH "addr:*" COUNT 100',
    '游标式分批扫描 Hash 字段，适合字段数量大的对象，避免 HGETALL 造成大 Key 读取。',
    C_HASH, ['hscan', 'hash', '推荐'], P_SCAN),
  cmd('cmd_redis_hub_hdel', '删除哈希字段', 'HDEL user:1 age email',
    '删除一个或多个字段，返回实际删除数量；字段全删完后 Key 自动移除。',
    C_HASH, ['hdel', 'hash'], []),
  cmd('cmd_redis_hub_hexists', '判断字段是否存在', 'HEXISTS user:1 name',
    '存在返回 1，否则返回 0。',
    C_HASH, ['hexists', 'hash'], []),
  cmd('cmd_redis_hub_hlen', '查看字段数量', 'HLEN user:1',
    '返回 Hash 中 field 的总数。',
    C_HASH, ['hlen', 'hash'], []),
  cmd('cmd_redis_hub_hkeys', '列出所有字段名', 'HKEYS user:1',
    '只返回 field 列表；大 Hash 应改用 HSCAN + NOVALUES。',
    C_HASH, ['hkeys', 'hash'], []),
  cmd('cmd_redis_hub_hvals', '列出所有字段值', 'HVALS user:1',
    '只返回 value 列表；大 Hash 应改用 HSCAN。',
    C_HASH, ['hvals', 'hash'], []),
  cmd('cmd_redis_hub_hincrby', '字段值原子自增', 'HINCRBY user:1 login_count 1',
    '对 Hash 中整数字段做原子增减，不存在则初始化为 0；适合对象内计数器。',
    C_HASH, ['hincrby', '计数', 'hash'], []),
  cmd('cmd_redis_hub_hsetnx', '仅字段不存在时设置', 'HSETNX user:1 name "alice"',
    '字段已存在则不覆盖并返回 0。',
    C_HASH, ['hsetnx', 'hash'], []),
  cmd('cmd_redis_hub_hrandfield', '随机返回字段', 'HRANDFIELD user:1 3 WITHVALUES',
    'Redis 6.2+ 随机返回指定数量字段，加 WITHVALUES 同时返回值；适合抽样与随机推荐。',
    C_HASH, ['hrandfield', 'hash'], []),

  // ==================== List 列表 ====================
  cmd('cmd_redis_hub_lpush', '从左侧插入元素', 'LPUSH queue:jobs "job-1"',
    '头插法，可一次插入多个值；常与 BRPOP 组合实现「左进右出」 FIFO 队列。',
    C_LIST, ['lpush', 'list', '队列'], []),
  cmd('cmd_redis_hub_rpush', '从右侧插入元素', 'RPUSH queue:jobs "job-1"',
    '尾插法，常与 BLPOP 组合实现 FIFO 队列，或与 LPOP 组合实现栈。',
    C_LIST, ['rpush', 'list', '队列'], []),
  cmd('cmd_redis_hub_lpop', '从左侧弹出元素', 'LPOP queue:jobs',
    '返回并移除头元素；可加数量参数一次弹出多个（Redis 6.2+）。',
    C_LIST, ['lpop', 'list'], []),
  cmd('cmd_redis_hub_rpop', '从右侧弹出元素', 'RPOP queue:jobs',
    '返回并移除尾元素。',
    C_LIST, ['rpop', 'list'], []),
  cmd('cmd_redis_hub_blpop', '阻塞式左侧弹出', 'BLPOP queue:jobs 5',
    '列表为空时最多阻塞 5 秒等待新元素，超时返回 nil；是简易消息队列的常用消费方式。',
    C_LIST, ['blpop', '阻塞', '队列'], []),
  cmd('cmd_redis_hub_brpop', '阻塞式右侧弹出', 'BRPOP queue:jobs 5',
    '与 BLPOP 对应，从尾部阻塞弹出；可监听多个 Key，按给出的顺序检查。',
    C_LIST, ['brpop', '阻塞', '队列'], []),
  cmd('cmd_redis_hub_lrange', '查看列表区间元素', 'LRANGE queue:jobs 0 -1',
    '0 -1 返回全部元素；下标从 0 开始，负数表示从尾部计数。列表很长时务必限制范围。',
    C_LIST, ['lrange', 'list', '查询'], []),
  cmd('cmd_redis_hub_llen', '查看列表长度', 'LLEN queue:jobs',
    '返回列表元素总数，O(1) 复杂度。',
    C_LIST, ['llen', 'list'], []),
  cmd('cmd_redis_hub_lindex', '按索引获取元素', 'LINDEX queue:jobs 0',
    '按下标取元素，负数从尾部计数；线性遍历，大列表中间位置访问较慢。',
    C_LIST, ['lindex', 'list'], []),
  cmd('cmd_redis_hub_lset', '按索引修改元素', 'LSET queue:jobs 0 "job-new"',
    '设置指定下标元素的值，下标越界会报错。',
    C_LIST, ['lset', 'list'], []),
  cmd('cmd_redis_hub_lrem', '按值删除元素', 'LREM queue:jobs 0 "job-1"',
    'count>0 从头删 N 个，count<0 从尾删，count=0 删除全部匹配项。',
    C_LIST, ['lrem', 'list'], []),
  cmd('cmd_redis_hub_ltrim', '裁剪列表保留区间', 'LTRIM queue:jobs 0 99',
    '只保留下标 0~99 的元素，常用于限制最新 N 条日志/消息，避免列表无限增长。',
    C_LIST, ['ltrim', '裁剪', 'list'], []),
  cmd('cmd_redis_hub_rpoplpush', '原子转移队列元素', 'RPOPLPUSH queue:jobs queue:processing',
    '从源列表尾弹出并压入目标列表头，原子完成；用于可靠队列的「处理中」备份。',
    C_LIST, ['rpoplpush', '队列', '原子'], []),
  cmd('cmd_redis_hub_lmove', '原子移动列表元素', 'LMOVE queue:jobs queue:processing RIGHT LEFT',
    'Redis 6.2+ 替代 RPOPLPUSH，可分别指定源/目标弹出与插入方向。',
    C_LIST, ['lmove', '队列', '原子'], []),
  cmd('cmd_redis_hub_lpos', '查找元素位置', 'LPOS queue:jobs "job-1"',
    'Redis 6.0+ 返回匹配元素的下标列表，支持 COUNT 与 RANK 参数。',
    C_LIST, ['lpos', 'list'], []),

  // ==================== Set 集合 ====================
  cmd('cmd_redis_hub_sadd', '添加集合成员', 'SADD tags:1 "java" "redis"',
    '添加一个或多个成员，自动去重，返回新增成员数。',
    C_SET, ['sadd', 'set', '集合'], []),
  cmd('cmd_redis_hub_srem', '删除集合成员', 'SREM tags:1 "java"',
    '移除一个或多个成员，返回实际移除数量。',
    C_SET, ['srem', 'set'], []),
  cmd('cmd_redis_hub_smembers', '查看全部成员', 'SMEMBERS tags:1',
    '返回所有成员（无序）；大集合请改用 SSCAN 分批迭代。',
    C_SET, ['smembers', 'set'], []),
  cmd('cmd_redis_hub_sscan', '迭代扫描集合', 'SSCAN tags:1 0 MATCH "j*" COUNT 100',
    '游标式扫描 Set 成员，避免 SMEMBERS 一次性返回过多数据。',
    C_SET, ['sscan', 'set', '推荐'], P_SCAN),
  cmd('cmd_redis_hub_sismember', '判断成员是否存在', 'SISMEMBER tags:1 "java"',
    '存在返回 1，否则返回 0；O(1) 复杂度。',
    C_SET, ['sismember', 'set'], []),
  cmd('cmd_redis_hub_scard', '查看集合大小', 'SCARD tags:1',
    '返回集合成员总数。',
    C_SET, ['scard', 'set'], []),
  cmd('cmd_redis_hub_spop', '随机弹出成员', 'SPOP tags:1 2',
    '随机移除并返回指定数量成员（默认 1），适合抽奖、随机任务分配。',
    C_SET, ['spop', '随机', 'set'], []),
  cmd('cmd_redis_hub_srandmember', '随机获取成员（不删除）', 'SRANDMEMBER tags:1 3',
    '随机返回成员但不移除；count 为负数时允许重复返回。',
    C_SET, ['srandmember', '随机', 'set'], []),
  cmd('cmd_redis_hub_sdiff', '差集', 'SDIFF tags:1 tags:2',
    '返回在 tags:1 中但不在 tags:2 中的成员；SDIFFSTORE 可把结果存入新 Key。',
    C_SET, ['sdiff', '集合运算'], []),
  cmd('cmd_redis_hub_sinter', '交集', 'SINTER tags:1 tags:2',
    '返回多个集合共有的成员，常用于共同关注、标签筛选；SINTERSTORE 可存储结果。',
    C_SET, ['sinter', '集合运算'], []),
  cmd('cmd_redis_hub_sunion', '并集', 'SUNION tags:1 tags:2',
    '返回多个集合的全部成员（去重）；SUNIONSTORE 可存储结果。',
    C_SET, ['sunion', '集合运算'], []),

  // ==================== ZSet 有序集合 ====================
  cmd('cmd_redis_hub_zadd', '添加带分数的成员', 'ZADD rank:score 100 "alice" 95 "bob"',
    '按 score 有序存储，成员唯一；可组合 NX（仅新增）/ XX（仅更新）/ GT / LT / CH（返回变更数）。',
    C_ZSET, ['zadd', 'zset', '排行榜'], [
      ['NX / XX', '仅添加新成员 / 仅更新已有成员'],
      ['GT / LT', '仅当新分数大于 / 小于原分数时更新'],
      ['CH', '返回新增与更新的成员总数（默认只返回新增数）'],
      ['INCR', '对已有成员的 score 做增量而非覆盖']
    ]),
  cmd('cmd_redis_hub_zrange', '按排名范围升序查询', 'ZRANGE rank:score 0 9 WITHSCORES',
    '按下标 0~9 升序返回前 10 名并带分数；Redis 6.2+ 支持 BYSCORE / BYLEX / REV 参数。',
    C_ZSET, ['zrange', '排行榜', 'zset'], [
      ['WITHSCORES', '同时返回成员分数'],
      ['BYSCORE <min> <max>', '按分数区间返回，可用 ( 表示开区间、-inf / +inf'],
      ['REV', '按降序（高分到低分）返回'],
      ['LIMIT <offset> <count>', '分页，类似 SQL LIMIT']
    ]),
  cmd('cmd_redis_hub_zrevrange', '按排名降序查询', 'ZREVRANGE rank:score 0 9 WITHSCORES',
    '从高分到低分返回 Top 10，经典排行榜查询写法。',
    C_ZSET, ['zrevrange', '排行榜'], []),
  cmd('cmd_redis_hub_zrangebyscore', '按分数区间查询', 'ZRANGEBYSCORE rank:score 90 (100 WITHSCORES',
    '返回 90 ≤ score < 100 的成员；括号 ( 表示不包含端点，加 LIMIT 可分页。',
    C_ZSET, ['zrangebyscore', '分数', 'zset'], []),
  cmd('cmd_redis_hub_zrank', '查询成员升序排名', 'ZRANK rank:score "alice"',
    '返回从 0 开始的升序排名；ZREVRANK 返回降序排名（第 1 名返回 0）。',
    C_ZSET, ['zrank', '排名'], []),
  cmd('cmd_redis_hub_zscore', '查询成员分数', 'ZSCORE rank:score "alice"',
    '返回成员对应的 score 字符串；不存在返回 nil。',
    C_ZSET, ['zscore', '分数'], []),
  cmd('cmd_redis_hub_zincrby', '原子增减成员分数', 'ZINCRBY rank:score 10 "alice"',
    '给成员加分（负数即减分），成员不存在会自动创建；适合实时积分榜。',
    C_ZSET, ['zincrby', '排行榜', '原子'], []),
  cmd('cmd_redis_hub_zrem', '删除成员', 'ZREM rank:score "bob"',
    '移除一个或多个成员，返回实际删除数量。',
    C_ZSET, ['zrem', 'zset'], []),
  cmd('cmd_redis_hub_zcount', '统计分数区间成员数', 'ZCOUNT rank:score 90 100',
    '统计 score 落在 [90,100] 区间的成员数量，比取出后计数高效。',
    C_ZSET, ['zcount', '统计'], []),
  cmd('cmd_redis_hub_zcard', '查看有序集合大小', 'ZCARD rank:score',
    '返回 ZSet 成员总数。',
    C_ZSET, ['zcard', 'zset'], []),
  cmd('cmd_redis_hub_zpopmin', '弹出最低分成员', 'ZPOPMIN rank:score 1',
    '移除并返回分数最低的成员及分数，适合优先级队列；ZPOPMAX 对应最高分。',
    C_ZSET, ['zpopmin', '队列'], []),
  cmd('cmd_redis_hub_zremrangebyrank', '按排名区间删除', 'ZREMRANGEBYRANK rank:score 0 -11',
    '删除排名 0 到倒数第 11 名的成员，常用于只保留 Top 10 的排行榜裁剪。',
    C_ZSET, ['zremrangebyrank', '裁剪'], []),
  cmd('cmd_redis_hub_zremrangebyscore', '按分数区间删除', 'ZREMRANGEBYSCORE rank:score -inf 60',
    '删除分数 ≤ 60 的成员，可用于清理过期热度数据。',
    C_ZSET, ['zremrangebyscore', '裁剪'], []),
  cmd('cmd_redis_hub_zunionstore', '有序集合并集存储', 'ZUNIONSTORE rank:total 2 rank:week rank:month WEIGHTS 1 2',
    '把多个 ZSet 按权重合并后存入目标 Key，聚合方式默认 SUM，可选 MIN / MAX。',
    C_ZSET, ['zunionstore', '集合运算'], []),

  // ==================== 事务、Lua 与发布订阅 ====================
  cmd('cmd_redis_hub_multi', '开启事务', 'MULTI',
    '之后的命令进入队列不立即执行，直到 EXEC 原子提交；DISCARD 可放弃队列。',
    C_TX, ['multi', '事务'], []),
  cmd('cmd_redis_hub_exec', '提交事务', 'EXEC',
    '按入队顺序原子执行所有命令并返回结果数组；注意 Redis 事务不支持回滚。',
    C_TX, ['exec', '事务'], []),
  cmd('cmd_redis_hub_discard', '取消事务', 'DISCARD',
    '清空事务队列并退出 MULTI 状态。',
    C_TX, ['discard', '事务'], []),
  cmd('cmd_redis_hub_watch', '乐观锁监视 Key', 'WATCH stock:item:1',
    '监视一个或多个 Key，若 EXEC 前被其他客户端改动则事务取消（返回 nil）；配合 MULTI 实现 CAS。',
    C_TX, ['watch', '乐观锁'], []),
  cmd('cmd_redis_hub_unwatch', '取消监视', 'UNWATCH',
    '取消 WATCH 对所有 Key 的监视。',
    C_TX, ['unwatch', '乐观锁'], []),
  cmd('cmd_redis_hub_eval', '执行 Lua 脚本', 'EVAL "return redis.call(\'SET\', KEYS[1], ARGV[1])" 1 user:1 alice',
    'KEYS 与 ARGV 分开传参是集群环境的规范要求；Lua 脚本执行期间原子阻塞，适合分布式锁释放、限流等复合操作。',
    C_TX, ['eval', 'lua', '原子'], []),
  cmd('cmd_redis_hub_script_load', '预加载 Lua 脚本', 'SCRIPT LOAD "return redis.call(\'GET\', KEYS[1])"',
    '返回脚本 SHA1 摘要，后续用 EVALSHA <sha> 调用，避免每次传输完整脚本正文。',
    C_TX, ['script', 'lua'], []),
  cmd('cmd_redis_hub_script_flush', '清空脚本缓存', 'SCRIPT FLUSH',
    '清空服务端所有 Lua 脚本缓存。',
    C_TX, ['script', 'lua'], []),
  cmd('cmd_redis_hub_publish', '发布消息', 'PUBLISH channel:order "new-order-1001"',
    '向指定频道发布消息，返回收到消息的订阅客户端数；发布者不保存消息，订阅者不在线则丢失。',
    C_TX, ['publish', 'pubsub'], []),
  cmd('cmd_redis_hub_subscribe', '订阅频道', 'SUBSCRIBE channel:order',
    '进入订阅模式后连接只能接收消息，Ctrl+C 退出；可用 PSUBSCRIBE 按通配符订阅。',
    C_TX, ['subscribe', 'pubsub'], []),
  cmd('cmd_redis_hub_pubsub_channels', '查看活跃频道', 'PUBSUB CHANNELS',
    '列出当前有订阅者的频道；PUBSUB NUMSUB <channel> 可查看指定频道订阅数。',
    C_TX, ['pubsub', '频道'], []),

  // ==================== 持久化与备份 ====================
  cmd('cmd_redis_hub_save', '同步生成 RDB 快照（危险）', 'SAVE',
    '⚠️ 在主线程同步落盘，数据量大时会阻塞所有客户端请求，生产环境应使用 BGSAVE。',
    C_PERSIST, ['save', 'rdb', '危险'], []),
  cmd('cmd_redis_hub_bgsave', '后台生成 RDB 快照', 'BGSAVE',
    'fork 子进程异步生成 dump.rdb，主进程继续服务；可用 INFO persistence 查看 rdb_bgsave_in_progress。',
    C_PERSIST, ['bgsave', 'rdb', '备份'], []),
  cmd('cmd_redis_hub_bgrewriteaof', '后台重写 AOF', 'BGREWRITEAOF',
    '压缩 AOF 文件，合并冗余写命令以减小体积；由 auto-aof-rewrite-percentage 也可自动触发。',
    C_PERSIST, ['aof', '重写'], []),
  cmd('cmd_redis_hub_lastsave', '查看上次成功保存时间', 'LASTSAVE',
    '返回上次成功 SAVE/BGSAVE 的 Unix 时间戳，用于确认备份是否按时完成。',
    C_PERSIST, ['lastsave', 'rdb'], []),
  cmd('cmd_redis_hub_config_get_dir', '查看 RDB / AOF 存储目录', 'CONFIG GET dir',
    '查看持久化文件写入目录；配合 CONFIG GET dbfilename / appendfilename 定位实际文件。',
    C_PERSIST, ['config', 'rdb', '目录'], []),
  cmd('cmd_redis_hub_config_get_appendonly', '查看 AOF 是否开启', 'CONFIG GET appendonly',
    '返回 yes/no；RDB 与 AOF 可同时开启，AOF 提供更好的数据安全性。',
    C_PERSIST, ['config', 'aof'], []),
  cmd('cmd_redis_hub_info_persistence', '查看持久化状态', 'INFO persistence',
    '查看 rdb_last_bgsave_status、aof_enabled、aof_last_bgrewrite_status 等关键指标。',
    C_PERSIST, ['info', '持久化'], []),
  cmd('cmd_redis_hub_cli_rdb', '导出远端 RDB 到本机', 'redis-cli -h <host> -p 6379 --rdb dump.rdb',
    '通过 REPLICATION 协议从远端拉取当前 RDB 快照到本地文件，适合备份与迁移。',
    C_PERSIST, ['redis-cli', 'rdb', '备份'], []),
  cmd('cmd_redis_hub_check_rdb', '校验 RDB 文件完整性', 'redis-check-rdb dump.rdb',
    '检查 RDB 快照是否损坏，输出 Key 数量与校验结果。',
    C_PERSIST, ['redis-check-rdb', '校验'], []),
  cmd('cmd_redis_hub_check_aof', '校验并修复 AOF 文件', 'redis-check-aof --fix appendonly.aof',
    '⚠️ 修复会截断末尾损坏的命令，操作前务必先备份原 AOF 文件。',
    C_PERSIST, ['redis-check-aof', '修复', '危险'], []),

  // ==================== 主从、集群与哨兵 ====================
  cmd('cmd_redis_hub_info_replication', '查看主从复制状态', 'INFO replication',
    '查看 role（master/slave）、connected_slaves、master_link_status 与复制偏移量，排查主从延迟与断开。',
    C_CLUSTER, ['replication', '主从'], []),
  cmd('cmd_redis_hub_role', '查看节点角色与复制偏移', 'ROLE',
    '返回当前节点角色、主节点复制偏移量与从节点列表，比 INFO replication 输出更精简。',
    C_CLUSTER, ['role', '主从'], []),
  cmd('cmd_redis_hub_replicaof', '配置为从节点', 'REPLICAOF 10.0.0.1 6379',
    '把当前节点设为指定主节点的副本；执行 REPLICAOF NO ONE 可恢复为主节点。',
    C_CLUSTER, ['replicaof', '主从'], []),
  cmd('cmd_redis_hub_wait', '等待复制到指定从节点数', 'WAIT 1 5000',
    '阻塞最多 5000 毫秒，等待写命令同步到至少 1 个从节点，提升写一致性（非强一致）。',
    C_CLUSTER, ['wait', '主从', '一致性'], []),
  cmd('cmd_redis_hub_cluster_info', '查看集群概况', 'CLUSTER INFO',
    '查看 cluster_state（ok/fail）、slots_assigned、known_nodes 与故障节点数。',
    C_CLUSTER, ['cluster', 'info'], []),
  cmd('cmd_redis_hub_cluster_nodes', '查看集群节点详情', 'CLUSTER NODES',
    '列出所有节点 ID、地址、角色、主从关系、槽位范围与 ping/pong 状态。',
    C_CLUSTER, ['cluster', 'nodes'], []),
  cmd('cmd_redis_hub_cluster_slots', '查看哈希槽分布', 'CLUSTER SLOTS',
    '展示 16384 个哈希槽在各主节点间的分配区间与对应从节点。',
    C_CLUSTER, ['cluster', 'slots'], []),
  cmd('cmd_redis_hub_cli_cluster_create', '创建 Redis 集群', 'redis-cli --cluster create 10.0.0.1:6379 10.0.0.2:6379 10.0.0.3:6379 --cluster-replicas 0',
    '把多个节点组建为集群并自动均分 16384 个槽位；生产环境建议至少 3 主 3 从（--cluster-replicas 1）。',
    C_CLUSTER, ['redis-cli', 'cluster', '创建'], P_CLUSTER),
  cmd('cmd_redis_hub_cli_cluster_check', '检查集群健康', 'redis-cli --cluster check 127.0.0.1:6379',
    '校验槽位是否全覆盖、节点是否可达、主从是否正常，并给出修复建议。',
    C_CLUSTER, ['redis-cli', 'cluster', '检查'], []),
  cmd('cmd_redis_hub_cli_cluster_reshard', '在线迁移哈希槽', 'redis-cli --cluster reshard 127.0.0.1:6379',
    '交互式把指定数量槽位迁移到目标节点，用于扩容后数据均衡；执行前建议先备份并评估网络带宽。',
    C_CLUSTER, ['cluster', 'reshard', '扩容'], []),
  cmd('cmd_redis_hub_cli_cluster_rebalance', '重新平衡集群槽位', 'redis-cli --cluster rebalance 127.0.0.1:6379 --cluster-use-empty-masters',
    '自动在各主节点间调整槽位分布使 Key 与槽位均衡。',
    C_CLUSTER, ['cluster', 'rebalance'], []),
  cmd('cmd_redis_hub_cli_cluster_addnode', '向集群添加节点', 'redis-cli --cluster add-node 10.0.0.4:6379 10.0.0.1:6379',
    '把新节点加入集群（此时尚无槽位），随后需执行 reshard 分配槽位；作为从节点可加 --cluster-slave --cluster-master-id <id>。',
    C_CLUSTER, ['cluster', 'add-node', '扩容'], []),
  cmd('cmd_redis_hub_cli_cluster_delnode', '从集群移除节点', 'redis-cli --cluster del-node 10.0.0.1:6379 <node-id>',
    '⚠️ 移除前必须先把该节点的槽位全部迁移出去，否则会丢失数据。',
    C_CLUSTER, ['cluster', 'del-node', '危险'], []),
  cmd('cmd_redis_hub_sentinel_masters', '哨兵查看主节点', 'redis-cli -p 26379 SENTINEL masters',
    '向 Sentinel（默认 26379）查询被监控的所有主节点及其状态、从节点数与 quorum。',
    C_CLUSTER, ['sentinel', '主从'], []),
  cmd('cmd_redis_hub_sentinel_getmaster', '哨兵查询主节点地址', 'redis-cli -p 26379 SENTINEL get-master-addr-by-name mymaster',
    '返回当前主节点的 IP 与端口；应用连接哨兵时靠它发现主节点，故障转移后地址会变化。',
    C_CLUSTER, ['sentinel', '故障转移'], []),
  cmd('cmd_redis_hub_sentinel_failover', '手动触发故障转移', 'redis-cli -p 26379 SENTINEL failover mymaster',
    '⚠️ 强制让 Sentinel 对指定主节点执行故障转移，会短暂中断写入，请先在维护窗口执行。',
    C_CLUSTER, ['sentinel', 'failover', '危险'], []),

  // ==================== 监控、性能与运维排查 ====================
  cmd('cmd_redis_hub_info', '查看全部运行信息', 'INFO',
    '一次性输出 server / clients / memory / stats / replication / cpu / keyspace 等全部段落，排查第一步。',
    C_OPS, ['info', '监控'], P_INFO),
  cmd('cmd_redis_hub_info_memory', '查看内存与碎片率', 'INFO memory',
    '重点看 used_memory、mem_fragmentation_ratio（>1.5 说明碎片偏高）、maxmemory 与 evicted_keys。',
    C_OPS, ['info', '内存', '碎片'], []),
  cmd('cmd_redis_hub_info_stats', '查看命中率与命令统计', 'INFO stats',
    '关注 keyspace_hits / keyspace_misses 计算的缓存命中率、expired_keys、evicted_keys 与 total_commands_processed。',
    C_OPS, ['info', '命中率', '统计'], []),
  cmd('cmd_redis_hub_info_keyspace', '查看各库 Key 分布', 'INFO keyspace',
    '按 db 展示 keys、expires 与 avg_ttl，快速定位哪个库 Key 堆积或过期设置缺失。',
    C_OPS, ['info', 'keyspace', '统计'], []),
  cmd('cmd_redis_hub_monitor', '实时监听所有命令（危险）', 'MONITOR',
    '⚠️ 实时打印服务端收到的每一条命令，高并发下会显著消耗性能并可能泄露含密码/敏感数据的命令，仅限短时调试。',
    C_OPS, ['monitor', '调试', '危险'], []),
  cmd('cmd_redis_hub_slowlog_get', '查看慢查询日志', 'SLOWLOG GET 20',
    '列出最近 20 条超过阈值的慢命令，含耗时微秒、命令与参数，定位 KEYS、大 Key、HGETALL 等问题。',
    C_OPS, ['slowlog', '慢查询', '性能'], P_SLOWLOG),
  cmd('cmd_redis_hub_slowlog_reset', '清空慢查询日志', 'SLOWLOG RESET',
    '清空当前慢查询记录，便于在新一轮压测前重新采集。',
    C_OPS, ['slowlog', '清理'], []),
  cmd('cmd_redis_hub_latency_doctor', '延迟问题诊断建议', 'LATENCY DOCTOR',
    'Redis 自带延迟专家诊断，分析 LATENCY LATEST 记录并给出可能原因与优化建议。',
    C_OPS, ['latency', '诊断', '性能'], []),
  cmd('cmd_redis_hub_latency_latest', '查看最近延迟事件', 'LATENCY LATEST',
    '列出各类事件（command / fork / aof-fsync-always / expired-key）的最新延迟峰值。',
    C_OPS, ['latency', '延迟'], []),
  cmd('cmd_redis_hub_memory_stats', '查看内存详细统计', 'MEMORY STATS',
    '分解数据集、复制缓冲、客户端缓冲、查询缓冲与内存碎片等各项占用。',
    C_OPS, ['memory', '内存', '排查'], []),
  cmd('cmd_redis_hub_memory_doctor', '内存诊断建议', 'MEMORY DOCTOR',
    '给出内存使用、碎片率与淘汰压力方面的诊断结论与优化建议。',
    C_OPS, ['memory', '诊断'], []),
  cmd('cmd_redis_hub_commandstats', '查看各命令调用统计', 'INFO commandstats',
    '按命令统计调用次数、总耗时与平均耗时，找出最耗时的命令类型。',
    C_OPS, ['commandstats', '性能'], []),
  cmd('cmd_redis_hub_config_get_maxmemory', '查看内存上限与淘汰策略', 'CONFIG GET maxmemory maxmemory-policy',
    '查看 maxmemory 字节数与淘汰策略（如 allkeys-lru / volatile-lru / noeviction）；maxmemory 为 0 表示不限制。',
    C_OPS, ['config', 'maxmemory', '淘汰'], []),
  cmd('cmd_redis_hub_config_set', '运行时修改配置', 'CONFIG SET timeout 300',
    '无需重启即可修改部分参数；支持 CONFIG GET <pattern> 查询、CONFIG REWRITE 持久化写回 redis.conf。',
    C_OPS, ['config', 'set'], [
      ['CONFIG GET <pattern>', '按通配符查询配置项当前值'],
      ['CONFIG SET <name> <value>', '运行时修改配置（重启后可能失效）'],
      ['CONFIG REWRITE', '把当前配置写回 redis.conf 文件'],
      ['CONFIG RESETSTAT', '重置 INFO stats 中的统计计数器']
    ]),
  cmd('cmd_redis_hub_acl_whoami', '查看当前 ACL 用户', 'ACL WHOAMI',
    'Redis 6.0+ 返回当前认证用户名，默认 default。',
    C_OPS, ['acl', '安全'], []),
  cmd('cmd_redis_hub_acl_list', '列出 ACL 用户与权限', 'ACL LIST',
    '查看各用户启用的命令类别、Key 模式与密码配置，排查权限不足（NOPERM）问题。',
    C_OPS, ['acl', '权限'], []),
  cmd('cmd_redis_hub_cli_bigkeys', '采样分析大 Key', 'redis-cli --bigkeys',
    '用 SCAN 采样各类数据中体积最大的 Key，输出每类最大 Key 与字节数；生产环境建议加 -i 0.1 降低影响。',
    C_OPS, ['redis-cli', 'bigkeys', '大key'], [
      ['-i <sec>', '每次 SCAN 之间休眠秒数，降低对线上影响'],
      ['--sampling <n>', '每类 Key 的采样数量'],
      ['--HotKeys', '配合 --bigkeys 查找高频访问 Key'],
      ['--summary', '只输出汇总，不打印单个 Key']
    ]),
  cmd('cmd_redis_hub_cli_hotkeys', '查找热点 Key', 'redis-cli --hotkeys',
    '基于 LFU 策略找出访问频率最高的 Key，需 maxmemory-policy 为 allkeys-lfu 或 volatile-lfu。',
    C_OPS, ['redis-cli', 'hotkeys', '热点'], []),
  cmd('cmd_redis_hub_cli_stat', '持续查看命令与流量速率', 'redis-cli --stat',
    '每秒滚动输出连接数、内存、总命令数与每秒增减量，适合压测时观察实时负载。',
    C_OPS, ['redis-cli', 'stat', '监控'], []),
  cmd('cmd_redis_hub_cli_latency', '持续测量响应延迟', 'redis-cli --latency',
    '循环发送 PING 统计最小/最大/平均延迟；加 --latency-history 可每 15 秒输出一次趋势。',
    C_OPS, ['redis-cli', 'latency', '延迟'], []),
  cmd('cmd_redis_hub_flushdb', '清空当前库（危险）', 'FLUSHDB',
    '⚠️ 删除当前数据库全部 Key 且不可恢复；加 ASYNC（Redis 4.0+）可异步释放内存减少阻塞。',
    C_OPS, ['flushdb', '危险', '清空'], []),
  cmd('cmd_redis_hub_flushall', '清空所有库（极危险）', 'FLUSHALL',
    '⚠️⚠️ 删除全部 16 个数据库中的 Key，生产环境严禁直接执行；务必先确认连接的是测试实例。建议改用 FLUSHDB ASYNC 或按前缀 UNLINK 清理。',
    C_OPS, ['flushall', '危险', '清空'], []),
  cmd('cmd_redis_hub_shutdown_nosave', '关闭服务且不保存（危险）', 'SHUTDOWN NOSAVE',
    '⚠️ 立即停止 Redis 且不生成 RDB 快照，内存中尚未持久化的数据会丢失；仅在故障处置或明确放弃数据时使用。',
    C_OPS, ['shutdown', '危险', '运维'], [])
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
