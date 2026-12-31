// 生成 Command Hub 可导入的 Git 常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-git-import.js          生成 data/ 目录下的 git-commands-import.json
//   node scripts/gen-git-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_git_hub_* / cmd_git_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'git-commands-import.json');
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

const PARENT = 'cat_git_hub';
const C_INIT = 'cat_git_hub_init';
const C_DAILY = 'cat_git_hub_daily';
const C_LOG = 'cat_git_hub_log';
const C_BRANCH = 'cat_git_hub_branch';
const C_REMOTE = 'cat_git_hub_remote';
const C_UNDO = 'cat_git_hub_undo';
const C_STASH = 'cat_git_hub_stash';
const C_TAG = 'cat_git_hub_tag';
const C_CONFIG = 'cat_git_hub_config';
const C_DIAG = 'cat_git_hub_diag';

const categories = [
  cat(PARENT, 'Git 常用命令', null, 10, '#f05032'),
  cat(C_INIT, '初始化与状态', PARENT, 0, '#f05032'),
  cat(C_DAILY, '暂存与提交', PARENT, 1, '#fb923c'),
  cat(C_LOG, '日志与差异对比', PARENT, 2, '#60a5fa'),
  cat(C_BRANCH, '分支与合并', PARENT, 3, '#c084fc'),
  cat(C_REMOTE, '远程与同步', PARENT, 4, '#34d399'),
  cat(C_UNDO, '撤销与回退', PARENT, 5, '#fb7185'),
  cat(C_STASH, '储藏与补丁', PARENT, 6, '#fbbf24'),
  cat(C_TAG, '标签与版本', PARENT, 7, '#38bdf8'),
  cat(C_CONFIG, '配置与凭证', PARENT, 8, '#a3e635'),
  cat(C_DIAG, '排查与高级', PARENT, 9, '#94a3b8')
];

const P_STATUS = [
  ['-s, --short', '以精简格式输出状态'],
  ['-b, --branch', '显示当前分支及上游跟踪信息'],
  ['--ignored', '同时显示被忽略的文件']
];
const P_ADD = [
  ['-A, --all', '暂存整个工作区的全部增删改'],
  ['-u, --update', '只暂存已跟踪文件的修改与删除'],
  ['-p, --patch', '交互式逐块选择要暂存的改动'],
  ['-- <file>', '用 -- 分隔路径，避免文件名被当作选项']
];
const P_COMMIT = [
  ['-m, --message=<msg>', '指定提交说明'],
  ['-a, --all', '自动暂存所有已跟踪文件的修改再提交'],
  ['--amend', '修订最近一次提交（已推送的提交慎用）'],
  ['--no-verify', '跳过 pre-commit / commit-msg 钩子'],
  ['-S, --gpg-sign', '对提交进行 GPG 签名']
];
const P_LOG = [
  ['--oneline', '每个提交压缩为一行'],
  ['--graph', '以 ASCII 图显示分支合并关系'],
  ['--all', '显示所有分支与标签的提交'],
  ['--decorate', '显示分支与标签引用名'],
  ['-n <count>', '限制显示的提交条数'],
  ['-p, --patch', '附带展示每次提交的逐行差异'],
  ['--stat', '显示每次提交的文件变更统计'],
  ['--author=<pattern>', '按作者筛选'],
  ['--since=<date>', '只显示指定日期之后的提交'],
  ['-- <path>', '只查看指定文件或目录的历史']
];
const P_DIFF = [
  ['--staged, --cached', '对比暂存区与 HEAD'],
  ['--stat', '只显示文件变更统计'],
  ['--name-only', '只列出有变更的文件名'],
  ['-w, --ignore-all-space', '忽略空白字符差异'],
  ['<commit1> <commit2>', '对比两个提交'],
  ['<branch1>..<branch2>', '对比两个分支']
];
const P_BRANCH = [
  ['-a, --all', '列出本地与远程分支'],
  ['-r, --remotes', '只列出远程跟踪分支'],
  ['-v, --verbose', '显示分支最近一次提交'],
  ['--merged', '只列出已合并到当前分支的分支'],
  ['--no-merged', '只列出尚未合并的分支'],
  ['-d <branch>', '删除已合并的分支'],
  ['-D <branch>', '强制删除未合并的分支']
];
const P_PUSH = [
  ['-u, --set-upstream', '推送并建立上游分支跟踪'],
  ['--force-with-lease', '安全强制推送：远程有他人新提交时拒绝覆盖'],
  ['--tags', '同时推送标签'],
  ['--delete', '删除远程分支或标签'],
  ['--dry-run', '预览将要推送的内容']
];
const P_REMOTE_SYNC = [
  ['--all', '拉取所有远程仓库'],
  ['--prune, -p', '清理本地已删除远程分支的残留引用'],
  ['--tags', '同步标签']
];
const P_STASH = [
  ['-u, --include-untracked', '一并储藏未跟踪文件'],
  ['-a, --all', '一并储藏未跟踪与已忽略文件'],
  ['-m, --message=<msg>', '给储藏添加说明'],
  ['stash@{n}', '指定第 n 个储藏（0 为最近一次）']
];
const P_CLEAN = [
  ['-n, --dry-run', '只预览将要删除的文件，不实际行动'],
  ['-f, --force', '强制删除（clean 默认需该参数）'],
  ['-d', '同时删除未跟踪目录'],
  ['-x', '连被忽略的文件一并删除（谨慎）'],
  ['-X', '只删除被忽略的文件']
];

