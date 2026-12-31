/*
 * 功能改动导航（改功能时按此处定位）：
 *   命令字段与录入表单  -> renderDetail() / collectDraft() / saveDraft()（含 man 手册风格参数选项）
 *   列表卡片展示        -> renderList()
 *   分类树与分类操作    -> renderSidebar() / moveCategory() / promptNewCategory() / promptRenameCategory() / promptDeleteCategory()
 *   搜索、标签与排序    -> getVisibleCommands()
 *   主题与背景色预设    -> style.css 顶部变量 / BG_PRESETS / applyBgPreset() / bindEvents()
 *   中间栏底部信息栏    -> index.html #list-pane-footer / init() / bindEvents() / showImportHelp()
 *   快捷键与菜单        -> main.js buildMenu() / 本文件 bindEvents()
 *   默认示例数据        -> seed.js
 *   数据读写与 IPC      -> ipc.js
 * 开发模式 npm run dev：改 renderer/* 自动刷新，改主进程文件自动重启
 */
(() => {
  'use strict';

  const UNCAT_ID = 'cat_uncategorized';
  const PALETTE = ['#5b8cff', '#34d399', '#38bdf8', '#fbbf24', '#c084fc', '#fb7185', '#a3e635', '#f472b6'];
  const BG_PRESETS = { default: '默认背景', navy: '深海蓝', forest: '松墨绿', plum: '暮夜紫', sand: '暖沙米' };

  const ICON = {
    copy: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>',
    star: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
    starFill: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
    pin: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-2l-2-2V7l2-2V3H5v2l2 2v6l-2 2v2z"></path></svg>',
    edit: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>',
    trash: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path></svg>',
    plus: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>',
    arrowUp: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="5"></line><polyline points="6 11 12 5 18 11"></polyline></svg>',
    arrowDown: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="4" x2="12" y2="19"></line><polyline points="6 13 12 19 18 13"></polyline></svg>',
    folder: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>',
    terminal: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg>'
  };

  const state = {
    data: null,
    view: 'all',
    search: '',
    activeTag: '',
    sortBy: 'default',
    selectedId: null,
    mode: null,        // null | 'view' | 'create' | 'edit'
    draft: null,
    formTags: [],
    formParams: [],
    collapsed: new Set(),
    saveTimer: null
  };

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const uid = (prefix) => prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const nowIso = () => new Date().toISOString();
  const validParams = (cmd) => ((cmd && cmd.params) || []).filter((p) => p && String(p.name || '').trim());

  function applyBgPreset(bg) {
    const key = BG_PRESETS[bg] ? bg : 'default';
    document.documentElement.dataset.bg = key;
    document.querySelectorAll('.bg-swatch').forEach((el) => {
      el.classList.toggle('active', el.dataset.bg === key);
    });
  }

  function formatTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function toast(message, type = 'success') {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = message;
    $('#toast-container').appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(16px)';
      el.style.transition = 'all 0.18s';
      setTimeout(() => el.remove(), 200);
    }, 2200);
  }

  function scheduleSave() {
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(async () => {
      const res = await window.desktop.saveData(state.data);
      if (res && res.ok && state.data.settings.dataPath !== res.path) {
        state.data.settings.dataPath = res.path;
        renderFooter();
      }
    }, 150);
  }

  // ============ 数据辅助 ============

  function ensureUncategorized() {
    let cat = state.data.categories.find((c) => c.id === UNCAT_ID);
    if (!cat) {
      cat = { id: UNCAT_ID, name: '未分类', parentId: null, order: 999, color: '#6d7a90', system: true };
      state.data.categories.push(cat);
    }
    return cat;
  }

  const getCategory = (id) => state.data.categories.find((c) => c.id === id) || null;
  const getCommand = (id) => state.data.commands.find((c) => c.id === id) || null;

  function getDescendantIds(id) {
    const result = [id];
    const walk = (parentId) => {
      state.data.categories.forEach((c) => {
        if (c.parentId === parentId && !result.includes(c.id)) {
          result.push(c.id);
          walk(c.id);
        }
      });
    };
    walk(id);
    return result;
  }

  function categoryCount(id, includeChildren = true) {
    const ids = includeChildren ? getDescendantIds(id) : [id];
    return state.data.commands.filter((c) => ids.includes(c.categoryId)).length;
  }

  function getViewCategoryId() {
    return state.view.startsWith('cat:') ? state.view.slice(4) : null;
  }

  function getViewTitle() {
    if (state.view === 'all') return '全部命令';
    if (state.view === 'favorite') return '我的收藏';
    if (state.view === 'pinned') return '置顶命令';
    const cat = getCategory(getViewCategoryId());
    return cat ? cat.name : '全部命令';
  }

  function getVisibleCommands() {
    const catId = getViewCategoryId();
    const tokens = state.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = state.data.commands.filter((cmd) => {
      if (state.view === 'favorite' && !cmd.favorite) return false;
      if (state.view === 'pinned' && !cmd.pinned) return false;
      if (catId && !getDescendantIds(catId).includes(cmd.categoryId)) return false;
      if (state.activeTag && !(cmd.tags || []).includes(state.activeTag)) return false;
      if (tokens.length) {
        const cat = getCategory(cmd.categoryId);
        const hay = [
          cmd.name, cmd.command, cmd.description,
          (cmd.tags || []).join(' '),
          validParams(cmd).map((p) => `${p.name} ${p.desc || ''}`).join(' '),
          cat ? cat.name : ''
        ].join(' ').toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    const sort = state.sortBy;
    list.sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      if (sort === 'used') return (b.useCount || 0) - (a.useCount || 0);
      if (sort === 'updated') return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      if (sort === 'name') return a.name.localeCompare(b.name, 'zh-CN');
      const catOrderA = (getCategory(a.categoryId) || {}).order ?? 999;
      const catOrderB = (getCategory(b.categoryId) || {}).order ?? 999;
      if (catOrderA !== catOrderB) return catOrderA - catOrderB;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
    return list;
  }

  // ============ 渲染 ============

  function renderAll() {
    renderSidebar();
    renderHeader();
    renderFilters();
    renderList();
    renderDetail();
    renderFooter();
  }

  function renderFooter() {
    $('#count-all').textContent = state.data.commands.length;
    $('#count-favorite').textContent = state.data.commands.filter((c) => c.favorite).length;
    $('#count-pinned').textContent = state.data.commands.filter((c) => c.pinned).length;
    const catTotal = state.data.categories.filter((c) => c.id !== UNCAT_ID).length;
    $('#stat-summary').textContent = `共 ${state.data.commands.length} 条命令 · ${catTotal} 个分类`;
    const path = state.data.settings.dataPath || '';
    const pathEl = $('#stat-path');
    pathEl.textContent = path ? '数据文件：' + path.split(/[\\/]/).pop() : '本地自动保存';
    pathEl.title = path || '';
  }

  function renderSidebar() {
    document.querySelectorAll('.nav-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.view === state.view);
    });

    const sortCats = (a, b) => {
      if (a.id === UNCAT_ID) return 1;
      if (b.id === UNCAT_ID) return -1;
      return (a.order ?? 0) - (b.order ?? 0);
    };
    const roots = state.data.categories
      .filter((c) => !c.parentId || !getCategory(c.parentId))
      .sort(sortCats);
    const orderedRoots = roots.filter((c) => c.id !== UNCAT_ID);

    const rows = [];
    const walk = (cat, depth, pos, total) => {
      const children = state.data.categories
        .filter((c) => c.parentId === cat.id)
        .sort(sortCats);
      const hasChildren = children.length > 0;
      const collapsed = state.collapsed.has(cat.id);
      const active = state.view === 'cat:' + cat.id;
      const count = categoryCount(cat.id);
      const isSystem = cat.id === UNCAT_ID;
      const canUp = !isSystem && pos > 0;
      const canDown = !isSystem && pos < total - 1;

      rows.push(`
        <div class="cat-row ${active ? 'active' : ''}" data-cat-id="${esc(cat.id)}" style="padding-left:${8 + depth * 15}px">
          <span class="cat-toggle ${hasChildren ? '' : 'leaf'}" data-act="toggle" title="${collapsed ? '展开' : '折叠'}">${collapsed ? '▸' : '▾'}</span>
          <span class="cat-dot" style="background:${esc(cat.color || '#5b8cff')}"></span>
          <span class="cat-name" title="${esc(cat.name)}">${esc(cat.name)}</span>
          <span class="cat-count">${count}</span>
          <span class="cat-actions">
            ${isSystem ? '' : `<button class="cat-act sort-act" data-act="up" title="上移分类" ${canUp ? '' : 'disabled'}>${ICON.arrowUp}</button>
            <button class="cat-act sort-act" data-act="down" title="下移分类" ${canDown ? '' : 'disabled'}>${ICON.arrowDown}</button>
            <button class="cat-act" data-act="sub" title="新建子分类">${ICON.plus}</button>
            <button class="cat-act" data-act="rename" title="重命名分类">${ICON.edit}</button>
            <button class="cat-act danger" data-act="delete" title="删除分类">${ICON.trash}</button>`}
          </span>
        </div>`);
      if (hasChildren && !collapsed) children.forEach((c, i) => walk(c, depth + 1, i, children.length));
    };
    orderedRoots.forEach((c, i) => walk(c, 0, i, orderedRoots.length));
    const systemCat = roots.find((c) => c.id === UNCAT_ID);
    if (systemCat) walk(systemCat, 0, 0, 1);
    $('#category-tree').innerHTML = rows.join('');
  }

  function renderHeader() {
    $('#view-title').textContent = getViewTitle();
  }

  function renderFilters() {
    // 标签统计基于当前视图（不含标签筛选本身），方便切换标签
    const base = state.data.commands.filter((cmd) => {
      if (state.view === 'favorite' && !cmd.favorite) return false;
      if (state.view === 'pinned' && !cmd.pinned) return false;
      const catId = getViewCategoryId();
      if (catId && !getDescendantIds(catId).includes(cmd.categoryId)) return false;
      return true;
    });
    const freq = new Map();
    base.forEach((cmd) => (cmd.tags || []).forEach((t) => freq.set(t, (freq.get(t) || 0) + 1)));
    const tags = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map((x) => x[0]);

    const bar = $('#filter-bar');
    if (!tags.length) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    $('#tag-filters').innerHTML = tags.map((t) =>
      `<button class="tag-chip ${state.activeTag === t ? 'active' : ''}" data-tag="${esc(t)}">${esc(t)}</button>`
    ).join('');
  }

  function renderList() {
    const list = getVisibleCommands();
    $('#result-count').textContent = list.length + ' 条';

    if (!list.length) {
      $('#command-list').innerHTML = `
        <div class="empty-state">
          ${ICON.terminal}
          <h3>${state.search || state.activeTag ? '没有匹配的命令' : '这里还没有命令'}</h3>
          <p>${state.search || state.activeTag ? '试试更换关键词，或清空标签筛选' : '点击右上角「录入命令」，添加第一条常用命令'}</p>
        </div>`;
      return;
    }

    $('#command-list').innerHTML = list.map((cmd) => {
      const cat = getCategory(cmd.categoryId);
      const tags = (cmd.tags || []).map((t) => `<span class="mini-tag">#${esc(t)}</span>`).join('');
      const paramCount = validParams(cmd).length;
      return `
      <div class="cmd-card ${state.selectedId === cmd.id && state.mode !== 'create' ? 'selected' : ''}" data-id="${esc(cmd.id)}">
        <div class="cmd-top">
          ${cmd.pinned ? `<span class="pin-badge" title="已置顶">${ICON.pin}</span>` : ''}
          <span class="cmd-title" title="${esc(cmd.name)}">${esc(cmd.name)}</span>
          ${paramCount ? `<span class="cmd-cat-badge param-badge" title="${paramCount} 个可填参数">参数 ${paramCount}</span>` : ''}
          ${cat ? `<span class="cmd-cat-badge"><i class="badge-dot" style="background:${esc(cat.color || '#5b8cff')}"></i>${esc(cat.name)}</span>` : ''}
        </div>
        <div class="cmd-code" title="${esc(cmd.command)}">${esc(cmd.command)}</div>
        ${cmd.description ? `<div class="cmd-desc" title="${esc(cmd.description)}">${esc(cmd.description)}</div>` : ''}
        <div class="cmd-bottom">
          <div class="cmd-tags">${tags}</div>
          <span class="cmd-usage">使用 ${cmd.useCount || 0} 次</span>
          <div class="cmd-actions">
            <button class="card-act ${cmd.favorite ? 'on-star' : ''}" data-card-act="favorite" title="${cmd.favorite ? '取消收藏' : '收藏'}">${cmd.favorite ? ICON.starFill : ICON.star}</button>
            <button class="card-act ${cmd.pinned ? 'on-pin' : ''}" data-card-act="pin" title="${cmd.pinned ? '取消置顶' : '置顶'}">${ICON.pin}</button>
            <button class="card-act copy" data-card-act="copy" title="一键复制（也可双击卡片）">${ICON.copy}</button>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  function categoryOptionsHTML(selectedId) {
    const roots = state.data.categories
      .filter((c) => !c.parentId || !getCategory(c.parentId))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const opts = [];
    const walk = (cat, depth) => {
      const prefix = depth ? '　'.repeat(depth) + '└ ' : '';
      opts.push(`<option value="${esc(cat.id)}" ${cat.id === selectedId ? 'selected' : ''}>${prefix}${esc(cat.name)}</option>`);
      state.data.categories.filter((c) => c.parentId === cat.id)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .forEach((c) => walk(c, depth + 1));
    };
    roots.forEach((c) => walk(c, 0));
    return opts.join('');
  }

  function renderDetail() {
    const pane = $('#detail-pane');

    if (state.mode === 'create' || state.mode === 'edit') {
      const d = state.draft;
      const isEdit = state.mode === 'edit';
      pane.innerHTML = `
        <div class="detail-header">
          <h2>${isEdit ? '编辑命令' : '录入新命令'}</h2>
          <button class="icon-btn" id="btn-cancel-edit" title="取消 (Esc)">✕</button>
        </div>
        <div class="detail-body">
          <div class="field">
            <label class="field-label" for="f-name">命令名称<span class="req">*</span></label>
            <input class="input" id="f-name" value="${esc(d.name)}" placeholder="例如：拉取并变基" />
          </div>
          <div class="field">
            <label class="field-label" for="f-cat">所属分类</label>
            <select class="select" id="f-cat">${categoryOptionsHTML(d.categoryId)}</select>
          </div>
          <div class="field">
            <label class="field-label" for="f-command">命令内容<span class="req">*</span><span class="field-hint">支持多行脚本</span></label>
            <textarea class="textarea" id="f-command" placeholder="输入可复制执行的命令…">${esc(d.command)}</textarea>
          </div>
          <div class="field">
            <div class="field-label">参数选项<span class="field-hint">仅作选项说明，不改动命令</span></div>
            <div class="param-list" id="param-list">
              ${state.formParams.map((p, i) => `
                <div class="param-row">
                  <input class="input param-name" data-param-field="name" data-param-index="${i}" value="${esc(p.name)}" placeholder="-h, --help" maxlength="60" />
                  <input class="input param-desc" data-param-field="desc" data-param-index="${i}" value="${esc(p.desc)}" placeholder="说明该参数的作用" />
                  <button class="param-remove" data-param-remove="${i}" title="删除该参数">✕</button>
                </div>`).join('')}
              <button class="param-add" id="btn-add-param">${ICON.plus} 添加参数</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="f-desc">用途说明</label>
            <textarea class="textarea desc-area" id="f-desc" placeholder="简要说明这条命令的作用与使用场景">${esc(d.description)}</textarea>
          </div>
          <div class="field">
            <label class="field-label" for="f-tags">标签<span class="field-hint">输入后回车添加</span></label>
            <div class="tag-editor" id="tag-editor">
              ${state.formTags.map((t, i) => `<span class="tag-pill">${esc(t)}<button data-remove-tag="${i}" title="移除">×</button></span>`).join('')}
              <input id="f-tags" placeholder="如 git、部署…" autocomplete="off" />
            </div>
          </div>
          <div class="toggle-row">
            <div class="toggle-card ${d.pinned ? 'active' : ''}" id="toggle-pin">
              <input type="checkbox" id="f-pinned" ${d.pinned ? 'checked' : ''} />${ICON.pin}<span>置顶显示</span>
            </div>
            <div class="toggle-card ${d.favorite ? 'active' : ''}" id="toggle-star">
              <input type="checkbox" id="f-favorite" ${d.favorite ? 'checked' : ''} />${ICON.star}<span>加入收藏</span>
            </div>
          </div>
        </div>
        <div class="detail-footer">
          <button class="secondary-btn" id="btn-cancel-edit2">取消</button>
          <button class="primary-btn" id="btn-save-command">${isEdit ? '保存修改' : '确认录入'}</button>
        </div>`;
      return;
    }

    const cmd = state.selectedId ? getCommand(state.selectedId) : null;
    if (!cmd) {
      pane.innerHTML = `
        <div class="detail-placeholder">
          ${ICON.terminal}
          <p>选择左侧任意命令查看详情<br/>或点击「录入命令」新增一条</p>
        </div>`;
      return;
    }

    const cat = getCategory(cmd.categoryId);
    const tags = (cmd.tags || []).map((t) => `<span class="mini-tag">#${esc(t)}</span>`).join('');
    const params = validParams(cmd);
    pane.innerHTML = `
      <div class="detail-header">
        <h2>命令详情</h2>
        <div style="display:flex;gap:2px">
          <button class="icon-btn" id="btn-edit-command" title="编辑命令">${ICON.edit}</button>
          <button class="icon-btn" id="btn-delete-command" title="删除命令" style="color:var(--danger)">${ICON.trash}</button>
        </div>
      </div>
      <div class="detail-body">
        <div class="view-title">${esc(cmd.name)}</div>
        <div class="view-meta">
          ${cat ? `<span class="cmd-cat-badge"><i class="badge-dot" style="background:${esc(cat.color || '#5b8cff')}"></i>${esc(cat.name)}</span>` : ''}
          ${cmd.pinned ? `<span class="cmd-cat-badge" style="color:var(--accent)">已置顶</span>` : ''}
          ${cmd.favorite ? `<span class="cmd-cat-badge" style="color:var(--star)">已收藏</span>` : ''}
          ${tags}
        </div>
        <div class="code-block">
          <div class="code-block-head">
            <span>COMMAND</span>
            <button class="code-copy" id="btn-detail-copy">${ICON.copy} 复制</button>
          </div>
          <pre>${esc(cmd.command)}</pre>
        </div>
        ${params.length ? `
          <div class="param-view">
            <div class="param-view-title">参数：</div>
            <div class="param-view-list">
              ${params.map((p) => `
                <div class="param-view-row">
                  <code>${esc(p.name)}</code>
                  <span>${esc(p.desc || '')}</span>
                </div>`).join('')}
            </div>
          </div>` : ''}
        ${cmd.description ? `<div class="view-desc">${esc(cmd.description)}</div>` : ''}
        <div class="info-grid">
          <div class="info-item"><span>使用次数</span><strong>${cmd.useCount || 0} 次</strong></div>
          <div class="info-item"><span>最近使用</span><strong>${formatTime(cmd.lastUsedAt)}</strong></div>
          <div class="info-item"><span>创建时间</span><strong>${formatTime(cmd.createdAt)}</strong></div>
          <div class="info-item"><span>更新时间</span><strong>${formatTime(cmd.updatedAt)}</strong></div>
        </div>
      </div>
      <div class="detail-footer">
        <button class="secondary-btn" id="btn-detail-fav">${cmd.favorite ? '取消收藏' : '加入收藏'}</button>
        <button class="primary-btn" id="btn-detail-copy2">${ICON.copy} 一键复制</button>
      </div>`;
  }

  // ============ 业务操作 ============

  function startCreate() {
    const catId = getViewCategoryId() || (state.data.categories[0] && state.data.categories[0].id) || UNCAT_ID;
    state.mode = 'create';
    state.draft = {
      name: '', command: '', description: '', params: [],
      categoryId: catId, pinned: false, favorite: state.view === 'favorite'
    };
    state.formTags = [];
    state.formParams = [];
    renderList();
    renderDetail();
    $('#f-name').focus();
  }

  function startEdit(id) {
    const cmd = getCommand(id);
    if (!cmd) return;
    state.mode = 'edit';
    state.selectedId = id;
    state.draft = JSON.parse(JSON.stringify(cmd));
    state.formTags = [...(cmd.tags || [])];
    state.formParams = validParams(cmd).map((p) => ({ name: p.name, desc: p.desc || '' }));
    renderList();
    renderDetail();
    $('#f-name').focus();
  }

  function cancelEdit() {
    state.mode = state.selectedId ? 'view' : null;
    state.draft = null;
    state.formTags = [];
    state.formParams = [];
    renderList();
    renderDetail();
  }

  function syncDraftFromForm() {
    if (!state.draft || !$('#f-name')) return;
    state.draft.name = $('#f-name').value;
    state.draft.categoryId = $('#f-cat').value;
    state.draft.command = $('#f-command').value;
    state.draft.description = $('#f-desc').value;
    state.draft.pinned = $('#f-pinned').checked;
    state.draft.favorite = $('#f-favorite').checked;
  }

  function collectDraft() {
    const seen = new Set();
    const params = [];
    state.formParams.forEach((p) => {
      const name = String(p.name || '').trim();
      if (!name || seen.has(name)) return;
      seen.add(name);
      params.push({ name, desc: String(p.desc || '').trim() });
    });
    return {
      name: $('#f-name').value.trim(),
      categoryId: $('#f-cat').value,
      command: $('#f-command').value.trim(),
      description: $('#f-desc').value.trim(),
      tags: [...state.formTags],
      params,
      pinned: $('#f-pinned').checked,
      favorite: $('#f-favorite').checked
    };
  }

  function saveDraft() {
    const draft = collectDraft();
    if (!draft.name) { toast('请填写命令名称', 'error'); $('#f-name').focus(); return; }
    if (!draft.command) { toast('请填写命令内容', 'error'); $('#f-command').focus(); return; }
    const t = nowIso();

    if (state.mode === 'create') {
      const cmd = {
        id: uid('cmd'), ...draft,
        useCount: 0, lastUsedAt: null, createdAt: t, updatedAt: t
      };
      state.data.commands.unshift(cmd);
      state.selectedId = cmd.id;
      state.mode = 'view';
      toast('命令已录入');
    } else {
      const cmd = getCommand(state.selectedId);
      if (!cmd) return;
      Object.assign(cmd, draft, { updatedAt: t });
      state.mode = 'view';
      toast('修改已保存');
    }
    scheduleSave();
    renderAll();
  }

  function deleteCommand(id) {
    const cmd = getCommand(id);
    if (!cmd) return;
    showModal({
      title: '删除命令',
      body: `确定要删除「<strong>${esc(cmd.name)}</strong>」吗？此操作不可撤销。`,
      confirmText: '确认删除',
      danger: true,
      onConfirm: () => {
        state.data.commands = state.data.commands.filter((c) => c.id !== id);
        if (state.selectedId === id) { state.selectedId = null; state.mode = null; }
        scheduleSave();
        renderAll();
        toast('命令已删除');
      }
    });
  }

  async function copyCommand(id) {
    const cmd = getCommand(id);
    if (!cmd) return;
    await window.desktop.copyText(cmd.command);
    cmd.useCount = (cmd.useCount || 0) + 1;
    cmd.lastUsedAt = nowIso();
    scheduleSave();
    renderList();
    if (state.selectedId === id && state.mode === 'view') renderDetail();
    toast('已复制：' + cmd.name);
  }

  function toggleFlag(id, flag) {
    const cmd = getCommand(id);
    if (!cmd) return;
    cmd[flag] = !cmd[flag];
    cmd.updatedAt = nowIso();
    scheduleSave();
    renderAll();
  }

  // 同级分类上移/下移：重排后把同级 order 规整为连续整数，系统「未分类」不参与且始终置底
  function moveCategory(id, delta) {
    const cat = getCategory(id);
    if (!cat || cat.id === UNCAT_ID) return;
    const parentId = cat.parentId || null;
    const siblings = state.data.categories
      .filter((c) => (c.parentId || null) === parentId && c.id !== UNCAT_ID)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const idx = siblings.findIndex((c) => c.id === id);
    const next = idx + delta;
    if (idx < 0 || next < 0 || next >= siblings.length) return;
    const [moved] = siblings.splice(idx, 1);
    siblings.splice(next, 0, moved);
    siblings.forEach((c, i) => { c.order = i; });
    scheduleSave();
    renderSidebar();
  }

  function createCategory(name, parentId = null) {
    const maxOrder = state.data.categories.reduce((m, c) => Math.max(m, c.order || 0), 0);
    const cat = {
      id: uid('cat'), name, parentId, order: maxOrder + 1,
      color: PALETTE[state.data.categories.length % PALETTE.length]
    };
    state.data.categories.push(cat);
    if (parentId) state.collapsed.delete(parentId);
    state.view = 'cat:' + cat.id;
    scheduleSave();
    renderAll();
    toast('分类已创建');
  }

  function promptNewCategory(parentId = null) {
    showModal({
      title: parentId ? '新建子分类' : '新建分类',
      body: `<div>输入分类名称：</div><input class="input" id="modal-cat-name" placeholder="例如：Kubernetes" maxlength="40" />`,
      confirmText: '创建',
      onConfirm: () => {
        const input = $('#modal-cat-name');
        const name = input.value.trim();
        if (!name) { toast('请输入分类名称', 'error'); input.focus(); return false; }
        if (state.data.categories.some((c) => c.name === name && c.parentId === parentId)) {
          toast('同级下已存在同名分类', 'error'); return false;
        }
        createCategory(name, parentId);
      },
      onOpen: () => $('#modal-cat-name').focus()
    });
  }

  function promptRenameCategory(id) {
    const cat = getCategory(id);
    if (!cat || cat.id === UNCAT_ID) return;
    showModal({
      title: '重命名分类',
      body: `<div>新的分类名称：</div><input class="input" id="modal-cat-name" value="${esc(cat.name)}" maxlength="40" />`,
      confirmText: '保存',
      onConfirm: () => {
        const name = $('#modal-cat-name').value.trim();
        if (!name) { toast('请输入分类名称', 'error'); return false; }
        if (state.data.categories.some((c) => c.name === name && c.id !== id && c.parentId === cat.parentId)) {
          toast('同级下已存在同名分类', 'error'); return false;
        }
        cat.name = name;
        scheduleSave();
        renderAll();
        toast('分类已重命名');
      },
      onOpen: () => { const el = $('#modal-cat-name'); el.focus(); el.select(); }
    });
  }

  function promptDeleteCategory(id) {
    const cat = getCategory(id);
    if (!cat || cat.id === UNCAT_ID) return;
    const ids = getDescendantIds(id);
    const subCount = ids.length - 1;
    const cmdCount = state.data.commands.filter((c) => ids.includes(c.categoryId)).length;
    showModal({
      title: '删除分类',
      body: `确定删除分类「<strong>${esc(cat.name)}</strong>」${subCount ? `及其 ${subCount} 个子分类` : ''}吗？<br/>其中 ${cmdCount} 条命令将自动移入「未分类」，不会被删除。`,
      confirmText: '确认删除',
      danger: true,
      onConfirm: () => {
        ensureUncategorized();
        state.data.commands.forEach((c) => { if (ids.includes(c.categoryId)) c.categoryId = UNCAT_ID; });
        state.data.categories = state.data.categories.filter((c) => !ids.includes(c.id));
        if (ids.includes(getViewCategoryId())) state.view = 'all';
        scheduleSave();
        renderAll();
        toast('分类已删除，相关命令已移至未分类');
      }
    });
  }

  async function doExport() {
    const content = JSON.stringify(state.data, null, 2);
    const res = await window.desktop.exportData(content);
    if (res.ok) toast('已导出到 ' + res.filePath.split(/[\\/]/).pop());
    else if (!res.canceled) toast('导出失败：' + res.error, 'error');
  }

  async function doImport() {
    const res = await window.desktop.importData();
    if (res.canceled) return;
    if (!res.ok) { toast('导入失败：' + res.error, 'error'); return; }
    showModal({
      title: '导入命令库',
      body: `文件中包含 ${res.data.categories.length} 个分类、${res.data.commands.length} 条命令。<br/>将按 ID 合并到当前命令库（冲突项以导入文件为准），是否继续？<br/><button class="help-inline" id="modal-import-help" type="button">查看导入说明</button>`,
      confirmText: '合并导入',
      onOpen: () => {
        const help = $('#modal-import-help');
        if (help) help.onclick = () => showImportHelp();
      },
      onConfirm: () => {
        const catMap = new Map(state.data.categories.map((c) => [c.id, c]));
        res.data.categories.forEach((c) => catMap.set(c.id, c));
        state.data.categories = [...catMap.values()];
        const cmdMap = new Map(state.data.commands.map((c) => [c.id, c]));
        res.data.commands.forEach((c) => cmdMap.set(c.id, c));
        state.data.commands = [...cmdMap.values()];
        ensureUncategorized();
        if (res.data.settings && res.data.settings.theme) {
          state.data.settings.theme = res.data.settings.theme;
          document.documentElement.dataset.theme = res.data.settings.theme;
        }
        applyBgPreset(res.data.settings && res.data.settings.bg);
        state.data.settings.bg = document.documentElement.dataset.bg;
        scheduleSave();
        renderAll();
        toast('导入完成');
      }
    });
  }

  const IMPORT_SAMPLE = JSON.stringify({
    version: 1,
    settings: { theme: 'dark', bg: 'default' },
    categories: [
      { id: 'cat_custom', name: '我的命令', parentId: null, order: 0, color: '#5b8cff' }
    ],
    commands: [
      {
        id: 'cmd_custom_1',
        name: '查看端口占用',
        command: 'lsof -i :8080',
        description: '列出占用 8080 端口的进程',
        categoryId: 'cat_custom',
        tags: ['端口', '排查'],
        params: [{ name: '-i', desc: '指定要查询的端口号' }],
        pinned: false,
        favorite: true,
        useCount: 0,
        lastUsedAt: null,
        createdAt: '2026-12-31T00:00:00.000Z',
        updatedAt: '2026-12-31T00:00:00.000Z'
      }
    ]
  }, null, 2);

  function showImportHelp() {
    const dataPath = (state.data.settings && state.data.settings.dataPath) || '%APPDATA%\\command-hub-desktop\\command-hub-data.json';
    showModal({
      title: '导入说明',
      wide: true,
      hideCancel: true,
      confirmText: '知道了',
      body: `
        <div class="import-help">
          <div>
            <h4>适用场景</h4>
            <div>从本应用导出的 JSON 备份文件恢复命令库，或在多台电脑之间迁移分类与命令。</div>
          </div>
          <div>
            <h4>操作步骤</h4>
            <ol>
              <li>先点标题栏「导出」按钮（<code>Ctrl+E</code>）备份当前命令库，避免误操作。</li>
              <li>点标题栏「导入」按钮（<code>Ctrl+I</code>），选择 <code>.json</code> 备份文件。</li>
              <li>核对弹窗中的分类数与命令数，点击「合并导入」即可完成。</li>
            </ol>
          </div>
          <div>
            <h4>合并规则</h4>
            <ul>
              <li>按分类 / 命令的 <code>id</code> 合并：ID 相同以导入文件为准覆盖，ID 不同则追加保留，<strong>不会清空现有数据</strong>。</li>
              <li>导入文件需包含 <code>categories</code> 与 <code>commands</code> 两个数组字段，否则会提示格式错误。</li>
              <li>若备份中含 <code>settings</code>（主题、背景色），会一并应用。</li>
            </ul>
          </div>
          <div>
            <h4 class="sample-head">JSON 数据示例
              <button class="sample-copy" id="btn-copy-sample" type="button" title="复制示例 JSON 到剪贴板">${ICON.copy} 复制示例</button>
            </h4>
            <div>必填字段仅为 <code>categories</code> 与 <code>commands</code> 两个数组，其余字段可省略；<code>id</code> 建议保持唯一。</div>
            <pre class="sample-json"><code>${esc(IMPORT_SAMPLE)}</code></pre>
          </div>
          <div class="help-note">
            本地数据文件位置：<div class="help-path">${esc(dataPath)}</div>
          </div>
        </div>`,
      onOpen: () => {
        const btn = $('#btn-copy-sample');
        if (btn) btn.onclick = async () => {
          await window.desktop.copyText(IMPORT_SAMPLE);
          toast('示例 JSON 已复制');
        };
      }
    });
  }

  // ============ 模态框 ============

  function showModal({ title, body, confirmText = '确定', cancelText = '取消', danger = false, wide = false, hideCancel = false, onConfirm, onOpen }) {
    const mask = $('#modal-mask');
    $('#modal').classList.toggle('wide', !!wide);
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = body;
    $('#modal-footer').innerHTML = `
      ${hideCancel ? '' : `<button class="secondary-btn" id="modal-cancel">${esc(cancelText)}</button>`}
      <button class="${danger ? 'danger-btn' : 'primary-btn'}" id="modal-confirm">${esc(confirmText)}</button>`;
    mask.classList.remove('hidden');

    const close = () => mask.classList.add('hidden');
    if (!hideCancel) $('#modal-cancel').onclick = close;
    mask.onclick = (e) => { if (e.target === mask) close(); };
    $('#modal-confirm').onclick = () => {
      if (onConfirm && onConfirm() === false) return;
      close();
    };
    if (onOpen) onOpen();
  }

  const closeModal = () => $('#modal-mask').classList.add('hidden');
  const isModalOpen = () => !$('#modal-mask').classList.contains('hidden');

  // ============ 事件绑定 ============

  function bindEvents() {
    // 标题栏窗口控制
    $('#btn-min').onclick = () => window.desktop.windowControl('minimize');
    $('#btn-max').onclick = () => window.desktop.windowControl('maximize');
    $('#btn-close').onclick = () => window.desktop.windowControl('close');
    $('#btn-export').onclick = doExport;
    $('#btn-import').onclick = doImport;
    $('#meta-repo-link').onclick = (e) => {
      e.preventDefault();
      window.desktop.openUrl(e.currentTarget.href);
    };
    $('#meta-email-link').onclick = async (e) => {
      e.preventDefault();
      const ok = await window.desktop.openUrl('mailto:396732521@qq.com');
      if (!ok) {
        await window.desktop.copyText('396732521@qq.com');
        toast('已复制作者邮箱：396732521@qq.com');
      }
    };
    $('#btn-import-help').onclick = showImportHelp;
    $('#btn-theme').onclick = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      state.data.settings.theme = next;
      scheduleSave();
    };
    document.querySelectorAll('.bg-swatch').forEach((el) => {
      el.onclick = () => {
        const key = el.dataset.bg;
        applyBgPreset(key);
        state.data.settings.bg = key;
        scheduleSave();
        toast('背景色：' + BG_PRESETS[key]);
      };
    });

    // 搜索
    $('#search-input').addEventListener('input', (e) => {
      state.search = e.target.value;
      state.activeTag = '';
      renderFilters();
      renderList();
    });

    // 视图切换
    document.querySelectorAll('.nav-item').forEach((el) => {
      el.onclick = () => {
        state.view = el.dataset.view;
        state.activeTag = '';
        state.mode = null;
        state.selectedId = null;
        renderAll();
      };
    });

    // 分类树
    $('#category-tree').addEventListener('click', (e) => {
      const row = e.target.closest('.cat-row');
      if (!row) return;
      const id = row.dataset.catId;
      const actEl = e.target.closest('[data-act]');
      const act = actEl ? actEl.dataset.act : null;
      if (act === 'toggle') { state.collapsed.has(id) ? state.collapsed.delete(id) : state.collapsed.add(id); renderSidebar(); return; }
      if (act === 'up') { moveCategory(id, -1); return; }
      if (act === 'down') { moveCategory(id, 1); return; }
      if (act === 'sub') { promptNewCategory(id); return; }
      if (act === 'rename') { promptRenameCategory(id); return; }
      if (act === 'delete') { promptDeleteCategory(id); return; }
      state.view = 'cat:' + id;
      state.activeTag = '';
      state.mode = null;
      state.selectedId = null;
      renderAll();
    });

    $('#btn-new-category').onclick = () => promptNewCategory(null);
    $('#btn-new-command').onclick = startCreate;
    $('#sort-select').onchange = (e) => { state.sortBy = e.target.value; renderList(); };

    // 标签筛选
    $('#tag-filters').addEventListener('click', (e) => {
      const chip = e.target.closest('.tag-chip');
      if (!chip) return;
      const tag = chip.dataset.tag;
      state.activeTag = state.activeTag === tag ? '' : tag;
      renderFilters();
      renderList();
    });

    // 命令列表：点击卡片 / 按钮 / 双击复制
    $('#command-list').addEventListener('click', (e) => {
      const card = e.target.closest('.cmd-card');
      if (!card) return;
      const id = card.dataset.id;
      const actEl = e.target.closest('[data-card-act]');
      if (actEl) {
        const act = actEl.dataset.cardAct;
        if (act === 'copy') { copyCommand(id); return; }
        if (act === 'favorite') { toggleFlag(id, 'favorite'); return; }
        if (act === 'pin') { toggleFlag(id, 'pinned'); return; }
      }
      state.selectedId = id;
      state.mode = 'view';
      renderList();
      renderDetail();
    });
    $('#command-list').addEventListener('dblclick', (e) => {
      if (e.target.closest('[data-card-act]')) return;
      const card = e.target.closest('.cmd-card');
      if (card) copyCommand(card.dataset.id);
    });

    // 右侧面板事件委托
    const detail = $('#detail-pane');
    detail.addEventListener('click', (e) => {
      const id = state.selectedId;
      if (e.target.closest('#btn-cancel-edit') || e.target.closest('#btn-cancel-edit2')) { cancelEdit(); return; }
      if (e.target.closest('#btn-save-command')) { saveDraft(); return; }
      if (e.target.closest('#btn-detail-copy') || e.target.closest('#btn-detail-copy2')) { copyCommand(id); return; }
      if (e.target.closest('#btn-edit-command')) { startEdit(id); return; }
      if (e.target.closest('#btn-delete-command')) { deleteCommand(id); return; }
      if (e.target.closest('#btn-detail-fav')) { toggleFlag(id, 'favorite'); return; }
      const rm = e.target.closest('[data-remove-tag]');
      if (rm) {
        syncDraftFromForm();
        state.formTags.splice(Number(rm.dataset.removeTag), 1);
        renderDetail();
        $('#f-tags').focus();
        return;
      }
      if (e.target.closest('#btn-add-param')) {
        syncDraftFromForm();
        state.formParams.push({ name: '', default: '', desc: '' });
        renderDetail();
        const names = document.querySelectorAll('[data-param-field="name"]');
        if (names.length) names[names.length - 1].focus();
        return;
      }
      const paramRm = e.target.closest('[data-param-remove]');
      if (paramRm) {
        syncDraftFromForm();
        state.formParams.splice(Number(paramRm.dataset.paramRemove), 1);
        renderDetail();
        return;
      }
      if (e.target.closest('#toggle-pin')) {
        $('#f-pinned').checked = !$('#f-pinned').checked;
        $('#toggle-pin').classList.toggle('active', $('#f-pinned').checked);
      }
      if (e.target.closest('#toggle-star')) {
        $('#f-favorite').checked = !$('#f-favorite').checked;
        $('#toggle-star').classList.toggle('active', $('#f-favorite').checked);
      }
    });

    // 标签输入：回车 / 逗号添加
    detail.addEventListener('keydown', (e) => {
      if (e.target.id !== 'f-tags') return;
      if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
        e.preventDefault();
        const val = e.target.value.trim().replace(/^#/, '').replace(/[,，]+$/, '');
        if (val && !state.formTags.includes(val)) {
          syncDraftFromForm();
          state.formTags.push(val);
          renderDetail();
          $('#f-tags').focus();
        } else {
          e.target.value = '';
        }
      } else if (e.key === 'Backspace' && !e.target.value && state.formTags.length) {
        syncDraftFromForm();
        state.formTags.pop();
        renderDetail();
        $('#f-tags').focus();
      }
    });

    // 表单输入同步（不重绘，避免打断输入）
    detail.addEventListener('input', (e) => {
      const field = e.target.dataset.paramField;
      if (!field || !state.draft) return;
      const idx = Number(e.target.dataset.paramIndex);
      if (state.formParams[idx]) state.formParams[idx][field] = e.target.value;
    });

    detail.addEventListener('change', (e) => {
      if (!state.draft) return;
      if (e.target.id === 'f-cat') state.draft.categoryId = e.target.value;
    });

    // 全局快捷键与菜单事件
    window.desktop.onShortcut((evt) => {
      if (evt === 'shortcut:search') { $('#search-input').focus(); $('#search-input').select(); }
      else if (evt === 'shortcut:new-command') startCreate();
      else if (evt === 'shortcut:new-category') promptNewCategory(getViewCategoryId());
      else if (evt === 'shortcut:export') doExport();
      else if (evt === 'shortcut:import') doImport();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (isModalOpen()) closeModal();
        else if (state.mode === 'create' || state.mode === 'edit') cancelEdit();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('#search-input').focus();
        $('#search-input').select();
      }
    });
  }

  // ============ 启动 ============

  async function init() {
    const info = await window.desktop.appInfo();
    $('#meta-version').textContent = 'v' + (info.version || '1.0.0');
    const data = await window.desktop.loadData();
    state.data = data;
    state.data.settings = state.data.settings || {};
    state.data.settings.dataPath = info.dataPath;
    ensureUncategorized();
    document.documentElement.dataset.theme = state.data.settings.theme === 'light' ? 'light' : 'dark';
    applyBgPreset(state.data.settings.bg);
    bindEvents();
    renderAll();
  }

  init().catch((err) => {
    document.body.innerHTML = `<div style="padding:40px;color:#f87171;font-family:sans-serif">应用初始化失败：${esc(err.message)}</div>`;
  });
})();
