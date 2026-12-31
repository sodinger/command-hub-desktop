// 生成 Command Hub 可导入的 Maven 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-maven-import.js          生成 data/ 目录下的 maven-commands-import.json
//   node scripts/gen-maven-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_mvn_hub_* / cmd_mvn_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'maven-commands-import.json');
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

const PARENT = 'cat_mvn_hub';
const C_LIFE = 'cat_mvn_hub_lifecycle';
const C_DEP = 'cat_mvn_hub_dependency';
const C_MULTI = 'cat_mvn_hub_multi';
const C_TEST = 'cat_mvn_hub_test';
const C_SPRING = 'cat_mvn_hub_spring';
const C_REPO = 'cat_mvn_hub_repo';
const C_HELP = 'cat_mvn_hub_help';
const C_QUALITY = 'cat_mvn_hub_quality';
const C_VERSION = 'cat_mvn_hub_version';
const C_DEBUG = 'cat_mvn_hub_debug';

const categories = [
  cat(PARENT, 'Maven 常用命令', null, 10, '#c71a36'),
  cat(C_LIFE, '构建生命周期', PARENT, 0, '#c71a36'),
  cat(C_DEP, '依赖管理与排查', PARENT, 1, '#38bdf8'),
  cat(C_MULTI, '多模块与构建参数', PARENT, 2, '#60a5fa'),
  cat(C_TEST, '测试与覆盖率', PARENT, 3, '#818cf8'),
  cat(C_SPRING, 'Spring Boot 与运行', PARENT, 4, '#34d399'),
  cat(C_REPO, '仓库与 Setting 配置', PARENT, 5, '#fbbf24'),
  cat(C_HELP, 'POM 解析与插件帮助', PARENT, 6, '#c084fc'),
  cat(C_QUALITY, '代码质量与文档', PARENT, 7, '#2dd4bf'),
  cat(C_VERSION, '版本与发布管理', PARENT, 8, '#fb923c'),
  cat(C_DEBUG, '调试与网络排查', PARENT, 9, '#fb7185')
];

const P_COMMON = [
  ['-DskipTests', '跳过测试执行，但仍编译测试代码'],
  ['-Dmaven.test.skip=true', '跳过测试编译与执行（比 -DskipTests 更彻底）'],
  ['-o, --offline', '离线模式，只使用本地仓库，不访问远程'],
  ['-U, --update-snapshots', '强制更新 SNAPSHOT 与缺失的发布版依赖'],
  ['-T <threads>', '并行构建，如 -T 1C（每核 1 线程）、-T 4'],
  ['-P <profile>', '激活指定 Profile，可逗号分隔多个'],
  ['-pl <modules>', '只构建指定模块，逗号分隔模块名或相对路径'],
  ['-am, --also-make', '连带构建所选模块依赖的其他模块'],
  ['-B, --batch-mode', '批处理模式，关闭交互与进度色，适合 CI'],
  ['-q, --quiet', '只输出错误，静默构建'],
  ['-X, --debug', '输出完整调试日志'],
  ['-e, --errors', '出错时打印完整异常堆栈'],
  ['-f, --file <pom>', '指定 pom.xml 路径'],
  ['-s, --settings <file>', '指定 settings.xml 路径']
];
const P_DEP_TREE = [
  ['-Dincludes=<g:a>', '只显示匹配依赖及其路径，如 -Dincludes=org.springframework'],
  ['-Dexcludes=<g:a>', '排除指定依赖不显示'],
  ['-Dscope=<scope>', '按 scope 过滤：compile / test / runtime / provided'],
  ['-Dverbose', '显示完整冲突与省略的依赖项'],
  ['-DoutputType=<dot|text|json>', '切换输出格式，dot 可配合图形工具'],
  ['-DoutputFile=<file>', '把结果输出到文件而非控制台，常用于 CI 归档'],
  ['-DappendOutput=true', '追加写入输出文件而不覆盖']
];
const P_TEST = [
  ['-Dtest=<ClassName>', '只运行指定测试类，支持通配符，如 -Dtest=User*Test'],
  ['-Dtest=<Class>#<method>', '只运行类中某个测试方法'],
  ['-Dtest=<A,B>', '运行多个测试类，逗号分隔'],
  ['-DfailIfNoTests=false', '未匹配到测试时不报错'],
  ['-Dsurefire.failIfNoSpecifiedTests=false', '新版 Surefire 指定测试不存在时不失败'],
  ['-Dgroups=<tag>', '按 JUnit 标签分组执行'],
  ['-DargLine="-Xmx512m"', '向测试 JVM 传递参数']
];
const P_SPRING_RUN = [
  ['-Dspring-boot.run.profiles=dev', '指定激活的 Spring Profile'],
  ['-Dspring-boot.run.arguments="--server.port=8081"', '向应用传递启动参数'],
  ['-Dspring-boot.run.jvmArguments="-Xdebug ..."', '传递 JVM 参数，常用于远程调试'],
  ['-Dspring-boot.run.fork=false', '不fork 新 JVM，在当前进程运行']
];
const P_PLUGIN_GOAL = [
  ['-D<key>=<value>', '向插件目标传递用户属性'],
  ['-DskipTests', '多数插件通用的跳过测试参数'],
  ['-X', '查看插件执行的详细调试信息'],
  ['plugin:help -Ddetail=true -Dgoal=<goal>', '查看某插件目标的所有参数说明']
];
const P_VERSIONS_SET = [
  ['-DnewVersion=<v>', '要设置的新版本号'],
  ['-DprocessAllModules', '同时更新所有子模块版本'],
  ['-DgenerateBackupPoms=false', '不生成 pom.xml.versionsBackup 备份文件'],
  ['-DoldVersion=<v>', '仅替换指定旧版本']
];
const P_REPO_FILE = [
  ['-Dfile=<path>', '本地 jar 文件路径'],
  ['-DgroupId=<g>', '依赖 groupId'],
  ['-DartifactId=<a>', '依赖 artifactId'],
  ['-Dversion=<v>', '依赖版本号'],
  ['-Dpackaging=jar', '打包类型，默认 jar'],
  ['-DgeneratePom=true', '自动生成 POM 文件'],
  ['-Durl=<url> 与 -DrepositoryId=<id>', 'deploy-file 指定远程仓库地址与 settings 中的 server id']
];

