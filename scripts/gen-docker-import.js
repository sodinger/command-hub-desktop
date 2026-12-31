// 生成 Command Hub 可导入的 Docker 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-docker-import.js          生成 data/ 目录下的 docker-commands-import.json
//   node scripts/gen-docker-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_docker_hub_* / cmd_docker_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'docker-commands-import.json');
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

const PARENT = 'cat_docker_hub';
const C_LIFE = 'cat_docker_hub_lifecycle';
const C_EXEC = 'cat_docker_hub_exec';
const C_IMAGE = 'cat_docker_hub_image';
const C_REG = 'cat_docker_hub_registry';
const C_NET = 'cat_docker_hub_network';
const C_VOL = 'cat_docker_hub_volume';
const C_COMPOSE = 'cat_docker_hub_compose';
const C_LOG = 'cat_docker_hub_logs';
const C_CLEAN = 'cat_docker_hub_clean';
const C_SWARM = 'cat_docker_hub_swarm';

const categories = [
  cat(PARENT, 'Docker 常用命令', null, 10, '#2496ed'),
  cat(C_LIFE, '容器生命周期', PARENT, 0, '#2496ed'),
  cat(C_EXEC, '进入容器与文件传输', PARENT, 1, '#38bdf8'),
  cat(C_IMAGE, '镜像与构建', PARENT, 2, '#60a5fa'),
  cat(C_REG, '仓库与登录', PARENT, 3, '#818cf8'),
  cat(C_NET, '网络管理', PARENT, 4, '#34d399'),
  cat(C_VOL, '数据卷与存储', PARENT, 5, '#fbbf24'),
  cat(C_COMPOSE, 'Docker Compose', PARENT, 6, '#fb923c'),
  cat(C_LOG, '日志与监控排查', PARENT, 7, '#c084fc'),
  cat(C_CLEAN, '系统信息与清理', PARENT, 8, '#fb7185'),
  cat(C_SWARM, 'Swarm 集群与运维', PARENT, 9, '#94a3b8')
];

