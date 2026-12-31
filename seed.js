// 首次启动时的示例命令库
function buildSeedData() {
  const now = new Date().toISOString();
  const cat = (id, name, parentId, order, color) => ({ id, name, parentId, order, color });
  const cmd = (id, name, command, description, categoryId, tags, extras = {}) => ({
    id,
    name,
    command,
    description,
    categoryId,
    tags,
    pinned: !!extras.pinned,
    favorite: !!extras.favorite,
    params: extras.params || [],
    useCount: extras.useCount || 0,
    lastUsedAt: extras.lastUsedAt || null,
    createdAt: now,
    updatedAt: now
  });

  return {
    version: 1,
    settings: { theme: 'dark', bg: 'default' },
    categories: [
      cat('cat_git', 'Git 版本控制', null, 0, '#60a5fa'),
      cat('cat_linux', 'Linux / Shell', null, 1, '#34d399'),
      cat('cat_docker', 'Docker 容器', null, 2, '#38bdf8'),
      cat('cat_db', '数据库', null, 3, '#fbbf24'),
      cat('cat_dev', '开发构建', null, 4, '#c084fc'),
      cat('cat_net', '网络诊断', null, 5, '#fb7185')
    ],
    commands: [
      cmd('cmd_1', '拉取并变基', 'git pull --rebase origin main', '同步远端主干，使用 rebase 保持提交历史线性', 'cat_git', ['git', '同步'], { pinned: true, favorite: true, useCount: 12 }),
      cmd('cmd_2', '撤销最近一次提交（保留工作区）', 'git reset --soft HEAD~1', '回退 commit 但保留所有修改在暂存区', 'cat_git', ['git', '回滚'], { favorite: true, useCount: 5 }),
      cmd('cmd_3', '查看可视化提交图', 'git log --graph --oneline --decorate --all', '以精简单行+分支图形式查看全部提交历史', 'cat_git', ['git', '日志'], { useCount: 3 }),
      cmd('cmd_4', '清理已合并分支', 'git branch --merged | grep -v "\\*" | xargs -r git branch -d', '批量删除已合并到当前分支的本地分支', 'cat_git', ['git', '清理'], {}),
      cmd('cmd_5', '查找占用端口的进程', 'lsof -i :8080', '列出占用指定端口的进程信息', 'cat_linux', ['端口', '排查'], {
        pinned: true, useCount: 8,
        params: [
          { name: '-i', desc: '指定要查询的端口号，如 :8080' },
          { name: '-P', desc: '不将端口号解析为服务名称' },
          { name: '-n', desc: '不将 IP 地址解析为主机名' }
        ]
      }),
      cmd('cmd_6', '递归搜索文件内容', 'grep -rn "TODO" ./src --include="*.java"', '在指定目录递归搜索匹配文本', 'cat_linux', ['搜索', 'grep'], {}),
      cmd('cmd_7', '实时查看日志尾部', 'tail -f /var/log/syslog', '持续跟踪日志文件新增内容', 'cat_linux', ['日志'], {}),
      cmd('cmd_8', '查看容器实时日志', 'docker logs -f --tail 100 <container>', '跟随查看容器最后 100 行日志', 'cat_docker', ['docker', '日志'], {
        favorite: true, useCount: 6,
        params: [
          { name: '-f, --follow', desc: '跟随输出日志' },
          { name: '--tail', desc: '仅显示最后 N 行日志，如 100' },
          { name: '--since', desc: '显示指定时间之后的日志' }
        ]
      }),
      cmd('cmd_9', '清理悬空镜像与构建缓存', 'docker system prune -af --volumes', '释放 Docker 占用的磁盘空间（谨慎使用）', 'cat_docker', ['docker', '清理'], {}),
      cmd('cmd_10', '导出 PostgreSQL 表结构', 'pg_dump -h localhost -U postgres -s -d mydb > schema.sql', '仅导出数据库 schema，不含数据', 'cat_db', ['postgresql', '备份'], {}),
      cmd('cmd_11', '查看数据库连接数', 'SELECT datname, count(*) FROM pg_stat_activity GROUP BY datname;', '统计各数据库的当前连接数', 'cat_db', ['postgresql', '监控'], {}),
      cmd('cmd_12', 'Maven 跳过测试打包', 'mvn clean package -DskipTests', '快速构建可执行包', 'cat_dev', ['maven', '构建'], { pinned: true, useCount: 9 }),
      cmd('cmd_13', '查看 jar 内指定类的字节码', 'javap -c -p -cp target/app.jar com.example.Main', '反编译查看 class 方法字节码', 'cat_dev', ['java', '调试'], {}),
      cmd('cmd_14', '测试端口连通性', 'curl -v telnet://127.0.0.1:8686', '快速判断目标主机端口是否可连接', 'cat_net', ['curl', '端口'], {}),
      cmd('cmd_15', '追踪路由跳数', 'tracert 8.8.8.8', 'Windows 下追踪网络路由路径', 'cat_net', ['网络', 'windows'], {})
    ]
  };
}

module.exports = { buildSeedData };
