// 生成 Command Hub 可导入的 Kubernetes 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-k8s-import.js          生成 data/ 目录下的 k8s-commands-import.json
//   node scripts/gen-k8s-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_k8s_hub_* / cmd_k8s_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'k8s-commands-import.json');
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

const PARENT = 'cat_k8s_hub';
const C_GET = 'cat_k8s_hub_get';
const C_APPLY = 'cat_k8s_hub_apply';
const C_DEBUG = 'cat_k8s_hub_debug';
const C_WORKLOAD = 'cat_k8s_hub_workload';
const C_CONFIG = 'cat_k8s_hub_config';
const C_CTX = 'cat_k8s_hub_context';
const C_NET = 'cat_k8s_hub_network';
const C_STORAGE = 'cat_k8s_hub_storage';
const C_CLUSTER = 'cat_k8s_hub_cluster';
const C_HELM = 'cat_k8s_hub_helm';

const categories = [
  cat(PARENT, 'Kubernetes 常用命令', null, 10, '#326ce5'),
  cat(C_GET, '查询与资源查看', PARENT, 0, '#326ce5'),
  cat(C_APPLY, '创建更新与删除', PARENT, 1, '#38bdf8'),
  cat(C_DEBUG, 'Pod 调试与日志', PARENT, 2, '#60a5fa'),
  cat(C_WORKLOAD, '工作负载与发布', PARENT, 3, '#818cf8'),
  cat(C_CONFIG, '配置与密钥', PARENT, 4, '#fbbf24'),
  cat(C_CTX, '命名空间与上下文', PARENT, 5, '#34d399'),
  cat(C_NET, '服务与网络', PARENT, 6, '#2dd4bf'),
  cat(C_STORAGE, '存储与卷', PARENT, 7, '#fb923c'),
  cat(C_CLUSTER, '集群与节点运维', PARENT, 8, '#fb7185'),
  cat(C_HELM, 'Helm 与集群引导', PARENT, 9, '#c084fc')
];

const P_GET = [
  ['-A, --all-namespaces', '跨所有命名空间查询资源'],
  ['-n, --namespace=<name>', '指定命名空间，不写则用当前上下文的默认命名空间'],
  ['-o, --output=<format>', '输出格式：wide / yaml / json / name / custom-columns=...'],
  ['-l, --selector=<label>', '按标签筛选，如 -l app=nginx'],
  ['--field-selector=<expr>', '按字段筛选，如 status.phase=Running'],
  ['--watch, -w', '持续监听资源变化'],
  ['--sort-by=<field>', '按字段排序，如 --sort-by=.metadata.creationTimestamp'],
  ['--show-labels', '额外显示资源标签列'],
  ['--no-headers', '不输出表头，便于脚本处理']
];
const P_APPLY = [
  ['-f, --filename=<file|url>', '指定 YAML/JSON 文件或 URL，可多次使用或传目录'],
  ['-k, --kustomize=<dir>', '应用 Kustomize 目录'],
  ['-n, --namespace=<name>', '指定目标命名空间'],
  ['--dry-run=client', '仅本地校验并预览，不提交到 API Server'],
  ['--dry-run=server', '由 API Server 校验但不真正持久化'],
  ['--server-side', '使用服务端 Apply，适合大对象与字段归属冲突'],
  ['--force', '字段不可变更时删除并重建资源（谨慎）'],
  ['--prune', '删除清单中不再出现的资源（需配合 -l）'],
  ['--wait=false', '不等待资源就绪立即返回']
];
const P_DELETE = [
  ['-f, --filename=<file>', '按清单文件删除其中定义的资源'],
  ['-n, --namespace=<name>', '指定命名空间'],
  ['-A, --all-namespaces', '跨全部命名空间删除'],
  ['-l, --selector=<label>', '按标签批量删除'],
  ['--all', '删除该类型下的全部资源'],
  ['--grace-period=<sec>', '优雅终止等待秒数，0 表示立即强杀'],
  ['--force', '配合 --grace-period=0 强制删除卡在 Terminating 的资源'],
  ['--wait=false', '不等待删除完成']
];
const P_LOGS = [
  ['-f, --follow', '持续跟踪日志输出'],
  ['--tail=<n>', '只显示最后 n 行，如 --tail=100'],
  ['-c, --container=<name>', '多容器 Pod 中指定容器名'],
  ['-p, --previous', '查看上一次崩溃重启容器的日志'],
  ['--since=<duration>', '只显示指定时间以来的日志，如 5m / 1h'],
  ['--timestamps', '每行显示时间戳'],
  ['--prefix', '多行容器日志前显示 Pod 与容器名']
];
const P_EXEC = [
  ['-it', '交互式终端，进入容器必备'],
  ['-c, --container=<name>', '多容器 Pod 中指定容器'],
  ['-n, --namespace=<name>', '指定命名空间'],
  ['-- <command>', '用 -- 分隔 kubectl 选项与容器内命令']
];
const P_ROLLOUT = [
  ['status <type>/<name>', '查看滚动更新是否完成'],
  ['history <type>/<name>', '查看历史修订版本'],
  ['undo <type>/<name>', '回滚到上一版本或指定 --to-revision'],
  ['restart <type>/<name>', '不改动配置，仅重启 Pod（滚动重启）'],
  ['pause <type>/<name>', '暂停滚动更新，便于连续修改后一次性发布'],
  ['resume <type>/<name>', '恢复被暂停的滚动更新'],
  ['--timeout=<duration>', 'status 等待超时，如 5m']
];
const P_DESCRIBE = [
  ['-n, --namespace=<name>', '指定命名空间'],
  ['-A, --all-namespaces', '跨命名空间查询（部分资源支持）'],
  ['--show-events=true', '附带显示相关事件（默认开启）']
];
const P_SCALE = [
  ['--replicas=<n>', '目标副本数'],
  ['-n, --namespace=<name>', '指定命名空间'],
  ['--resource-version=<v>', '乐观并发控制版本'],
  ['--current-replicas=<n>', '仅当当前副本数匹配时才执行缩扩容']
];