const P_RUN = [
  ['-d, --detach', '后台运行容器并返回容器 ID'],
  ['-it', '-i 保持 stdin 打开，-t 分配伪终端，交互运行必备'],
  ['--name=<name>', '指定容器名称，便于后续按名称管理'],
  ['-p, --publish <host>:<container>', '端口映射，如 -p 8080:80'],
  ['-P, --publish-all', '随机映射镜像 EXPOSE 声明的所有端口'],
  ['-v, --volume <host>:<container>', '挂载目录或数据卷，如 -v /data:/app/data'],
  ['-e, --env <KEY=VALUE>', '设置环境变量，可多次使用'],
  ['--env-file=<file>', '从文件批量读取环境变量'],
  ['--restart=<policy>', '重启策略：no / always / on-failure / unless-stopped'],
  ['--network=<name>', '指定容器接入的网络'],
  ['--rm', '容器退出时自动删除，适合一次性任务'],
  ['--entrypoint=<cmd>', '覆盖镜像默认 ENTRYPOINT'],
  ['-w, --workdir=<dir>', '指定容器内工作目录'],
  ['-u, --user=<user>', '指定运行容器的用户（推荐非 root）'],
  ['--memory=<limit>', '限制内存，如 512m / 2g'],
  ['--cpus=<n>', '限制 CPU 核数，如 0.5 / 2']
];
const P_PS = [
  ['-a, --all', '显示所有容器（含已停止）'],
  ['-q, --quiet', '只输出容器 ID，常用于脚本批量操作'],
  ['--format="<tpl>"', '自定义输出格式，如 "table {{.Names}}\\t{{.Status}}"'],
  ['-f, --filter=<expr>', '按条件过滤，如 status=running / name=nginx'],
  ['-n <count>', '只显示最近创建的 n 个容器'],
  ['--no-trunc', '不截断输出']
];
const P_RM = [
  ['-f, --force', '强制删除正在运行的容器'],
  ['-v, --volumes', '一并删除容器匿名数据卷'],
  ['-l, --link', '删除指定的网络链接']
];
const P_EXEC = [
  ['-it', '交互式终端，进入容器 Shell 必备'],
  ['-u, --user=<user>', '以指定用户执行命令'],
  ['-w, --workdir=<dir>', '指定容器内执行目录'],
  ['-e, --env <KEY=VALUE>', '设置单次执行的环境变量'],
  ['-d, --detach', '后台执行命令']
];
const P_LOGS = [
  ['-f, --follow', '持续跟踪日志输出（类似 tail -f）'],
  ['--tail=<n>', '只显示最后 n 行，如 --tail=100'],
  ['-t, --timestamps', '显示时间戳'],
  ['--since=<time>', '只显示指定时间之后的日志，如 10m / 2026-01-01'],
  ['--until=<time>', '只显示指定时间之前的日志'],
  ['2>&1', '合并标准错误到标准输出（需 shell 支持）']
];
const P_BUILD = [
  ['-t, --tag <name:tag>', '给镜像命名并打标签，如 -t myapp:1.0'],
  ['-f, --file <Dockerfile>', '指定 Dockerfile 路径'],
  ['--build-arg <KEY=VALUE>', '传入构建参数，对应 Dockerfile 的 ARG'],
  ['--no-cache', '不使用构建缓存，全部重新执行'],
  ['--target=<stage>', '只构建多阶段构建中的指定阶段'],
  ['--platform=<arch>', '指定目标平台，如 linux/amd64 / linux/arm64'],
  ['--network=<name>', '指定构建阶段使用的网络'],
  ['--pull', '构建前始终尝试拉取最新基础镜像'],
  ['--progress=plain', '输出完整构建日志，便于排查'],
  ['-q, --quiet', '静默构建，只输出镜像 ID']
];
const P_IMAGES = [
  ['-a, --all', '显示所有镜像（含中间层镜像）'],
  ['-q, --quiet', '只输出镜像 ID'],
  ['--digests', '显示镜像摘要'],
  ['--format="<tpl>"', '自定义输出格式'],
  ['-f, --filter=<expr>', '按条件过滤，如 dangling=true']
];
const P_PULL = [
  ['-a, --all-tags', '拉取该仓库的全部标签'],
  ['--platform=<arch>', '指定目标平台架构'],
  ['--quiet', '静默模式，不显示进度']
];
const P_PUSH = [
  ['-q, --quiet', '静默模式，不显示进度'],
  ['--all-tags', '推送该仓库的全部标签']
];
const P_INSPECT = [
  ['-f, --format="<tpl>"', '提取指定字段，如 "{{.State.Status}}"'],
  ['-s, --size', '显示容器文件大小'],
  ['--type=<type>', '指定对象类型：container / image / network / volume']
];
const P_CP = [
  ['-a, --archive', '保留文件属主与权限信息'],
  ['-L, --follow-link', '跟随源路径中的符号链接'],
  ['<container>:<path>', '容器内路径，容器停止时也可复制']
];
const P_COMPOSE_UP = [
  ['-d, --detach', '后台启动所有服务'],
  ['--build', '启动前重新构建镜像'],
  ['--force-recreate', '强制重建容器，即使配置未变化'],
  ['--no-deps', '不启动所依赖的其他服务'],
  ['-f, --file <file>', '指定 compose 文件，可多次使用'],
  ['-p, --project-name <name>', '指定项目名称'],
  ['--remove-orphans', '清理 compose 文件中已移除的服务容器'],
  ['--wait', '等待服务健康就绪后再返回']
];
const P_COMPOSE_DOWN = [
  ['-v, --volumes', '一并删除 compose 声明的具名数据卷'],
  ['--remove-orphans', '删除未在 compose 中定义的孤儿容器'],
  ['-r, --rmi <type>', '删除镜像：local / all'],
  ['-t, --timeout <sec>', '停止容器等待秒数，默认 10']
];
const P_PRUNE = [
  ['-f, --force', '跳过确认提示（脚本中必备）'],
  ['-a, --all', '清理所有未使用镜像，含悬空与无引用镜像'],
  ['--filter=<expr>', '按条件过滤，如 until=24h'],
  ['--volumes', '同时清理未被使用的数据卷（谨慎，可能丢数据）']
];
const P_STATS = [
  ['--no-stream', '只输出一次当前统计后退出'],
  ['--format="<tpl>"', '自定义输出格式'],
  ['-a, --all', '包含已停止的容器']
];
const P_NETWORK_LS = [
  ['-f, --filter=<expr>', '按条件过滤，如 driver=bridge'],
  ['--format="<tpl>"', '自定义输出格式'],
  ['-q, --quiet', '只输出网络 ID']
];
const P_VOLUME_LS = [
  ['-f, --filter=<expr>', '按条件过滤，如 dangling=true'],
  ['--format="<tpl>"', '自定义输出格式'],
  ['-q, --quiet', '只输出卷名']
];

