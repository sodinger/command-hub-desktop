// 生成 Command Hub 可导入的 npm 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-npm-import.js          生成 data/ 目录下的 npm-commands-import.json
//   node scripts/gen-npm-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_npm_* / cmd_npm_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观

const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'npm-commands-import.json');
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

const PARENT = 'cat_npm_hub';
const C_INSTALL = 'cat_npm_install';
const C_SCRIPT = 'cat_npm_scripts';
const C_QUERY = 'cat_npm_query';
const C_PUBLISH = 'cat_npm_publish';
const C_CONFIG = 'cat_npm_config';
const C_CACHE = 'cat_npm_cache';
const C_AUDIT = 'cat_npm_audit';
const C_WORKSPACE = 'cat_npm_workspace';

const categories = [
  cat(PARENT, 'npm 常用命令', null, 9, '#cb3837'),
  cat(C_INSTALL, '安装与依赖', PARENT, 0, '#cb3837'),
  cat(C_SCRIPT, '脚本与运行', PARENT, 1, '#f472b6'),
  cat(C_QUERY, '查询与信息', PARENT, 2, '#60a5fa'),
  cat(C_PUBLISH, '发布与包管理', PARENT, 3, '#fbbf24'),
  cat(C_CONFIG, '配置与镜像', PARENT, 4, '#34d399'),
  cat(C_CACHE, '缓存与清理', PARENT, 5, '#c084fc'),
  cat(C_AUDIT, '审计与安全', PARENT, 6, '#fb7185'),
  cat(C_WORKSPACE, '工作区与 Monorepo', PARENT, 7, '#38bdf8')
];

const P_INSTALL = [
  ['-D, --save-dev', '保存到 devDependencies（开发依赖）'],
  ['-P, --save-prod', '保存到 dependencies（默认行为）'],
  ['-g, --global', '全局安装到系统 node_modules'],
  ['--no-save', '只安装到 node_modules，不改动 package.json'],
  ['--save-exact', '锁定精确版本号，不添加 ^ 或 ~'],
  ['--legacy-peer-deps', '忽略 peerDependencies 冲突（旧项目兼容）'],
  ['--prefer-offline', '优先使用本地缓存，缺失时再请求网络'],
  ['--ignore-scripts', '不执行包的安装脚本（安全排查时常用）'],
  ['--registry=<url>', '本次安装临时指定 registry 源']
];
const P_SCRIPT = [
  ['--silent', '减少 npm 本身的输出，只保留脚本输出'],
  ['--', '该符号之后的参数原样透传给脚本实际命令']
];

