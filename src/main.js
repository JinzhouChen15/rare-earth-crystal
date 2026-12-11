import { loadConfig, saveConfig, resetConfig } from './config-store.js';
import { openConfigPanel, isConfigOpen } from './config-panel.js';
import { createCube, STAGE_W, STAGE_H } from './cube.js';
import { iconHTML } from './icons.js';
import { drawFaceArt, FACE_TEXTURE_SIZE } from './face-art.js';

// Embedded so the glass can refract it even when index.html is opened straight from disk.
import BACKGROUND from '../assets/background.png';
// Cube face icons from 展项资料/图标 (cropped copies). Embedded for the same reason as the background:
// the GPU refuses images read from disk when index.html is opened directly.
import TALENT_ICON from '../assets/icons/talent.png';
import PLATFORM_ICON from '../assets/icons/platform.png';
import SYSTEM_ICON from '../assets/icons/system.png';
const FACE_ICON_SOURCES = [TALENT_ICON, PLATFORM_ICON, SYSTEM_ICON]; // same order as THEMES
let faceIcons = [];
// Every cube face gets its own texture: the front carries the module icon, the rest are plain glass.
const FACE_COUNT = 6;

// The content shown: content.js unless changed on site (Ctrl+Alt+D, see config-store.js). Set in boot().
let siteConfig = null, configSource = 'default';
let THEMES = [];

// ---- timing (ms), from the configuration ----
let IDLE_AFTER = 30000;
let DEMO_INTERVAL = 6000;

// Stage layout, in stage pixels (the 1125 × 2000 mockup scaled by 1.92).
const CUBE_CENTER_Y = 735; // centre of the cube on the stage (was 815 in the first layout)

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// **text** → cyan emphasis
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<em>$1</em>');

const state = { index: 0 };
const stage = $('#stage');
const panelBody = $('#panel-body');

let stageScale = 1;
function fitStage() {
  stageScale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  stage.style.transform = `translate(-50%, -50%) scale(${stageScale})`;
  cube?.resize(stageScale);
}

// ------------------------------------------------------------------ cube faces
const cubeFaces = Array.from({ length: FACE_COUNT }, () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = FACE_TEXTURE_SIZE;
  return { canvas, accents: 0 };
});
// iconProgress 0 leaves the front face as plain glass; 1 shows the finished icon.
function drawCubeFaces(theme, iconProgress = 1) {
  cubeFaces.forEach((face, index) => {
    face.accents = drawFaceArt(face.canvas, index === 0 ? faceIcons[theme] : null, index, iconProgress);
  });
}

function loadImage(src) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

