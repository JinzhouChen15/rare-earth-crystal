// The hidden on-site settings dialog (Ctrl+Alt+D). Edits a copy of the configuration; nothing
// changes on screen until 保存并应用, which stores the copy and reloads the page.
import { iconHTML, ICON_NAMES } from './icons.js';
import { normalizeConfig } from './config-store.js';

const TYPE_NAMES = { item: '文字段落', stats: '数据卡片', figure: '图文（大图）', section: '专题' };
const ICON_LABELS = {
  team: '团队', platform: '平台', layers: '层级', chip: '芯片', certificate: '证书', cultivate: '培育',
  network: '网络', book: '书本', medal: '奖章', pin: '定位', tower: '建筑群', building: '大楼',
  origin: '源点', incentive: '闪电', crystal: '晶体', drop: '水滴', application: '应用', apps: '应用格',
  board: '展板', gear: '齿轮', globe: '地球', docgear: '文档设置', scope: '显微镜', monitor: '监测屏', leafdoc: '绿色文档',
};
const SOURCE_NAMES = {
  folder: '展项文件夹（config/exhibit-config.json）',
  browser: '本机浏览器',
  default: '出厂内容（尚未修改）',
};
// Largest stored size per kind of picture; larger uploads are scaled down.
const IMAGE_LIMITS = {
  photo: { width: 2000, height: 2000, type: 'image/jpeg' },
  background: { width: 2160, height: 3840, type: 'image/jpeg' },
  icon: { width: 1024, height: 1024, type: 'image/png' },
};

let root = null;
export const isConfigOpen = () => root !== null;

// ---------------------------------------------------------------- small DOM helper
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key === 'html') el.innerHTML = value;
    else if (key in el) el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter(child => child != null && child !== false));
  return el;
}
const button = (label, onclick, { kind = '', disabled = false, title } = {}) =>
  h('button', { type: 'button', class: `cf-btn ${kind}`, onclick, disabled, title }, label);