const commands = [
  // ---------- 安装与依赖 ----------
  cmd('cmd_npm_install', '安装项目全部依赖', 'npm install',
    '按 package.json 安装依赖并生成/更新 package-lock.json。\n常缩写为 npm i；首次拉取项目后先执行。',
    C_INSTALL, ['npm', '安装', '依赖'], P_INSTALL),
  cmd('cmd_npm_install_pkg', '安装指定包', 'npm install <package>',
    '安装指定包并写入 dependencies。\n示例：npm install axios',
    C_INSTALL, ['npm', '安装', '依赖'], P_INSTALL),
  cmd('cmd_npm_install_dev', '安装开发依赖', 'npm install -D <package>',
    '安装到 devDependencies，仅用于本地开发/构建，不随生产环境发布。\n示例：npm install -D vite typescript',
    C_INSTALL, ['npm', '开发依赖'], P_INSTALL),
  cmd('cmd_npm_install_global', '全局安装包', 'npm install -g <package>',
    '安装到全局 node_modules，可在任意目录直接调用其命令。\n查看全局路径：npm root -g',
    C_INSTALL, ['npm', '全局'], P_INSTALL),
  cmd('cmd_npm_install_ver', '安装指定版本', 'npm install <package>@<version>',
    '安装精确版本或版本范围。\n示例：npm install lodash@4.17.21',
    C_INSTALL, ['npm', '版本'], P_INSTALL),
  cmd('cmd_npm_ci', '干净安装（CI 推荐）', 'npm ci',
    '严格按 package-lock.json 安装，会先删除现有 node_modules。\n要求 lock 文件与 package.json 一致，适合 CI/CD 与可复现构建。',
    C_INSTALL, ['npm', 'CI', '锁文件'], [
      ['--omit=dev', '跳过 devDependencies，仅安装生产依赖'],
      ['--ignore-scripts', '不执行安装脚本'],
      ['--prefer-offline', '优先使用本地缓存']
    ]),
  cmd('cmd_npm_uninstall', '卸载包', 'npm uninstall <package>',
    '从 node_modules 移除包，并同步更新 package.json 与 lock 文件。\n可加 -g 卸载全局包。',
    C_INSTALL, ['npm', '卸载'], [
      ['-g, --global', '卸载全局包'],
      ['--no-save', '仅删除本地文件，不改 package.json']
    ]),
  cmd('cmd_npm_update', '按范围更新依赖', 'npm update',
    '按 package.json 中的语义化版本范围升级依赖并更新 lock，不会跨大版本。',
    C_INSTALL, ['npm', '更新'], [
      ['-g, --global', '更新全局包'],
      ['--depth=<n>', '控制递归检查深度'],
      ['--dry-run', '仅预览将发生的变化，不实际安装']
    ]),
  cmd('cmd_npm_dedupe', '去重依赖树', 'npm dedupe',
    '尝试把重复的依赖合并到顶层，减少 node_modules 体积与嵌套层级。',
    C_INSTALL, ['npm', '优化'], []),
  cmd('cmd_npm_lock_only', '仅更新 lock 文件', 'npm install --package-lock-only',
    '只解析依赖并更新 package-lock.json，不下载安装到 node_modules。',
    C_INSTALL, ['npm', '锁文件'], []),
  cmd('cmd_npm_rebuild', '重新编译原生模块', 'npm rebuild',
    '重新执行原生模块的编译脚本，切换 Node.js 版本或重装后遇到 node-gyp 报错时常用。',
    C_INSTALL, ['npm', '原生模块'], [
      ['--force', '强制全部重编'],
      ['<package>', '仅重编指定的包']
    ]),

  // ---------- 脚本与运行 ----------
  cmd('cmd_npm_run', '运行自定义脚本', 'npm run <script>',
    '执行 package.json 的 scripts 中同名脚本。\n示例：npm run lint',
    C_SCRIPT, ['npm', '脚本'], P_SCRIPT),
  cmd('cmd_npm_start', '启动项目', 'npm start',
    '执行 scripts.start，未定义时会尝试运行 node server.js。',
    C_SCRIPT, ['npm', '启动'], P_SCRIPT),
  cmd('cmd_npm_test', '运行测试', 'npm test',
    '执行 scripts.test。\n透传参数示例：npm test -- --watch --coverage',
    C_SCRIPT, ['npm', '测试'], [
      ['--', '之后的参数透传给测试框架，如 -- --watch']
    ]),
  cmd('cmd_npm_run_dev', '开发模式运行', 'npm run dev',
    '常见前端/Node 项目的开发启动脚本，通常带热重载与源码监听。',
    C_SCRIPT, ['npm', '开发'], P_SCRIPT),
  cmd('cmd_npm_run_build', '构建生产包', 'npm run build',
    '执行 scripts.build，生成可部署产物（如 dist/）。',
    C_SCRIPT, ['npm', '构建'], P_SCRIPT),
  cmd('cmd_npm_run_args', '向脚本透传参数', 'npm run <script> -- <args>',
    '双横杠后的参数不再由 npm 解析，直接传给实际执行的命令。\n示例：npm run build -- --mode production',
    C_SCRIPT, ['npm', '参数'], []),
  cmd('cmd_npm_exec', '临时执行包命令', 'npm exec -- <command>',
    '从本地或远程包执行命令（npm 7+），不写入 package.json。\n示例：npm exec -- vite --version',
    C_SCRIPT, ['npm', 'exec'], [
      ['-y, --yes', '需要下载时自动确认，不弹交互提示'],
      ['-p, --package=<pkg>', '指定要从中执行命令的包']
    ]),
  cmd('cmd_npx', 'npx 临时运行', 'npx <package>',
    '临时下载并运行包中的可执行命令，默认不写入依赖。\n示例：npx create-vite my-app',
    C_SCRIPT, ['npm', 'npx'], [
      ['-y, --yes', '跳过安装确认提示'],
      ['-p, --package=<pkg>', '指定包名'],
      ['--no-install', '只使用本地已安装的命令，缺失则报错']
    ]),
  cmd('cmd_npm_init_y', '快速初始化 package.json', 'npm init -y',
    '以默认值直接生成 package.json，省去交互式问答。',
    C_SCRIPT, ['npm', '初始化'], []),
  cmd('cmd_npm_init', '交互式初始化', 'npm init',
    '逐项询问包名、版本、入口、脚本等，生成 package.json。',
    C_SCRIPT, ['npm', '初始化'], []),
  cmd('cmd_npm_pkg_set', '修改 package.json 字段', 'npm pkg set <key>=<value>',
    '无需手动编辑 JSON 即可修改字段。\n示例：npm pkg set scripts.dev="vite"',
    C_SCRIPT, ['npm', '配置'], [
      ['--json', '把值按 JSON 类型解析']
    ]),
  cmd('cmd_npm_pkg_get', '读取 package.json 字段', 'npm pkg get <key>',
    '按点分路径读取字段。\n示例：npm pkg get name version',
    C_SCRIPT, ['npm', '查询'], [
      ['--json', '以 JSON 格式输出']
    ]),

  // ---------- 查询与信息 ----------
  cmd('cmd_npm_list_top', '查看顶层依赖', 'npm list --depth=0',
    '只列出当前项目直接安装的依赖及其版本（npm ls 为别名）。',
    C_QUERY, ['npm', '查询', '依赖'], [
      ['-g, --global', '查看全局包'],
      ['--depth=<n>', '依赖树展开深度，0 表示仅顶层'],
      ['--json', '以 JSON 格式输出']
    ]),
  cmd('cmd_npm_list_global', '查看全局已安装包', 'npm list -g --depth=0',
    '列出全局安装的包，常用来确认 CLI 工具是否安装成功。',
    C_QUERY, ['npm', '全局', '查询'], []),
  cmd('cmd_npm_ls_pkg', '查看指定包依赖路径', 'npm ls <package>',
    '追踪某个包在项目中的安装位置与父级依赖，用于排查版本冲突。',
    C_QUERY, ['npm', '排查'], [
      ['--all', '显示所有嵌套副本'],
      ['--json', '以 JSON 格式输出']
    ]),
  cmd('cmd_npm_outdated', '检查过期依赖', 'npm outdated',
    '对比当前版本、期望范围与最新版本，列出可升级的依赖。',
    C_QUERY, ['npm', '更新', '查询'], [
      ['--long', '显示包首页与依赖类型'],
      ['--json', '以 JSON 格式输出']
    ]),
  cmd('cmd_npm_view_ver', '查看包最新版本', 'npm view <package> version',
    '查询 registry 上该包的最新版本号。\n示例：npm view vite version',
    C_QUERY, ['npm', '查询', '版本'], [
      ['--registry=<url>', '指定查询的 registry']
    ]),
  cmd('cmd_npm_view_vers', '查看包全部历史版本', 'npm view <package> versions --json',
    '以 JSON 数组列出该包所有已发布版本，便于挑选稳定版本。',
    C_QUERY, ['npm', '版本', '查询'], []),
  cmd('cmd_npm_info', '查看包完整信息', 'npm info <package>',
    '展示描述、版本、依赖、维护者、license、dist-tags 等元信息。',
    C_QUERY, ['npm', '查询'], [
      ['--json', '以 JSON 格式输出']
    ]),
  cmd('cmd_npm_root_g', '查看全局模块路径', 'npm root -g',
    '输出全局 node_modules 目录，配合 where/which 排查全局命令来源。',
    C_QUERY, ['npm', '全局', '路径'], []),
  cmd('cmd_npm_prefix', '查看项目根目录', 'npm prefix',
    '输出最近包含 package.json 的目录路径。',
    C_QUERY, ['npm', '路径'], [
      ['-g, --global', '输出全局安装前缀目录']
    ]),
  cmd('cmd_npm_explain', '解释依赖来源', 'npm explain <package>',
    '说明某个包为何被安装，展示完整的依赖引入链（npm 7+）。',
    C_QUERY, ['npm', '排查'], [
      ['--json', '以 JSON 格式输出']
    ]),

  // ---------- 发布与包管理 ----------
  cmd('cmd_npm_pack', '本地打包当前项目', 'npm pack',
    '按 package.json 的 files 规则生成 .tgz，可用于发布前检查或离线安装。',
    C_PUBLISH, ['npm', '打包'], [
      ['--dry-run', '只列出会打包进 tarball 的文件，不生成文件'],
      ['--pack-destination=<dir>', '指定 tarball 输出目录']
    ]),
  cmd('cmd_npm_pack_pkg', '下载指定包 tarball', 'npm pack <package>',
    '从 registry 下载指定包的 .tgz 文件到本地。\n示例：npm pack lodash@4.17.21',
    C_PUBLISH, ['npm', '下载'], []),
  cmd('cmd_npm_publish', '发布包', 'npm publish',
    '将当前包发布到 registry（发布前需 npm login）。\n注意：版本号需未在 registry 上存在。',
    C_PUBLISH, ['npm', '发布'], [
      ['--access public', '公开作用域包（@scope/name 默认受限）'],
      ['--tag <tag>', '指定 dist-tag，如 beta、next'],
      ['--dry-run', '预演发布，不实际上传'],
      ['--registry=<url>', '发布到私有 registry']
    ]),
  cmd('cmd_npm_publish_public', '公开发布作用域包', 'npm publish --access public',
    '发布 @scope/name 格式的包并设为公开可见。',
    C_PUBLISH, ['npm', '发布'], []),
  cmd('cmd_npm_publish_dry', '预演发布', 'npm publish --dry-run',
    '检查打包内容与发布流程，不会真正上传，发布前强烈建议先执行。',
    C_PUBLISH, ['npm', '发布', '检查'], []),
  cmd('cmd_npm_unpublish', '撤销已发布版本', 'npm unpublish <package>@<version>',
    '撤销指定版本（通常仅限发布后 72 小时内，且不可逆，请谨慎）。\n替代方案：用 npm deprecate 标记弃用。',
    C_PUBLISH, ['npm', '撤销'], [
      ['--force', '撤销整个包（高风险）']
    ]),
  cmd('cmd_npm_deprecate', '标记版本弃用', 'npm deprecate <package>@<version> "<message>"',
    '给旧版本添加弃用警告与迁移提示，安装时终端会显示该信息，优于直接 unpublish。',
    C_PUBLISH, ['npm', '维护'], []),
  cmd('cmd_npm_disttag_ls', '查看 dist-tag', 'npm dist-tag ls <package>',
    '列出包的标签及对应版本（如 latest、next、beta）。',
    C_PUBLISH, ['npm', '版本', '查询'], []),
  cmd('cmd_npm_disttag_add', '添加 dist-tag', 'npm dist-tag add <package>@<version> <tag>',
    '给指定版本打标签，例如将 2.0.0-beta.1 标为 beta。\n用户 npm install <pkg>@beta 即按此标签安装。',
    C_PUBLISH, ['npm', '版本'], []),
  cmd('cmd_npm_login', '登录 registry', 'npm login',
    '交互式登录并保存凭据，发布私有/公开包前需执行。',
    C_PUBLISH, ['npm', '登录'], [
      ['--registry=<url>', '登录到指定 registry']
    ]),
  cmd('cmd_npm_whoami', '查看当前登录账号', 'npm whoami',
    '显示当前 registry 认证的用户名，用于确认登录状态。',
    C_PUBLISH, ['npm', '账号'], [
      ['--registry=<url>', '指定 registry']
    ]),

  // ---------- 配置与镜像 ----------
  cmd('cmd_npm_config_list', '查看生效配置', 'npm config list',
    '列出所有生效的 npm 配置项及其来源（命令行 / 环境变量 / ~/.npmrc）。',
    C_CONFIG, ['npm', '配置'], [
      ['-l, --long', '显示完整默认值'],
      ['--json', '以 JSON 格式输出']
    ]),
  cmd('cmd_npm_config_registry_get', '查看当前镜像源', 'npm config get registry',
    '输出当前使用的 registry 地址。',
    C_CONFIG, ['npm', '镜像', '查询'], []),
  cmd('cmd_npm_config_mirror', '切换国内镜像源', 'npm config set registry https://registry.npmmirror.com',
    '将默认源切换为 npmmirror（淘宝镜像），国内下载更快。\n切回官方源：npm config set registry https://registry.npmjs.org',
    C_CONFIG, ['npm', '镜像', '配置'], []),
  cmd('cmd_npm_config_official', '切回官方源', 'npm config set registry https://registry.npmjs.org',
    '恢复使用 npm 官方 registry。',
    C_CONFIG, ['npm', '镜像', '配置'], []),
  cmd('cmd_npm_config_set', '设置配置项', 'npm config set <key> <value>',
    '写入用户级 ~/.npmrc。\n示例：npm config set proxy http://127.0.0.1:7890',
    C_CONFIG, ['npm', '配置'], [
      ['-g, --global', '写入系统级 npmrc'],
      ['--location=project', '写入当前项目 .npmrc']
    ]),
  cmd('cmd_npm_config_delete', '删除配置项', 'npm config delete <key>',
    '删除用户级配置中的指定项。',
    C_CONFIG, ['npm', '配置'], []),
  cmd('cmd_npm_config_edit', '编辑 .npmrc', 'npm config edit',
    '用默认编辑器打开用户级 ~/.npmrc 直接修改。',
    C_CONFIG, ['npm', '配置'], [
      ['-g, --global', '编辑系统级 npmrc']
    ]),
  cmd('cmd_npm_install_registry', '单次安装指定源', 'npm install --registry=https://registry.npmmirror.com',
    '仅本次安装使用指定镜像，不改变全局配置。',
    C_CONFIG, ['npm', '镜像'], []),

  // ---------- 缓存与清理 ----------
  cmd('cmd_npm_cache_verify', '校验并清理缓存', 'npm cache verify',
    '校验缓存完整性并清理无用内容，比直接 clean 更温和。',
    C_CACHE, ['npm', '缓存'], []),
  cmd('cmd_npm_cache_clean', '强制清空缓存', 'npm cache clean --force',
    '清空本地 npm 缓存，遇到损坏缓存导致的安装失败时使用。',
    C_CACHE, ['npm', '缓存', '清理'], []),
  cmd('cmd_npm_cache_add', '预缓存指定包', 'npm cache add <package>',
    '提前把指定包下载到缓存，便于离线安装。',
    C_CACHE, ['npm', '缓存'], []),
  cmd('cmd_npm_clean_reinstall_ps', '彻底重装依赖（PowerShell）', 'Remove-Item -Recurse -Force node_modules, package-lock.json; npm install',
    'Windows PowerShell 下删除 node_modules 与 lock 后重新安装。\n依赖树严重混乱或换源后可用，注意会重新解析全部版本。',
    C_CACHE, ['npm', '清理', 'Windows'], []),
  cmd('cmd_npm_clean_reinstall_sh', '彻底重装依赖（Bash）', 'rm -rf node_modules package-lock.json && npm install',
    'Linux / macOS / Git Bash 下删除 node_modules 与 lock 后重新安装。',
    C_CACHE, ['npm', '清理', 'Linux'], []),

  // ---------- 审计与安全 ----------
  cmd('cmd_npm_audit', '检查依赖安全漏洞', 'npm audit',
    '根据 lock 文件向 registry 上报依赖清单，输出漏洞等级与修复建议。',
    C_AUDIT, ['npm', '安全', '审计'], [
      ['--omit=dev', '只审计生产依赖'],
      ['--json', '以 JSON 格式输出'],
      ['--audit-level=<level>', '仅当漏洞达到指定等级时返回非零退出码（low/moderate/high/critical）']
    ]),
  cmd('cmd_npm_audit_fix', '自动修复漏洞', 'npm audit fix',
    '在不破坏语义化版本范围的前提下自动升级有漏洞的依赖。',
    C_AUDIT, ['npm', '安全', '修复'], [
      ['--force', '允许跨大版本升级（可能引入破坏性变更，谨慎）'],
      ['--dry-run', '只预览修复方案']
    ]),
  cmd('cmd_npm_audit_signatures', '校验依赖包签名', 'npm audit signatures',
    '校验已安装依赖的 registry 签名，确认包未被篡改（npm 8.16+）。',
    C_AUDIT, ['npm', '安全', '校验'], []),

  // ---------- 工作区与 Monorepo ----------
  cmd('cmd_npm_ws_install', '安装所有工作区依赖', 'npm install --workspaces',
    '按 package.json 的 workspaces 配置安装并链接所有子包。\n在根目录执行 npm install 通常也会处理工作区。',
    C_WORKSPACE, ['npm', '工作区', 'monorepo'], []),
  cmd('cmd_npm_ws_run_all', '所有工作区执行脚本', 'npm run <script> --workspaces',
    '在每个工作区中依次执行同名脚本；若某工作区没有该脚本会被跳过（可加 --if-present）。',
    C_WORKSPACE, ['npm', '工作区', '脚本'], [
      ['--if-present', '跳过未定义该脚本的工作区'],
      ['--workspaces=false', '仅在当前根目录执行，不递归工作区']
    ]),
  cmd('cmd_npm_ws_run_one', '指定工作区执行脚本', 'npm run <script> -w <workspace>',
    '只在指定工作区执行脚本。\n示例：npm run build -w packages/web',
    C_WORKSPACE, ['npm', '工作区', '脚本'], []),
  cmd('cmd_npm_ws_add', '向指定工作区加依赖', 'npm install <package> -w <workspace>',
    '把依赖安装到指定工作区而不是根目录。\n示例：npm install axios -w packages/api',
    C_WORKSPACE, ['npm', '工作区', '依赖'], P_INSTALL),
  cmd('cmd_npm_ws_list', '列出工作区依赖', 'npm ls --workspaces',
    '按工作区分别展示依赖树，便于检查版本是否一致。',
    C_WORKSPACE, ['npm', '工作区', '查询'], [
      ['--depth=0', '仅显示顶层依赖']
    ])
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
  return {
    version: 1,
    settings: currentSettings(),
    categories,
    commands
  };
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