const commands = [
  // ---------- 初始化与状态 ----------
  cmd('cmd_git_hub_init', '初始化仓库', 'git init',
    '在当前目录创建新的 Git 仓库（生成 .git 目录）。',
    C_INIT, ['git', '初始化'], [
      ['-b, --initial-branch=<name>', '指定初始分支名，如 main'],
      ['--bare', '创建裸仓库（用于服务端）']
    ]),
  cmd('cmd_git_hub_clone', '克隆远程仓库', 'git clone <url>',
    '把远程仓库完整克隆到本地，自动创建 origin 远程。\n示例：git clone https://github.com/user/repo.git',
    C_INIT, ['git', '克隆'], [
      ['-b, --branch=<name>', '只检出指定分支'],
      ['--depth=<n>', '浅克隆最近 n 次提交，适合大仓库'],
      ['--recurse-submodules', '同时初始化并克隆子模块']
    ]),
  cmd('cmd_git_hub_clone_depth', '浅克隆（仅最新提交）', 'git clone --depth=1 <url>',
    '只拉取最近一次提交，大幅减少大仓库下载量。\n注意：浅克隆的历史不完整，需要完整历史时可执行 git fetch --unshallow。',
    C_INIT, ['git', '克隆'], []),
  cmd('cmd_git_hub_status', '查看工作区状态', 'git status',
    '显示未暂存 / 已暂存改动、未跟踪文件与当前分支信息。',
    C_INIT, ['git', '状态'], P_STATUS),
  cmd('cmd_git_hub_status_short', '精简状态', 'git status -sb',
    '一行显示当前分支与上游差异，下面按两列列出变更文件。',
    C_INIT, ['git', '状态'], []),
  cmd('cmd_git_hub_ignore_check', '查看忽略规则来源', 'git check-ignore -v <file>',
    '显示某个文件被哪一行 .gitignore 规则匹配，排查文件为何未纳入版本控制。',
    C_INIT, ['git', '忽略', '排查'], []),

  // ---------- 暂存与提交 ----------
  cmd('cmd_git_hub_add', '暂存指定文件', 'git add <file>',
    '把指定文件的改动加入暂存区。\n示例：git add src/app.js',
    C_DAILY, ['git', '暂存'], P_ADD),
  cmd('cmd_git_hub_add_all', '暂存全部改动', 'git add -A',
    '暂存当前目录下所有新增、修改与删除，提交前最常用。',
    C_DAILY, ['git', '暂存'], []),
  cmd('cmd_git_hub_add_patch', '交互式逐块暂存', 'git add -p',
    '逐块询问是否暂存，适合把一次改动拆成多个语义清晰的提交。',
    C_DAILY, ['git', '暂存'], []),
  cmd('cmd_git_hub_commit', '提交暂存区', 'git commit -m "<message>"',
    '将暂存区内容创建为一个新提交。\n建议提交说明写清「做了什么、为什么」。',
    C_DAILY, ['git', '提交'], P_COMMIT),
  cmd('cmd_git_hub_commit_am', '修订最近一次提交', 'git commit --amend -m "<message>"',
    '修改最近一次提交的说明或补入暂存区改动，提交哈希会变化。\n已经推送到远程的提交慎用，必要时需配合 --force-with-lease。',
    C_DAILY, ['git', '提交'], []),
  cmd('cmd_git_hub_commit_a', '暂存并提交已跟踪文件', 'git commit -am "<message>"',
    '一次性暂存所有已跟踪文件的修改并提交；不含新创建的未跟踪文件。',
    C_DAILY, ['git', '提交'], []),
  cmd('cmd_git_hub_restore', '丢弃工作区修改', 'git restore <file>',
    '把指定文件恢复到暂存区（或 HEAD）的内容，Git 2.23+ 推荐用法。\n示例：git restore src/app.js',
    C_DAILY, ['git', '恢复'], [
      ['--staged, -S', '仅从暂存区恢复，不动工作区'],
      ['--source=<commit>', '从指定提交恢复文件内容'],
      ['--worktree', '仅恢复工作区（默认）']
    ]),
  cmd('cmd_git_hub_restore_staged', '取消暂存', 'git restore --staged <file>',
    '把文件从暂存区移出，保留工作区中的修改。',
    C_DAILY, ['git', '暂存'], []),
  cmd('cmd_git_hub_mv', '重命名或移动文件', 'git mv <old> <new>',
    '移动/重命名文件并自动暂存删除与新增，等价于 mv + git add -A。',
    C_DAILY, ['git', '文件'], [
      ['-f, --force', '目标已存在时强制覆盖']
    ]),
  cmd('cmd_git_hub_rm', '删除文件并暂存', 'git rm <file>',
    '从工作区与索引同时移除文件，提交后生效。',
    C_DAILY, ['git', '文件'], [
      ['--cached', '仅从索引移除，保留本地文件（改为不跟踪）'],
      ['-r', '递归删除目录']
    ]),
  cmd('cmd_git_hub_rm_cached', '停止跟踪但保留文件', 'git rm --cached <file>',
    '常用于把误提交的 .env / 配置文件移出版本控制，配合 .gitignore 使用。',
    C_DAILY, ['git', '文件'], []),

  // ---------- 日志与差异对比 ----------
  cmd('cmd_git_hub_log_oneline', '精简提交历史', 'git log --oneline --decorate -n 20',
    '一行一条展示最近 20 次提交及分支/标签引用，快速浏览历史。',
    C_LOG, ['git', '日志'], P_LOG),
  cmd('cmd_git_hub_log_graph', '可视化分支提交图', 'git log --graph --oneline --decorate --all',
    '以分支图形式查看所有分支的提交拓扑，排查合并与分叉非常直观。',
    C_LOG, ['git', '日志', '分支图'], []),
  cmd('cmd_git_hub_log_file', '查看单个文件历史', 'git log --follow -p -- <file>',
    '查看指定文件的每次改动与差异；--follow 可跟随文件重命名前的历史。',
    C_LOG, ['git', '日志', '文件'], []),
  cmd('cmd_git_hub_log_author', '按作者筛选提交', 'git log --author="<name>" --oneline',
    '只显示指定作者提交的记录，支持正则匹配。',
    C_LOG, ['git', '日志', '筛选'], []),
  cmd('cmd_git_hub_log_since', '按时间筛选提交', 'git log --since="2 weeks ago" --oneline',
    '查看最近两周的提交；也可用 --until 限定结束时间。',
    C_LOG, ['git', '日志', '筛选'], []),
  cmd('cmd_git_hub_diff', '查看未暂存差异', 'git diff',
    '对比工作区与暂存区之间的逐行改动（即尚未 git add 的内容）。',
    C_LOG, ['git', '差异'], P_DIFF),
  cmd('cmd_git_hub_diff_staged', '查看已暂存差异', 'git diff --staged',
    '对比暂存区与最近一次提交，提交前复核将纳入的内容。',
    C_LOG, ['git', '差异'], []),
  cmd('cmd_git_hub_diff_branches', '对比两个分支', 'git diff <branch1>..<branch2>',
    '查看两个分支最新提交之间的代码差异。\n示例：git diff main..feature/login',
    C_LOG, ['git', '差异', '分支'], []),
  cmd('cmd_git_hub_diff_stat', '差异统计', 'git diff --stat',
    '只看哪些文件改了多少行，快速掌握改动规模。',
    C_LOG, ['git', '差异'], []),
  cmd('cmd_git_hub_show', '查看某次提交详情', 'git show <commit>',
    '显示指定提交的元信息与逐行补丁；省略 commit 时显示 HEAD。',
    C_LOG, ['git', '提交', '查询'], [
      ['--stat', '仅显示文件变更统计'],
      ['--name-only', '仅列出变更文件名'],
      ['<commit>:<path>', '查看该提交中某个文件的内容']
    ]),
  cmd('cmd_git_hub_blame', '逐行追溯作者', 'git blame <file>',
    '显示文件每一行的最后修改者、提交哈希与时间，定位代码来源。',
    C_LOG, ['git', '追溯'], [
      ['-L <start>,<end>', '只查看指定行范围'],
      ['-w', '忽略空白改动带来的归因变化']
    ]),
  cmd('cmd_git_hub_shortlog', '统计贡献者提交数', 'git shortlog -sn',
    '按提交数量排序统计各贡献者，常用于生成版本致谢名单。',
    C_LOG, ['git', '统计'], [
      ['--all', '统计所有分支']
    ]),

  // ---------- 分支与合并 ----------
  cmd('cmd_git_hub_branch', '列出本地分支', 'git branch',
    '列出所有本地分支，当前分支前带 * 号。',
    C_BRANCH, ['git', '分支'], P_BRANCH),
  cmd('cmd_git_hub_branch_all', '列出本地与远程分支', 'git branch -a',
    '同时显示本地分支与远程跟踪分支（remotes/origin/*）。',
    C_BRANCH, ['git', '分支'], []),
  cmd('cmd_git_hub_switch_c', '创建并切换分支', 'git switch -c <name>',
    'Git 2.23+ 推荐写法，基于当前 HEAD 新建分支并立即切换。\n示例：git switch -c feature/login',
    C_BRANCH, ['git', '分支'], [
      ['-c <name>', '创建新分支并切换'],
      ['-C <name>', '分支已存在时重置到起始点'],
      ['--detach', '检出到游离 HEAD']
    ]),
  cmd('cmd_git_hub_checkout_b', '创建并切换（经典写法）', 'git checkout -b <name>',
    '兼容旧版 Git；新项目建议用 git switch -c。',
    C_BRANCH, ['git', '分支'], []),
  cmd('cmd_git_hub_switch', '切换分支', 'git switch <name>',
    '切换到已有分支，工作区有未提交改动时会提示先处理。',
    C_BRANCH, ['git', '分支'], []),
  cmd('cmd_git_hub_branch_d', '删除已合并分支', 'git branch -d <branch>',
    '安全删除已合并到当前分支的本地分支；未合并会被拒绝。',
    C_BRANCH, ['git', '分支', '清理'], []),
  cmd('cmd_git_hub_branch_D', '强制删除分支', 'git branch -D <branch>',
    '强制删除未合并的本地分支，未合入的代码将无法通过分支找回（可尝试 reflog）。',
    C_BRANCH, ['git', '分支', '清理'], []),
  cmd('cmd_git_hub_merge', '合并分支', 'git merge <branch>',
    '把指定分支合并到当前分支，默认能快进时直接快进。',
    C_BRANCH, ['git', '合并'], [
      ['--no-ff', '禁用快进，始终生成合并提交以保留分支历史'],
      ['--squash', '将对方改动暂存为一次提交，不自动生成合并提交'],
      ['--abort', '冲突时放弃合并并回到合并前状态'],
      ['--continue', '解决冲突并 add 后继续合并']
    ]),
  cmd('cmd_git_hub_merge_noff', '禁用快进合并', 'git merge --no-ff <branch>',
    '即使可以快进也生成合并节点，便于在提交图中保留功能分支边界。',
    C_BRANCH, ['git', '合并'], []),
  cmd('cmd_git_hub_merge_squash', '压缩合并', 'git merge --squash <branch>',
    '把分支上所有提交压缩为一次待提交改动，保持主干历史线性。',
    C_BRANCH, ['git', '合并'], []),
  cmd('cmd_git_hub_rebase', '变基到指定分支', 'git rebase <branch>',
    '把当前分支的提交逐一重放到目标分支之上，保持线性历史。\n已推送的公共分支慎用。',
    C_BRANCH, ['git', '变基'], [
      ['-i, --interactive', '交互式编辑、压缩或重排提交'],
      ['--abort', '放弃变基并回到原状态'],
      ['--continue', '解决冲突后继续变基'],
      ['--onto <newbase>', '指定新的基准提交']
    ]),
  cmd('cmd_git_hub_rebase_i', '交互式整理最近提交', 'git rebase -i HEAD~3',
    '交互式编辑最近 3 次提交：可 pick / squash / reword / drop / reorder。',
    C_BRANCH, ['git', '变基'], []),
  cmd('cmd_git_hub_cherry_pick', '挑取单个提交', 'git cherry-pick <commit>',
    '把指定提交应用到当前分支，常用于跨分支移植单个修复。',
    C_BRANCH, ['git', '移植'], [
      ['-n, --no-commit', '只应用改动，不自动生成提交'],
      ['--abort', '放弃挑取'],
      ['--continue', '解决冲突后继续']
    ]),

  // ---------- 远程与同步 ----------
  cmd('cmd_git_hub_remote_v', '查看远程仓库', 'git remote -v',
    '列出所有远程仓库名称及其 fetch / push 地址。',
    C_REMOTE, ['git', '远程'], []),
  cmd('cmd_git_hub_remote_add', '添加远程仓库', 'git remote add origin <url>',
    '为本地仓库关联远程仓库，origin 为惯例名称。',
    C_REMOTE, ['git', '远程'], []),
  cmd('cmd_git_hub_remote_seturl', '修改远程地址', 'git remote set-url origin <url>',
    '更换远程 URL（如 HTTPS 与 SSH 切换、仓库迁移）而不影响本地历史。',
    C_REMOTE, ['git', '远程'], []),
  cmd('cmd_git_hub_fetch', '拉取远程元数据', 'git fetch',
    '更新远程跟踪分支与标签引用，不改动本地工作区与当前分支。',
    C_REMOTE, ['git', '同步'], P_REMOTE_SYNC),
  cmd('cmd_git_hub_fetch_prune', '同步并清理失效远程引用', 'git fetch --prune',
    '拉取远程更新，同时删除本地已不存在的远程分支跟踪引用。',
    C_REMOTE, ['git', '同步', '清理'], []),
  cmd('cmd_git_hub_pull', '拉取并合并', 'git pull',
    '等价于 git fetch + git merge，更新当前分支。',
    C_REMOTE, ['git', '同步'], [
      ['--rebase', '以变基代替合并，保持线性历史'],
      ['--ff-only', '仅允许快进，否则报错退出'],
      ['<remote> <branch>', '指定远程与分支，如 origin main']
    ]),
  cmd('cmd_git_hub_pull_rebase', '拉取并变基', 'git pull --rebase',
    '先取下远程提交，再把本地提交重放到其上，避免无意义的合并节点。',
    C_REMOTE, ['git', '同步', '变基'], []),
  cmd('cmd_git_hub_push', '推送当前分支', 'git push',
    '把本地提交推送到上游远程分支。',
    C_REMOTE, ['git', '推送'], P_PUSH),
  cmd('cmd_git_hub_push_u', '首次推送并设上游', 'git push -u origin <branch>',
    '推送新分支到 origin 并建立跟踪关系，之后可直接 git pull / git push。',
    C_REMOTE, ['git', '推送'], []),
  cmd('cmd_git_hub_push_force_lease', '安全强制推送', 'git push --force-with-lease',
    '改写历史后推送；若远程出现本地未知的新提交则拒绝，比 --force 安全得多。',
    C_REMOTE, ['git', '推送'], []),
  cmd('cmd_git_hub_push_del_branch', '删除远程分支', 'git push origin --delete <branch>',
    '删除远程分支；本地分支需另行 git branch -d 清理。',
    C_REMOTE, ['git', '远程', '清理'], []),
  cmd('cmd_git_hub_push_tags', '推送所有标签', 'git push --tags',
    '把本地尚未推送的标签一次性推送到远程。',
    C_REMOTE, ['git', '标签', '推送'], []),
  cmd('cmd_git_hub_ls_remote', '查看远程引用', 'git ls-remote <url>',
    '无需克隆即可列出远程仓库的分支与标签引用。',
    C_REMOTE, ['git', '远程', '查询'], [
      ['--heads', '只显示分支'],
      ['--tags', '只显示标签']
    ]),

  // ---------- 撤销与回退 ----------
  cmd('cmd_git_hub_reset_soft', '撤销提交保留暂存', 'git reset --soft HEAD~1',
    '回退最近一次提交，改动仍保留在暂存区与工作区，可重新组织后提交。',
    C_UNDO, ['git', '回退'], [
      ['--soft', '保留暂存区与工作区'],
      ['--mixed', '默认：撤销提交与暂存，保留工作区'],
      ['--hard', '彻底丢弃暂存区与工作区改动（谨慎）'],
      ['HEAD~n', '回退 n 次提交，也可用具体提交哈希']
    ]),
  cmd('cmd_git_hub_reset_mixed', '撤销提交与暂存', 'git reset --mixed HEAD~1',
    '默认回退模式：撤销提交并清空暂存区，但保留工作区文件改动。',
    C_UNDO, ['git', '回退'], []),
  cmd('cmd_git_hub_reset_hard', '彻底回退到上一提交', 'git reset --hard HEAD~1',
    '丢弃最近一次提交及全部未提交改动，不可恢复（除非 reflog 找回），执行前务必确认。',
    C_UNDO, ['git', '回退', '危险'], []),
  cmd('cmd_git_hub_revert', '反向提交撤销', 'git revert <commit>',
    '创建一个内容相反的新提交来撤销指定提交，不改历史，适合已经推送到共享分支的场景。',
    C_UNDO, ['git', '撤销'], [
      ['-n, --no-commit', '只应用反向改动，不自动提交'],
      ['--no-edit', '使用默认提交说明'],
      ['-m <parent>', '撤销合并提交时指定主父提交序号']
    ]),
  cmd('cmd_git_hub_reflog', '查看 HEAD 变更记录', 'git reflog',
    '记录本地 HEAD、分支与储藏的移动轨迹，误删分支或 reset --hard 后靠它找回提交。',
    C_UNDO, ['git', '恢复', '排查'], [
      ['--all', '显示所有引用的变更日志'],
      ['-n <count>', '限制条数']
    ]),
  cmd('cmd_git_hub_checkout_file', '丢弃单文件工作区修改（旧写法）', 'git checkout -- <file>',
    '恢复单个文件到暂存区内容；Git 2.23+ 建议改用 git restore <file>。',
    C_UNDO, ['git', '恢复'], []),

  // ---------- 储藏与补丁 ----------
  cmd('cmd_git_hub_stash', '储藏当前改动', 'git stash',
    '把未提交的暂存区与工作区改动暂存起来，让工作区回到干净状态。',
    C_STASH, ['git', 'stash'], P_STASH),
  cmd('cmd_git_hub_stash_push', '带说明储藏', 'git stash push -m "<message>"',
    '给储藏加备注，方便在多条储藏中辨认。\n示例：git stash push -m "临时切换分支"',
    C_STASH, ['git', 'stash'], []),
  cmd('cmd_git_hub_stash_list', '查看储藏列表', 'git stash list',
    '列出所有储藏条目，如 stash@{0}: WIP on main: ...',
    C_STASH, ['git', 'stash'], []),
  cmd('cmd_git_hub_stash_pop', '恢复并删除储藏', 'git stash pop',
    '恢复最近一次储藏并移除该条记录；若与当前改动冲突需手动解决。',
    C_STASH, ['git', 'stash'], []),
  cmd('cmd_git_hub_stash_apply', '恢复储藏但保留记录', 'git stash apply',
    '应用储藏内容但不删除记录，适合同一份改动多次套用。',
    C_STASH, ['git', 'stash'], []),
  cmd('cmd_git_hub_stash_drop', '删除指定储藏', 'git stash drop',
    '删除最近一条储藏；可指定 stash@{n}。',
    C_STASH, ['git', 'stash'], []),
  cmd('cmd_git_hub_stash_clear', '清空全部储藏', 'git stash clear',
    '删除所有储藏记录，操作不可逆。',
    C_STASH, ['git', 'stash', '危险'], []),
  cmd('cmd_git_hub_format_patch', '生成补丁文件', 'git format-patch -1 <commit>',
    '把指定提交导出为 .patch 邮件格式文件，便于离线传递提交。',
    C_STASH, ['git', '补丁'], [
      ['-n <count>', '生成最近 n 次提交的补丁'],
      ['-o <dir>', '指定补丁输出目录'],
      ['--stdout', '输出到标准输出']
    ]),
  cmd('cmd_git_hub_apply', '应用补丁不改提交', 'git apply <patch>',
    '应用补丁到工作区，不会自动生成提交（与 git am 不同）。',
    C_STASH, ['git', '补丁'], [
      ['--check', '只检查补丁能否干净应用'],
      ['--3way', '冲突时尝试三方合并']
    ]),
  cmd('cmd_git_hub_am', '应用补丁并保留提交', 'git am <patch>',
    '应用 format-patch 生成的补丁，同时还原原提交信息与作者。',
    C_STASH, ['git', '补丁'], [
      ['--abort', '放弃当前应用'],
      ['--continue', '解决冲突后继续']
    ]),

  // ---------- 标签与版本 ----------
  cmd('cmd_git_hub_tag', '列出标签', 'git tag',
    '按名称列出本地标签。',
    C_TAG, ['git', '标签'], [
      ['-l <pattern>', '按通配符筛选，如 -l "v1.*"'],
      ['-n', '附带显示标签说明']
    ]),
  cmd('cmd_git_hub_tag_annotated', '创建附注标签', 'git tag -a v1.0.0 -m "Release v1.0.0"',
    '创建带作者、日期与说明的附注标签，发布版本推荐使用；推送时需 git push origin v1.0.0。',
    C_TAG, ['git', '标签', '发布'], [
      ['-a <name>', '创建附注标签'],
      ['-m <msg>', '标签说明'],
      ['<commit>', '为指定提交打标签，默认为 HEAD']
    ]),
  cmd('cmd_git_hub_tag_lightweight', '创建轻量标签', 'git tag v1.0.0',
    '仅记录提交引用的轻量标签，适合临时标记。',
    C_TAG, ['git', '标签'], []),
  cmd('cmd_git_hub_tag_del', '删除本地标签', 'git tag -d <name>',
    '删除本地标签；远程标签需 git push origin --delete tag <name>。',
    C_TAG, ['git', '标签', '清理'], []),
  cmd('cmd_git_hub_describe', '查看最近标签', 'git describe --tags',
    '输出距当前提交最近的标签与提交数，常用于自动生成版本号。',
    C_TAG, ['git', '标签', '版本'], [
      ['--always', '无标签时退化为提交短哈希'],
      ['--dirty', '工作区有改动时追加 -dirty']
    ]),

  // ---------- 配置与凭证 ----------
  cmd('cmd_git_hub_config_list', '查看全部配置', 'git config --list',
    '列出当前生效的 Git 配置（系统 + 全局 + 仓库级）。',
    C_CONFIG, ['git', '配置'], [
      ['--global', '只看用户级配置（~/.gitconfig）'],
      ['--local', '只看当前仓库 .git/config'],
      ['--show-origin', '显示每项配置来自哪个文件']
    ]),
  cmd('cmd_git_hub_config_user', '设置用户名与邮箱', 'git config --global user.name "<name>"',
    '设置全局提交用户名；邮箱对应命令：git config --global user.email "<email>"。',
    C_CONFIG, ['git', '配置'], []),
  cmd('cmd_git_hub_config_email', '设置提交邮箱', 'git config --global user.email "<email>"',
    '设置全局提交邮箱，需与代码托管平台绑定的邮箱一致。',
    C_CONFIG, ['git', '配置'], []),
  cmd('cmd_git_hub_config_editor', '设置默认编辑器', 'git config --global core.editor "code --wait"',
    '让提交说明、rebase -i 等调用 VS Code 编辑（--wait 等待编辑完成）。',
    C_CONFIG, ['git', '配置'], []),
  cmd('cmd_git_hub_config_branch', '设置默认初始分支名', 'git config --global init.defaultBranch main',
    '让 git init 默认创建 main 分支。',
    C_CONFIG, ['git', '配置'], []),
  cmd('cmd_git_hub_config_credential', '启用 Windows 凭证管理', 'git config --global credential.helper manager',
    '使用 Windows 凭据管理器保存 HTTPS 用户名与令牌，免去每次输入。',
    C_CONFIG, ['git', '凭证', 'Windows'], []),
  cmd('cmd_git_hub_config_unset', '删除配置项', 'git config --global --unset <key>',
    '移除指定配置项，如 git config --global --unset http.proxy。',
    C_CONFIG, ['git', '配置'], []),
  cmd('cmd_git_hub_config_autocrlf', '关闭自动换行转换', 'git config --global core.autocrlf false',
    '跨平台团队配合 .gitattributes 显式管理换行时，可关闭自动 CRLF/LF 转换。',
    C_CONFIG, ['git', '配置', '换行'], []),

  // ---------- 排查与高级 ----------
  cmd('cmd_git_hub_clean_dry', '预览待清理文件', 'git clean -nd',
    '列出所有未被跟踪的文件与目录，不实际删除，清理前先确认。',
    C_DIAG, ['git', '清理', '排查'], P_CLEAN),
  cmd('cmd_git_hub_clean_fd', '清理未跟踪文件', 'git clean -fd',
    '删除未跟踪的文件与目录；不会碰已跟踪文件，建议先执行 git clean -nd 预览。',
    C_DIAG, ['git', '清理'], []),
  cmd('cmd_git_hub_grep', '在仓库中搜索文本', 'git grep "<pattern>"',
    '只在已跟踪文件中搜索，比全局 grep 更快且不会命中 node_modules。',
    C_DIAG, ['git', '搜索'], [
      ['-n', '显示行号'],
      ['-i', '忽略大小写'],
      ['<branch>', '在指定分支/提交中搜索']
    ]),
  cmd('cmd_git_hub_bisect_start', '二分定位引入问题的提交', 'git bisect start',
    '启动二分排查：先 git bisect bad 标记当前有问题，再 git bisect good <commit> 标记正常版本，Git 自动二分定位。\n结束后执行 git bisect reset 恢复。',
    C_DIAG, ['git', '排查', 'bisect'], [
      ['git bisect bad', '标记当前提交有问题'],
      ['git bisect good <commit>', '标记指定提交正常'],
      ['git bisect skip', '跳过无法判断的提交'],
      ['git bisect reset', '结束排查并恢复原分支']
    ]),
  cmd('cmd_git_hub_rev_parse', '获取当前提交完整哈希', 'git rev-parse HEAD',
    '输出 HEAD 指向的 40 位提交哈希；短哈希可用 git rev-parse --short HEAD。',
    C_DIAG, ['git', '查询'], []),
  cmd('cmd_git_hub_worktree', '新增工作树并行检出', 'git worktree add <path> <branch>',
    '在另一个目录额外检出指定分支，无需反复 stash / switch 即可同时处理多个分支。',
    C_DIAG, ['git', '工作树', '高级'], [
      ['-b <new-branch>', '同时创建新分支'],
      ['--detach', '以游离 HEAD 检出']
    ]),
  cmd('cmd_git_hub_submodule', '初始化并更新子模块', 'git submodule update --init --recursive',
    '克隆含子模块的项目后，拉取并检出所有层级子模块。',
    C_DIAG, ['git', '子模块'], [
      ['--remote', '更新到子模块远程分支最新提交']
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