// ------------------------------------------------------------------ tabs
// Folder tabs: each one's sides are S-curves, so neighbours share an edge.
const TAB = { w: 1860, h: 228, slope: 128, r: 40, bottoms: [0, 720, 1305, 1860] }; // w = --frame-w
// Outline of a tab without its bottom edge.
function tabOutline(i) {
  const { slope, r, bottoms } = TAB;
  const h = TAB.h + 6; // the closing edge runs below the view box so it is never stroked
  const b0 = bottoms[i], b1 = bottoms[i + 1];
  const right = b1 === TAB.w
    ? `L${b1 - slope - r} 0 C${b1 - slope + 30} 0 ${b1 - 34} ${h * .55} ${b1} ${h}`
    : `L${b1 - slope} 0 C${b1 - slope + 78} 0 ${b1 - 50} ${h} ${b1} ${h}`;
  const left = i === 0
    ? `M0 ${h} C0 ${r * .45} 0 0 ${r} 0`
    : `M${b0} ${h} C${b0 - 50} ${h} ${b0 - slope + 78} 0 ${b0 - slope} 0`;
  return `${left} ${right}`;
}
const tabPath = i => `${tabOutline(i)} Z`;
function renderTabs() {
  const shapes = THEMES.map((_, i) => `<path class="tab-shape" data-i="${i}" d="${tabPath(i)}"/>`).join('');
  $('#tab-shapes').setAttribute('viewBox', `0 0 ${TAB.w} ${TAB.h}`);
  $('#tab-shapes').innerHTML = `<defs>
      <linearGradient id="tab-on" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6f82"/><stop offset="1" stop-color="#1d4255"/></linearGradient>
      <linearGradient id="tab-off" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b3044"/><stop offset="1" stop-color="#172a3d"/></linearGradient>
      <linearGradient id="tab-edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fe6f6"/><stop offset=".7" stop-color="#5fc3da"/><stop offset="1" stop-color="#5fc3da" stop-opacity="0"/></linearGradient>
      <filter id="tab-blur" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
    </defs>${shapes}`;
  // One highlight layer per tab (fill, blurred halo, crisp edge). Switching slides and cross-fades
  // these layers with transform and opacity only, which the GPU animates even while the page is busy.
  $('#tab-highlights').innerHTML = THEMES.map((_, i) => `<div class="tab-hl" data-i="${i}">
      <svg viewBox="0 0 ${TAB.w} ${TAB.h}" aria-hidden="true">
        <path class="hl-fill" d="${tabPath(i)}"/><path class="hl-halo" filter="url(#tab-blur)" d="${tabOutline(i)}"/><path class="hl-edge" d="${tabOutline(i)}"/>
      </svg></div>`).join('');
  $('#tab-buttons').innerHTML = THEMES.map((theme, i) => {
    const left = i === 0 ? 0 : TAB.bottoms[i] - TAB.slope;
    const width = TAB.bottoms[i + 1] - TAB.slope - left;
    return `<button type="button" role="tab" data-i="${i}" style="left:${left}px;width:${width}px">${iconHTML(theme.icon)}<span>${esc(theme.title)}</span></button>`;
  }).join('');
}
// Horizontal centre of each tab, used to slide the highlight from one tab to the next.
const tabCentre = i => (TAB.bottoms[i] + TAB.bottoms[i + 1] - TAB.slope) / 2;
const SLIDE = { duration: 600, easing: 'cubic-bezier(.3, .8, .25, 1)' };
let shownTab = null;
function slideHighlight(next) {
  const previous = shownTab;
  shownTab = next;
  const layers = $$('.tab-hl');
  layers.forEach(layer => {
    layer.getAnimations().forEach(animation => animation.cancel());
    layer.style.opacity = Number(layer.dataset.i) === next ? 1 : 0;
  });
  if (previous === null || previous === next) return;
  const dx = tabCentre(previous) - tabCentre(next);
  layers[next].animate([{ transform: `translateX(${dx}px)`, opacity: .2 }, { transform: 'none', opacity: 1 }], SLIDE);
  layers[previous].animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dx}px)`, opacity: 0 }], SLIDE);
}
function markActiveTab() {
  slideHighlight(state.index);
  $$('#tab-buttons button').forEach(button => {
    const on = Number(button.dataset.i) === state.index;
    button.classList.toggle('on', on);
    button.setAttribute('aria-selected', String(on));
  });
}

// ------------------------------------------------------------------ panel content
const paragraph = text => `<p>${rich(text)}</p>`;
const figure = (src, caption = []) => !src ? '' : `<figure class="photo">
    <img src="${src}" alt="" draggable="false" decoding="async">
    ${caption.length ? `<figcaption><small>${esc(caption[0])}</small><b>${esc(caption[1] ?? '')}</b></figcaption>` : ''}
  </figure>`;

const blockHTML = {
  item: ({ heading, text }) => `<div class="item"><h3>${esc(heading)}</h3>${paragraph(text)}</div>`,
  stats: ({ items }) => `<div class="stats">${items.map(({ tag, label, value, unit }) => `<div class="stat">
      <span class="stat-tag">${esc(tag)}</span>
      <span class="stat-label">${esc(label)}</span><b>${esc(value)}</b><span class="stat-unit">${esc(unit)}</span>
    </div>`).join('')}</div>`,
  figure: ({ heading, image, caption, text }) => `<h3 class="lead">${esc(heading)}</h3>${image
    ? `<div class="media">${figure(image, caption)}<div class="media-text">${paragraph(text)}</div></div>`
    : paragraph(text)}`,
  section: ({ tag, heading, text, image, fields }) => `<section class="topic">
      <h3>${tag ? `<span class="tag">${esc(tag)}</span>` : ''}${esc(heading)}</h3>
      ${image ? `<div class="media">${figure(image)}<div class="media-text">${paragraph(text)}</div></div>` : paragraph(text)}
      ${(fields ?? []).map(field => `<div class="field"><h4>${esc(field.name)}</h4>${field.items.map(item =>
        `<div class="field-item"><span class="field-icon">${iconHTML(item.icon)}</span>${paragraph(item.text)}</div>`).join('')}</div>`).join('')}
    </section>`,
};

// Text is written on character by character, like a light pen moving through the lines.
// Each character gets its own start time (--d); pictures and cards rise in when the writing reaches them.
const WRITE = {
  titleStart: 120, titleStep: 55, // the panel title, one character at a time
  bodyStart: 420, bodyStep: 7,    // body text: about 140 characters a second
  bodyLast: 3000,                 // text below the first screen fades in as whole runs at this time
};
// Elements that wait for the writing: pictures and cards, and the heading markers and 案例 tags.
const POP = '.photo, .stat, .field-item, .topic h3, .tag';
function writeOn(root, start, step, last = Infinity) {
  let index = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const textNodes = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.matches(POP)) node.style.setProperty('--d', `${Math.min(last, start + index * step)}ms`);
    } else if (node.nodeValue.trim()) {
      textNodes.push([node, index]);
      index += node.nodeValue.length;
    }
  }
  // Characters written before `last` get their own span; whatever follows is kept as one span that
  // fades in at `last`, so only text on the first screen is animated character by character.
  const piece = (text, delay) => {
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = text;
    span.style.setProperty('--d', `${delay}ms`);
    return span;
  };
  for (const [node, first] of textNodes) {
    const characters = Array.from(node.nodeValue);
    const letters = document.createDocumentFragment();
    const split = Math.max(0, Math.min(characters.length, Math.ceil((last - start) / step) - first));
    characters.slice(0, split).forEach((character, offset) => letters.append(piece(character, start + (first + offset) * step)));
    if (split < characters.length) letters.append(piece(characters.slice(split).join(''), last));
    node.replaceWith(letters);
  }
}

function renderPanel() {
  const theme = THEMES[state.index];
  const title = $('#panel-title');
  title.textContent = theme.title;
  panelBody.innerHTML = theme.blocks.map(block => blockHTML[block.type](block)).join('');
  stopGlide();
  panelBody.scrollTop = 0;
  writeOn(title, WRITE.titleStart, WRITE.titleStep);
  writeOn(panelBody, WRITE.bodyStart, WRITE.bodyStep, WRITE.bodyLast);
  // One scan of light runs down the panel, paced to reach the bottom as the writing does.
  const scan = $('#panel-scan');
  scan.classList.remove('go');
  scan.style.animationDuration = `${scanDuration()}ms`;
  void scan.offsetWidth;
  scan.classList.add('go');
}

// Time at which the last character on the first screen is written; the scan finishes just before it.
// (平台建设, whose text ends mid-panel, gives about 1.6 s; the longer modules about 2.7-2.9 s.)
function scanDuration() {
  const bottom = panelBody.getBoundingClientRect().bottom;
  const letters = $$('.ch', panelBody);
  let writtenBy = WRITE.bodyStart;
  for (let i = letters.length - 1; i >= 0; i--) {
    if (letters[i].getBoundingClientRect().top < bottom) {
      writtenBy = parseFloat(letters[i].style.getPropertyValue('--d'));
      break;
    }
  }
  return Math.max(1200, Math.min(writtenBy, WRITE.bodyLast) - 60);
}

// Two points of light run clockwise round the panel's four edges, half a lap apart. Each edge has
// its own light; its run is timed to start as the previous edge's light reaches the corner, so the
// light seems to turn the corner. Only transforms are animated, which the GPU handles on its own.
const BEAM_LAP_MS = 11000;
function startBeams() {
  const fx = $('#panel-fx');
  $$('.beam', fx).forEach(beam => beam.remove());
  const W = fx.clientWidth, H = fx.clientHeight;
  const LH = 480, LV = 300; // lengths of the horizontal and vertical lights
  const lap = 2 * W + 2 * H;
  const speed = lap / BEAM_LAP_MS;
  const sides = [
    { cls: 'beam-t', at: 0, run: W + LH, from: `translateX(${-LH}px)`, to: `translateX(${W}px)` },
    { cls: 'beam-r', at: W, run: H + LV, from: `translateY(${-LV}px)`, to: `translateY(${H}px)` },
    { cls: 'beam-b', at: W + H, run: W + LH, from: `translateX(${W}px)`, to: `translateX(${-LH}px)` },
    { cls: 'beam-l', at: 2 * W + H, run: H + LV, from: `translateY(${H}px)`, to: `translateY(${-LV}px)` },
  ];
  for (const phase of [0, .5]) {
    for (const side of sides) {
      const beam = document.createElement('i');
      beam.className = `beam ${side.cls}`;
      fx.append(beam);
      const end = side.run / lap;
      const start = (side.at / speed + phase * BEAM_LAP_MS) % BEAM_LAP_MS;
      beam.animate([
        { offset: 0, transform: side.from },
        { offset: end, transform: side.to },
        { offset: 1, transform: side.to },
      ], { duration: BEAM_LAP_MS, delay: start - BEAM_LAP_MS, iterations: Infinity, easing: 'linear' });
    }
  }
}

// ------------------------------------------------------------------ dragging the panel text
// The text is moved by hand: a finger moving up brings the text below into view, and a flick keeps
// it gliding for a moment. There is no scroll bar.
const drag = { id: null, y: 0, top: 0, lastY: 0, lastT: 0, velocity: 0, glide: 0 };
function stopGlide() { cancelAnimationFrame(drag.glide); drag.glide = 0; }
function bindPanelDrag() {
  panelBody.addEventListener('pointerdown', e => {
    if (drag.id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stopGlide();
    drag.id = e.pointerId;
    drag.y = drag.lastY = e.clientY;
    drag.top = panelBody.scrollTop;
    drag.lastT = performance.now();
    drag.velocity = 0;
    panelBody.setPointerCapture(e.pointerId);
    panelBody.classList.add('dragging');
  });
  panelBody.addEventListener('pointermove', e => {
    if (e.pointerId !== drag.id) return;
    const now = performance.now();
    panelBody.scrollTop = drag.top - (e.clientY - drag.y) / stageScale;
    const dt = Math.max(1, now - drag.lastT);
    // stage pixels per ms, smoothed; positive = content moving up (scrolling down)
    drag.velocity = .7 * (-(e.clientY - drag.lastY) / stageScale / dt) + .3 * drag.velocity;
    drag.lastY = e.clientY;
    drag.lastT = now;
  });
  const release = e => {
    if (e.pointerId !== drag.id) return;
    drag.id = null;
    panelBody.classList.remove('dragging');
    if (performance.now() - drag.lastT > 80) drag.velocity = 0; // the finger stopped before lifting
    let velocity = drag.velocity, last = performance.now();
    const glide = now => {
      const dt = now - last;
      last = now;
      velocity *= Math.pow(.996, dt);
      const before = panelBody.scrollTop;
      panelBody.scrollTop = before + velocity * dt;
      if (Math.abs(velocity) > .02 && panelBody.scrollTop !== before) drag.glide = requestAnimationFrame(glide);
      else drag.glide = 0;
    };
    if (Math.abs(velocity) > .05) drag.glide = requestAnimationFrame(glide);
  };
  panelBody.addEventListener('pointerup', release);
  panelBody.addEventListener('pointercancel', release);
}

// ------------------------------------------------------------------ themes, faces and the idle demo
let cube, cubeTheme = 0, lastTouch = 0, themeRequest = 0;
const activePointers = new Set();
const demo = { active: false, nextAt: Infinity, working: false, generation: 0 };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// The panel follows a tab at once; the cube plays its assemble animation and catches up.
// Theme changes are serialized; the latest requested theme wins while the cube is animating.
// Work is spread over frames: the tab highlight starts first and is handed to the GPU, then the
// panel is rebuilt, then the cube starts. One long task would hold the highlight still until it ends.
const frames = n => new Promise(resolve => {
  const step = () => (--n > 0 ? requestAnimationFrame(step) : resolve());
  requestAnimationFrame(step);
});
async function selectTheme(index, { automatic = false } = {}) {
  if (!automatic) touched();
  const request = ++themeRequest;
  if (index !== state.index) {
    state.index = index;
    markActiveTab();
    await frames(2);
    if (request !== themeRequest) return;
    renderPanel();
    await frames(2);
    if (request !== themeRequest) return;
  }
  while (cube.busy) {
    await wait(40);
    if (request !== themeRequest) return;
  }
  if (cubeTheme === index) return;
  await cube.switchTheme(FACE_COUNT, () => {
    cubeTheme = index;
    iconTrace++; // stop tracing the previous module's icon
    // The cube reassembles with a blank front … (only the front changes; the other faces are plain glass)
    cubeFaces[0].accents = drawFaceArt(cubeFaces[0].canvas, null, 0);
  }, [0]);
  if (cubeTheme === index) traceIcon(index); // … and the new icon is then drawn on in light
}

// The module icon is revealed on the front face by a sweep of light, then the glass flashes once.
const ICON_TRACE_MS = 950;
let iconTrace = 0;
function traceIcon(theme) {
  const token = ++iconTrace;
  const start = performance.now();
  const face = cubeFaces[0];
  const step = now => {
    if (token !== iconTrace) return;
    const t = Math.min(1, (now - start) / ICON_TRACE_MS);
    const eased = 1 - Math.pow(1 - t, 2.2);
    face.accents = drawFaceArt(face.canvas, faceIcons[theme], 0, eased);
    cube.refreshFace(0);
    if (t < 1) requestAnimationFrame(step);
    else cube.firePulse(.55);
  };
  requestAnimationFrame(step);
}

function touched() {
  lastTouch = performance.now();
  if (demo.active) { demo.active = false; demo.generation++; }
  stage.dataset.idle = 'false';
}
// After a quiet spell the exhibit walks through the three modules on its own.
async function advanceDemo() {
  if (demo.working || cube.busy) return;
  demo.working = true;
  try {
    await selectTheme((state.index + 1) % THEMES.length, { automatic: true });
    demo.nextAt = performance.now() + DEMO_INTERVAL;
  } finally { demo.working = false; }
}
function heartbeat() {
  const now = performance.now();
  if (isConfigOpen()) { lastTouch = now; return; } // no demo while the settings dialog is open
  if (!demo.active && !activePointers.size && now - lastTouch >= IDLE_AFTER) {
    demo.active = true; demo.generation++;
    demo.nextAt = now + DEMO_INTERVAL; stage.dataset.idle = 'true';
  }
  if (demo.active && now >= demo.nextAt) void advanceDemo();
}

// ------------------------------------------------------------------ input
// The cube is not draggable; the tabs are the only control.
function bind() {
  stage.addEventListener('pointerdown', e => { activePointers.add(e.pointerId); touched(); });
  const contactEnd = e => { if (activePointers.delete(e.pointerId)) touched(); };
  window.addEventListener('pointerup', contactEnd);
  window.addEventListener('pointercancel', contactEnd);

  $('#tab-buttons').addEventListener('click', e => {
    const button = e.target.closest('button[data-i]');
    if (button) void selectTheme(Number(button.dataset.i));
  });
  bindPanelDrag();
  panelBody.addEventListener('scroll', touched, { passive: true });
  stage.addEventListener('wheel', touched, { passive: true });
  stage.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', touched);
  bindSettingsTriggers();
  window.addEventListener('resize', fitStage);
}

// Three ways into the hidden settings dialog, in case one is unavailable on site:
// - Ctrl+Alt+D (checked before anything else on the page sees the key; letter or key position both count);
// - press and hold the 创新驱动 title for 3 seconds (touch screens without a keyboard);
// - open the page as index.html#config.
const HOLD_TO_CONFIGURE_MS = 3000;
function bindSettingsTriggers() {
  document.addEventListener('keydown', e => {
    const isD = e.code === 'KeyD' || e.key?.toLowerCase() === 'd' || e.keyCode === 68;
    if (e.ctrlKey && e.altKey && isD) { e.preventDefault(); openSettings(); }
  }, true);

  const hold = { id: null, x: 0, y: 0, timer: 0 };
  const cancel = () => { clearTimeout(hold.timer); hold.id = null; };
  stage.addEventListener('pointerdown', e => {
    const box = $('#title').getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) return;
    cancel();
    Object.assign(hold, { id: e.pointerId, x: e.clientX, y: e.clientY });
    hold.timer = setTimeout(() => { hold.id = null; openSettings(); }, HOLD_TO_CONFIGURE_MS);
  });
  window.addEventListener('pointermove', e => {
    if (e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 30) cancel();
  });
  window.addEventListener('pointerup', e => { if (e.pointerId === hold.id) cancel(); });
  window.addEventListener('pointercancel', e => { if (e.pointerId === hold.id) cancel(); });

  const fromAddress = () => {
    if (location.hash !== '#config') return;
    history.replaceState(null, '', location.pathname + location.search); // so #config can be used again
    openSettings();
  };
  window.addEventListener('hashchange', fromAddress);
  fromAddress();
}

function openSettings() {
  if (isConfigOpen() || !siteConfig) return;
  openConfigPanel({
    config: siteConfig,
    source: configSource,
    defaults: { background: BACKGROUND, icons: FACE_ICON_SOURCES },
    save: saveConfig,
    reset: resetConfig,
    apply: () => {
      history.replaceState(null, '', location.pathname + location.search); // don't reopen after #config
      location.reload();
    },
  });
}

// ------------------------------------------------------------------ boot
async function boot() {
  ({ config: siteConfig, source: configSource } = await loadConfig());
  THEMES = siteConfig.themes;
  IDLE_AFTER = siteConfig.timing.idleSeconds * 1000;
  DEMO_INTERVAL = siteConfig.timing.demoSeconds * 1000;
  fitStage();
  $('#title').textContent = siteConfig.title;
  $('#subtitle').textContent = siteConfig.subtitle;
  if (siteConfig.background) $('#bg').style.backgroundImage = `url("${siteConfig.background}")`;
  renderTabs();
  markActiveTab();
  renderPanel();
  startBeams();
  // A custom picture that fails to load falls back to the bundled one.
  const [background, ...icons] = await Promise.all([
    loadImage(siteConfig.background || BACKGROUND).then(image => image || loadImage(BACKGROUND)),
    ...THEMES.map((theme, i) => loadImage(theme.cubeIcon || FACE_ICON_SOURCES[i]).then(image => image || loadImage(FACE_ICON_SOURCES[i]))),
  ]);
  faceIcons = icons;
  drawCubeFaces(state.index);
  cube = createCube($('#gl'), cubeFaces, FACE_COUNT, background);
  cube.cameraBloomEnabled = true;
  cube.onPhase(phase => { stage.dataset.phase = phase; });
  cube.setLayout(CUBE_CENTER_Y, CUBE_CENTER_Y);
  window.__kiosk = {
    faceImage: () => cubeFaces[0].canvas.toDataURL('image/jpeg', .6),
    snapshot: () => ({ theme: state.index, cubeTheme, face: cube.front, title: THEMES[state.index].title }),
    demo: () => ({ active: demo.active, working: demo.working, nextIn: Math.max(0, demo.nextAt - performance.now()) }),
  };
  window.__cube = cube; // for diagnostics
  fitStage();
  bind();
  stage.classList.add('ready');
  lastTouch = performance.now();
  stage.dataset.idle = 'false';
  setInterval(heartbeat, 100);
}
boot();
