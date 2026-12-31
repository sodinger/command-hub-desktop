// 打包启动器：清理宿主注入的 Electron/Node 环境变量并配置国内镜像
const { spawn } = require('child_process');
const path = require('path');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.NODE_OPTIONS;
env.ELECTRON_MIRROR = env.ELECTRON_MIRROR || 'https://npmmirror.com/mirrors/electron/';
env.ELECTRON_BUILDER_BINARIES_MIRROR =
  env.ELECTRON_BUILDER_BINARIES_MIRROR || 'https://npmmirror.com/mirrors/electron-builder-binaries/';

const cli = path.join(__dirname, '..', 'node_modules', 'electron-builder', 'out', 'cli', 'cli.js');
const args = [cli, '--win', 'portable', ...process.argv.slice(2)];

const child = spawn(process.execPath, args, { stdio: 'inherit', env });
child.on('error', (err) => {
  console.error('启动打包工具失败：', err.message);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code == null ? 1 : code));
