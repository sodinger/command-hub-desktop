// 跨平台启动器：清理宿主环境可能注入的 Electron/Node 变量，避免 Electron 以纯 Node 模式运行
const { spawn } = require('child_process');
const path = require('path');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.NODE_OPTIONS;

let electronBin;
try {
  electronBin = require('electron');
} catch (err) {
  console.error('未找到 Electron，请先执行 npm install', err.message);
  process.exit(1);
}

const isVerify = process.argv.includes('--verify');
const args = [isVerify ? path.resolve(__dirname, 'verify.js') : path.resolve(__dirname, '..')];
if (process.argv.includes('--dev')) args.push('--dev');

const child = spawn(electronBin, args, { stdio: 'inherit', env });
child.on('error', (err) => {
  console.error('启动 Electron 失败：', err.message);
  process.exit(1);
});
child.on('exit', (code, signal) => {
  process.exit(code == null ? (signal ? 1 : 0) : code);
});