const commands = [
  // ---------- 查询与资源查看 ----------
  cmd('cmd_k8s_hub_get_pods', '查看 Pod 列表', 'kubectl get pods -A -o wide',
    '跨所有命名空间列出 Pod，并显示所在节点与 Pod IP，排查调度与运行状态的第一步。',
    C_GET, ['k8s', 'pod', '查询'], P_GET),
  cmd('cmd_k8s_hub_get_pods_ns', '查看指定命名空间 Pod', 'kubectl get pods -n <namespace>',
    '查看某个命名空间下的 Pod；省略 -n 时使用当前上下文的默认命名空间。',
    C_GET, ['k8s', 'pod', '查询'], []),
  cmd('cmd_k8s_hub_get_all', '查看命名空间全部资源', 'kubectl get all -n <namespace>',
    '一次列出 Pod、Service、Deployment、ReplicaSet、StatefulSet、DaemonSet 等核心资源。',
    C_GET, ['k8s', '查询'], []),
  cmd('cmd_k8s_hub_get_resources', '查看多类资源', 'kubectl get deploy,svc,ing -n <namespace>',
    '逗号分隔多种资源类型，常用于快速巡检一个应用的完整暴露链路。',
    C_GET, ['k8s', '查询'], []),
  cmd('cmd_k8s_hub_get_yaml', '以 YAML 查看资源定义', 'kubectl get pod <pod> -o yaml',
    '输出资源的完整实时 YAML 清单，可用来导出后修改再 apply。',
    C_GET, ['k8s', 'yaml', '查询'], []),
  cmd('cmd_k8s_hub_get_json', '以 JSON 查看资源定义', 'kubectl get pod <pod> -o json',
    '输出 JSON 格式清单，配合 jq 提取字段或做脚本处理。',
    C_GET, ['k8s', 'json', '查询'], []),
  cmd('cmd_k8s_hub_get_label', '按标签筛选 Pod', 'kubectl get pods -l app=<name> -o wide',
    '只显示带有指定标签的 Pod，例如 -l app=nginx。',
    C_GET, ['k8s', 'pod', '筛选'], []),
  cmd('cmd_k8s_hub_get_field', '按字段筛选 Pod', 'kubectl get pods --field-selector=status.phase=Running',
    '按状态字段筛选，例如 status.phase=Pending 可快速找出未调度成功的 Pod。',
    C_GET, ['k8s', 'pod', '筛选'], []),
  cmd('cmd_k8s_hub_get_custom_cols', '自定义输出列', 'kubectl get pods -o custom-columns=NAME:.metadata.name,IP:.status.podIP,NODE:.spec.nodeName',
    '只输出关心的字段，适合批量导出或脚本处理。',
    C_GET, ['k8s', '查询', '脚本'], []),
  cmd('cmd_k8s_hub_get_watch', '持续监听资源变化', 'kubectl get pods -w',
    '实时观察 Pod 创建、调度与状态变化，Ctrl+C 退出。',
    C_GET, ['k8s', 'pod', '实时监控'], []),
  cmd('cmd_k8s_hub_describe', '查看资源详细描述', 'kubectl describe pod <pod> -n <namespace>',
    '显示资源事件、容器状态、探针失败原因与调度信息，是排查 Pod 异常最常用的命令。',
    C_GET, ['k8s', '排查', 'pod'], P_DESCRIBE),
  cmd('cmd_k8s_hub_explain', '查看资源字段说明', 'kubectl explain deployment.spec.template.spec',
    '逐级查看 Kubernetes API 字段定义与含义，无需翻文档，支持 --recursive。',
    C_GET, ['k8s', '文档', '查询'], [
      ['--recursive', '递归展示所有子字段'],
      ['--api-version=<v>', '指定 API 版本']
    ]),
  cmd('cmd_k8s_hub_api_resources', '列出集群 API 资源', 'kubectl api-resources',
    '列出所有可用资源类型、简称（如 po/svc/deploy）与所属 API 组。',
    C_GET, ['k8s', '查询'], [
      ['-o, --output=<format>', '输出格式，如 wide'],
      ['--api-group=<group>', '按 API 组过滤'],
      ['--namespaced=<bool>', '按是否为命名空间级资源过滤']
    ]),
  cmd('cmd_k8s_hub_api_versions', '列出 API 版本', 'kubectl api-versions',
    '显示集群支持的全部 API 版本，编写 YAML 时核对 apiVersion 用。',
    C_GET, ['k8s', '查询'], []),
  cmd('cmd_k8s_hub_get_events', '查看集群事件', 'kubectl get events -A --sort-by=.lastTimestamp',
    '按时间排序查看所有事件，定位拉取镜像失败、调度失败、探针异常等问题的关键线索。',
    C_GET, ['k8s', '事件', '排查'], []),
  cmd('cmd_k8s_hub_get_crd', '查看自定义资源 CRD', 'kubectl get crd',
    '列出集群中安装的自定义资源定义（如 cert-manager、ingress 控制器扩展）。',
    C_GET, ['k8s', 'CRD', '查询'], []),
  cmd('cmd_k8s_hub_get_hpa', '查看自动扩缩容策略', 'kubectl get hpa -A',
    '查看 HorizontalPodAutoscaler 当前副本数、CPU/内存指标与扩缩容上下限。',
    C_GET, ['k8s', 'HPA', '查询'], []),

  // ---------- 创建更新与删除 ----------
  cmd('cmd_k8s_hub_apply', '应用 YAML 清单', 'kubectl apply -f <file.yaml>',
    '按声明式清单创建或更新资源，是日常部署最核心的命令。\n示例：kubectl apply -f deployment.yaml',
    C_APPLY, ['k8s', '部署', 'apply'], P_APPLY),
  cmd('cmd_k8s_hub_apply_dir', '应用目录下全部清单', 'kubectl apply -f <dir>/',
    '递归应用目录内所有 .yaml / .yml / .json 文件，按文件名顺序处理。',
    C_APPLY, ['k8s', '部署'], []),
  cmd('cmd_k8s_hub_apply_kustomize', '应用 Kustomize 目录', 'kubectl apply -k <dir>',
    '读取目录中的 kustomization.yaml，渲染叠加配置后应用到集群。',
    C_APPLY, ['k8s', 'kustomize', '部署'], []),
  cmd('cmd_k8s_hub_apply_dryrun', '干跑校验清单', 'kubectl apply -f <file.yaml> --dry-run=client -o yaml',
    '仅在本地校验并输出将被提交的 YAML，不真正创建资源；提交前自查很有用。',
    C_APPLY, ['k8s', '校验', 'dry-run'], []),
  cmd('cmd_k8s_hub_diff', '对比清单与线上差异', 'kubectl diff -f <file.yaml>',
    '显示待应用清单与集群当前状态之间的 Unified Diff，确认变更范围后再部署。',
    C_APPLY, ['k8s', '对比', '排查'], [
      ['-f, --filename=<file>', '指定清单文件或目录'],
      ['-k, --kustomize=<dir>', '指定 Kustomize 目录'],
      ['--server-side', '使用服务端 Apply 计算差异']
    ]),
  cmd('cmd_k8s_hub_create_ns', '创建命名空间', 'kubectl create namespace <name>',
    '创建新的命名空间，用于环境或团队隔离。',
    C_APPLY, ['k8s', '命名空间'], []),
  cmd('cmd_k8s_hub_create_deploy', '命令式创建 Deployment', 'kubectl create deployment <name> --image=<image>',
    '快速创建一个 Deployment，适合临时测试；正式环境建议使用声明式 YAML。',
    C_APPLY, ['k8s', 'deployment'], [
      ['--replicas=<n>', '副本数，默认 1'],
      ['--port=<port>', '容器暴露端口'],
      ['-n, --namespace=<name>', '指定命名空间']
    ]),
  cmd('cmd_k8s_hub_run_pod', '快速运行临时 Pod', 'kubectl run <name> --image=<image> --restart=Never --rm -it -- /bin/sh',
    '创建一次性调试 Pod 并进入 Shell，退出后自动删除，常用于排查网络与 DNS。',
    C_APPLY, ['k8s', 'pod', '调试'], [
      ['--rm', '退出后删除 Pod'],
      ['--restart=<policy>', 'Never / OnFailure / Always'],
      ['--command', '覆盖镜像 ENTRYPOINT']
    ]),
  cmd('cmd_k8s_hub_edit', '在线编辑资源', 'kubectl edit deployment <name> -n <namespace>',
    '用默认编辑器直接修改线上资源，保存后即生效；建议先用 get -o yaml 备份。',
    C_APPLY, ['k8s', '编辑'], [
      ['-n, --namespace=<name>', '指定命名空间'],
      ['--save-config', '同时把当前配置写回 last-applied-configuration 注解']
    ]),
  cmd('cmd_k8s_hub_patch', '局部修改资源字段', 'kubectl patch deployment <name> -p "{\\"spec\\":{\\"replicas\\":3}}"',
    '通过 JSON / Strategic Merge / Merge Patch 只修改指定字段，无需拉取整个清单。',
    C_APPLY, ['k8s', '修改'], [
      ['-p, --patch=<json>', '补丁内容（JSON 或 YAML 字符串）'],
      ['--type=<type>', 'patch 类型：strategic / merge / json / apply'],
      ['--dry-run=<mode>', 'client / server / none']
    ]),
  cmd('cmd_k8s_hub_replace', '整体替换资源', 'kubectl replace -f <file.yaml>',
    '用清单整体替换已有资源；若资源不存在会报错，需先 delete 或用 apply。',
    C_APPLY, ['k8s', '更新'], [
      ['-f, --filename=<file>', '清单文件'],
      ['--force', '删除并重建资源（可能短暂中断服务）']
    ]),
  cmd('cmd_k8s_hub_label', '添加或修改标签', 'kubectl label pod <pod> env=prod --overwrite',
    '给资源打标签，配合 Service / NetworkPolicy 的 selector 使用。',
    C_APPLY, ['k8s', '标签'], [
      ['--overwrite', '覆盖已有标签值'],
      ['<key>-', '删除指定标签，如 kubectl label pod <pod> env-']
    ]),
  cmd('cmd_k8s_hub_annotate', '添加注解', 'kubectl annotate deployment <name> description="订单服务" --overwrite',
    '为资源添加非选择器用途的元数据注解，如变更记录、负责人信息。',
    C_APPLY, ['k8s', '注解'], []),
  cmd('cmd_k8s_hub_delete_file', '按清单删除资源', 'kubectl delete -f <file.yaml>',
    '删除清单文件中定义的所有资源。',
    C_APPLY, ['k8s', '删除'], P_DELETE),
  cmd('cmd_k8s_hub_delete_pod', '删除指定 Pod', 'kubectl delete pod <pod> -n <namespace>',
    '删除单个 Pod；若归属 Deployment/StatefulSet 会自动重建，可用于触发重启。',
    C_APPLY, ['k8s', 'pod', '删除'], []),
  cmd('cmd_k8s_hub_delete_force', '强制删除卡住的 Pod', 'kubectl delete pod <pod> --grace-period=0 --force',
    '用于长期停留在 Terminating 状态的 Pod；可能残留卷或进程，仅在确认无业务影响时使用。',
    C_APPLY, ['k8s', 'pod', '删除', '危险'], []),
  cmd('cmd_k8s_hub_wait', '等待资源就绪', 'kubectl wait --for=condition=Ready pod/<pod> --timeout=120s',
    '阻塞等待资源达到指定条件，常用于 CI/CD 流水线中确认部署完成。',
    C_APPLY, ['k8s', '脚本', '等待'], [
      ['--for=condition=<cond>', '等待条件，如 Ready / jsonpath=...'],
      ['--timeout=<duration>', '超时时间，如 120s / 5m'],
      ['--all', '等待该类型全部资源']
    ]),
  cmd('cmd_k8s_hub_kustomize', '渲染 Kustomize 配置', 'kubectl kustomize <dir>',
    '只输出渲染后的最终 YAML 而不应用，便于审查或管道传给其他工具。',
    C_APPLY, ['k8s', 'kustomize'], []),

  // ---------- Pod 调试与日志 ----------
  cmd('cmd_k8s_hub_logs', '查看 Pod 日志', 'kubectl logs <pod> -n <namespace>',
    '输出 Pod 中容器的标准输出日志；多容器 Pod 需用 -c 指定容器名。',
    C_DEBUG, ['k8s', '日志', 'pod'], P_LOGS),
  cmd('cmd_k8s_hub_logs_follow', '实时跟踪 Pod 日志', 'kubectl logs -f --tail=100 <pod>',
    '持续输出最后 100 行之后的日志，Ctrl+C 退出。',
    C_DEBUG, ['k8s', '日志', '实时'], []),
  cmd('cmd_k8s_hub_logs_previous', '查看崩溃前一次日志', 'kubectl logs <pod> -p',
    '容器因 CrashLoopBackOff 反复重启时，查看上一次退出前的日志以定位崩溃原因。',
    C_DEBUG, ['k8s', '日志', '排查'], []),
  cmd('cmd_k8s_hub_logs_container', '查看指定容器日志', 'kubectl logs <pod> -c <container>',
    'Sidecar 场景下查看指定容器的日志。',
    C_DEBUG, ['k8s', '日志'], []),
  cmd('cmd_k8s_hub_exec_sh', '进入 Pod 容器 Shell', 'kubectl exec -it <pod> -- /bin/sh',
    '在运行中的容器内打开交互式 Shell；exit 退出不会删除 Pod。\n多容器需加 -c <container>。',
    C_DEBUG, ['k8s', 'exec', '进入容器'], P_EXEC),
  cmd('cmd_k8s_hub_exec_bash', '进入 Pod（bash）', 'kubectl exec -it <pod> -- /bin/bash',
    '适用于带 bash 的镜像；Alpine 等轻量镜像请用 /bin/sh。',
    C_DEBUG, ['k8s', 'exec'], []),
  cmd('cmd_k8s_hub_exec_cmd', '在 Pod 内执行单次命令', 'kubectl exec <pod> -- cat /etc/hosts',
    '不进入交互终端，直接执行一条命令并返回输出，适合脚本排查。',
    C_DEBUG, ['k8s', 'exec', '脚本'], []),
  cmd('cmd_k8s_hub_cp', '宿主机与 Pod 互传文件', 'kubectl cp <local-file> <namespace>/<pod>:/remote/path',
    '把文件复制进容器；反过来把 <namespace>/<pod>:/path 放前面即可拷出到宿主机。',
    C_DEBUG, ['k8s', 'cp', '传输'], [
      ['-c, --container=<name>', '多容器 Pod 指定容器'],
      ['-n, --namespace=<name>', '指定命名空间']
    ]),
  cmd('cmd_k8s_hub_port_forward', '本地端口转发到 Pod/Service', 'kubectl port-forward svc/<name> 8080:80 -n <namespace>',
    '把本地 8080 转发到集群内 Service 的 80 端口，无需 Ingress 即可本地访问调试。\n示例：kubectl port-forward pod/mysql 3306:3306',
    C_DEBUG, ['k8s', '端口转发', '调试'], [
      ['--address=<ip>', '绑定监听地址，默认 127.0.0.1'],
      ['-n, --namespace=<name>', '指定命名空间']
    ]),
  cmd('cmd_k8s_hub_attach', '附着到容器主进程', 'kubectl attach -it <pod> -c <container>',
    '连接到容器主进程的 stdin/stdout，适用于直接向进程输入指令。',
    C_DEBUG, ['k8s', '调试'], []),
  cmd('cmd_k8s_hub_top_pod', '查看 Pod 资源占用', 'kubectl top pods -A',
    '显示各 Pod 的 CPU 与内存实时用量，需集群已安装 metrics-server。',
    C_DEBUG, ['k8s', '监控', '资源'], [
      ['-A, --all-namespaces', '跨全部命名空间'],
      ['-n, --namespace=<name>', '指定命名空间'],
      ['--containers', '显示 Pod 内每个容器的用量'],
      ['--sort-by=<cpu|memory>', '按 cpu 或 memory 排序']
    ]),
  cmd('cmd_k8s_hub_top_node', '查看节点资源占用', 'kubectl top nodes',
    '显示各节点的 CPU / 内存使用量与百分比，判断是否需要扩容或驱逐。',
    C_DEBUG, ['k8s', '监控', '节点'], []),
  cmd('cmd_k8s_hub_debug', '临时调试容器（ephemeral）', 'kubectl debug <pod> -it --image=busybox --target=<container>',
    '向运行中的 Pod 注入临时调试容器并共享进程命名空间，适合排查精简镜像（distroless）。',
    C_DEBUG, ['k8s', '调试', '高级'], [
      ['--image=<image>', '临时容器镜像'],
      ['--target=<container>', '共享目标容器的进程命名空间'],
      ['--copy-to=<name>', '复制一个新 Pod 进行调试，不影响原 Pod']
    ]),
  cmd('cmd_k8s_hub_auth_can_i', '检查当前账号权限', 'kubectl auth can-i delete pods -n <namespace>',
    '验证当前用户/ServiceAccount 是否有执行某操作的权限，返回 yes / no。',
    C_DEBUG, ['k8s', '权限', '排查'], [
      ['--as=<user>', '模拟指定用户'],
      ['--as-group=<group>', '模拟指定用户组'],
      ['-A, --all-namespaces', '跨所有命名空间检查']
    ]),
  cmd('cmd_k8s_hub_whoami', '查看当前认证身份', 'kubectl auth whoami',
    '显示当前 kubeconfig 认证的用户名、组与额外信息（Kubernetes 1.27+）。',
    C_DEBUG, ['k8s', '权限', '查询'], []),

  // ---------- 工作负载与发布 ----------
  cmd('cmd_k8s_hub_rollout_status', '查看滚动发布状态', 'kubectl rollout status deployment/<name> -n <namespace>',
    '实时等待 Deployment 滚动更新完成，CI/CD 发布流水线中判断成功与否的标准做法。',
    C_WORKLOAD, ['k8s', '发布', 'rollout'], P_ROLLOUT),
  cmd('cmd_k8s_hub_rollout_history', '查看发布历史版本', 'kubectl rollout history deployment/<name>',
    '列出 Deployment 的历史修订号与变更原因，配合 undo 回滚。',
    C_WORKLOAD, ['k8s', '发布', '回滚'], []),
  cmd('cmd_k8s_hub_rollout_undo', '回滚到上一版本', 'kubectl rollout undo deployment/<name>',
    '回滚到上一个修订版本；加 --to-revision=<n> 可回滚到指定历史版本。',
    C_WORKLOAD, ['k8s', '回滚'], [
      ['--to-revision=<n>', '回滚到指定修订号'],
      ['-n, --namespace=<name>', '指定命名空间']
    ]),
  cmd('cmd_k8s_hub_rollout_restart', '滚动重启工作负载', 'kubectl rollout restart deployment/<name>',
    '在不修改任何配置的情况下触发 Pod 逐批重建，常用于配置文件/Secret 更新后重启服务。',
    C_WORKLOAD, ['k8s', '重启', '发布'], []),
  cmd('cmd_k8s_hub_scale', '手动扩缩副本数', 'kubectl scale deployment/<name> --replicas=3',
    '把 Deployment / StatefulSet / ReplicaSet 调整到指定副本数。',
    C_WORKLOAD, ['k8s', '扩缩容'], P_SCALE),
  cmd('cmd_k8s_hub_autoscale', '创建 HPA 自动扩缩容', 'kubectl autoscale deployment/<name> --cpu-percent=80 --min=2 --max=10',
    '基于 CPU 使用率自动在 2~10 个副本间扩缩，需集群安装 metrics-server。',
    C_WORKLOAD, ['k8s', 'HPA', '扩缩容'], []),
  cmd('cmd_k8s_hub_set_image', '更新容器镜像', 'kubectl set image deployment/<name> <container>=<repo>/<image>:<tag>',
    '只改镜像版本触发滚动升级，无需编辑整个 YAML。\n示例：kubectl set image deploy/web web=nginx:1.25',
    C_WORKLOAD, ['k8s', '升级', '镜像'], []),
  cmd('cmd_k8s_hub_set_env', '更新环境变量', 'kubectl set env deployment/<name> TZ=Asia/Shanghai',
    '为工作负载容器设置或覆盖环境变量，会触发滚动更新。',
    C_WORKLOAD, ['k8s', '环境变量'], [
      ['--containers=<names>', '只作用于指定容器'],
      ['<KEY>-', '删除指定环境变量']
    ]),
  cmd('cmd_k8s_hub_expose', '为工作负载创建 Service', 'kubectl expose deployment/<name> --type=ClusterIP --port=80 --target-port=8080',
    '把 Deployment 暴露为 Service，--type 可选 ClusterIP / NodePort / LoadBalancer。',
    C_WORKLOAD, ['k8s', 'service', '暴露'], []),
  cmd('cmd_k8s_hub_create_job', '创建一次性 Job', 'kubectl create job <name> --image=<image>',
    '创建运行到完成即退出的批处理任务，配合 --from=cronjob/<name> 可手动触发一次 CronJob。',
    C_WORKLOAD, ['k8s', 'job'], []),
  cmd('cmd_k8s_hub_get_jobs', '查看 Job 与 CronJob', 'kubectl get jobs,cronjobs -A',
    '检查批处理任务是否成功完成及定时任务的调度状态。',
    C_WORKLOAD, ['k8s', 'job', '查询'], []),
  cmd('cmd_k8s_hub_get_sts', '查看 StatefulSet', 'kubectl get statefulsets -A',
    '查看有状态工作负载副本与就绪状态，如数据库、消息队列。',
    C_WORKLOAD, ['k8s', 'statefulset', '查询'], []),
  cmd('cmd_k8s_hub_get_ds', '查看 DaemonSet', 'kubectl get daemonsets -A',
    '查看每个节点上运行的 DaemonSet 副本（如日志采集、网络插件）。',
    C_WORKLOAD, ['k8s', 'daemonset', '查询'], []),

  // ---------- 配置与密钥 ----------
  cmd('cmd_k8s_hub_create_cm', '创建 ConfigMap（字面量）', 'kubectl create configmap <name> --from-literal=KEY=VALUE',
    '从键值对创建配置映射；--from-file 可从文件或目录批量导入配置。',
    C_CONFIG, ['k8s', 'configmap', '配置'], [
      ['--from-literal=<k=v>', '从命令行字面量创建，可多次使用'],
      ['--from-file=<file|dir>', '从文件或目录创建'],
      ['--from-env-file=<file>', '从 key=value 格式的环境文件创建'],
      ['-n, --namespace=<name>', '指定命名空间'],
      ['--dry-run=client -o yaml', '只生成 YAML 不提交']
    ]),
  cmd('cmd_k8s_hub_create_cm_file', '从文件创建 ConfigMap', 'kubectl create configmap <name> --from-file=<app.conf>',
    '把配置文件内容存入 ConfigMap，供 Pod 以环境变量或卷挂载方式使用。',
    C_CONFIG, ['k8s', 'configmap'], []),
  cmd('cmd_k8s_hub_get_cm', '查看 ConfigMap', 'kubectl get configmap <name> -o yaml',
    '查看配置映射的内容与元数据。',
    C_CONFIG, ['k8s', 'configmap', '查询'], []),
  cmd('cmd_k8s_hub_create_secret', '创建通用 Secret', 'kubectl create secret generic <name> --from-literal=password=<value>',
    '保存敏感信息（Base64 编码存储，并非加密）；生产环境建议结合外部密钥管理。',
    C_CONFIG, ['k8s', 'secret', '安全'], [
      ['--from-literal=<k=v>', '从字面量创建'],
      ['--from-file=<file>', '从文件创建'],
      ['--from-env-file=<file>', '从环境文件创建'],
      ['--dry-run=client -o yaml', '只生成清单，可再交给 GitOps 工具加密']
    ]),
  cmd('cmd_k8s_hub_create_secret_tls', '创建 TLS Secret', 'kubectl create secret tls <name> --cert=<cert.crt> --key=<key.key>',
    '从证书与私钥文件创建 kubernetes.io/tls 类型 Secret，供 Ingress 使用。',
    C_CONFIG, ['k8s', 'secret', 'TLS'], []),
  cmd('cmd_k8s_hub_create_secret_reg', '创建镜像仓库拉取密钥', 'kubectl create secret docker-registry <name> --docker-server=<registry> --docker-username=<user> --docker-password=<pwd>',
    '保存私有镜像仓库凭据，在 Pod 中通过 imagePullSecrets 引用。',
    C_CONFIG, ['k8s', 'secret', '镜像'], []),
  cmd('cmd_k8s_hub_get_secret', '查看 Secret 键名', 'kubectl get secret <name>',
    '列出 Secret 中有哪些数据键；用 -o jsonpath="{.data.<key>}" 可取出 Base64 值再解码。',
    C_CONFIG, ['k8s', 'secret', '查询'], []),
  cmd('cmd_k8s_hub_decode_secret', '解码 Secret 中的值', 'kubectl get secret <name> -o jsonpath="{.data.<key>}" | base64 -d',
    '把 Base64 编码的密钥值解码为明文；Windows PowerShell 可用 [Convert]::FromBase64String。',
    C_CONFIG, ['k8s', 'secret', '排查'], []),
  cmd('cmd_k8s_hub_get_sa', '查看 ServiceAccount', 'kubectl get serviceaccounts -A',
    '查看集群内的服务账号，Pod 以此身份访问 API Server。',
    C_CONFIG, ['k8s', '权限', '查询'], []),

  // ---------- 命名空间与上下文 ----------
  cmd('cmd_k8s_hub_config_view', '查看 kubeconfig 配置', 'kubectl config view',
    '显示当前合并后的 kubeconfig，包含集群、用户与上下文。',
    C_CTX, ['k8s', 'config', '查询'], [
      ['--minify', '只显示当前上下文相关配置'],
      ['--raw', '不解析证书/密钥文件内容'],
      ['-o, --output=<format>', '输出格式 json / yaml']
    ]),
  cmd('cmd_k8s_hub_config_contexts', '列出所有上下文', 'kubectl config get-contexts',
    '显示已配置的集群上下文，带 * 为当前生效上下文。',
    C_CTX, ['k8s', 'config', '上下文'], []),
  cmd('cmd_k8s_hub_config_use', '切换上下文', 'kubectl config use-context <name>',
    '快速切换到另一个集群/账号上下文，操作前务必确认当前上下文以免误操作生产集群。',
    C_CTX, ['k8s', 'config', '上下文'], []),
  cmd('cmd_k8s_hub_config_ns', '切换默认命名空间', 'kubectl config set-context --current --namespace=<name>',
    '为当前上下文设置默认命名空间，之后 kubectl 命令可省略 -n。',
    C_CTX, ['k8s', 'config', '命名空间'], []),
  cmd('cmd_k8s_hub_config_current', '查看当前上下文与命名空间', 'kubectl config view --minify -o jsonpath="{..namespace}"',
    '输出当前上下文的默认命名空间；结合 kubectl config current-context 确认目标集群。',
    C_CTX, ['k8s', 'config', '查询'], []),
  cmd('cmd_k8s_hub_current_context', '显示当前上下文名', 'kubectl config current-context',
    '只输出当前上下文名称，脚本中常用于防止误操作生产集群。',
    C_CTX, ['k8s', 'config', '脚本'], []),
  cmd('cmd_k8s_hub_get_ns', '列出命名空间', 'kubectl get namespaces',
    '显示所有命名空间及其状态；kube-system、kube-public 为系统命名空间。',
    C_CTX, ['k8s', '命名空间', '查询'], []),
  cmd('cmd_k8s_hub_delete_ns', '删除命名空间', 'kubectl delete namespace <name>',
    '删除命名空间及其下全部资源，操作不可逆，执行前务必确认上下文与命名空间名。',
    C_CTX, ['k8s', '命名空间', '删除', '危险'], []),
  cmd('cmd_k8s_hub_cluster_info', '查看集群信息', 'kubectl cluster-info',
    '显示 API Server 与 CoreDNS 等集群组件地址。',
    C_CTX, ['k8s', '集群', '查询'], []),
  cmd('cmd_k8s_hub_version', '查看 kubectl 与集群版本', 'kubectl version',
    '显示客户端与服务端版本，排查版本 skew 兼容性问题。',
    C_CTX, ['k8s', '版本', '查询'], [
      ['--short', '只输出简短版本号'],
      ['--client', '只显示客户端版本']
    ]),

  // ---------- 服务与网络 ----------
  cmd('cmd_k8s_hub_get_svc', '查看 Service 列表', 'kubectl get svc -A -o wide',
    '列出所有 Service 的 ClusterIP / External-IP 与端口映射。',
    C_NET, ['k8s', 'service', '查询'], []),
  cmd('cmd_k8s_hub_describe_svc', '查看 Service 详情', 'kubectl describe svc <name> -n <namespace>',
    '查看 Service 的 Selector、Endpoints 与端口转发规则，排查访问不通时常用。',
    C_NET, ['k8s', 'service', '排查'], []),
  cmd('cmd_k8s_hub_get_ing', '查看 Ingress 路由', 'kubectl get ingress -A',
    '查看 Ingress 的 Host、PATH 与后端 Service，确认外部访问入口。',
    C_NET, ['k8s', 'ingress', '查询'], []),
  cmd('cmd_k8s_hub_get_endpoints', '查看 Endpoint 后端', 'kubectl get endpoints <svc> -n <namespace>',
    '查看 Service 实际转发到的 Pod IP:Port；为空通常说明 Selector 不匹配或 Pod 未就绪。',
    C_NET, ['k8s', '网络', '排查'], []),
  cmd('cmd_k8s_hub_get_epslice', '查看 EndpointSlice', 'kubectl get endpointslice -A',
    '新版 Kubernetes 用 EndpointSlice 替代 Endpoints 支撑大规模后端。',
    C_NET, ['k8s', '网络', '查询'], []),
  cmd('cmd_k8s_hub_test_dns', '临时容器测试集群 DNS', 'kubectl run dns-test --rm -it --restart=Never --image=busybox:1.36 -- nslookup <service>.<namespace>.svc.cluster.local',
    '用一次性 busybox Pod 验证 ClusterDNS 解析是否正常，排查服务发现故障。',
    C_NET, ['k8s', 'DNS', '排查'], []),
  cmd('cmd_k8s_hub_get_netpol', '查看网络策略', 'kubectl get networkpolicies -A',
    '查看限制 Pod 间通信的 NetworkPolicy 规则。',
    C_NET, ['k8s', '网络', '安全'], []),
  cmd('cmd_k8s_hub_proxy', '启动 API Server 本地代理', 'kubectl proxy --port=8080',
    '在本地 8080 端口代理访问 Kubernetes API，可通过浏览器查看 Swagger UI。',
    C_NET, ['k8s', 'API', '调试'], [
      ['--port=<port>', '本地监听端口，默认 8001'],
      ['--address=<ip>', '监听地址，默认 127.0.0.1'],
      ['--accept-hosts=<regex>', '允许访问的 Host 正则']
    ]),

  // ---------- 存储与卷 ----------
  cmd('cmd_k8s_hub_get_pvc', '查看持久卷声明', 'kubectl get pvc -A',
    '查看 PVC 的绑定状态、容量、访问模式与 StorageClass。',
    C_STORAGE, ['k8s', 'PVC', '查询'], []),
  cmd('cmd_k8s_hub_get_pv', '查看持久卷', 'kubectl get pv',
    'PV 为集群级资源，无需命名空间；查看其状态与绑定的 PVC。',
    C_STORAGE, ['k8s', 'PV', '查询'], []),
  cmd('cmd_k8s_hub_describe_pvc', '查看 PVC 详情', 'kubectl describe pvc <name> -n <namespace>',
    'PVC 一直 Pending 时查看事件，定位 StorageClass 不存在或供给失败的原因。',
    C_STORAGE, ['k8s', 'PVC', '排查'], []),
  cmd('cmd_k8s_hub_get_sc', '查看存储类', 'kubectl get storageclass',
    '查看集群可用的动态存储供给类及默认 StorageClass（带 default 标记）。',
    C_STORAGE, ['k8s', 'StorageClass', '查询'], []),
  cmd('cmd_k8s_hub_pvc_used', '查看 PVC 挂载到哪些 Pod', 'kubectl get pods -A -o custom-columns=NS:.metadata.namespace,POD:.metadata.name,VOL:.spec.volumes[].persistentVolumeClaim.claimName',
    '删除 PVC 前先确认是否仍有 Pod 引用，避免误删导致数据丢失。',
    C_STORAGE, ['k8s', 'PVC', '排查'], []),

  // ---------- 集群与节点运维 ----------
  cmd('cmd_k8s_hub_get_nodes', '查看节点列表', 'kubectl get nodes -o wide',
    '显示各节点状态、角色、版本、内部 IP 与操作系统，巡检集群健康度的第一步。',
    C_CLUSTER, ['k8s', '节点', '查询'], []),
  cmd('cmd_k8s_hub_describe_node', '查看节点详情', 'kubectl describe node <name>',
    '查看节点条件（MemoryPressure/DiskPressure）、已分配资源与运行的 Pod 列表。',
    C_CLUSTER, ['k8s', '节点', '排查'], []),
  cmd('cmd_k8s_hub_cordon', '标记节点不可调度', 'kubectl cordon <node>',
    '阻止新 Pod 调度到该节点，已有 Pod 不受影响；维护前常用。',
    C_CLUSTER, ['k8s', '节点', '运维'], []),
  cmd('cmd_k8s_hub_uncordon', '恢复节点可调度', 'kubectl uncordon <node>',
    '维护结束后恢复节点调度能力。',
    C_CLUSTER, ['k8s', '节点', '运维'], []),
  cmd('cmd_k8s_hub_drain', '驱逐节点上的 Pod', 'kubectl drain <node> --ignore-daemonsets --delete-emptydir-data',
    '维护/下线节点前安全驱逐 Pod；Deployment 会自动在其他节点重建，StatefulSet 需谨慎。',
    C_CLUSTER, ['k8s', '节点', '运维', '危险'], [
      ['--ignore-daemonsets', '忽略 DaemonSet 管理的 Pod'],
      ['--delete-emptydir-data', '允许删除使用 emptyDir 的 Pod（本地数据会丢失）'],
      ['--force', '强制驱逐不受控制器管理的裸 Pod'],
      ['--grace-period=<sec>', '优雅终止等待时间'],
      ['--dry-run=client', '先预览将被驱逐的 Pod']
    ]),
  cmd('cmd_k8s_hub_taint', '给节点添加污点', 'kubectl taint nodes <node> dedicated=gpu:NoSchedule',
    '限制只有声明对应 toleration 的 Pod 才能调度到该节点，常用于专用节点隔离。',
    C_CLUSTER, ['k8s', '节点', '污点'], [
      ['<key>=<val>:NoSchedule', '新 Pod 不允许调度，已有 Pod 不受影响'],
      ['<key>=<val>:NoExecute', '不允许调度并驱逐不容忍的已有 Pod'],
      ['<key>=<val>:PreferNoSchedule', '尽量避免调度，非强制'],
      ['<key>:NoSchedule-', '末尾加 - 表示删除该污点']
    ]),
  cmd('cmd_k8s_hub_get_namespaces_quota', '查看资源配额', 'kubectl get resourcequota,limitrange -A',
    '检查各命名空间设置的 ResourceQuota 与 LimitRange，排查创建资源被拒绝的原因。',
    C_CLUSTER, ['k8s', '配额', '查询'], []),
  cmd('cmd_k8s_hub_get_apiserver', '查询 API Server 地址', 'kubectl cluster-info dump --summary',
    '输出集群组件摘要信息，辅助排查控制面状态。',
    C_CLUSTER, ['k8s', '集群', '排查'], []),

  // ---------- Helm 与集群引导 ----------
  cmd('cmd_k8s_hub_helm_repo_add', '添加 Helm 仓库', 'helm repo add <name> <url>',
    '添加 Chart 仓库，如 helm repo add bitnami https://charts.bitnami.com/bitnami。',
    C_HELM, ['helm', '仓库'], []),
  cmd('cmd_k8s_hub_helm_repo_update', '更新 Helm 仓库索引', 'helm repo update',
    '拉取各已添加仓库的最新 Chart 索引，搜索或安装前建议先执行。',
    C_HELM, ['helm', '仓库'], []),
  cmd('cmd_k8s_hub_helm_search', '搜索 Helm Chart', 'helm search repo <keyword>',
    '在已添加的仓库中搜索可用 Chart；--versions 可列出全部历史版本。',
    C_HELM, ['helm', '查询'], [
      ['--versions', '显示所有版本'],
      ['-o, --output=<format>', '输出格式 json / yaml']
    ]),
  cmd('cmd_k8s_hub_helm_install', '安装 Helm Chart', 'helm install <release> <chart> -n <namespace> --create-namespace',
    '在指定命名空间安装一个 Release；--create-namespace 可在不存在时自动创建命名空间。',
    C_HELM, ['helm', '安装'], [
      ['-f, --values=<file>', '指定自定义 values.yaml，可多次使用'],
      ['--set <key>=<val>', '命令行覆盖单个值'],
      ['--version=<v>', '指定 Chart 版本'],
      ['--create-namespace', '命名空间不存在时自动创建'],
      ['--dry-run', '仅渲染并校验，不实际安装']
    ]),
  cmd('cmd_k8s_hub_helm_list', '列出 Helm Release', 'helm list -A',
    '查看所有命名空间中已安装的 Release 及其状态与版本。',
    C_HELM, ['helm', '查询'], [
      ['-A, --all-namespaces', '跨全部命名空间'],
      ['-n, --namespace=<name>', '指定命名空间'],
      ['--all', '包含已删除和失败的 Release']
    ]),
  cmd('cmd_k8s_hub_helm_upgrade', '升级 Helm Release', 'helm upgrade <release> <chart> -n <namespace>',
    '用新版本 Chart 或新 values 升级已有 Release；配合 --install 可实现不存在时自动安装。',
    C_HELM, ['helm', '升级'], [
      ['-f, --values=<file>', '指定 values 文件'],
      ['--set <key>=<val>', '命令行覆盖值'],
      ['--install', 'Release 不存在时自动创建'],
      ['--atomic', '升级失败时自动回滚到上一版本'],
      ['--wait', '等待所有 Pod 就绪后再返回']
    ]),
  cmd('cmd_k8s_hub_helm_history', '查看 Release 历史', 'helm history <release> -n <namespace>',
    '列出每次升级的修订号、状态与时间，配合 rollback 回退。',
    C_HELM, ['helm', '回滚'], []),
  cmd('cmd_k8s_hub_helm_rollback', '回滚 Helm Release', 'helm rollback <release> <revision> -n <namespace>',
    '回滚到指定修订号；省略 revision 则回滚到上一个版本。',
    C_HELM, ['helm', '回滚'], [
      ['--wait', '等待资源就绪'],
      ['--dry-run', '预览回滚内容']
    ]),
  cmd('cmd_k8s_hub_helm_uninstall', '卸载 Helm Release', 'helm uninstall <release> -n <namespace>',
    '删除 Release 及其管理的全部 Kubernetes 资源；加 --keep-history 保留历史记录。',
    C_HELM, ['helm', '卸载', '危险'], [
      ['--keep-history', '保留卸载历史以便后续回滚/审计'],
      ['--dry-run', '预览将被删除的资源']
    ]),
  cmd('cmd_k8s_hub_helm_template', '渲染 Helm 模板为 YAML', 'helm template <release> <chart> -f values.yaml',
    '本地渲染 Chart 生成最终 Kubernetes YAML，不接触集群，适合提交前审查或 GitOps。',
    C_HELM, ['helm', '模板', '校验'], []),
  cmd('cmd_k8s_hub_helm_lint', '校验 Helm Chart', 'helm lint <chart-dir>',
    '检查 Chart 结构、模板语法与 values 合法性，发布前自查。',
    C_HELM, ['helm', '校验'], []),
  cmd('cmd_k8s_hub_helm_status', '查看 Release 状态', 'helm status <release> -n <namespace>',
    '显示指定 Release 当前状态与关联资源列表。',
    C_HELM, ['helm', '查询'], []),
  cmd('cmd_k8s_hub_kubeadm_init', '初始化控制平面节点', 'sudo kubeadm init --pod-network-cidr=10.244.0.0/16',
    '在首台主节点上初始化 Kubernetes 控制面，完成后按提示配置 kubeconfig 并安装网络插件。',
    C_HELM, ['kubeadm', '集群', '安装'], [
      ['--pod-network-cidr=<cidr>', 'Pod 网段，需与所选 CNI 插件匹配'],
      ['--kubernetes-version=<v>', '指定 Kubernetes 版本'],
      ['--apiserver-advertise-address=<ip>', 'API Server 广播地址']
    ]),
  cmd('cmd_k8s_hub_kubeadm_join', '工作节点加入集群', 'sudo kubeadm join <master-ip>:6443 --token <token> --discovery-token-ca-cert-hash <hash>',
    '使用 kubeadm init 输出的命令把工作节点加入集群；token 过期可在主节点执行 kubeadm token create --print-join-command。',
    C_HELM, ['kubeadm', '集群', '安装'], []),
  cmd('cmd_k8s_hub_kubeadm_token', '生成新的加入令牌', 'sudo kubeadm token create --print-join-command',
    '加入令牌默认 24 小时有效，过期后重新生成并直接打印完整 join 命令。',
    C_HELM, ['kubeadm', '运维'], []),
  cmd('cmd_k8s_hub_kubeadm_reset', '重置 kubeadm 节点', 'sudo kubeadm reset -f',
    '清理本节点上由 kubeadm 安装的集群组件与配置，重新初始化前使用，操作不可逆。',
    C_HELM, ['kubeadm', '危险'], []),
  cmd('cmd_k8s_hub_minikube_start', '启动本地 Minikube 集群', 'minikube start --driver=docker',
    '在本机启动单节点 Kubernetes 集群用于开发测试，可指定 --kubernetes-version / --memory / --cpus。',
    C_HELM, ['minikube', '本地'], []),
  cmd('cmd_k8s_hub_minikube_dashboard', '打开 Minikube 控制台', 'minikube dashboard',
    '启动并打开本地 Kubernetes Web Dashboard。',
    C_HELM, ['minikube', '本地'], [])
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