// ---------------------------------------------------------------- pictures
const readFile = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});
const loadImage = src => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('无法读取这张图片'));
  image.src = src;
});
// Icons are cropped to their visible pixels, so every icon is sized the same way on the cube.
function opaqueBounds(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] > 8) {
      if (x < left) left = x; if (x > right) right = x;
      if (y < top) top = y; if (y > bottom) bottom = y;
    }
  }
  return right < 0 ? [0, 0, width, height] : [left, top, right - left + 1, bottom - top + 1];
}
async function prepareImage(file, kind) {
  if (!file.type.startsWith('image/')) throw new Error('请选择图片文件（PNG 或 JPG）');
  const image = await loadImage(await readFile(file));
  const limit = IMAGE_LIMITS[kind];
  const [sx, sy, sw, sh] = kind === 'icon' ? opaqueBounds(image) : [0, 0, image.naturalWidth, image.naturalHeight];
  const scale = Math.min(1, limit.width / sw, limit.height / sh);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext('2d');
  if (limit.type === 'image/jpeg') { ctx.fillStyle = '#0b2238'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(limit.type, .9);
}

// ---------------------------------------------------------------- the dialog
// options: { config, source, defaults: { background, icons[] }, save(config), reset(), apply() }
export function openConfigPanel(options) {
  if (root) return;
  let draft = structuredClone(options.config);
  let section = 'basic';
  let dirty = false;
  const changed = () => { dirty = true; status(''); };

  const statusLine = h('span', { class: 'cf-status' });
  const status = (message, kind = '') => { statusLine.textContent = message; statusLine.className = `cf-status ${kind}`; };
  const nav = h('nav', { class: 'cf-nav' });
  const body = h('div', { class: 'cf-body' });
  const importInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: importConfig });

  root = h('div', { id: 'config', role: 'dialog', 'aria-modal': 'true', 'aria-label': '现场配置' },
    h('div', { class: 'cf-window' },
      h('header', { class: 'cf-head' },
        h('div', {}, h('h2', {}, '现场配置'), h('p', { class: 'cf-source' }, `当前内容来自：${SOURCE_NAMES[options.source]}`)),
        h('div', { class: 'cf-actions' },
          button('导入配置', () => importInput.click()),
          button('导出配置', exportConfig),
          button('恢复出厂内容', resetAll, { kind: 'danger' }),
          importInput)),
      nav,
      body,
      h('footer', { class: 'cf-foot' },
        statusLine,
        h('span', { class: 'cf-hint' }, '正文中用 **文字** 标出青色强调。按 Esc 关闭。'),
        button('取消', close),
        button('保存并应用', save, { kind: 'primary' }))));
  root.addEventListener('keydown', event => {
    event.stopPropagation(); // typing here must not reach the exhibit's shortcuts
    if (event.key === 'Escape') close();
  });
  document.body.append(root);
  render();
  root.querySelector('input, textarea, button')?.focus();

  function close() {
    if (dirty && !confirm('修改尚未保存，确定放弃吗？')) return;
    root.remove();
    root = null;
  }

  async function save() {
    const titles = draft.themes.map(theme => theme.title.trim());
    if (titles.some(title => !title)) { status('页签名称不能为空。', 'error'); return; }
    status('正在保存…');
    try {
      const result = await options.save(draft);
      dirty = false;
      status(result.folder === true
        ? '已保存到展项文件夹和本机浏览器，正在应用…'
        : '已保存到本机浏览器，正在应用…（直接打开 index.html 时，建议再导出一份配置备份）', 'ok');
      setTimeout(options.apply, result.folder === true ? 700 : 2200);
    } catch (error) {
      status(`保存失败：${error.message || error}`, 'error');
    }
  }

  async function resetAll() {
    if (!confirm('清除所有现场修改，恢复为出厂内容？此操作不能撤销，建议先导出一份配置备份。')) return;
    try {
      await options.reset();
      dirty = false;
      status('已恢复出厂内容，正在应用…', 'ok');
      setTimeout(options.apply, 700);
    } catch (error) {
      status(`恢复失败：${error.message || error}`, 'error');
    }
  }

  function exportConfig() {
    const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const link = h('a', { href: URL.createObjectURL(blob), download: `创新驱动-现场配置-${stamp}.json` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    status('已导出当前编辑中的配置。', 'ok');
  }

  async function importConfig(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const config = normalizeConfig(JSON.parse(await file.text()));
      if (!config) throw new Error('不是本展项的配置文件');
      draft = config;
      changed();
      render();
      status('已导入，检查无误后点「保存并应用」。', 'ok');
    } catch (error) {
      status(`导入失败：${error.message || error}`, 'error');
    }
  }

  // ---------------------------------------------------------------- layout
  function render() {
    nav.replaceChildren(
      navButton('basic', '基本设置'),
      ...draft.themes.map((theme, index) => navButton(index, theme.title || `模块 ${index + 1}`)));
    const scroll = body.scrollTop;
    body.replaceChildren(section === 'basic' ? basicSection() : themeSection(draft.themes[section], section));
    body.scrollTop = scroll;
  }
  function navButton(id, label) {
    return h('button', {
      type: 'button', class: `cf-tab${section === id ? ' on' : ''}`,
      onclick: () => { section = id; body.scrollTop = 0; render(); },
    }, label);
  }
  function group(title, ...children) { return h('section', { class: 'cf-group' }, h('h3', {}, title), children); }

  // ---- fields
  function textField(label, object, key, { multiline = false, placeholder = '', onchange } = {}) {
    const update = event => { object[key] = event.target.value; changed(); onchange?.(); if (multiline) grow(event.target); };
    const grow = area => { area.style.height = 'auto'; area.style.height = `${area.scrollHeight + 4}px`; };
    const input = multiline
      ? h('textarea', { value: object[key] ?? '', placeholder, oninput: update, rows: 3 })
      : h('input', { type: 'text', value: object[key] ?? '', placeholder, oninput: update });
    if (multiline) requestAnimationFrame(() => grow(input));
    return h('label', { class: 'cf-field' }, h('span', { class: 'cf-label' }, label), input);
  }
  function numberField(label, object, key, { min, max, unit }) {
    return h('label', { class: 'cf-field short' }, h('span', { class: 'cf-label' }, label),
      h('span', { class: 'cf-inline' },
        h('input', { type: 'number', min, max, step: 1, value: object[key], oninput: event => { object[key] = Number(event.target.value); changed(); } }),
        h('span', {}, unit)));
  }
  // get/set read and write the picture; fallback = picture shown when none is set (null = none).
  function imageField(label, { get, set, kind, fallback = null, removable = false, note = '' }) {
    const preview = h('img', { class: `cf-thumb ${kind}`, alt: '' });
    const empty = h('span', { class: 'cf-empty' }, '无图片');
    const restore = button('恢复默认', () => { set(null); changed(); show(); });
    const remove = button('移除图片', () => { set(null); changed(); show(); });
    const show = () => {
      const src = get() || fallback;
      preview.hidden = !src; empty.hidden = !!src;
      if (src) preview.src = src;
      restore.hidden = !(fallback && get());
      remove.hidden = !(removable && get());
    };
    const input = h('input', {
      type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true,
      onchange: async event => {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        status('正在处理图片…');
        try { set(await prepareImage(file, kind)); changed(); show(); status('图片已替换（保存后生效）。', 'ok'); }
        catch (error) { status(`图片处理失败：${error.message || error}`, 'error'); }
      },
    });
    show();
    return h('div', { class: 'cf-field' }, h('span', { class: 'cf-label' }, label),
      h('div', { class: 'cf-image' }, h('div', { class: `cf-frame ${kind}` }, preview, empty),
        h('div', { class: 'cf-image-actions' },
          button('更换图片…', () => input.click()), restore, remove, input,
          note && h('small', {}, note))));
  }
  function iconPicker(object, key) {
    const preview = h('span', { class: 'cf-icon', html: iconHTML(object[key]) });
    return h('span', { class: 'cf-iconpick' }, preview,
      h('select', { onchange: event => { object[key] = event.target.value; preview.innerHTML = iconHTML(object[key]); changed(); } },
        ICON_NAMES.map(name => h('option', { value: name, selected: name === object[key] }, ICON_LABELS[name] ?? name))));
  }
  // Up / down / delete for an entry of a list.
  function listTools(list, index, what) {
    return h('div', { class: 'cf-tools' },
      button('上移', () => { [list[index - 1], list[index]] = [list[index], list[index - 1]]; changed(); render(); }, { disabled: index === 0 }),
      button('下移', () => { [list[index + 1], list[index]] = [list[index], list[index + 1]]; changed(); render(); }, { disabled: index === list.length - 1 }),
      button('删除', () => { if (confirm(`删除这个${what}？`)) { list.splice(index, 1); changed(); render(); } }, { kind: 'danger' }));
  }

  // ---- sections
  function basicSection() {
    return h('div', {},
      group('标题',
        textField('主标题', draft, 'title'),
        textField('英文副标题', draft, 'subtitle')),
      group('背景',
        imageField('背景底图', {
          kind: 'background', get: () => draft.background, set: value => { draft.background = value; },
          fallback: options.defaults.background, note: '建议 2160 × 3840 竖图。魔方玻璃也会折射这张图。',
        })),
      group('自动演示',
        numberField('无人操作多久后开始', draft.timing, 'idleSeconds', { min: 5, max: 3600, unit: '秒' }),
        numberField('每个模块停留', draft.timing, 'demoSeconds', { min: 4, max: 600, unit: '秒' })),
      h('p', { class: 'cf-note' },
        '字体已包含常用汉字（GB2312 共 6763 字）。个别生僻字若不在其中，会以系统字体显示。'));
  }

  function themeSection(theme, index) {
    return h('div', {},
      group('页签',
        textField('页签名称（也是面板标题）', theme, 'title', { onchange: () => { nav.children[index + 1].textContent = theme.title || `模块 ${index + 1}`; } }),
        h('div', { class: 'cf-field' }, h('span', { class: 'cf-label' }, '页签小图标'), iconPicker(theme, 'icon')),
        imageField('魔方正面图标', {
          kind: 'icon', get: () => theme.cubeIcon, set: value => { theme.cubeIcon = value; },
          fallback: options.defaults.icons[index], note: '建议透明底 PNG，四周空白会自动裁掉。',
        })),
      group('面板内容',
        theme.blocks.map((block, blockIndex) => blockCard(theme.blocks, block, blockIndex)),
        h('div', { class: 'cf-add' }, h('span', {}, '添加：'),
          button('+ 文字段落', () => addBlock(theme, { type: 'item', heading: '新的小标题', text: '' })),
          button('+ 图文（大图）', () => addBlock(theme, { type: 'figure', heading: '新的小标题', image: null, caption: ['', ''], text: '' })),
          button('+ 专题', () => addBlock(theme, { type: 'section', tag: '', heading: '新的专题', text: '' })),
          button('+ 数据卡片', () => addBlock(theme, { type: 'stats', items: [{ tag: '', label: '', value: '', unit: '' }] })))));
  }
  function addBlock(theme, block) {
    theme.blocks.push(block);
    changed();
    render();
    body.scrollTop = body.scrollHeight;
  }

  function blockCard(blocks, block, index) {
    const fields = {
      item: () => [
        textField('小标题', block, 'heading'),
        textField('正文', block, 'text', { multiline: true }),
      ],
      stats: () => [
        block.items.map((card, cardIndex) => h('div', { class: 'cf-row' },
          textField('标签', card, 'tag', { placeholder: '如 2024年' }),
          textField('说明', card, 'label', { placeholder: '如 科研人员数量' }),
          textField('数字', card, 'value'),
          textField('单位', card, 'unit'),
          button('删除', () => { block.items.splice(cardIndex, 1); changed(); render(); }, { kind: 'danger', disabled: block.items.length === 1 }))),
        block.items.length < 4 && button('+ 添加卡片', () => { block.items.push({ tag: '', label: '', value: '', unit: '' }); changed(); render(); }),
      ],
      figure: () => {
        block.caption ??= ['', ''];
        return [
          textField('小标题', block, 'heading'),
          imageField('图片', { kind: 'photo', get: () => block.image, set: value => { block.image = value; } }),
          h('div', { class: 'cf-row' },
            textField('图注（小字）', block.caption, 0),
            textField('图注（标题）', block.caption, 1)),
          textField('正文（显示在图片右侧）', block, 'text', { multiline: true }),
        ];
      },
      section: () => [
        h('div', { class: 'cf-row' },
          textField('标签（可空，如：案例）', block, 'tag'),
          textField('标题', block, 'heading')),
        textField('正文', block, 'text', { multiline: true }),
        imageField('配图（可选，显示在正文左侧）', { kind: 'photo', removable: true, get: () => block.image, set: value => { block.image = value || undefined; } }),
        fieldsEditor(block),
      ],
    };
    return h('article', { class: 'cf-card' },
      h('div', { class: 'cf-card-head' }, h('b', {}, `${index + 1}. ${TYPE_NAMES[block.type] ?? block.type}`), listTools(blocks, index, '段落')),
      (fields[block.type] ?? (() => []))());
  }

  // 专题 can end with grouped cards (as in 创新成果落地): category name + icon cards.
  function fieldsEditor(block) {
    const groups = block.fields ?? [];
    return h('div', { class: 'cf-sub' },
      groups.map((field, fieldIndex) => h('div', { class: 'cf-subcard' },
        h('div', { class: 'cf-card-head' },
          h('div', { class: 'cf-grow' }, textField('分类名称', field, 'name')),
          listTools(groups, fieldIndex, '分类')),
        field.items.map((item, itemIndex) => h('div', { class: 'cf-row' },
          h('div', { class: 'cf-field' }, h('span', { class: 'cf-label' }, '图标'), iconPicker(item, 'icon')),
          h('div', { class: 'cf-grow' }, textField('内容', item, 'text', { multiline: true })),
          listTools(field.items, itemIndex, '条目'))),
        button('+ 添加条目', () => { field.items.push({ icon: 'board', text: '' }); changed(); render(); }))),
      button('+ 添加图标卡片分类', () => { block.fields = [...groups, { name: '新分类', items: [{ icon: 'board', text: '' }] }]; changed(); render(); }));
  }
}