const commands = [
  // ---------- 容器生命周期 ----------
  cmd('cmd_docker_hub_run', '创建并启动容器', 'docker run -d --name <name> -p 8080:80 <image>',
    '基于镜像创建并启动一个新容器。\n示例：docker run -d --name web -p 8080:80 nginx:latest',
    C_LIFE, ['docker', '容器', '运行'], P_RUN),
  cmd('cmd_docker_hub_run_it', '交互式启动容器', 'docker run -it --rm <image> /bin/bash',
    '前台交互式运行容器并进入 Shell；--rm 表示退出后自动删除容器，适合临时调试。\nAlpine 镜像用 /bin/sh。',
    C_LIFE, ['docker', '容器', '交互'], []),
  cmd('cmd_docker_hub_run_env_volume', '带环境变量与目录挂载启动', 'docker run -d --name <name> -e TZ=Asia/Shanghai -v <host>:/app/data -p 8080:80 <image>',
    '一次设置时区、宿主机目录挂载与端口映射，是部署服务最常见的组合形式。',
    C_LIFE, ['docker', '容器', '部署'], []),
  cmd('cmd_docker_hub_start', '启动已停止容器', 'docker start <container>',
    '启动一个已存在但处于停止状态的容器，保留原有配置与数据。',
    C_LIFE, ['docker', '容器'], [
      ['-a, --attach', '启动并附着到容器的标准输入输出'],
      ['-i, --interactive', '附着并保持 stdin 打开']
    ]),
  cmd('cmd_docker_hub_stop', '停止容器', 'docker stop <container>',
    '向容器主进程发送 SIGTERM，默认等待 10 秒后再 SIGKILL，优雅停止。',
    C_LIFE, ['docker', '容器'], [
      ['-t, --time=<sec>', '优雅停止等待秒数，默认 10']
    ]),
  cmd('cmd_docker_hub_restart', '重启容器', 'docker restart <container>',
    '先停止再启动容器，容器 ID、挂载、网络配置均保持不变。',
    C_LIFE, ['docker', '容器'], [
      ['-t, --time=<sec>', '停止前的等待秒数']
    ]),
  cmd('cmd_docker_hub_kill', '强制终止容器', 'docker kill <container>',
    '直接向容器发送 SIGKILL，跳过优雅停止流程；仅在 stop 无响应时使用。',
    C_LIFE, ['docker', '容器', '危险'], [
      ['-s, --signal=<sig>', '指定发送的信号，默认 KILL']
    ]),
  cmd('cmd_docker_hub_pause', '暂停容器', 'docker pause <container>',
    '冻结容器内所有进程（cgroup freezer），恢复用 docker unpause。',
    C_LIFE, ['docker', '容器'], []),
  cmd('cmd_docker_hub_unpause', '恢复暂停容器', 'docker unpause <container>',
    '恢复被 docker pause 冻结的容器进程。',
    C_LIFE, ['docker', '容器'], []),
  cmd('cmd_docker_hub_rm', '删除已停止容器', 'docker rm <container>',
    '删除一个或多个已停止的容器；运行中的容器需先 stop 或加 -f。',
    C_LIFE, ['docker', '容器', '删除'], P_RM),
  cmd('cmd_docker_hub_rm_force', '强制删除运行中容器', 'docker rm -f <container>',
    '强制停止并删除容器，不会二次确认；容器内未持久化的改动将丢失。',
    C_LIFE, ['docker', '容器', '删除', '危险'], []),
  cmd('cmd_docker_hub_rename', '重命名容器', 'docker rename <old> <new>',
    '修改已有容器名称，不影响容器运行与数据。',
    C_LIFE, ['docker', '容器'], []),
  cmd('cmd_docker_hub_create', '仅创建不启动容器', 'docker create --name <name> <image>',
    '创建容器但不运行，之后可用 docker start 启动；常用于先配置再启动。',
    C_LIFE, ['docker', '容器'], []),
  cmd('cmd_docker_hub_wait', '等待容器退出并取返回码', 'docker wait <container>',
    '阻塞等待容器停止，并输出其退出码，常用于批处理脚本判断任务成败。',
    C_LIFE, ['docker', '容器', '脚本'], []),
  cmd('cmd_docker_hub_update', '动态调整容器资源限制', 'docker update --memory 1g --cpus 1 <container>',
    '不重启容器即可调整内存 / CPU 配额，适合线上临时限流。',
    C_LIFE, ['docker', '资源', '运维'], []),
  cmd('cmd_docker_hub_ps', '查看运行中的容器', 'docker ps',
    '列出当前正在运行的容器，显示端口映射、状态与名称。',
    C_LIFE, ['docker', '容器', '查询'], P_PS),
  cmd('cmd_docker_hub_ps_a', '查看全部容器', 'docker ps -a',
    '显示包括已停止在内的所有容器，排查旧容器占用名称或端口时常用。',
    C_LIFE, ['docker', '容器', '查询'], []),
  cmd('cmd_docker_hub_ps_ids', '列出全部容器 ID', 'docker ps -aq',
    '只输出所有容器 ID，常配合 docker rm $(docker ps -aq) 批量清理。',
    C_LIFE, ['docker', '容器', '脚本'], []),
  cmd('cmd_docker_hub_attach', '附着到运行容器', 'docker attach <container>',
    '连接到运行中容器的主进程标准输入输出；退出可能停止容器，进入 Shell 更推荐 exec -it。',
    C_LIFE, ['docker', '容器', '交互'], [
      ['--no-stdin', '不附着 stdin'],
      ['--sig-proxy', '将收到的信号转发给容器（默认开启）']
    ]),

  // ---------- 进入容器与文件传输 ----------
  cmd('cmd_docker_hub_exec_bash', '进入运行容器 Shell', 'docker exec -it <container> /bin/bash',
    '在运行中的容器内打开交互式 Bash；exit 退出不会停止容器。\n Alpine / BusyBox 镜像没有 bash，改用 /bin/sh。',
    C_EXEC, ['docker', 'exec', '进入容器'], P_EXEC),
  cmd('cmd_docker_hub_exec_sh', '进入容器（Alpine / sh）', 'docker exec -it <container> /bin/sh',
    '适用于 Alpine、BusyBox 等只有 /bin/sh 的轻量镜像。',
    C_EXEC, ['docker', 'exec'], []),
  cmd('cmd_docker_hub_exec_cmd', '在容器内执行单次命令', 'docker exec <container> ls -la /app',
    '不进入交互 Shell，直接在容器里执行一条命令并输出结果，适合脚本自动化。',
    C_EXEC, ['docker', 'exec', '脚本'], []),
  cmd('cmd_docker_hub_exec_root', '以 root 进入容器', 'docker exec -it -u root <container> /bin/sh',
    '以 root 身份进入容器排查权限问题；仅限调试，日常运行应避免使用 root。',
    C_EXEC, ['docker', 'exec', '排查'], []),
  cmd('cmd_docker_hub_cp_to', '复制宿主机文件进容器', 'docker cp <host-path> <container>:<container-path>',
    '把宿主机文件或目录复制到运行中的容器内，容器停止时也可操作。',
    C_EXEC, ['docker', 'cp', '传输'], P_CP),
  cmd('cmd_docker_hub_cp_from', '复制容器文件到宿主机', 'docker cp <container>:<container-path> <host-path>',
    '把容器内文件 / 日志 / 配置拷出到宿主机，常用于导出配置或故障取证。',
    C_EXEC, ['docker', 'cp', '传输'], P_CP),
  cmd('cmd_docker_hub_diff', '查看容器文件系统改动', 'docker diff <container>',
    '列出容器启动后相对镜像新增(A)、修改(C)、删除(D) 的文件，检查是否有未持久化改动。',
    C_EXEC, ['docker', '排查', '文件系统'], []),

  // ---------- 镜像与构建 ----------
  cmd('cmd_docker_hub_images', '列出本地镜像', 'docker images',
    '显示本地仓库中的镜像、标签、大小与创建时间。',
    C_IMAGE, ['docker', '镜像', '查询'], P_IMAGES),
  cmd('cmd_docker_hub_build', '构建镜像', 'docker build -t <name>:<tag> .',
    '根据当前目录的 Dockerfile 构建镜像并打标签；末尾的点表示构建上下文为当前目录。\n示例：docker build -t myapp:1.0 .',
    C_IMAGE, ['docker', '构建'], P_BUILD),
  cmd('cmd_docker_hub_build_file', '指定 Dockerfile 构建', 'docker build -f Dockerfile.prod -t <name>:<tag> .',
    '使用非默认名称的 Dockerfile（如区分开发/生产环境）构建镜像。',
    C_IMAGE, ['docker', '构建'], []),
  cmd('cmd_docker_hub_build_nocache', '禁用缓存重新构建', 'docker build --no-cache -t <name>:<tag> .',
    '忽略全部构建缓存重新执行每一层，用于基础镜像更新后或依赖安装异常时排查。',
    C_IMAGE, ['docker', '构建', '排查'], []),
  cmd('cmd_docker_hub_build_arg', '带构建参数构建', 'docker build --build-arg NODE_ENV=production -t <name>:<tag> .',
    '向 Dockerfile 中的 ARG 传值，常用于区分构建环境或注入版本号。',
    C_IMAGE, ['docker', '构建'], []),
  cmd('cmd_docker_hub_buildx', '多平台构建并推送（Buildx）', 'docker buildx build --platform linux/amd64,linux/arm64 -t <repo>/<name>:<tag> --push .',
    '一次构建 amd64 / arm64 多架构镜像并直接推送到仓库；需先 docker buildx create --use。',
    C_IMAGE, ['docker', '构建', '多架构'], []),
  cmd('cmd_docker_hub_tag', '给镜像打标签', 'docker tag <image-id> <repo>/<name>:<tag>',
    '为已有镜像增加一个可推送的仓库标签，不产生新镜像层，只是新引用。',
    C_IMAGE, ['docker', '镜像', '标签'], []),
  cmd('cmd_docker_hub_rmi', '删除本地镜像', 'docker rmi <image>',
    '删除未被容器引用的本地镜像；可用镜像名:标签或镜像 ID，被占用需先删容器。',
    C_IMAGE, ['docker', '镜像', '删除'], [
      ['-f, --force', '强制删除镜像（不推荐，可能导致容器异常）'],
      ['--no-prune', '不清理该镜像的悬空父层']
    ]),
  cmd('cmd_docker_hub_inspect_image', '查看镜像详细信息', 'docker image inspect <image>',
    '输出镜像完整元数据 JSON，包括环境变量、ENTRYPOINT、层信息、架构等。',
    C_IMAGE, ['docker', '镜像', '查询'], P_INSPECT),
  cmd('cmd_docker_hub_history', '查看镜像构建历史', 'docker history <image>',
    '逐层列出镜像的构建指令与大小，定位镜像体积过大的原因。',
    C_IMAGE, ['docker', '镜像', '排查'], [
      ['--no-trunc', '显示完整命令，不截断'],
      ['-H, --human', '以易读格式显示大小（默认）']
    ]),
  cmd('cmd_docker_hub_save', '导出镜像为 tar 包', 'docker save -o <image>.tar <image>:<tag>',
    '把镜像（含全部层与标签）保存为 tar 文件，便于离线拷贝到无网环境。',
    C_IMAGE, ['docker', '镜像', '离线'], []),
  cmd('cmd_docker_hub_load', '导入 tar 镜像包', 'docker load -i <image>.tar',
    '从 docker save 导出的 tar 文件恢复镜像到本地镜像库。',
    C_IMAGE, ['docker', '镜像', '离线'], []),
  cmd('cmd_docker_hub_export', '导出容器文件系统', 'docker export -o <container>.tar <container>',
    '把容器的文件系统导出的 tar 包（不含镜像元数据与历史），可用 docker import 转为镜像。',
    C_IMAGE, ['docker', '容器', '离线'], []),
  cmd('cmd_docker_hub_import', '从容器 tar 创建镜像', 'docker import <container>.tar <name>:<tag>',
    '把 docker export 导出的文件系统导入为一个全新镜像，不保留原历史与环境变量。',
    C_IMAGE, ['docker', '镜像', '离线'], []),

  // ---------- 仓库与登录 ----------
  cmd('cmd_docker_hub_login', '登录镜像仓库', 'docker login',
    '登录 Docker Hub（默认）；私有仓库用 docker login <registry-url>。\n凭据保存在 ~/.docker/config.json。',
    C_REG, ['docker', '登录', '仓库'], []),
  cmd('cmd_docker_hub_logout', '退出镜像仓库', 'docker logout',
    '清除本地保存的仓库登录凭据。',
    C_REG, ['docker', '登录'], []),
  cmd('cmd_docker_hub_pull', '拉取镜像', 'docker pull <image>:<tag>',
    '从仓库拉取指定标签镜像；省略 :tag 时默认拉取 latest。\n示例：docker pull nginx:1.25-alpine',
    C_REG, ['docker', '镜像', '拉取'], P_PULL),
  cmd('cmd_docker_hub_pull_all', '拉取仓库全部标签', 'docker pull -a <repo>',
    '下载指定仓库下的所有标签镜像，体积通常较大，谨慎使用。',
    C_REG, ['docker', '镜像', '拉取'], []),
  cmd('cmd_docker_hub_push', '推送镜像到仓库', 'docker push <repo>/<name>:<tag>',
    '把本地镜像推送到远程注册表；推送前需先 docker login 且镜像名带仓库地址。',
    C_REG, ['docker', '镜像', '推送'], P_PUSH),
  cmd('cmd_docker_hub_search', '搜索 Docker Hub 镜像', 'docker search <keyword>',
    '在 Docker Hub 搜索公开镜像，显示星级、官方认证与自动构建标记。',
    C_REG, ['docker', '查询'], [
      ['--limit=<n>', '限制返回条数，默认 25'],
      ['--filter=is-official=true', '只看官方镜像'],
      ['--filter=stars=<n>', '只显示星标数不少于 n 的镜像']
    ]),
  cmd('cmd_docker_hub_trust', '查看镜像签名校验', 'docker trust inspect --pretty <image>',
    '查看镜像的 Docker Content Trust 签名信息，验证镜像来源可信度。',
    C_REG, ['docker', '安全'], []),

  // ---------- 网络管理 ----------
  cmd('cmd_docker_hub_network_ls', '列出网络', 'docker network ls',
    '显示 bridge / host / none 及用户自定义网络。',
    C_NET, ['docker', '网络', '查询'], P_NETWORK_LS),
  cmd('cmd_docker_hub_network_create', '创建自定义网络', 'docker network create <name>',
    '创建 user-defined bridge 网络，容器加入后可通过容器名互相解析 DNS，推荐生产使用。',
    C_NET, ['docker', '网络'], [
      ['-d, --driver=<driver>', '网络驱动：bridge / overlay / macvlan'],
      ['--subnet=<cidr>', '指定子网，如 172.20.0.0/16'],
      ['--gateway=<ip>', '指定网关地址'],
      ['--label <k=v>', '添加网络标签']
    ]),
  cmd('cmd_docker_hub_network_inspect', '查看网络详情', 'docker network inspect <name>',
    '查看网络的子网、网关及已接入容器列表，排查容器间无法互通时常用。',
    C_NET, ['docker', '网络', '排查'], P_INSPECT),
  cmd('cmd_docker_hub_network_connect', '把容器接入网络', 'docker network connect <network> <container>',
    '让运行中的容器动态加入另一个网络，无需重启。',
    C_NET, ['docker', '网络'], [
      ['--alias=<name>', '在网络中为容器指定额外 DNS 别名'],
      ['--ip=<ip>', '指定静态 IP（需自定义子网）']
    ]),
  cmd('cmd_docker_hub_network_disconnect', '把容器移出网络', 'docker network disconnect <network> <container>',
    '断开容器与指定网络的连接。',
    C_NET, ['docker', '网络'], [
      ['-f, --force', '强制断开']
    ]),
  cmd('cmd_docker_hub_network_rm', '删除自定义网络', 'docker network rm <name>',
    '删除未被容器使用的网络；默认 bridge / host / none 不可删除。',
    C_NET, ['docker', '网络', '删除'], []),
  cmd('cmd_docker_hub_network_prune', '清理未使用网络', 'docker network prune -f',
    '删除所有当前没有容器接入的自定义网络。',
    C_NET, ['docker', '网络', '清理'], [
      ['-f, --force', '跳过确认提示'],
      ['--filter=<expr>', '按条件过滤，如 until=24h']
    ]),
  cmd('cmd_docker_hub_port', '查看容器端口映射', 'docker port <container>',
    '列出容器声明端口与宿主机实际映射端口。\n示例：docker port web 80/tcp',
    C_NET, ['docker', '网络', '查询'], []),

  // ---------- 数据卷与存储 ----------
  cmd('cmd_docker_hub_volume_ls', '列出数据卷', 'docker volume ls',
    '列出所有具名卷与匿名卷，检查残留卷占用磁盘时常用。',
    C_VOL, ['docker', '数据卷', '查询'], P_VOLUME_LS),
  cmd('cmd_docker_hub_volume_create', '创建具名数据卷', 'docker volume create <name>',
    '创建具名卷，配合 -v <name>:/container/path 挂载，生命周期独立于容器。',
    C_VOL, ['docker', '数据卷'], [
      ['-d, --driver=<driver>', '指定卷驱动，默认 local'],
      ['--label <k=v>', '添加卷标签']
    ]),
  cmd('cmd_docker_hub_volume_inspect', '查看数据卷详情', 'docker volume inspect <name>',
    '查看数据卷在宿主机上的实际 Mountpoint 路径与驱动信息。',
    C_VOL, ['docker', '数据卷', '查询'], P_INSPECT),
  cmd('cmd_docker_hub_volume_rm', '删除数据卷', 'docker volume rm <name>',
    '删除未被任何容器使用的具名卷；删除后卷内数据不可恢复，务必先备份。',
    C_VOL, ['docker', '数据卷', '删除', '危险'], [
      ['-f, --force', '强制删除']
    ]),
  cmd('cmd_docker_hub_volume_prune', '清理悬挂数据卷', 'docker volume prune',
    '删除所有未被容器引用的匿名卷；默认不删除具名卷，加 -f 跳过确认。',
    C_VOL, ['docker', '数据卷', '清理'], [
      ['-f, --force', '跳过确认提示'],
      ['--filter=<expr>', '按条件过滤']
    ]),
  cmd('cmd_docker_hub_run_bind', '绑定挂载宿主机目录', 'docker run -d --name <name> -v <host-dir>:<container-dir> <image>',
    '把宿主机目录直接挂载进容器，适合挂载代码、配置或需要宿主机直接访问的数据。\n注意：挂载会覆盖镜像中该目录的原有内容。',
    C_VOL, ['docker', '数据卷', '挂载'], []),
  cmd('cmd_docker_hub_run_readonly', '只读挂载目录', 'docker run -d -v <host-dir>:/app/data:ro <image>',
    '在挂载路径末尾加 :ro，容器内只能读取不能写入宿主机目录，提升安全性。',
    C_VOL, ['docker', '数据卷', '安全'], []),
  cmd('cmd_docker_hub_run_tmpfs', '使用临时内存目录', 'docker run -d --tmpfs /app/tmp <image>',
    '把容器内指定目录放到内存(tmpfs)，容器停止后数据自动消失，适合临时缓存。',
    C_VOL, ['docker', '存储', '高级'], []),

  // ---------- Docker Compose ----------
  cmd('cmd_docker_hub_compose_up', '启动 Compose 服务', 'docker compose up -d',
    '按 docker-compose.yml 后台创建并启动全部服务；新版用 docker compose（带空格），旧版为 docker-compose。',
    C_COMPOSE, ['docker', 'compose', '启动'], P_COMPOSE_UP),
  cmd('cmd_docker_hub_compose_up_build', '重新构建并启动服务', 'docker compose up -d --build',
    '修改 Dockerfile 后重新构建镜像并重建容器，使代码改动生效。',
    C_COMPOSE, ['docker', 'compose', '启动'], []),
  cmd('cmd_docker_hub_compose_down', '停止并移除 Compose 服务', 'docker compose down',
    '停止并删除容器与默认网络，保留具名数据卷与镜像。',
    C_COMPOSE, ['docker', 'compose', '停止'], P_COMPOSE_DOWN),
  cmd('cmd_docker_hub_compose_down_v', '停止并连数据卷一起删除', 'docker compose down -v',
    '停止服务并删除 compose 声明的具名数据卷，数据库数据会全部丢失，执行前务必确认。',
    C_COMPOSE, ['docker', 'compose', '危险'], []),
  cmd('cmd_docker_hub_compose_ps', '查看 Compose 服务状态', 'docker compose ps',
    '列出当前项目的服务容器、状态与端口映射。',
    C_COMPOSE, ['docker', 'compose', '查询'], [
      ['-a, --all', '显示所有容器，含已停止'],
      ['-q, --quiet', '只输出容器 ID']
    ]),
  cmd('cmd_docker_hub_compose_logs', '查看 Compose 日志', 'docker compose logs -f --tail=100',
    '持续跟踪所有服务的最后 100 行日志；可指定服务名只看单个服务。',
    C_COMPOSE, ['docker', 'compose', '日志'], [
      ['-f, --follow', '持续跟踪输出'],
      ['--tail=<n>', '只显示最后 n 行'],
      ['--no-color', '关闭彩色输出']
    ]),
  cmd('cmd_docker_hub_compose_exec', '进入 Compose 服务容器', 'docker compose exec <service> /bin/bash',
    '在运行中的 compose 服务容器内打开 Shell，服务名取自 yml 中的 services 键。',
    C_COMPOSE, ['docker', 'compose', '进入容器'], []),
  cmd('cmd_docker_hub_compose_build', '仅构建 Compose 镜像', 'docker compose build',
    '构建或重建 compose 文件中定义的服务镜像，不启动容器。',
    C_COMPOSE, ['docker', 'compose', '构建'], [
      ['--no-cache', '不使用构建缓存'],
      ['<service>', '只构建指定服务']
    ]),
  cmd('cmd_docker_hub_compose_pull', '拉取 Compose 服务镜像', 'docker compose pull',
    '按 compose 文件拉取所有服务的最新镜像，配合 up -d 完成升级。',
    C_COMPOSE, ['docker', 'compose', '拉取'], [
      ['--ignore-pull-failures', '部分失败时继续拉取其他服务']
    ]),
  cmd('cmd_docker_hub_compose_restart', '重启 Compose 服务', 'docker compose restart <service>',
    '重启指定服务容器；省略服务名则重启全部服务，不重建容器。',
    C_COMPOSE, ['docker', 'compose'], []),
  cmd('cmd_docker_hub_compose_config', '校验并查看合并后配置', 'docker compose config',
    '校验 yml 语法并输出合并多个 compose 文件、展开环境变量后的最终配置，部署前自查很有用。',
    C_COMPOSE, ['docker', 'compose', '排查'], [
      ['--quiet', '只校验语法不输出内容，返回退出码'],
      ['--services', '只列出服务名称']
    ]),
  cmd('cmd_docker_hub_compose_scale', '扩缩服务副本数', 'docker compose up -d --scale <service>=3',
    '把指定服务扩展到 3 个副本（需避免端口冲突，通常配合负载均衡）。',
    C_COMPOSE, ['docker', 'compose', '运维'], []),
  cmd('cmd_docker_hub_compose_top', '查看 Compose 容器进程', 'docker compose top',
    '显示各服务容器内正在运行的进程。',
    C_COMPOSE, ['docker', 'compose', '监控'], []),

  // ---------- 日志与监控排查 ----------
  cmd('cmd_docker_hub_logs', '查看容器日志', 'docker logs <container>',
    '输出容器主进程的标准输出与标准错误。',
    C_LOG, ['docker', '日志', '排查'], P_LOGS),
  cmd('cmd_docker_hub_logs_tail', '查看最后 100 行日志', 'docker logs --tail=100 <container>',
    '只看最近 100 行，避免日志量大时刷屏；排查启动失败时很常用。',
    C_LOG, ['docker', '日志'], []),
  cmd('cmd_docker_hub_logs_follow', '实时跟踪容器日志', 'docker logs -f --tail=50 <container>',
    '持续输出最新日志，Ctrl+C 退出跟踪。',
    C_LOG, ['docker', '日志', '实时'], []),
  cmd('cmd_docker_hub_inspect', '查看容器完整元数据', 'docker inspect <container>',
    '输出容器 JSON 详情：状态、退出码、挂载、网络、环境变量等。\n提取单字段示例：docker inspect -f "{{.State.Status}}" <container>',
    C_LOG, ['docker', '排查', '查询'], P_INSPECT),
  cmd('cmd_docker_hub_inspect_exit', '查看容器退出码', 'docker inspect -f "{{.State.ExitCode}}" <container>',
    '容器异常退出时查看返回码，配合日志定位崩溃原因。',
    C_LOG, ['docker', '排查'], []),
  cmd('cmd_docker_hub_stats', '查看实时资源占用', 'docker stats',
    '实时刷新各容器的 CPU、内存、网络 I/O 与块 I/O 使用情况，Ctrl+C 退出。',
    C_LOG, ['docker', '监控', '资源'], P_STATS),
  cmd('cmd_docker_hub_stats_once', '查看一次资源快照', 'docker stats --no-stream',
    '输出当前资源占用后立即退出，适合脚本采集或快速查看。',
    C_LOG, ['docker', '监控'], []),
  cmd('cmd_docker_hub_top', '查看容器内进程', 'docker top <container>',
    '列出容器命名空间内的进程，等价于在宿主机上查看该容器的进程列表。',
    C_LOG, ['docker', '排查', '进程'], [
      ['-ef, -eo <fields>', '自定义 ps 输出列，如 -eo pid,cmd']
    ]),
  cmd('cmd_docker_hub_events', '实时查看 Docker 事件', 'docker events',
    '监听容器/镜像/网络的创建、启动、停止等事件流，排查自动重启等异常行为。',
    C_LOG, ['docker', '排查', '事件'], [
      ['--since=<time>', '从指定时间开始'],
      ['--filter=<expr>', '按事件类型或容器过滤，如 container=web']
    ]),
  cmd('cmd_docker_hub_info', '查看 Docker 引擎信息', 'docker info',
    '显示守护进程版本、存储驱动、镜像/容器数量、CPU/内存与 Registry 镜像源配置。',
    C_LOG, ['docker', '信息', '排查'], []),
  cmd('cmd_docker_hub_version', '查看客户端与服务端版本', 'docker version',
    '分别输出 Docker Client 与 Server 版本，确认版本不匹配或守护进程是否可连接。',
    C_LOG, ['docker', '信息'], []),

  // ---------- 系统信息与清理 ----------
  cmd('cmd_docker_hub_df', '查看磁盘占用明细', 'docker system df',
    '分类统计镜像、容器、本地卷与构建缓存占用的磁盘空间。',
    C_CLEAN, ['docker', '磁盘', '查询'], [
      ['-v, --verbose', '显示每项资源的详细占比与可回收空间']
    ]),
  cmd('cmd_docker_hub_system_prune', '清理所有闲置资源', 'docker system prune -f',
    '清理已停止容器、未被使用的网络、悬空镜像与构建缓存（不删具名数据卷）。',
    C_CLEAN, ['docker', '清理'], P_PRUNE),
  cmd('cmd_docker_hub_prune_containers', '清理已停止容器', 'docker container prune -f',
    '只删除所有处于 exited 状态的容器。',
    C_CLEAN, ['docker', '清理', '容器'], [
      ['-f, --force', '跳过确认提示'],
      ['--filter=<expr>', '按条件过滤，如 until=24h']
    ]),
  cmd('cmd_docker_hub_prune_images', '清理悬空镜像', 'docker image prune -f',
    '只删除无标签、无容器引用的悬空镜像（<none>:<none>）。',
    C_CLEAN, ['docker', '清理', '镜像'], P_PRUNE),
  cmd('cmd_docker_hub_prune_images_all', '清理所有未使用镜像', 'docker image prune -a -f',
    '删除当前没有任何容器引用的全部镜像，包括有标签镜像；下次启动需重新拉取。',
    C_CLEAN, ['docker', '清理', '镜像'], []),
  cmd('cmd_docker_hub_prune_build', '清理构建缓存', 'docker builder prune -f',
    '清理 BuildKit 构建缓存，释放磁盘空间；加 --all 清理全部缓存。',
    C_CLEAN, ['docker', '清理', '构建'], [
      ['-a, --all', '清理所有构建缓存'],
      ['--keep-storage=<size>', '保留指定大小的缓存，如 2GB']
    ]),
  cmd('cmd_docker_hub_rmi_dangling', '批量删除悬空镜像', 'docker rmi $(docker images -f "dangling=true" -q)',
    '一次性删除所有 <none>:<none> 悬空镜像，等价于 docker image prune。',
    C_CLEAN, ['docker', '镜像', '清理'], []),
  cmd('cmd_docker_hub_rm_stopped', '批量删除已停止容器', 'docker rm $(docker ps -aq)',
    '删除全部容器（运行中的会报错停止）；更稳妥的做法是先 docker container prune。',
    C_CLEAN, ['docker', '容器', '清理', '危险'], []),

  // ---------- Swarm 集群与运维 ----------
  cmd('cmd_docker_hub_swarm_init', '初始化 Swarm 集群', 'docker swarm init --advertise-addr <ip>',
    '把当前节点初始化为 Swarm 管理节点，并输出供工作节点加入的令牌命令。',
    C_SWARM, ['docker', 'swarm', '集群'], []),
  cmd('cmd_docker_hub_swarm_join', '加入 Swarm 集群', 'docker swarm join --token <token> <manager-ip>:2377',
    '使用管理节点生成的 token 把当前节点加入为 worker 或 manager。',
    C_SWARM, ['docker', 'swarm', '集群'], []),
  cmd('cmd_docker_hub_swarm_leave', '离开 Swarm 集群', 'docker swarm leave --force',
    '让当前节点退出集群；管理节点需加 --force，且集群最后一个管理节点离开后集群失效。',
    C_SWARM, ['docker', 'swarm', '危险'], []),
  cmd('cmd_docker_hub_node_ls', '列出 Swarm 节点', 'docker node ls',
    '显示集群所有节点、角色与在线状态（仅管理节点可用）。',
    C_SWARM, ['docker', 'swarm', '查询'], []),
  cmd('cmd_docker_hub_service_ls', '列出 Swarm 服务', 'docker service ls',
    '显示各服务的副本数与端口发布情况。',
    C_SWARM, ['docker', 'swarm', '服务'], []),
  cmd('cmd_docker_hub_service_scale', '扩缩 Swarm 服务副本', 'docker service scale <service>=3',
    '将指定服务调整到 3 个副本，Swarm 自动调度到可用节点。',
    C_SWARM, ['docker', 'swarm', '运维'], []),
  cmd('cmd_docker_hub_service_logs', '查看 Swarm 服务日志', 'docker service logs -f <service>',
    '聚合查看服务所有副本任务的日志输出。',
    C_SWARM, ['docker', 'swarm', '日志'], [
      ['--tail=<n>', '只显示最后 n 行'],
      ['-f, --follow', '持续跟踪']
    ]),
  cmd('cmd_docker_hub_stack_deploy', '部署 Swarm Stack', 'docker stack deploy -c docker-compose.yml <stack>',
    '基于 compose 文件在 Swarm 集群中部署或更新一组服务。',
    C_SWARM, ['docker', 'swarm', '部署'], [
      ['--prune', '删除 stack 中已不再声明的服务']
    ]),
  cmd('cmd_docker_hub_context_ls', '列出 Docker 上下文', 'docker context ls',
    '查看本机配置的所有 Docker 端点（本地、远程 SSH、云主机），带 * 为当前上下文。',
    C_SWARM, ['docker', '运维', '上下文'], []),
  cmd('cmd_docker_hub_context_use', '切换 Docker 上下文', 'docker context use <name>',
    '切换后续 docker 命令作用的守护进程，如切换到远程服务器或 Colima/Rancher Desktop。',
    C_SWARM, ['docker', '运维', '上下文'], [])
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
