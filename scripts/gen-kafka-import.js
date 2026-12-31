// 生成 Command Hub 可导入的 Kafka 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-kafka-import.js          生成 data/ 目录下的 kafka-commands-import.json
//   node scripts/gen-kafka-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_kafka_hub_* / cmd_kafka_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观
//   - 危险命令（kafka-topics.sh --delete / reset-offsets --execute / kafka-delete-records 等）在用途说明中标注风险

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'kafka-commands-import.json');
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

const PARENT = 'cat_kafka_hub';
const C_SERVER = 'cat_kafka_hub_server';
const C_TOPIC = 'cat_kafka_hub_topic';
const C_PRODUCE = 'cat_kafka_hub_produce';
const C_GROUP = 'cat_kafka_hub_group';
const C_PARTITION = 'cat_kafka_hub_partition';
const C_CONFIG = 'cat_kafka_hub_config';
const C_ACL = 'cat_kafka_hub_acl';
const C_PERF = 'cat_kafka_hub_perf';
const C_CLUSTER = 'cat_kafka_hub_cluster';
const C_TROUBLE = 'cat_kafka_hub_trouble';

const categories = [
  cat(PARENT, 'Kafka 常用命令', null, 10, '#231f20'),
  cat(C_SERVER, '服务端启动与配置', PARENT, 0, '#231f20'),
  cat(C_TOPIC, 'Topic 管理', PARENT, 1, '#f97316'),
  cat(C_PRODUCE, '生产与消费调试', PARENT, 2, '#fbbf24'),
  cat(C_GROUP, 'Consumer Group 管理', PARENT, 3, '#84cc16'),
  cat(C_PARTITION, '分区、副本与负载均衡', PARENT, 4, '#22c55e'),
  cat(C_CONFIG, '动态配置与限流', PARENT, 5, '#14b8a6'),
  cat(C_ACL, 'ACL 权限与安全', PARENT, 6, '#06b6d4'),
  cat(C_PERF, '性能压测', PARENT, 7, '#3b82f6'),
  cat(C_CLUSTER, '集群、元数据与 Broker 排查', PARENT, 8, '#8b5cf6'),
  cat(C_TROUBLE, '运维故障排查与清理', PARENT, 9, '#ec4899')
];

const P_BOOTSTRAP = [
  ['--bootstrap-server <host:port>', 'Kafka 2.2+ 直连 Broker 地址（推荐），可逗号分隔多个'],
  ['--zookeeper <host:2181>', '旧版通过 ZooKeeper 操作元数据（Kafka 3.x 起逐步废弃）'],
  ['--command-config <file>', '指定客户端认证配置文件（SASL / SSL）'],
  ['--timeout <ms>', '请求超时毫秒数']
];
const P_TOPIC = [
  ['--create', '创建新 Topic'],
  ['--list', '列出所有 Topic'],
  ['--describe', '查看分区、副本与 ISR 详情'],
  ['--delete', '删除 Topic（需 delete.topic.enable=true）'],
  ['--alter', '修改分区数或 Topic 级配置'],
  ['--partitions <n>', '分区数量，决定并行度，通常只能增加不能减少'],
  ['--replication-factor <n>', '副本数，不能超过可用 Broker 数'],
  ['--topic <name>', '指定 Topic 名称'],
  ['--if-not-exists / --if-exists', '创建/删除时避免报错']
];
const P_CONSOLE_PRODUCER = [
  ['--topic <name>', '目标 Topic'],
  ['--bootstrap-server <host:port>', 'Broker 地址'],
  ['--property parse.key=true', '启用按 Key 发送，输入格式为 key<TAB>value'],
  ['--property key.separator=:', '指定 Key 与 Value 的分隔符（默认 TAB）'],
  ['--property "key.serializer=..."', '自定义序列化器'],
  ['--compression-codec <gzip|snappy|lz4|zstd>', '消息压缩算法'],
  ['--max-block-ms <ms>', '缓冲满时发送消息的最大阻塞时间'],
  ['--request-required-acks <0|1|all>', '写入确认级别，all 最可靠']
];
const P_CONSOLE_CONSUMER = [
  ['--topic <name>', '消费的 Topic'],
  ['--bootstrap-server <host:port>', 'Broker 地址'],
  ['--from-beginning', '从最早位点开始消费（无已提交 offset 时）'],
  ['--group <id>', '指定消费组以提交 offset'],
  ['--partition <n>', '只消费指定分区'],
  ['--offset <earliest|latest|n>', '从指定 offset 或位置开始'],
  ['--max-messages <n>', '消费指定条数后自动退出'],
  ['--property print.key=true', '同时打印消息 Key'],
  ['--property print.timestamp=true', '同时打印消息时间戳'],
  ['--property key.separator=:', 'Key 与 Value 的输出分隔符']
];
const P_GROUP = [
  ['--list', '列出所有 Consumer Group'],
  ['--describe --group <id>', '查看组内成员、分区分配与 LAG'],
  ['--members --group <id>', '查看成员 ID、客户端 IP 与订阅 Topic'],
  ['--state --group <id>', '查看组状态：Stable / PreparingRebalance / Empty / Dead'],
  ['--delete --group <id>', '删除消费组及其 offset（需组为空）'],
  ['--reset-offsets', '重置消费位点（须配合 --execute 或 --dry-run）'],
  ['--dry-run', '仅预览重置方案，不实际修改（强烈建议先执行）'],
  ['--execute', '真正执行位点重置'],
  ['--to-earliest / --to-latest', '重置到最早 / 最新位点'],
  ['--to-offset <n>', '重置到指定 offset'],
  ['--shift-by <n>', '相对当前位点前移/后移 N 条'],
  ['--to-datetime <yyyy-MM-ddTHH:mm:ss>', '重置到指定时间之后的位点']
];
const P_REASSIGN = [
  ['--generate', '根据 --topics-to-move-json-file 与 --broker-list 生成重分配方案'],
  ['--execute', '按 --reassignment-json-file 执行分区迁移'],
  ['--verify', '查看迁移进度与是否完成'],
  ['--cancel', '取消正在进行的迁移（Kafka 2.4+）'],
  ['--throttle <bytes/s>', '限制迁移带宽，避免影响线上流量'],
  ['--topics-to-move-json-file <file>', '待迁移 Topic 清单 JSON'],
  ['--reassignment-json-file <file>', '分区重分配方案 JSON']
];
const P_ACL = [
  ['--add', '新增 ACL 规则'],
  ['--remove', '删除匹配的 ACL 规则'],
  ['--list', '列出已有 ACL 规则'],
  ['--authorizer-properties zookeeper.connect=<host:2181>', 'ZK 模式指定 authorizer 连接'],
  ['--bootstrap-server <host:port>', 'KRaft 模式直连 Broker 管理 ACL'],
  ['--topic <name>', '授权目标 Topic（* 表示全部）'],
  ['--group <id>', '授权目标 Consumer Group'],
  ['--allow-principal User:<name>', '允许的主体'],
  ['--deny-principal User:<name>', '拒绝的主体'],
  ['--operation <Read|Write|Create|Describe|All>', '操作类型'],
  ['--producer / --consumer', '快捷模板：自动授权生产/消费所需权限'],
  ['--principal User:<name> --operation All --topic *', '授予某用户全部 Topic 权限']
];
const P_PERF = [
  ['--topic <name>', '压测 Topic（建议提前创建并设好分区数）'],
  ['--num-records <n>', '生产/消费总消息条数'],
  ['--record-size <bytes>', '每条消息大小（字节）'],
  ['--throughput <n>', '目标每秒消息数，-1 表示不限速'],
  ['--producer-props bootstrap.servers=<host:port>', '生产者属性'],
  ['--producer.config <file>', '指定生产者配置文件'],
  ['--consumer.config <file>', '指定消费者配置文件'],
  ['--print-metrics', '输出详细指标']
];

