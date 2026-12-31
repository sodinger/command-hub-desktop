const { app, ipcMain, clipboard, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { buildSeedData } = require('./seed');
const pkg = require('./package.json');

function getDataFile() {
  return path.join(app.getPath('userData'), 'command-hub-data.json');
}

function ensureDataFile() {
  const dir = app.getPath('userData');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const file = getDataFile();
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(buildSeedData(), null, 2), 'utf8');
  }
  return file;
}

function readData() {
  const file = ensureDataFile();
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!parsed || !Array.isArray(parsed.categories) || !Array.isArray(parsed.commands)) {
      throw new Error('数据结构不完整');
    }
    parsed.settings = parsed.settings || { theme: 'dark' };
    return parsed;
  } catch (err) {
    try { fs.copyFileSync(file, file + '.broken-' + Date.now()); } catch (_) {}
    const seed = buildSeedData();
    fs.writeFileSync(file, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

function writeData(data) {
  const file = ensureDataFile();
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
  return { ok: true, path: file };
}

function registerIpc({ getWindow, getMaximized }) {
  ipcMain.handle('data:load', () => readData());
  ipcMain.handle('data:save', (_event, data) => writeData(data));

  ipcMain.handle('clipboard:copy', (_event, text) => {
    clipboard.writeText(String(text || ''));
    return { ok: true };
  });

  ipcMain.handle('window:control', (_event, action) => {
    const win = getWindow();
    if (!win) return { ok: false };
    if (action === 'minimize') win.minimize();
    else if (action === 'maximize') getMaximized() ? win.unmaximize() : win.maximize();
    else if (action === 'close') win.close();
    return { ok: true };
  });

  ipcMain.handle('dialog:export', async (_event, content) => {
    const { canceled, filePath } = await dialog.showSaveDialog(getWindow(), {
      title: '导出命令库',
      defaultPath: 'command-hub-backup-' + new Date().toISOString().slice(0, 10) + '.json',
      filters: [{ name: 'JSON 文件', extensions: ['json'] }]
    });
    if (canceled || !filePath) return { ok: false, canceled: true };
    try {
      fs.writeFileSync(filePath, content, 'utf8');
      return { ok: true, filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('dialog:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(getWindow(), {
      title: '导入命令库',
      properties: ['openFile'],
      filters: [{ name: 'JSON 文件', extensions: ['json'] }]
    });
    if (canceled || !filePaths || !filePaths.length) return { ok: false, canceled: true };
    try {
      const data = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'));
      if (!data || !Array.isArray(data.categories) || !Array.isArray(data.commands)) {
        return { ok: false, error: '文件格式不正确：缺少 categories 或 commands 字段' };
      }
      return { ok: true, data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('shell:open-path', async (_event, targetPath) => shell.openPath(targetPath));
  ipcMain.handle('shell:open-url', async (_event, url) => {
    if (typeof url !== 'string') return false;
    const allowed = /^https:\/\/github\.com\/sodinger\//.test(url)
      || url.toLowerCase() === 'mailto:396732521@qq.com';
    if (!allowed) return false;
    await shell.openExternal(url);
    return true;
  });
  ipcMain.handle('app:info', () => ({ version: pkg.version, dataPath: getDataFile() }));
}

module.exports = { registerIpc, ensureDataFile, readData, writeData };
