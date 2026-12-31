const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { registerIpc, ensureDataFile } = require('./ipc');

// 固定数据目录：源码运行与打包后的 exe 共用同一份命令库，避免切换形态后数据"消失"
app.setPath('userData', path.join(app.getPath('appData'), 'command-hub-desktop'));

const isDev = process.argv.includes('--dev');

// 单实例锁：避免重复启动多个窗口
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;
let isMaximized = false;

registerIpc({
  getWindow: () => mainWindow,
  getMaximized: () => isMaximized
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 980,
    minHeight: 640,
    frame: false,
    show: false,
    backgroundColor: '#11141b',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('maximize', () => {
    isMaximized = true;
    mainWindow.webContents.send('window:maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    isMaximized = false;
    mainWindow.webContents.send('window:maximized', false);
  });
  mainWindow.on('closed', () => { mainWindow = null; });

  if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });
}

function buildMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        { label: '新建命令', accelerator: 'CmdOrCtrl+N', click: () => mainWindow && mainWindow.webContents.send('shortcut:new-command') },
        { label: '新建分类', accelerator: 'CmdOrCtrl+Shift+N', click: () => mainWindow && mainWindow.webContents.send('shortcut:new-category') },
        { type: 'separator' },
        { label: '导出数据', accelerator: 'CmdOrCtrl+E', click: () => mainWindow && mainWindow.webContents.send('shortcut:export') },
        { label: '导入数据', accelerator: 'CmdOrCtrl+I', click: () => mainWindow && mainWindow.webContents.send('shortcut:import') },
        { type: 'separator' },
        { role: 'quit', label: '退出' }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { label: '聚焦搜索', accelerator: 'CmdOrCtrl+K', click: () => mainWindow && mainWindow.webContents.send('shortcut:search') },
        { type: 'separator' },
        { role: 'reload', label: '重新加载' },
        { role: 'toggleDevTools', label: '开发者工具' }
      ]
    },
    {
      label: '窗口',
      submenu: [
        { role: 'minimize', label: '最小化' },
        { role: 'zoom', label: '最大化' },
        { type: 'separator' },
        { role: 'close', label: '关闭窗口' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// 开发模式：修改 renderer 自动刷新页面，修改主进程文件自动重启应用
function setupDevReload() {
  if (!isDev) return;
  let reloadTimer = null;
  let restartTimer = null;

  const watch = (target, onChange) => {
    try { fs.watch(target, { recursive: true }, onChange); } catch (_) {}
  };

  watch(path.join(__dirname, 'renderer'), () => {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.reload();
        console.log('[dev] 界面已自动刷新');
      }
    }, 200);
  });

  ['main.js', 'ipc.js', 'seed.js', 'preload.js'].forEach((file) => {
    watch(path.join(__dirname, file), () => {
      clearTimeout(restartTimer);
      restartTimer = setTimeout(() => {
        console.log('[dev] 主进程代码变更，自动重启');
        app.relaunch();
        app.exit(0);
      }, 300);
    });
  });
}

app.whenReady().then(() => {
  ensureDataFile();
  buildMenu();
  createWindow();
  setupDevReload();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