const commands = [
  // ==================== 服务端启动与配置 ====================
  cmd('cmd_kafka_hub_start', '前台启动 Kafka（KRaft）', 'kafka-server-start.sh config/server.properties',
    '按 server.properties 前台启动，日志直接输出到控制台，首次启动或排查失败时优先使用。',
    C_SERVER, ['kafka-server-start', '启动', 'kraft'], []),
  cmd('cmd_kafka_hub_start_daemon', '后台守护启动 Kafka', 'kafka-server-start.sh -daemon config/server.properties',
    '以后台守护进程启动，日志写入 logs/server.log；集群模式建议逐台滚动启动。',
    C_SERVER, ['kafka-server-start', 'daemon'], []),
  cmd('cmd_kafka_hub_stop', '停止 Kafka 服务', 'kafka-server-stop.sh',
    '优雅停止本机 Kafka Broker；⚠️ 集群中避免同时停掉多数节点，防止控制器不可用。',
    C_SERVER, ['kafka-server-stop', '停止'], []),
  cmd('cmd_kafka_hub_heap', '指定 JVM 堆内存启动', 'KAFKA_HEAP_OPTS="-Xms2g -Xmx2g" kafka-server-start.sh -daemon config/server.properties',
    '通过环境变量调整 Broker 堆大小，生产环境建议 Xms 与 Xmx 相等，并给页缓存留足内存。',
    C_SERVER, ['jvm', '堆内存', '启动'], []),
  cmd('cmd_kafka_hub_kraft_format', '格式化 KRaft 存储目录', 'kafka-storage.sh format -t <cluster-id> -c config/server.properties',
    'KRaft 模式首次启动前必须执行；cluster-id 由 kafka-storage.sh random-uuid 生成，同一集群所有节点必须用同一个 ID。',
    C_SERVER, ['kraft', 'format', '初始化'], [
      ['random-uuid', '生成新的集群 ID'],
      ['format -t <id> -c <config>', '用指定 ID 格式化 log.dirs'],
      ['format -t <id> -c <config> --ignore-formatted', '忽略已格式化目录（谨慎）']
    ]),
  cmd('cmd_kafka_hub_kraft_uuid', '生成 KRaft 集群 ID', 'kafka-storage.sh random-uuid',
    '生成用于 kafka-storage.sh format 的集群唯一标识。',
    C_SERVER, ['kraft', 'uuid'], []),
  cmd('cmd_kafka_hub_server_cfg', '查看关键 Broker 配置', 'grep -E "^(node.id|process.roles|listeners|advertised.listeners|log.dirs|num.partitions|default.replication.factor)" config/server.properties',
    '快速核对节点 ID、角色、监听地址、数据目录与默认分区/副本数。',
    C_SERVER, ['server.properties', '配置'], []),
  cmd('cmd_kafka_hub_log_tail', '查看 Broker 运行日志', 'tail -f logs/server.log',
    '实时跟踪 Broker 日志，排查启动失败、Controller 切换、Rebalance 与分区异常。',
    C_SERVER, ['日志', '排查'], []),
  cmd('cmd_kafka_hub_port', '检查 9092 端口监听', 'ss -tlnp | grep 9092',
    '确认 Broker 客户端端口已监听；Windows 对应 netstat -ano | findstr :9092。',
    C_SERVER, ['端口', '排查'], []),

  // ==================== Topic 管理 ====================
  cmd('cmd_kafka_hub_topics_list', '列出所有 Topic', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --list',
    '列出当前集群全部 Topic；加 --exclude-internal 可过滤 __consumer_offsets 等内部 Topic。',
    C_TOPIC, ['topics', 'list'], P_BOOTSTRAP),
  cmd('cmd_kafka_hub_topics_create', '创建 Topic', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --create --topic order-events --partitions 3 --replication-factor 1',
    '创建名为 order-events 的 Topic（3 分区 1 副本）；生产环境副本数建议 ≥3 且不超过可用 Broker 数。',
    C_TOPIC, ['topics', 'create'], P_TOPIC),
  cmd('cmd_kafka_hub_topics_describe', '查看 Topic 分区与副本详情', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --describe --topic order-events',
    '输出每个分区的 Leader、副本列表（Replicas）与同步副本（ISR）；ISR 缺失副本通常意味着有 Broker 宕机或同步滞后。',
    C_TOPIC, ['topics', 'describe'], P_TOPIC),
  cmd('cmd_kafka_hub_topics_describe_all', '查看全部 Topic 详情', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --describe',
    '不加 --topic 时输出所有 Topic 的分区分布，配合 grep "Leader: -1" 可快速找出无 Leader 分区。',
    C_TOPIC, ['topics', 'describe'], []),
  cmd('cmd_kafka_hub_topics_alter_partitions', '增加 Topic 分区数', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --alter --topic order-events --partitions 6',
    '把分区数从 3 增至 6；⚠️ 分区只能增不能减，且增加分区会改变按 Key 的哈希路由，可能打乱 Key 与分区的原有顺序。',
    C_TOPIC, ['topics', 'alter', '扩容'], []),
  cmd('cmd_kafka_hub_topics_delete', '删除 Topic（危险）', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --delete --topic order-events',
    '⚠️ 删除 Topic 及其全部消息且不可恢复；需 delete.topic.enable=true，执行前务必确认 Topic 名称与备份需求。',
    C_TOPIC, ['topics', 'delete', '危险'], []),
  cmd('cmd_kafka_hub_topics_under_replicated', '查找副本不足的分区', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --describe --under-replicated-partitions',
    '列出所有 ISR 小于副本数的分区，是集群健康巡检的核心命令。',
    C_TOPIC, ['topics', '巡检', '副本'], [
      ['--under-replicated-partitions', '只显示副本不同步的分区'],
      ['--unavailable-partitions', '只显示 Leader 不可用（Leader: -1）的分区'],
      ['--at-min-isr-partitions', '只显示 ISR 达到最小值的分区'],
      ['--exclude-internal', '排除内部 Topic']
    ]),
  cmd('cmd_kafka_hub_topics_unavailable', '查找无 Leader 分区', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --describe --unavailable-partitions',
    '列出 Leader 为 -1 的分区，这类分区无法读写，需尽快恢复副本或选举 Leader。',
    C_TOPIC, ['topics', '巡检', 'leader'], []),
  cmd('cmd_kafka_hub_topics_config', '查看 Topic 级配置', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type topics --entity-name order-events --describe',
    '查看 retention.ms、retention.bytes、cleanup.policy、max.message.bytes 等 Topic 覆盖配置。',
    C_TOPIC, ['topics', 'config'], []),

  // ==================== 生产与消费调试 ====================
  cmd('cmd_kafka_hub_console_producer', '命令行发送消息', 'kafka-console-producer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events',
    '进入交互输入模式，每行作为一条消息发送到 Topic，Ctrl+D / Ctrl+C 退出。',
    C_PRODUCE, ['producer', '发送'], P_CONSOLE_PRODUCER),
  cmd('cmd_kafka_hub_producer_key', '按 Key 发送消息', 'kafka-console-producer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events --property parse.key=true --property key.separator=:',
    '输入格式如 order-1001:{"status":"paid"}，相同 Key 的消息保证进入同一分区并保持顺序。',
    C_PRODUCE, ['producer', 'key', '顺序'], []),
  cmd('cmd_kafka_hub_producer_echo', '单行快捷发送测试消息', 'echo "hello-kafka" | kafka-console-producer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events',
    '通过管道一次性发送一条消息，适合脚本探活或 CI 自测。',
    C_PRODUCE, ['producer', '脚本'], []),
  cmd('cmd_kafka_hub_console_consumer', '实时消费最新消息', 'kafka-console-consumer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events',
    '从当前最新位点开始持续打印消息，Ctrl+C 退出；不传 --group 时不会提交 offset。',
    C_PRODUCE, ['consumer', '消费'], P_CONSOLE_CONSUMER),
  cmd('cmd_kafka_hub_consumer_beginning', '从最早消息开始消费', 'kafka-console-consumer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events --from-beginning',
    '读取 Topic 中保留的全部历史消息，用于验证数据是否成功写入。',
    C_PRODUCE, ['consumer', 'from-beginning'], []),
  cmd('cmd_kafka_hub_consumer_group', '以指定消费组消费', 'kafka-console-consumer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events --group debug-group --from-beginning',
    '提交 offset 到 debug-group，可用 kafka-consumer-groups.sh --describe 查看该组的 LAG 与位点。',
    C_PRODUCE, ['consumer', 'group'], []),
  cmd('cmd_kafka_hub_consumer_max', '消费指定条数后退出', 'kafka-console-consumer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events --from-beginning --max-messages 10 --timeout-ms 5000',
    '取 10 条消息或 5 秒超时后自动退出，不会挂住脚本。',
    C_PRODUCE, ['consumer', '脚本'], []),
  cmd('cmd_kafka_hub_consumer_detail', '打印 Key、时间戳与分区', 'kafka-console-consumer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events --from-beginning --property print.key=true --property print.timestamp=true --property print.partition=true',
    '输出时间戳、分区、Key 与 Value，排查消息路由与顺序问题。',
    C_PRODUCE, ['consumer', '调试'], []),
  cmd('cmd_kafka_hub_verifiable_producer', '可验证生产者（带序号与时间戳）', 'kafka-verifiable-producer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events --max-messages 100',
    '发送带递增序号的消息并输出 JSON，配合 kafka-verifiable-consumer.sh 可验证端到端无丢失、无重复、顺序正确。',
    C_PRODUCE, ['producer', '验证'], []),
  cmd('cmd_kafka_hub_verifiable_consumer', '可验证消费者', 'kafka-verifiable-consumer.sh --bootstrap-server 127.0.0.1:9092 --topic order-events --group-id verify-group',
    '消费 kafka-verifiable-producer 发出的消息，逐条输出 offset 与序号，验证消息完整性。',
    C_PRODUCE, ['consumer', '验证'], []),

  // ==================== Consumer Group 管理 ====================
  cmd('cmd_kafka_hub_groups_list', '列出所有 Consumer Group', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --list',
    '列出当前集群所有消费组名称，排查消费组是否创建成功或误建测试组。',
    C_GROUP, ['consumer-groups', 'list'], P_GROUP),
  cmd('cmd_kafka_hub_groups_describe', '查看消费组 LAG 与位点', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --describe --group order-service',
    '输出每个分区的 CURRENT-OFFSET、LOG-END-OFFSET、LAG 与 CONSUMER-ID；⚠️ LAG 持续上涨说明消费能力不足或消费者卡住。',
    C_GROUP, ['consumer-groups', 'describe', 'lag'], P_GROUP),
  cmd('cmd_kafka_hub_groups_members', '查看消费组成员', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --members --group order-service --verbose',
    '查看成员 ID、客户端 IP、订阅 Topic 与分区分配，排查实例数变化引发的频繁 Rebalance。',
    C_GROUP, ['consumer-groups', 'members'], []),
  cmd('cmd_kafka_hub_groups_state', '查看消费组状态', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --state --group order-service',
    '输出 Stable / Empty / PreparingRebalance / CompletingRebalance / Dead，判断消费组是否处于持续 Rebalance。',
    C_GROUP, ['consumer-groups', 'state'], []),
  cmd('cmd_kafka_hub_groups_delete', '删除消费组（危险）', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --delete --group debug-group',
    '⚠️ 删除消费组及其已提交 offset，之后重启消费端会从 earliest/latest 重新消费，可能造成大量重复处理。',
    C_GROUP, ['consumer-groups', 'delete', '危险'], []),
  cmd('cmd_kafka_hub_offsets_dryrun', '预览重置位点（安全）', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --group order-service --topic order-events --reset-offsets --to-earliest --dry-run',
    '⚠️ 先加 --dry-run 预览将要重置到的 offset，确认无误后再把 --dry-run 换成 --execute；执行前消费者必须停止。',
    C_GROUP, ['reset-offsets', 'dry-run'], P_GROUP),
  cmd('cmd_kafka_hub_offsets_earliest', '重置位点至最早', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --group order-service --topic order-events --reset-offsets --to-earliest --execute',
    '⚠️ 会让消费组重放全部历史消息，务必评估重复消费影响并在停服窗口执行。',
    C_GROUP, ['reset-offsets', '危险'], []),
  cmd('cmd_kafka_hub_offsets_latest', '跳过积压至最新位点', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --group order-service --topic order-events --reset-offsets --to-latest --execute',
    '⚠️ 直接丢弃未消费的 LAG 积压，消息不会被重新消费，仅在明确允许丢弃时执行。',
    C_GROUP, ['reset-offsets', '危险'], []),
  cmd('cmd_kafka_hub_offsets_datetime', '按时间重置位点', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --group order-service --topic order-events --reset-offsets --to-datetime 2026-12-31T10:00:00 --execute',
    '把位点重置到指定时间之后的第一条消息，常用于故障恢复「从某时刻重放」。',
    C_GROUP, ['reset-offsets', '按时间'], []),
  cmd('cmd_kafka_hub_offsets_shift', '相对当前位点回退 100 条', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --group order-service --topic order-events --reset-offsets --shift-by -100 --execute',
    '负数表示回退（重放最近 100 条），正数表示向前跳过；执行前先 --dry-run。',
    C_GROUP, ['reset-offsets', '回退'], []),
  cmd('cmd_kafka_hub_offsets_all_topics', '重置组内全部 Topic 位点', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --group order-service --reset-offsets --to-earliest --all-topics --execute',
    '⚠️ 对消费组订阅的所有 Topic 生效，作用范围大，务必先 dry-run 确认。',
    C_GROUP, ['reset-offsets', '危险'], []),

  // ==================== 分区、副本与负载均衡 ====================
  cmd('cmd_kafka_hub_reassign_generate_json', '准备待迁移 Topic JSON', 'echo \'{"topics":[{"topic":"order-events"}],"version":1}\' > /tmp/topics-to-move.json',
    '生成 kafka-reassign-partitions.sh --generate 所需的输入文件，可一次指定多个 Topic。',
    C_PARTITION, ['reassign', '扩容'], []),
  cmd('cmd_kafka_hub_reassign_generate', '生成分区重分配方案', 'kafka-reassign-partitions.sh --bootstrap-server 127.0.0.1:9092 --topics-to-move-json-file /tmp/topics-to-move.json --broker-list "1,2,3,4" --generate',
    '输出「当前分区分配」与「建议重分配方案」两段 JSON；把建议方案另存为 reassign.json，建议加 --throttle 限速。',
    C_PARTITION, ['reassign', 'generate'], P_REASSIGN),
  cmd('cmd_kafka_hub_reassign_execute', '执行分区迁移（危险）', 'kafka-reassign-partitions.sh --bootstrap-server 127.0.0.1:9092 --reassignment-json-file /tmp/reassign.json --execute --throttle 104857600',
    '⚠️ 按方案迁移分区副本并限流 100MB/s，迁移会占用磁盘与网络 IO，务必在业务低峰执行并持续 --verify。',
    C_PARTITION, ['reassign', 'execute', '危险'], []),
  cmd('cmd_kafka_hub_reassign_verify', '查看分区迁移进度', 'kafka-reassign-partitions.sh --bootstrap-server 127.0.0.1:9092 --reassignment-json-file /tmp/reassign.json --verify',
    '检查每个分区是否迁移完成（Successfully / in progress / failed）；完成后用 --alter 清除 throttle 限速配置。',
    C_PARTITION, ['reassign', 'verify'], []),
  cmd('cmd_kafka_hub_reassign_cancel', '取消分区迁移', 'kafka-reassign-partitions.sh --bootstrap-server 127.0.0.1:9092 --reassignment-json-file /tmp/reassign.json --cancel',
    'Kafka 2.4+ 支持取消进行中的重分配，之后需确认分区副本状态一致。',
    C_PARTITION, ['reassign', 'cancel'], []),
  cmd('cmd_kafka_hub_leader_election', '优先副本 Leader 选举', 'kafka-leader-election.sh --bootstrap-server 127.0.0.1:9092 --election-type preferred --all-topic-partitions',
    '把 Leader 切换回首选副本（通常是列表第一个），常用于 broker 重启后均衡各节点 Leader 负载。',
    C_PARTITION, ['leader-election', '均衡'], [
      ['--election-type preferred', '仅当首选副本在 ISR 中时触发切换（安全）'],
      ['--election-type unclean', '⚠️ 允许非 ISR 副本成为 Leader，可能丢数据，仅应急'],
      ['--all-topic-partitions', '对全部 Topic 分区执行'],
      ['--topic <name>', '指定 Topic'],
      ['--partition <n>', '指定分区']
    ]),
  cmd('cmd_kafka_hub_leader_unclean', '非干净 Leader 选举（极危险）', 'kafka-leader-election.sh --bootstrap-server 127.0.0.1:9092 --election-type unclean --topic order-events --partition 0',
    '⚠️⚠️ 当分区所有副本都不在 ISR 且无可用 Leader 时的最后手段，可能丢失未同步消息，仅在确认可容忍数据丢失时使用。',
    C_PARTITION, ['leader-election', '危险'], []),
  cmd('cmd_kafka_hub_clear_throttle', '清除迁移限速配置', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type brokers --entity-default --alter --delete-config leader.replication.throttled.rate,follower.replication.throttled.rate',
    '分区迁移完成后清除集群级限速，避免持续拖慢正常复制流量。',
    C_PARTITION, ['throttle', '清理'], []),

  // ==================== 动态配置与限流 ====================
  cmd('cmd_kafka_hub_config_topic_alter', '动态修改 Topic 保留时长', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type topics --entity-name order-events --alter --add-config retention.ms=604800000',
    '把消息保留期改为 7 天（604800000 毫秒），无需重启 Broker 即时生效。',
    C_CONFIG, ['configs', 'retention'], [
      ['--entity-type <topics|brokers|users|clients>', '配置实体类型'],
      ['--entity-name <name>', '实体名称；Broker 默认配置用 --entity-default'],
      ['--add-config <k=v,k2=v2>', '新增或覆盖配置'],
      ['--delete-config <k1,k2>', '删除覆盖配置，恢复默认值'],
      ['--describe', '查看当前生效的覆盖配置']
    ]),
  cmd('cmd_kafka_hub_config_topic_delete', '恢复 Topic 默认配置', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type topics --entity-name order-events --alter --delete-config retention.ms',
    '移除 retention.ms 覆盖值，回退到 server.properties 中的默认设置。',
    C_CONFIG, ['configs', '恢复默认'], []),
  cmd('cmd_kafka_hub_config_broker', '查看 Broker 动态配置', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type brokers --entity-name 1 --describe',
    '查看指定 broker.id 的动态覆盖参数；--entity-default 查看集群级默认动态配置。',
    C_CONFIG, ['configs', 'broker'], []),
  cmd('cmd_kafka_hub_config_client_quota', '限制客户端吞吐配额', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type clients --entity-name order-producer --alter --add-config producer_byte_rate=10485760',
    '限制 client.id=order-producer 的生产速率为 10MB/s，防止单个业务压垮集群。',
    C_CONFIG, ['quota', '限流'], []),
  cmd('cmd_kafka_hub_config_user_quota', '限制用户级别配额', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type users --entity-name alice --alter --add-config consumer_byte_rate=10485760',
    '限制用户 alice 的消费速率，多租户集群常用。',
    C_CONFIG, ['quota', '用户'], []),
  cmd('cmd_kafka_hub_config_describe_all', '查看所有动态配置', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --describe --entity-type topics --entity-name order-events --all',
    '加 --all 同时展示静态默认值与动态覆盖值，确认最终生效参数。',
    C_CONFIG, ['configs', 'describe'], []),

  // ==================== ACL 权限与安全 ====================
  cmd('cmd_kafka_hub_acl_list', '列出所有 ACL 规则', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --list',
    '查看当前 ACL 列表；加 --topic order-events 只看指定 Topic 的权限规则。',
    C_ACL, ['acls', 'list'], P_ACL),
  cmd('cmd_kafka_hub_acl_add_producer', '授予用户生产权限', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --add --allow-principal User:producer-app --operation Write --operation Describe --topic order-events',
    '为 User:producer-app 授予指定 Topic 的 Write 与 Describe 权限。',
    C_ACL, ['acls', 'producer'], []),
  cmd('cmd_kafka_hub_acl_add_consumer', '授予用户消费权限', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --add --allow-principal User:consumer-app --operation Read --operation Describe --topic order-events --group order-service',
    '消费需要 Topic 的 Read/Describe 与 Consumer Group 的 Read 权限，缺一不可（否则报 AuthorizationException）。',
    C_ACL, ['acls', 'consumer'], []),
  cmd('cmd_kafka_hub_acl_producer_shortcut', '使用 --producer 快捷授权', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --add --allow-principal User:producer-app --producer --topic order-events',
    '--producer 自动补齐 Write、Describe、Create 等生产所需权限，简化授权。',
    C_ACL, ['acls', 'producer'], []),
  cmd('cmd_kafka_hub_acl_consumer_shortcut', '使用 --consumer 快捷授权', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --add --allow-principal User:consumer-app --consumer --topic order-events --group order-service',
    '--consumer 自动补齐消费 Topic 与 Group 所需权限。',
    C_ACL, ['acls', 'consumer'], []),
  cmd('cmd_kafka_hub_acl_add_wildcard', '授予用户全部 Topic 读权限', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --add --allow-principal User:reader --operation Read --topic "*"',
    '通过通配符授权所有 Topic 的读权限；⚠️ 权限范围较大，请按最小权限原则评估。',
    C_ACL, ['acls', '通配符'], []),
  cmd('cmd_kafka_hub_acl_remove', '移除 ACL 规则（危险）', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --remove --allow-principal User:producer-app --operation Write --topic order-events',
    '⚠️ 删除匹配的授权规则，会导致对应客户端立即报 TopicAuthorizationException，操作前先 --list 确认。',
    C_ACL, ['acls', 'remove', '危险'], []),
  cmd('cmd_kafka_hub_acl_deny', '显式拒绝某用户访问', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --add --deny-principal User:blocked --operation Read --topic order-events',
    'DENY 规则优先于 ALLOW，可用于临时封禁某个客户端主体。',
    C_ACL, ['acls', 'deny'], []),

  // ==================== 性能压测 ====================
  cmd('cmd_kafka_hub_perf_producer', '生产者吞吐量压测', 'kafka-producer-perf-test.sh --topic perf-test --num-records 100000 --record-size 1024 --throughput -1 --producer-props bootstrap.servers=127.0.0.1:9092 acks=1',
    '发送 10 万条 1KB 消息不限速，输出吞吐（MB/s、records/s）、平均/最大延迟与分位延迟，评估写入能力。',
    C_PERF, ['perf-test', 'producer', '压测'], P_PERF),
  cmd('cmd_kafka_hub_perf_producer_all', '高可靠 acks=all 压测', 'kafka-producer-perf-test.sh --topic perf-test --num-records 100000 --record-size 1024 --throughput -1 --producer-props bootstrap.servers=127.0.0.1:9092 acks=all enable.idempotence=true',
    '使用 acks=all + 幂等生产压测，等价于生产级可靠性配置，延迟通常高于 acks=1。',
    C_PERF, ['perf-test', 'acks'], []),
  cmd('cmd_kafka_hub_perf_consumer', '消费者吞吐量压测', 'kafka-consumer-perf-test.sh --bootstrap-server 127.0.0.1:9092 --topic perf-test --messages 100000 --threads 1 --show-detailed-stats',
    '消费 10 万条消息并统计 MB/s、msg/s 与最大消费延迟；建议先确保 Topic 已有足够数据。',
    C_PERF, ['perf-test', 'consumer', '压测'], [
      ['--bootstrap-server <host:port>', 'Broker 地址'],
      ['--topic <name>', '压测 Topic'],
      ['--messages <n>', '消费消息总数'],
      ['--threads <n>', '消费线程数'],
      ['--group <id>', '指定消费组'],
      ['--show-detailed-stats', '输出详细分位统计'],
      ['--consumer.config <file>', '消费者配置文件']
    ]),
  cmd('cmd_kafka_hub_perf_report', '输出 JSON 格式压测结果', 'kafka-producer-perf-test.sh --topic perf-test --num-records 50000 --record-size 512 --throughput -1 --producer-props bootstrap.servers=127.0.0.1:9092 --print-metrics',
    '加 --print-metrics 输出详细指标，便于纳入自动化性能测试报告。',
    C_PERF, ['perf-test', '指标'], []),

  // ==================== 集群、元数据与 Broker 排查 ====================
  cmd('cmd_kafka_hub_cluster_id', '查看集群 ID', 'kafka-cluster.sh cluster-id --bootstrap-server 127.0.0.1:9092',
    '输出当前 Kafka 集群唯一 ID，确认客户端连的是预期集群。',
    C_CLUSTER, ['cluster', 'meta'], []),
  cmd('cmd_kafka_hub_cluster_unclean', '查询不干净选举次数', 'kafka-cluster.sh unclean-leader-elections --bootstrap-server 127.0.0.1:9092 --all-brokers',
    '列出曾执行过 unclean 选举的分区，这些分区可能存在数据丢失，是集群健康审计项。',
    C_CLUSTER, ['cluster', '审计'], []),
  cmd('cmd_kafka_hub_metadata_quorum', '查看 KRaft 元数据 Quorum 状态', 'kafka-metadata-quorum.sh --bootstrap-server 127.0.0.1:9092 describe --status',
    '输出 ClusterId、LeaderId、当前 epoch 与投票节点，排查 KRaft 控制器不可用。',
    C_CLUSTER, ['kraft', 'quorum'], []),
  cmd('cmd_kafka_hub_metadata_replicas', '查看元数据日志副本同步状态', 'kafka-metadata-quorum.sh --bootstrap-server 127.0.0.1:9092 describe --replication',
    '列出各控制器节点的 LogEndOffset 与 lag，定位元数据不同步节点。',
    C_CLUSTER, ['kraft', 'replication'], []),
  cmd('cmd_kafka_hub_api_versions', '查看 Broker 支持的 API 版本', 'kafka-broker-api-versions.sh --bootstrap-server 127.0.0.1:9092',
    '逐台列出 Broker 支持的协议版本，排查客户端与服务端版本兼容问题。',
    C_CLUSTER, ['api-versions', '兼容'], []),
  cmd('cmd_kafka_hub_broker_configs', '查看所有 Broker 动态配置', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type brokers --describe --entity-default',
    '查看集群级 Broker 动态配置与默认参数覆盖情况。',
    C_CLUSTER, ['broker', 'configs'], []),
  cmd('cmd_kafka_hub_zookeeper_ls', 'ZK 模式查看 brokers 节点', 'kafka-zookeeper.sh --zookeeper 127.0.0.1:2181 ls /brokers/ids',
    '旧版 ZK 模式列出已注册的 broker.id；Kafka 3.5+ 提供 kafka-zookeeper.sh 替代外部 zkCli。',
    C_CLUSTER, ['zookeeper', '旧版'], []),
  cmd('cmd_kafka_hub_log_dirs', '查看各 Broker 日志目录大小', 'du -sh /var/lib/kafka/data/*',
    '检查各分区目录磁盘占用是否均衡；Kafka 数据默认按 topic-partition 分目录存放。',
    C_CLUSTER, ['磁盘', 'log.dirs'], []),
  cmd('cmd_kafka_hub_disk_free', '查看数据盘剩余空间', 'df -h /var/lib/kafka/data',
    '磁盘写满会导致 Broker 直接退出或分区离线，应配置 log.retention.bytes 与清理策略并监控剩余空间。',
    C_CLUSTER, ['磁盘', '监控'], []),

  // ==================== 运维故障排查与清理 ====================
  cmd('cmd_kafka_hub_dump_log', '解析消息日志文件', 'kafka-dump-log.sh --files /var/lib/kafka/data/order-events-0/00000000000000000000.log --print-data-log',
    '直接解析底层 .log 段文件并打印 offset、时间戳与消息内容，用于磁盘层面排查数据是否真实落盘。',
    C_TROUBLE, ['dump-log', '排障'], [
      ['--files <file1,file2>', '指定 .log / .index / .timeindex 文件'],
      ['--print-data-log', '打印消息正文'],
      ['--deep-iteration', '遍历消息批次内的每条记录'],
      ['--offsets-decoder', '按 offset 索引格式解码'],
      ['--verifiable', '校验消息序号（配合 verifiable producer）']
    ]),
  cmd('cmd_kafka_hub_delete_records', '按 offset 删除消息（危险）', 'kafka-delete-records.sh --bootstrap-server 127.0.0.1:9092 --offset-json-file /tmp/delete-records.json',
    '⚠️ 把指定分区的 logStartOffset 前移到目标位点，之前的消息将无法再被消费；JSON 形如 {"partitions":[{"topic":"order-events","partition":0,"offset":1000}],"version":1}。',
    C_TROUBLE, ['delete-records', '危险'], []),
  cmd('cmd_kafka_hub_err_leader', '排查 LEADER_NOT_AVAILABLE', 'kafka-topics.sh --bootstrap-server 127.0.0.1:9092 --describe --unavailable-partitions',
    '生产/消费报 LEADER_NOT_AVAILABLE 时先查是否有无 Leader 分区，再检查 Broker 存活与控制器选举日志。',
    C_TROUBLE, ['排障', 'leader'], []),
  cmd('cmd_kafka_hub_err_offset', '排查 OFFSET_OUT_OF_RANGE', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --describe --group order-service',
    '该错误通常是消息因保留期过期被清理，或位点被手工重置到越界值；核对 LOG-END-OFFSET 后按需重置位点。',
    C_TROUBLE, ['排障', 'offset'], []),
  cmd('cmd_kafka_hub_err_msg_size', '排查 MSG_SIZE_TOO_LARGE', 'kafka-configs.sh --bootstrap-server 127.0.0.1:9092 --entity-type topics --entity-name order-events --describe | grep max.message.bytes',
    '消息超过 Topic 的 max.message.bytes（默认 1MB）时报此错；可调大 Topic 配置或 Broker message.max.bytes / replica.fetch.max.bytes，并同步调整生产者 max.request.size。',
    C_TROUBLE, ['排障', '消息大小'], []),
  cmd('cmd_kafka_hub_err_rebalance', '排查频繁 Rebalance', 'kafka-consumer-groups.sh --bootstrap-server 127.0.0.1:9092 --describe --group order-service --members --verbose',
    '查看成员列表与 client.id 是否频繁变化；常见原因是 max.poll.interval.ms 超时（处理太慢）、实例频繁重启或 session.timeout.ms 过短。',
    C_TROUBLE, ['排障', 'rebalance'], []),
  cmd('cmd_kafka_hub_err_auth', '排查授权失败', 'kafka-acls.sh --bootstrap-server 127.0.0.1:9092 --list --topic order-events',
    'TopicAuthorizationException 先核对 ACL 规则（消费需 Topic + Group 双重授权），再确认 JAAS / SASL 配置与 principal 名称。',
    C_TROUBLE, ['排障', 'acl'], []),
  cmd('cmd_kafka_hub_log_controller', '查看 Controller 切换日志', 'grep -i "controller\\|elected\\|shutdown" logs/server.log | tail -50',
    '排查频繁选主、Broker 反复上下线；重点查看「Elected as controller」时间线。',
    C_TROUBLE, ['日志', 'controller'], []),
  cmd('cmd_kafka_hub_jstack', '查看 Broker JVM 线程栈', 'jstack -l $(pgrep -f KafkaServer) | grep -A20 "kafka-network-thread\\|kafka-scheduler"',
    '网络线程或 IO 线程阻塞时抓取线程栈，定位 Full GC、磁盘 IO 卡顿或锁竞争。',
    C_TROUBLE, ['jstack', 'jvm'], []),
  cmd('cmd_kafka_hub_run_class', '直接调用 Kafka 工具类', 'kafka-run-class.sh kafka.tools.GetOffsetShell --bootstrap-server 127.0.0.1:9092 --topic order-events --time -1',
    'GetOffsetShell 可查看每个分区最新 offset（--time -1 最新、-2 最早），适合监控脚本采集 LAG 基线。',
    C_TROUBLE, ['run-class', 'offset', '脚本'], [])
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
