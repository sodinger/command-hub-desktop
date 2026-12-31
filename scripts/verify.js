// 自动化自检：在真实 Electron 渲染进程中验证界面与核心交互
const { app, BrowserWindow, clipboard } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { registerIpc, loadInitialData } = require('../ipc');
const initialData = loadInitialData();
const initialCmdCount = initialData.commands.length;
const initialCatCount = initialData.categories.length + (initialData.categories.some((c) => c.id === 'cat_uncategorized') ? 0 : 1);
const initialFavoriteCount = initialData.commands.filter((c) => c.favorite).length + 1;

// 使用系统临时目录，避免自检残留污染项目目录
const tmpData = path.join(os.tmpdir(), 'command-hub-verify-' + process.pid);
try { fs.rmSync(tmpData, { recursive: true, force: true }); } catch (_) {}
app.setPath('userData', tmpData);

setTimeout(() => { console.log('FAIL 自检超时'); app.exit(1); }, 20000);

let win;
app.whenReady().then(async () => {
  registerIpc({ getWindow: () => win, getMaximized: () => false });
  win = new BrowserWindow({
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const errors = [];
  win.webContents.on('console-message', (_e, level, message) => {
    if (level >= 3) errors.push(message);
  });
  win.webContents.on('did-fail-load', (_e, _code, desc) => errors.push('LOAD FAIL: ' + desc));

  await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  await new Promise((r) => setTimeout(r, 400));

  // 交互前探测当前会话剪贴板是否可用（锁屏会话下系统剪贴板可能不可访问）
  clipboard.writeText('__clipboard_probe__');
  const clipboardAvailable = clipboard.readText() === '__clipboard_probe__';

  const result = await win.webContents.executeJavaScript(`(() => {
    const out = {};
    out.cards = document.querySelectorAll('.cmd-card').length;
    out.cats = document.querySelectorAll('.cat-row').length;
    out.title = document.querySelector('#view-title').textContent;
    out.theme = document.documentElement.dataset.theme;
    const footer = document.querySelector('#list-pane-footer');
    out.footerText = footer ? footer.textContent.replace(/\\s+/g, ' ').trim() : '';
    out.footerVersion = document.querySelector('#meta-version') ? document.querySelector('#meta-version').textContent : '';
    out.footerUrl = document.querySelector('#meta-repo-link') ? document.querySelector('#meta-repo-link').getAttribute('href') : '';
    out.footerEmail = document.querySelector('#meta-email-link') ? document.querySelector('#meta-email-link').textContent.trim() : '';
    out.footerEmailHref = document.querySelector('#meta-email-link') ? document.querySelector('#meta-email-link').getAttribute('href') : '';
    out.hasImportHelpBtn = !!document.querySelector('#btn-import-help');
    out.footerFixed = !!(footer && footer.getBoundingClientRect().bottom <= window.innerHeight + 1 && getComputedStyle(footer).flexShrink === '0');
    out.footerLines = footer ? footer.querySelectorAll('.meta-line').length : 0;

    // 录入命令
    document.querySelector('#btn-new-command').click();
    out.formOpen = !!document.querySelector('#f-name');
    document.querySelector('#f-name').value = '验证测试命令';
    document.querySelector('#f-command').value = 'echo verify-ok';
    document.querySelector('#f-desc').value = '自动化验证';
    document.querySelector('#f-tags').value = 'verify';
    document.querySelector('#f-tags').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    out.formTagAdded = !!document.querySelector('.tag-pill');
    document.querySelector('#btn-save-command').click();
    out.cardsAfterCreate = document.querySelectorAll('.cmd-card').length;
    out.detailTitle = document.querySelector('.view-title') ? document.querySelector('.view-title').textContent : '';

    // 收藏与置顶
    document.querySelector('#btn-detail-fav').click();
    out.favoriteViewCount = document.querySelector('#count-favorite').textContent;

    // 搜索
    const s = document.querySelector('#search-input');
    s.value = 'echo verify-ok';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    out.cardsAfterSearch = document.querySelectorAll('.cmd-card').length;

    // 一键复制（异步 IPC）
    document.querySelector('.cmd-card [data-card-act="copy"]').click();

    // 新建分类
    document.querySelector('#btn-new-category').click();
    document.querySelector('#modal-cat-name').value = '验证分类';
    document.querySelector('#modal-confirm').click();
    out.catsAfterCreate = document.querySelectorAll('.cat-row').length;
    out.viewAfterCreate = document.querySelector('#view-title').textContent;

    return out;
  })()`);

  let clip = '';
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 100));
    clip = clipboard.readText();
    if (clip && clip !== '__clipboard_probe__') break;
  }
  console.log('DEBUG favoriteCount=' + result.favoriteViewCount + ' clipboardAvailable=' + clipboardAvailable + ' clipboard=' + JSON.stringify(clip));

  // 参数选项验证：man 手册双列清单，录入时不插入命令，复制仍为原文
  const paramResult = await win.webContents.executeJavaScript(`(() => {
    const out = {};
    const s = document.querySelector('#search-input');
    s.value = '';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelectorAll('.nav-item')[0].click();
    const card = [...document.querySelectorAll('.cmd-card')]
      .find((c) => c.querySelector('.cmd-title').textContent === '验证测试命令');
    card.click();
    document.querySelector('#btn-edit-command').click();
    document.querySelector('#btn-add-param').click();
    const nameInput = document.querySelector('[data-param-field="name"]');
    nameInput.value = '-f, --follow';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    const descInput = document.querySelector('[data-param-field="desc"]');
    descInput.value = '跟随输出';
    descInput.dispatchEvent(new Event('input', { bubbles: true }));
    out.hasInsertButton = !!document.querySelector('.param-insert');
    out.commandBefore = document.querySelector('#f-command').value;
    document.querySelector('#btn-save-command').click();
    out.paramRows = document.querySelectorAll('.param-view-row').length;
    out.paramBadge = document.querySelectorAll('.cmd-card .param-badge').length;
    out.paramTitle = document.querySelector('.param-view-title')
      ? document.querySelector('.param-view-title').textContent : '';
    out.commandAfter = document.querySelector('.code-block pre').textContent;
    out.usageBefore = document.querySelector('.info-item strong').textContent;
    document.querySelector('#btn-detail-copy2').click();
    out.modalOpened = !document.querySelector('#modal-mask').classList.contains('hidden');
    return out;
  })()`);

  await new Promise((r) => setTimeout(r, 400));
  const clip2 = clipboard.readText();
  const usageAfter = await win.webContents.executeJavaScript(
    `document.querySelector('.info-item strong').textContent`
  );
  await new Promise((r) => setTimeout(r, 450)); // 等待 debounce 落盘
  const dataPath = path.join(tmpData, 'command-hub-data.json');
  const saved = fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath, 'utf8')) : null;
  const savedCmd = saved && saved.commands.find((c) => c.name === '验证测试命令');

  // 分类排序验证：同级上移/下移、边界禁用、未分类置底
  const catOrderResult = await win.webContents.executeJavaScript(`(() => {
    const out = {};
    const names = () => [...document.querySelectorAll('#category-tree .cat-row .cat-name')].map((e) => e.textContent);
    const rowOf = (name) => [...document.querySelectorAll('#category-tree .cat-row')]
      .find((r) => r.querySelector('.cat-name').textContent === name);
    out.before = names();
    out.firstUpDisabled = rowOf(out.before[0]).querySelector('[data-act="up"]').disabled;
    out.lastUserDownDisabled = rowOf('验证分类').querySelector('[data-act="down"]').disabled;
    rowOf('验证分类').querySelector('[data-act="up"]').click();
    out.afterUp = names();
    rowOf('验证分类').querySelector('[data-act="down"]').click();
    out.afterDown = names();
    out.uncatLast = names()[names().length - 1] === '未分类';
    return out;
  })()`);
  await new Promise((r) => setTimeout(r, 450)); // 等待排序落盘

  // 多行内容验证：编辑时换行 -> 详情页与列表卡片均保留换行
  const multilineResult = await win.webContents.executeJavaScript(`(() => {
    const out = {};
    document.querySelector('#btn-edit-command').click();
    document.querySelector('#f-command').value = 'echo line1\\necho line2';
    document.querySelector('#f-desc').value = '第一行说明\\n第二行说明';
    document.querySelector('#btn-save-command').click();
    const rects = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getClientRects().length;
    };
    const pre = document.querySelector('.code-block pre');
    const desc = document.querySelector('.view-desc');
    const card = document.querySelector('.cmd-card.selected');
    out.preText = pre.textContent;
    out.descText = desc.textContent;
    out.preWhiteSpace = getComputedStyle(pre).whiteSpace;
    out.descWhiteSpace = getComputedStyle(desc).whiteSpace;
    out.preLines = rects(pre);
    out.descLines = rects(desc);
    out.cardCodeWhiteSpace = getComputedStyle(card.querySelector('.cmd-code')).whiteSpace;
    out.cardDescWhiteSpace = getComputedStyle(card.querySelector('.cmd-desc')).whiteSpace;
    out.cardCodeLines = rects(card.querySelector('.cmd-code'));
    out.cardDescLines = rects(card.querySelector('.cmd-desc'));
    return out;
  })()`);

  // 背景色快捷切换验证：色块位置、背景变量变化、主题切换兼容、持久化
  const bgResult = await win.webContents.executeJavaScript(`(() => {
    const out = {};
    const swatches = [...document.querySelectorAll('.bg-swatch')];
    out.count = swatches.length;
    out.beforeTheme = document.querySelector('#bg-swatches').compareDocumentPosition(document.querySelector('#btn-theme')) & Node.DOCUMENT_POSITION_FOLLOWING ? true : false;
    out.defaultBg = getComputedStyle(document.body).getPropertyValue('--bg-app').trim();
    document.querySelector('.bg-swatch[data-bg="navy"]').click();
    out.navyBg = document.documentElement.dataset.bg;
    out.navyActive = document.querySelector('.bg-swatch[data-bg="navy"]').classList.contains('active');
    out.navyBgColor = getComputedStyle(document.body).getPropertyValue('--bg-app').trim();
    document.querySelector('#btn-theme').click();
    out.themeAfterToggle = document.documentElement.dataset.theme;
    out.bgKeptAfterTheme = document.documentElement.dataset.bg;
    out.navyLightBgColor = getComputedStyle(document.body).getPropertyValue('--bg-app').trim();
    document.querySelector('.bg-swatch[data-bg="default"]').click();
    out.restoredBg = document.documentElement.dataset.bg;
    return out;
  })()`);

  const helpResult = await win.webContents.executeJavaScript(`(() => {
    document.querySelector('#btn-import-help').click();
    const out = {
      title: document.querySelector('#modal-title').textContent,
      body: document.querySelector('#modal-body').textContent,
      wide: document.querySelector('#modal').classList.contains('wide'),
      cancelHidden: !document.querySelector('#modal-cancel'),
      sampleText: document.querySelector('.sample-json') ? document.querySelector('.sample-json').textContent : '',
      hasCopySample: !!document.querySelector('#btn-copy-sample')
    };
    let sampleValid = false;
    try {
      const parsed = JSON.parse(out.sampleText);
      sampleValid = Array.isArray(parsed.categories) && Array.isArray(parsed.commands)
        && parsed.categories.length > 0 && parsed.commands.length > 0;
    } catch (_) {}
    out.sampleValid = sampleValid;
    document.querySelector('#modal-confirm').click();
    out.closed = document.querySelector('#modal-mask').classList.contains('hidden');
    return out;
  })()`);
  await new Promise((r) => setTimeout(r, 450)); // 等待最后一次保存落盘
  const savedAfterBg = fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath, 'utf8')) : null;

  const checks = [
    ['初始命令数与发布数据一致', result.cards === initialCmdCount],
    ['初始分类数（含未分类）', result.cats === initialCatCount],
    ['初始视图标题', result.title === '全部命令'],
    ['录入表单可打开', result.formOpen === true],
    ['标签回车添加', result.formTagAdded === true],
    ['录入后命令数 +1', result.cardsAfterCreate === initialCmdCount + 1],
    ['详情显示新命令', result.detailTitle === '验证测试命令'],
    ['收藏计数更新', result.favoriteViewCount === String(initialFavoriteCount)],
    ['搜索过滤生效', result.cardsAfterSearch === 1],
    ['剪贴板复制正确', !clipboardAvailable || clip === 'echo verify-ok'],
    ['新建分类生效', result.catsAfterCreate === initialCatCount + 1 && result.viewAfterCreate === '验证分类'],
    ['参数编辑无插入按钮', paramResult.hasInsertButton === false],
    ['参数不改动命令内容', paramResult.commandBefore === 'echo verify-ok' && paramResult.commandAfter === 'echo verify-ok'],
    ['man 风格参数清单展示', paramResult.paramRows === 1 && paramResult.paramBadge >= 1 && paramResult.paramTitle === '参数：'],
    ['复制不弹窗且直接复制原文', paramResult.modalOpened === false && (!clipboardAvailable || clip2 === 'echo verify-ok') && usageAfter !== paramResult.usageBefore],
    ['参数持久化到数据文件', !!(savedCmd && savedCmd.params && savedCmd.params[0].name === '-f, --follow' && savedCmd.command === 'echo verify-ok')],
    ['分类排序边界禁用', catOrderResult.firstUpDisabled === true && catOrderResult.lastUserDownDisabled === true],
    ['分类上移生效', catOrderResult.before.indexOf('验证分类') > 0 && catOrderResult.afterUp.indexOf('验证分类') === catOrderResult.before.indexOf('验证分类') - 1],
    ['分类下移生效', catOrderResult.afterDown.join('|') === catOrderResult.before.join('|')],
    ['未分类始终置底', catOrderResult.uncatLast === true],
    ['详情命令保留换行', multilineResult.preText === 'echo line1\necho line2' && multilineResult.preWhiteSpace === 'pre-wrap' && multilineResult.preLines >= 2],
    ['详情用途说明保留换行', multilineResult.descText === '第一行说明\n第二行说明' && multilineResult.descWhiteSpace === 'pre-wrap' && multilineResult.descLines >= 2],
    ['列表命令与说明保留换行', multilineResult.cardCodeWhiteSpace === 'pre-line' && multilineResult.cardDescWhiteSpace === 'pre-line' && multilineResult.cardCodeLines >= 2 && multilineResult.cardDescLines >= 2],
    ['中间栏底部固定信息栏（两行）', result.footerFixed === true && result.footerLines === 2 && result.footerText.includes('Sodinger') && result.footerText.includes('2026-12-31') && result.footerVersion === 'v1.0.0' && result.footerUrl === 'https://github.com/sodinger/command-hub-desktop'],
    ['背景色快捷按钮位于主题按钮左侧', bgResult.count === 5 && bgResult.beforeTheme === true],
    ['切换背景色生效并高亮', bgResult.navyBg === 'navy' && bgResult.navyActive === true && bgResult.navyBgColor === '#0a1120'],
    ['主题切换保留背景预设', bgResult.themeAfterToggle === 'light' && bgResult.bgKeptAfterTheme === 'navy' && bgResult.navyLightBgColor === '#e9f0fa'],
    ['背景色设置持久化', bgResult.restoredBg === 'default' && !!(savedAfterBg && savedAfterBg.settings && savedAfterBg.settings.bg === 'default')],
    ['底部显示作者联系方式', result.footerEmail.includes('396732521@qq.com') && result.footerEmailHref === 'mailto:396732521@qq.com'],
    ['导入说明弹窗可打开并关闭', result.hasImportHelpBtn === true && helpResult.title === '导入说明' && helpResult.wide === true && helpResult.cancelHidden === true && helpResult.body.includes('合并规则') && helpResult.body.includes('Ctrl+I') && helpResult.closed === true],
    ['导入说明含可解析 JSON 示例与复制按钮', helpResult.sampleValid === true && helpResult.hasCopySample === true],
    ['无渲染控制台错误', errors.length === 0]
  ];

  let failed = 0;
  checks.forEach(([name, ok]) => {
    console.log((ok ? 'PASS ' : 'FAIL ') + name);
    if (!ok) failed++;
  });
  if (errors.length) console.log('Console errors:', errors);

  for (let i = 0; i < 6; i++) {
    try { fs.rmSync(tmpData, { recursive: true, force: true }); } catch (_) {}
    if (!fs.existsSync(tmpData)) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  app.exit(failed ? 1 : 0);
});