const commands = [
  // ---------- 构建生命周期 ----------
  cmd('cmd_mvn_hub_version', '查看 Maven 与 JDK 版本', 'mvn -v',
    '输出 Maven 版本、Java 版本、HOME 路径与操作系统，排查构建环境的第一步。\nmvn -version 等价。',
    C_LIFE, ['maven', '版本', '环境'], []),
  cmd('cmd_mvn_hub_clean', '清理 target 目录', 'mvn clean',
    '删除各模块 target 构建输出目录，解决缓存残留导致的诡异编译问题。',
    C_LIFE, ['maven', '清理'], [
      ['-q', '静默执行']
    ]),
  cmd('cmd_mvn_hub_compile', '编译主代码', 'mvn compile',
    '编译 src/main/java 下的主源码到 target/classes，不处理测试代码。',
    C_LIFE, ['maven', '编译'], P_COMMON),
  cmd('cmd_mvn_hub_test_compile', '编译测试代码', 'mvn test-compile',
    '编译主代码与 src/test/java 测试代码，验证测试类是否能通过编译。',
    C_LIFE, ['maven', '编译', '测试'], []),
  cmd('cmd_mvn_hub_test', '执行单元测试', 'mvn test',
    '依次执行 compile、test-compile 并运行 Surefire 单元测试。',
    C_LIFE, ['maven', '测试'], P_TEST),
  cmd('cmd_mvn_hub_package', '打包（生成 jar / war）', 'mvn package',
    '编译、测试并打包成 jar / war；Spring Boot 项目配合 repackage 生成可执行 fat jar。',
    C_LIFE, ['maven', '打包'], P_COMMON),
  cmd('cmd_mvn_hub_package_skip', '跳过测试快速打包', 'mvn package -DskipTests',
    '本地快速验证打包结果时跳过测试执行；正式发布前务必跑一遍完整测试。',
    C_LIFE, ['maven', '打包'], []),
  cmd('cmd_mvn_hub_verify', '执行集成测试与验证', 'mvn verify',
    '在 package 之后运行 Failsafe 集成测试与各类验证插件，是 CI 发布前推荐阶段。',
    C_LIFE, ['maven', '验证', 'CI'], P_COMMON),
  cmd('cmd_mvn_hub_install', '安装到本地仓库', 'mvn install',
    '打包并安装到 ~/.m2/repository，供本机其他 Maven 项目依赖引用。',
    C_LIFE, ['maven', '安装', '本地仓库'], P_COMMON),
  cmd('cmd_mvn_hub_install_skip', '跳过测试安装到本地仓库', 'mvn clean install -DskipTests',
    '多模块联调时最常用：一键清理、编译、打包并安装所有模块到本地仓库。',
    C_LIFE, ['maven', '安装'], []),
  cmd('cmd_mvn_hub_deploy', '部署到远程仓库', 'mvn deploy',
    '将构建产物发布到 pom.xml 中 distributionManagement 指定的 Nexus / Artifactory 仓库。',
    C_LIFE, ['maven', '发布', '部署'], P_COMMON),
  cmd('cmd_mvn_hub_validate', '校验 POM 与项目结构', 'mvn validate',
    '只验证项目是否正确、POM 是否合法，不编译任何代码。',
    C_LIFE, ['maven', '校验'], []),
  cmd('cmd_mvn_hub_site', '生成项目站点文档', 'mvn site',
    '生成包含依赖、插件、测试报告等信息的静态站点到 target/site。',
    C_LIFE, ['maven', '文档'], []),

  // ---------- 依赖管理与排查 ----------
  cmd('cmd_mvn_hub_dep_tree', '查看依赖树', 'mvn dependency:tree',
    '以树形列出所有直接和传递依赖及版本，排查版本冲突与重复引入的首选命令。',
    C_DEP, ['maven', '依赖', '排查'], P_DEP_TREE),
  cmd('cmd_mvn_hub_dep_tree_filter', '按关键字筛选依赖来源', 'mvn dependency:tree -Dincludes=<groupId>:<artifactId>',
    '追踪某个依赖是谁传递进来的，例如排查 log4j / slf4j 冲突。\n示例：mvn dependency:tree -Dincludes=org.slf4j',
    C_DEP, ['maven', '依赖', '冲突'], []),
  cmd('cmd_mvn_hub_dep_tree_verbose', '显示冲突与省略依赖', 'mvn dependency:tree -Dverbose',
    '输出被仲裁排除的冲突版本（omitted for conflict with ...），定位版本被覆盖的原因。',
    C_DEP, ['maven', '依赖', '冲突'], []),
  cmd('cmd_mvn_hub_dep_analyze', '分析未使用与未声明依赖', 'mvn dependency:analyze',
    '列出 Used undeclared（直接用却未声明）与 Unused declared（声明了却未用）的依赖，清理 pom.xml 很有用。',
    C_DEP, ['maven', '依赖', '优化'], [
      ['-DignoreNonCompile=true', '忽略非 compile scope 依赖的告警'],
      ['-DfailOnWarning=true', '发现告警时让构建失败（CI 强约束）']
    ]),
  cmd('cmd_mvn_hub_dep_resolve', '解析并下载全部依赖', 'mvn dependency:resolve',
    '强制解析并下载项目声明的所有依赖到本地仓库，常用于准备离线环境。',
    C_DEP, ['maven', '依赖'], [
      ['-DincludeScope=<scope>', '只解析指定 scope，如 runtime / test'],
      ['-DexcludeTransitive=true', '不解析传递依赖']
    ]),
  cmd('cmd_mvn_hub_dep_list', '列出已解析依赖', 'mvn dependency:list',
    '按 groupId:artifactId:type:version:scope 清单列出所有已解析依赖。',
    C_DEP, ['maven', '依赖', '查询'], []),
  cmd('cmd_mvn_hub_dep_copy', '复制依赖到指定目录', 'mvn dependency:copy-dependencies -DoutputDirectory=target/lib',
    '把项目运行所需依赖 jar 全部拷贝到 target/lib，部署到无 Maven 环境或打自定义包时用。',
    C_DEP, ['maven', '依赖', '导出'], [
      ['-DoutputDirectory=<dir>', '输出目录，默认 target/dependency'],
      ['-DincludeScope=runtime', '只复制运行期依赖，排除 test/provided'],
      ['-DexcludeTransitive=true', '不复制传递依赖'],
      ['-DstripVersion=true', '复制时去掉文件名中的版本号']
    ]),
  cmd('cmd_mvn_hub_dep_build_classpath', '输出完整 classpath', 'mvn dependency:build-classpath -Dmdep.outputFile=target/cp.txt',
    '生成运行时 classpath 字符串并写入文件，手工执行 java -cp 时非常方便。',
    C_DEP, ['maven', 'classpath'], []),
  cmd('cmd_mvn_hub_dep_get', '直接下载单个构件', 'mvn dependency:get -Dartifact=<groupId>:<artifactId>:<version>',
    '不依赖当前项目，直接从仓库下载指定构件到本地 ~/.m2，测试依赖是否可获取。',
    C_DEP, ['maven', '依赖', '下载'], [
      ['-Dartifact=<g:a:v>', '目标构件坐标'],
      ['-Dtransitive=false', '只下载该构件，不下载传递依赖'],
      ['-DremoteRepositories=<url>', '指定额外远程仓库']
    ]),
  cmd('cmd_mvn_hub_dep_purge', '清理并重新下载某依赖', 'mvn dependency:purge-local-repository -DmanualInclude=<groupId>:<artifactId>',
    '删除本地仓库中的指定依赖并重新解析，适合本地 jar 损坏或私服版本更新后拉取失败。',
    C_DEP, ['maven', '依赖', '清理'], [
      ['-DreResolve=true', '清理后立即重新解析（默认 true）'],
      ['-DactTransitively=false', '不连带清理传递依赖'],
      ['-DsnapshotsOnly=true', '只清理 SNAPSHOT 版本']
    ]),
  cmd('cmd_mvn_hub_dep_exclude', '在命令行临时排除依赖', 'mvn dependency:tree -Dexcludes=*:log4j',
    '按排除模式查看或过滤依赖；要真正排除需在 pom.xml 的 <exclusions> 中声明。',
    C_DEP, ['maven', '依赖'], []),

  // ---------- 多模块与构建参数 ----------
  cmd('cmd_mvn_hub_build_all', '构建整个多模块项目', 'mvn clean install',
    '在根目录执行，按 Reactor 依赖顺序构建全部子模块并安装到本地仓库。',
    C_MULTI, ['maven', '多模块'], P_COMMON),
  cmd('cmd_mvn_hub_build_one', '仅构建指定模块', 'mvn -pl <module-name> install',
    '只构建某个子模块，要求其依赖已安装到本地仓库；-pl 支持模块目录名或 groupId:artifactId。',
    C_MULTI, ['maven', '多模块'], P_COMMON),
  cmd('cmd_mvn_hub_build_one_with_deps', '构建指定模块及其依赖', 'mvn -pl <module-name> -am install',
    '构建目标模块并连带构建它所依赖的同项目模块（-am = also-make），联调最常用。',
    C_MULTI, ['maven', '多模块'], []),
  cmd('cmd_mvn_hub_build_dependents', '构建依赖某模块的下游模块', 'mvn -pl <module-name> -amd install',
    '-amd = also-make-dependents，构建目标模块及所有依赖它的模块，改公共包后验证影响面很有用。',
    C_MULTI, ['maven', '多模块'], []),
  cmd('cmd_mvn_hub_build_exclude', '排除某个模块构建', "mvn install -pl '!<module-name>'",
    '感叹号表示排除指定模块，例如 mvn install -pl \'!demo\' 构建其余全部模块。',
    C_MULTI, ['maven', '多模块'], []),
  cmd('cmd_mvn_hub_build_profile', '激活指定 Profile 构建', 'mvn clean package -Pprod',
    '按环境激活 pom.xml 中定义的 Profile（如 dev / test / prod），切换数据库与打包配置。',
    C_MULTI, ['maven', 'profile', '环境'], P_COMMON),
  cmd('cmd_mvn_hub_build_parallel', '并行构建加速', 'mvn -T 1C clean install',
    '-T 1C 表示每个 CPU 核心开启 1 个构建线程；多模块项目可显著缩短构建时间。\n注意：插件或测试非线程安全时可能失败。',
    C_MULTI, ['maven', '性能', '加速'], [
      ['-T <n>', '固定线程数，如 -T 4'],
      ['-T <n>C', '每核线程数，如 -T 1C / -T 0.5C']
    ]),
  cmd('cmd_mvn_hub_offline', '离线构建', 'mvn -o clean install',
    '禁用网络只查本地仓库，飞机上或内网隔离环境使用；缺依赖会直接报错。',
    C_MULTI, ['maven', '离线'], []),
  cmd('cmd_mvn_hub_update_snapshots', '强制更新 SNAPSHOT 依赖', 'mvn -U clean install',
    '跳过 SNAPSHOT 缓存更新检查，确保拉到私服上最新发布的快照包。',
    C_MULTI, ['maven', 'snapshot'], []),
  cmd('cmd_mvn_hub_batch_ci', 'CI 批处理构建', 'mvn -B -e clean verify',
    '关闭颜色与交互、出错打印堆栈，适合 Jenkins / GitLab CI 流水线。',
    C_MULTI, ['maven', 'CI'], []),
  cmd('cmd_mvn_hub_specify_pom', '指定 pom.xml 构建', 'mvn -f sub-module/pom.xml clean install',
    '不切换到子目录也能直接构建指定模块的 POM。',
    C_MULTI, ['maven', '多模块'], []),
  cmd('cmd_mvn_hub_root_only', '仅构建根 POM（不递归子模块）', 'mvn -N install',
    '-N = --non-recursive，只处理当前 POM，常用于仅更新父 POM 版本到本地仓库。',
    C_MULTI, ['maven', '多模块'], []),
  cmd('cmd_mvn_hub_skip_all_tests', '完全跳过测试编译与执行', 'mvn clean package -Dmaven.test.skip=true',
    '连测试代码都不编译，比 -DskipTests 更彻底；测试代码有编译错误时临时打包可用。',
    C_MULTI, ['maven', '跳过测试'], []),

  // ---------- 测试与覆盖率 ----------
  cmd('cmd_mvn_hub_test_single', '运行单个测试类', 'mvn test -Dtest=UserServiceTest',
    '只执行指定测试类，开发时快速回归；支持通配符 -Dtest=*ServiceTest。',
    C_TEST, ['maven', '测试', '单测'], P_TEST),
  cmd('cmd_mvn_hub_test_method', '运行单个测试方法', 'mvn test -Dtest=UserServiceTest#testCreateUser',
    '精确运行某个测试方法，支持 -Dtest=Class#method1+method2 运行多个方法。',
    C_TEST, ['maven', '测试'], []),
  cmd('cmd_mvn_hub_test_multi', '运行多个测试类', 'mvn test -Dtest=UserTest,OrderTest',
    '逗号分隔多个测试类，JUnit 5 也可用 -Dtest=UserTest,OrderTest。',
    C_TEST, ['maven', '测试'], []),
  cmd('cmd_mvn_hub_surefire', '直接调用 Surefire 插件', 'mvn surefire:test',
    '不重新编译，直接运行已编译好的单元测试类。',
    C_TEST, ['maven', 'surefire'], [
      ['-Dtest=<Class>', '指定测试类'],
      ['-DfailIfNoTests=false', '无匹配测试时不报错']
    ]),
  cmd('cmd_mvn_hub_failsafe', '运行集成测试', 'mvn failsafe:integration-test failsafe:verify',
    'Failsafe 默认绑定 verify 阶段，用于运行 *IT.java 形式的集成测试。',
    C_TEST, ['maven', '集成测试'], []),
  cmd('cmd_mvn_hub_test_rerun', '失败时自动重跑失败用例', 'mvn test -Dsurefire.rerunFailingTestsCount=2',
    '对偶发失败的用例自动重试最多 2 次，CI 中降低 flaky test 干扰。',
    C_TEST, ['maven', '测试', 'CI'], []),
  cmd('cmd_mvn_hub_test_jvm', '调整测试 JVM 内存', 'mvn test -DargLine="-Xmx1024m -Dfile.encoding=UTF-8"',
    '测试 OOM 或中文乱码时调整测试进程的 JVM 参数。',
    C_TEST, ['maven', '测试', 'JVM'], []),
  cmd('cmd_mvn_hub_jacoco', '生成 JaCoCo 覆盖率报告', 'mvn test jacoco:report',
    '在 target/site/jacoco/index.html 生成单测覆盖率报告，检查行覆盖与分支覆盖。',
    C_TEST, ['maven', '覆盖率'], [
      ['jacoco:prepare-agent', '在测试前植入探针（通常已在 pom 中绑定）'],
      ['jacoco:report', '生成 HTML / XML 覆盖率报告'],
      ['jacoco:check', '按规则校验覆盖率阈值，不达标则失败']
    ]),
  cmd('cmd_mvn_hub_jacoco_check', '校验覆盖率阈值', 'mvn jacoco:check',
    '按 pom.xml 中配置的覆盖率规则检查是否达标，常用于 CI 质量门禁。',
    C_TEST, ['maven', '覆盖率', 'CI'], []),

  // ---------- Spring Boot 与运行 ----------
  cmd('cmd_mvn_hub_spring_run', '直接运行 Spring Boot 应用', 'mvn spring-boot:run',
    '无需先打包，直接以当前模块启动 Spring Boot 主类，开发调试最常用。',
    C_SPRING, ['maven', 'springboot', '启动'], P_SPRING_RUN),
  cmd('cmd_mvn_hub_spring_run_dev', '指定 dev Profile 启动', 'mvn spring-boot:run -Dspring-boot.run.profiles=dev',
    '用开发环境配置启动应用，读取 application-dev.yml。',
    C_SPRING, ['maven', 'springboot', 'profile'], []),
  cmd('cmd_mvn_hub_spring_debug', '以调试模式启动应用', 'mvn spring-boot:run -Dspring-boot.run.jvmArguments="-Xdebug -Xrunjdwp:transport=dt_socket,server=y,suspend=n,address=5005"',
    '开启 5005 调试端口，在 IDEA / Eclipse 中远程断点调试 Spring Boot 应用。',
    C_SPRING, ['maven', 'springboot', '调试'], []),
  cmd('cmd_mvn_hub_spring_repackage', '生成可执行 fat jar', 'mvn spring-boot:repackage',
    '把普通 jar 重打包为含全部依赖的可执行 Spring Boot jar；通常已绑定 package 阶段自动执行。',
    C_SPRING, ['maven', 'springboot', '打包'], []),
  cmd('cmd_mvn_hub_spring_start', '后台启动 Spring Boot 应用', 'mvn spring-boot:start',
    '在后台启动应用，配合 spring-boot:stop 停止，适合集成测试前置启动。',
    C_SPRING, ['maven', 'springboot'], []),
  cmd('cmd_mvn_hub_spring_stop', '停止后台 Spring Boot 应用', 'mvn spring-boot:stop',
    '停止由 mvn spring-boot:start 启动的后台应用。',
    C_SPRING, ['maven', 'springboot'], []),
  cmd('cmd_mvn_hub_spring_build_image', '构建容器镜像（Boot 2.3+）', 'mvn spring-boot:build-image',
    '使用 Cloud Native Buildpacks 直接生成 OCI 镜像，无需编写 Dockerfile。',
    C_SPRING, ['maven', 'springboot', '镜像'], [
      ['-Dspring-boot.build-image.imageName=<name>', '指定镜像名称与标签'],
      ['-Dspring-boot.build-image.builder=<builder>', '指定构建器镜像']
    ]),
  cmd('cmd_mvn_hub_run_jar', '运行打包后的 Spring Boot jar', 'java -jar target/app.jar',
    '生产环境最直接的启动方式；可追加 --spring.profiles.active=prod 覆盖配置。',
    C_SPRING, ['java', 'springboot', '启动'], []),

  // ---------- 仓库与 Setting 配置 ----------
  cmd('cmd_mvn_hub_local_repo', '查看本地仓库路径', 'mvn help:evaluate -Dexpression=settings.localRepository -q -DforceStdout',
    '输出当前生效的 ~/.m2/repository 路径，排查依赖下载到哪里或配置了自定义仓库。',
    C_REPO, ['maven', '仓库', '查询'], []),
  cmd('cmd_mvn_hub_settings', '指定自定义 settings.xml', 'mvn -s <settings.xml> clean install',
    '切换公司私服或国内镜像配置而不修改全局 ~/.m2/settings.xml。',
    C_REPO, ['maven', 'settings', '镜像'], P_COMMON),
  cmd('cmd_mvn_hub_repo_local', '指定本地仓库目录', 'mvn -Dmaven.repo.local=<path> clean install',
    '临时把本地仓库指向其他目录，常用于隔离构建或磁盘空间不足时换盘。',
    C_REPO, ['maven', '仓库'], []),
  cmd('cmd_mvn_hub_install_file', '手工安装第三方 jar 到本地仓库', 'mvn install:install-file -Dfile=<path.jar> -DgroupId=<g> -DartifactId=<a> -Dversion=<v> -Dpackaging=jar',
    '把中央仓库没有的私有或老 jar 安装进本地 ~/.m2，之后即可在 pom.xml 中正常引用。',
    C_REPO, ['maven', 'jar', '本地仓库'], P_REPO_FILE),
  cmd('cmd_mvn_hub_deploy_file', '手工上传 jar 到私服', 'mvn deploy:deploy-file -Dfile=<path.jar> -DgroupId=<g> -DartifactId=<a> -Dversion=<v> -Durl=<repo-url> -DrepositoryId=<server-id>',
    '把第三方 jar 上传到 Nexus/Artifactory；repositoryId 需与 settings.xml 中 <server><id> 一致以便认证。',
    C_REPO, ['maven', 'jar', '私服'], P_REPO_FILE),
  cmd('cmd_mvn_hub_settings_effective', '查看合并后的有效 settings', 'mvn help:effective-settings',
    '输出全局与用户级 settings.xml 合并后的最终配置，排查镜像/代理/认证是否生效。',
    C_REPO, ['maven', 'settings', '排查'], [
      ['-Doutput=<file>', '输出到文件'],
      ['-DshowPasswords=true', '显示密码（注意泄露风险）']
    ]),
  cmd('cmd_mvn_hub_list_settings', '查看生效的镜像与服务器配置', 'mvn help:evaluate -Dexpression=settings.mirrors -q -DforceStdout',
    '检查当前实际使用的镜像仓库列表。',
    C_REPO, ['maven', '镜像'], []),
  cmd('cmd_mvn_hub_clean_repo_artifact', '删除本地仓库中某构件', 'mvn dependency:purge-local-repository -DmanualInclude=<groupId>:<artifactId>',
    '本地 jar 损坏或私服同版本重新发布后，删除缓存重新拉取。',
    C_REPO, ['maven', '仓库', '清理'], []),

  // ---------- POM 解析与插件帮助 ----------
  cmd('cmd_mvn_hub_effective_pom', '查看合并后的有效 POM', 'mvn help:effective-pom',
    '展开父 POM 继承、属性与 Profile 后输出最终生效的完整 POM，排查配置来自哪里必备。',
    C_HELP, ['maven', 'pom', '排查'], [
      ['-Doutput=<file>', '输出到指定文件'],
      ['-Dverbose', '显示各配置来源']
    ]),
  cmd('cmd_mvn_hub_active_profiles', '查看已激活的 Profile', 'mvn help:active-profiles',
    '列出当前构建实际激活的所有 Profile（含默认激活与 -P 指定）。',
    C_HELP, ['maven', 'profile', '查询'], []),
  cmd('cmd_mvn_hub_evaluate', '求值单个 POM 属性', 'mvn help:evaluate -Dexpression=project.version -q -DforceStdout',
    '获取版本号、属性值或路径，常配合脚本使用；-DforceStdout 只输出结果不含日志。',
    C_HELP, ['maven', 'pom', '脚本'], [
      ['-Dexpression=<expr>', '要计算的表达式，如 project.version / project.build.finalName'],
      ['-q -DforceStdout', '只输出纯结果，适合变量赋值']
    ]),
  cmd('cmd_mvn_hub_help_describe', '查看插件目标参数说明', 'mvn help:describe -Dplugin=compiler -Dgoal=compile -Ddetail',
    '查询 Maven 插件某个 goal 支持的所有参数及默认值，无需查官网文档。',
    C_HELP, ['maven', '插件', '文档'], [
      ['-Dplugin=<name|g:a>', '插件名或坐标'],
      ['-Dgoal=<goal>', '具体目标名'],
      ['-Ddetail', '显示每个参数的详细说明']
    ]),
  cmd('cmd_mvn_hub_plugin_help', '查看某插件的帮助目标', 'mvn compiler:help -Ddetail=true -Dgoal=compile',
    '与 help:describe 类似，直接调用插件自带的 help 目标。',
    C_HELP, ['maven', '插件'], []),
  cmd('cmd_mvn_hub_archetype', '生成 Maven 项目骨架', 'mvn archetype:generate -DgroupId=<g> -DartifactId=<a> -DarchetypeArtifactId=maven-archetype-quickstart -DinteractiveMode=false',
    '按原型快速创建标准 Maven 项目；Spring Boot 项目建议使用 start.spring.io 或 IDEA 脚手架。',
    C_HELP, ['maven', '脚手架'], [
      ['-DgroupId=<g>', '组织名，如 com.example'],
      ['-DartifactId=<a>', '项目名'],
      ['-DinteractiveMode=false', '非交互模式，适合脚本']
    ]),

  // ---------- 代码质量与文档 ----------
  cmd('cmd_mvn_hub_checkstyle', '运行 Checkstyle 代码规范检查', 'mvn checkstyle:check',
    '按项目配置的 checkstyle.xml 检查代码风格，不合规时构建失败。',
    C_QUALITY, ['maven', '代码规范', 'CI'], P_PLUGIN_GOAL),
  cmd('cmd_mvn_hub_pmd', '运行 PMD 静态代码分析', 'mvn pmd:check',
    '检查潜在 bug、未使用变量与不良实践；pmd:pmd 生成详细报告。',
    C_QUALITY, ['maven', '静态分析'], P_PLUGIN_GOAL),
  cmd('cmd_mvn_hub_spotbugs', '运行 SpotBugs 缺陷检查', 'mvn spotbugs:check',
    '基于字节码分析空指针、资源未关闭等常见缺陷（FindBugs 后继项目）。',
    C_QUALITY, ['maven', '静态分析'], P_PLUGIN_GOAL),
  cmd('cmd_mvn_hub_javadoc', '生成 Javadoc 文档', 'mvn javadoc:javadoc',
    '在 target/site/apidocs 生成 API 文档；可加 -Ddoclint=none 放宽注释校验。',
    C_QUALITY, ['maven', '文档'], [
      ['-Ddoclint=none', '关闭严格 Javadoc 格式校验（JDK 8+）'],
      ['-Dcharset=UTF-8', '指定源码编码']
    ]),
  cmd('cmd_mvn_hub_source_jar', '生成源码包与 Javadoc 包', 'mvn source:jar javadoc:jar',
    '发布到 Maven Central 等仓库通常要求同时提供 sources.jar 与 javadoc.jar。',
    C_QUALITY, ['maven', '发布', '文档'], []),
  cmd('cmd_mvn_hub_enforcer', '执行 Maven Enforcer 规则', 'mvn enforcer:enforce',
    '校验 JDK 版本、Maven 版本、依赖收敛等规则，防止环境不一致导致构建异常。',
    C_QUALITY, ['maven', '规则', 'CI'], P_PLUGIN_GOAL),

  // ---------- 版本与发布管理 ----------
  cmd('cmd_mvn_hub_versions_display_deps', '检查依赖是否有新版本', 'mvn versions:display-dependency-updates',
    '扫描 pom.xml 中依赖与中央仓库/私服最新版本，输出可升级清单。',
    C_VERSION, ['maven', '版本', '升级'], [
      ['-DprocessDependencyManagement=false', '不检查 dependencyManagement 中的版本'],
      ['-Dincludes=<g:a>', '只检查指定依赖']
    ]),
  cmd('cmd_mvn_hub_versions_display_plugins', '检查插件是否有新版本', 'mvn versions:display-plugin-updates',
    '列出 pom.xml 中 Maven 插件可升级的版本，并提示所需最低 Maven 版本。',
    C_VERSION, ['maven', '版本', '插件'], []),
  cmd('cmd_mvn_hub_versions_set', '批量设置项目版本号', 'mvn versions:set -DnewVersion=1.1.0 -DgenerateBackupPoms=false',
    '把当前模块（含子模块）版本统一改为新版本；发布前常用。',
    C_VERSION, ['maven', '版本', '发布'], P_VERSIONS_SET),
  cmd('cmd_mvn_hub_versions_commit', '确认版本号修改', 'mvn versions:commit',
    '执行 versions:set 后删除生成的 pom.xml.versionsBackup 备份文件。',
    C_VERSION, ['maven', '版本'], []),
  cmd('cmd_mvn_hub_versions_revert', '撤销版本号修改', 'mvn versions:revert',
    '用 versions:set 生成的备份文件恢复所有 pom.xml。',
    C_VERSION, ['maven', '版本', '回滚'], []),
  cmd('cmd_mvn_hub_versions_use_latest', '升级依赖到最新版本', 'mvn versions:use-latest-versions',
    '直接把 pom.xml 中的依赖版本改为最新（建议先 display-dependency-updates 审查再手工改）。',
    C_VERSION, ['maven', '版本', '升级'], [
      ['-DallowSnapshots=true', '允许升级到 SNAPSHOT'],
      ['-Dexcludes=<g:a>', '排除不升级的依赖']
    ]),
  cmd('cmd_mvn_hub_deploy_dry', '发布前本地完整验证', 'mvn -B clean verify',
    '执行 mvn deploy 前的本地完整流水线验证（编译、单测、集成测试、打包），确保可安全发布。',
    C_VERSION, ['maven', '发布', 'CI'], []),

  // ---------- 调试与网络排查 ----------
  cmd('cmd_mvn_hub_debug_x', '输出详细调试日志', 'mvn -X clean install',
    '打印完整执行计划、依赖解析、插件参数与环境变量，排查奇怪构建失败的最后手段。\n输出量大，建议重定向到文件：mvn -X clean install > mvn-debug.log 2>&1',
    C_DEBUG, ['maven', '调试', '排查'], P_COMMON),
  cmd('cmd_mvn_hub_errors_e', '打印完整异常堆栈', 'mvn -e clean install',
    '构建失败时输出完整 Java 异常堆栈，快速定位是哪个插件或依赖抛错。',
    C_DEBUG, ['maven', '调试'], []),
  cmd('cmd_mvn_hub_debug_log', '把调试日志保存到文件', 'mvn -X clean install > mvn-debug.log 2>&1',
    '将调试输出重定向到文件，便于搜索关键字或发给同事排查。',
    C_DEBUG, ['maven', '调试', '日志'], []),
  cmd('cmd_mvn_hub_tls', '强制使用 TLS 1.2 下载依赖', 'mvn clean install -Dhttps.protocols=TLSv1.2',
    '老版本 JDK（如 JDK 8u161 之前）连接 HTTPS 私服/中央仓库报 SSLHandshakeException 时使用。',
    C_DEBUG, ['maven', '网络', 'SSL'], []),
  cmd('cmd_mvn_hub_retry', '调整依赖下载失败重试次数', 'mvn clean install -Dmaven.wagon.http.retryHandler.count=3 -Dmaven.wagon.httpconnectionManager.ttlSeconds=30',
    '网络抖动导致偶发下载失败时增加重试次数与连接存活时间。',
    C_DEBUG, ['maven', '网络', '重试'], []),
  cmd('cmd_mvn_hub_skip_ssl_verify', '临时跳过 HTTPS 证书校验', 'mvn clean install -Dmaven.wagon.http.ssl.insecure=true -Dmaven.wagon.http.ssl.allowall=true',
    '仅用于内网自签名证书临时排障，存在安全风险，生产构建不建议长期使用。',
    C_DEBUG, ['maven', '网络', '证书', '危险'], []),
  cmd('cmd_mvn_hub_encoding', '指定源码与输出编码为 UTF-8', 'mvn clean install -Dproject.build.sourceEncoding=UTF-8 -Dfile.encoding=UTF-8',
    'Windows 下 Maven 编译中文注释报「编码 GBK 的不可映射字符」时的标准处理方式。',
    C_DEBUG, ['maven', '编码', 'Windows'], []),
  cmd('cmd_mvn_hub_jdk_compat', '指定编译 JDK 版本', 'mvn clean compile -Dmaven.compiler.source=8 -Dmaven.compiler.target=8',
    '临时覆盖 pom.xml 中的编译目标版本；也可以配置 maven-compiler-plugin 的 release 参数。',
    C_DEBUG, ['maven', 'JDK', '编译'], []),
  cmd('cmd_mvn_hub_reactor_failure', '出错时继续构建其余模块', 'mvn clean install -fae',
    '-fae = fail at end，先把所有模块都构建完再汇总失败，一次性看清多模块全部问题。',
    C_DEBUG, ['maven', '多模块', '排查'], [
      ['-fae', '全部执行完后报告失败'],
      ['-fn', 'fail never，遇错仍继续（谨慎）'],
      ['-ff', 'fail fast，默认行为，首个失败即停止']
    ]),
  cmd('cmd_mvn_hub_resume_from', '从失败的模块继续构建', 'mvn -rf :<module-artifact-id> install',
    '-rf = --resume-from，跳过前面已成功的模块，从指定模块继续 Reactor 构建。',
    C_DEBUG, ['maven', '多模块', '恢复'], [])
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
