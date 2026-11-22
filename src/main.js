import { SITE, THEMES } from './content.js';
import { createDetailReader, FACE_DETAIL_TARGETS } from './detail-pages.js';
import { createCube, STAGE_W, STAGE_H } from './cube.js';
import { THEME_ICONS, faceIcon, iconHTML } from './exhibit-guide.js';
import { drawFaceArt, FACE_TEXTURE_SIZE } from './face-art.js';
import { faceMarks } from './face-marks.js';
import { renderHomeContent } from './home-content.js';

const BACKGROUND = 'assets/exhibit-85-background.png';
const DETAIL_ENABLED = false;

// ---- timing (seconds) ----
const IDLE_AFTER = 30000;
const DEMO_INTERVAL = 3000;
const READER_IDLE_AFTER = 120000;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const state = { lang: 'zh', mode: 'home', index: 0, face: 0, detailTheme: 0, page: 0 };
const L = (o) => (o == null ? '' : typeof o === 'string' ? o : o[state.lang] ?? o.zh);
const pad2 = (n) => String(n + 1).padStart(2, '0');

// ------------------------------------------------------------------ stage
const stage = $('#stage');
const reader = $('#reader');
const detailMenu = $('#detail-menu');
const menuToggle = $('#detail-menu-toggle');
let detailContent = { themes: {}, home: {}, issues: [] };
const pagesFor = theme => detailContent.themes[THEMES[theme].id] ?? [];
const homeFor = theme => detailContent.home[THEMES[theme].id] ?? {};
const topicCount = theme => homeFor(theme).faces?.length || pagesFor(theme).length || 1;
function faceFor(theme, face) {
  const topics = homeFor(theme).faces;
  const page = topics?.length ? null : pagesFor(theme)[face];
  const data = topics?.[face] ?? page;
  return {
    title: data?.title || THEMES[theme].title,
    summary: data?.summary || '',
    value: data?.value || '',
    icon: faceIcon(data?.icon, theme, face),
    target: data?.target || page?.id || FACE_DETAIL_TARGETS[theme][face] || '',
  };
}
const detailView = DETAIL_ENABLED ? createDetailReader(reader, {
  onActivity: touched, onSlide: updateDetailRoute, onImageError: reportImageError,
}) : null;
const emptyPage = {
  title: '本主题暂无可用页面',
  slides: [{ id: 'empty', text: '请检查展项资料中的分页文件夹，修正后刷新展项。' }],
  highlights: [], stories: [],
};
let stageScale = 1;
function fitStage() {
  stageScale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  stage.style.transform = `translate(-50%, -50%) scale(${stageScale})`;
  cube?.resize(stageScale);
}

// ------------------------------------------------------------------ cube face textures
const cubeFaces = [];

function drawCubeFaces() {
  const pages = pagesFor(state.index);
  cubeFaces.slice(0, topicCount(state.index)).forEach((face, index) => {
    face.accents = drawFaceArt(face.canvas, faceMarks(faceFor(state.index, index), pages), index);
  });
}

function loadImage(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

// ------------------------------------------------------------------ DOM rendering
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Text that does not depend on the theme.
function renderChrome() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  stage.dataset.lang = state.lang;
  $('#brand').textContent = L(SITE.brand);
  $('#mast-wordmark').textContent = L(SITE.title);
  const themeButtons = THEMES.map((th, i) => '<button type="button" data-i="' + i + '">' + iconHTML(THEME_ICONS[i]) + '<span>' + esc(L(th.title)) + '</span></button>').join('');
  $('#menu').innerHTML = themeButtons;
  if (DETAIL_ENABLED) {
    $('#detail-menu-items').innerHTML = themeButtons;
    $('#face-tools').hidden = false;
  }
}

function renderTheme() {
  $$('#menu button').forEach(button => {
    const active = Number(button.dataset.i) === state.index;
    button.classList.toggle('on', active);
    button.setAttribute('aria-pressed', String(active));
  });
  renderFace();
}

function toggleDetailMenu(open, restoreFocus = false) {
  detailMenu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
  if (open) {
    detailView.pause();
    $('button[aria-current="true"]', detailMenu)?.focus({ preventScroll: true });
  }
  else if (restoreFocus) menuToggle.focus({ preventScroll: true });
}

function updateDetailRoute() {
  const url = new URL(location.href);
  if (state.mode === 'detail') {
    const slug = pagesFor(state.detailTheme)[state.page]?.id;
    url.hash = [THEMES[state.detailTheme].id, slug, detailView.slideId].filter(Boolean).join('/');
  } else url.hash = '';
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}

function renderDetail(direction = 0, slideId) {
  const pages = pagesFor(state.detailTheme);
  detailView.render(pages[state.page] ?? emptyPage, {
    theme: L(THEMES[state.detailTheme].title), pageIndex: pages.length ? state.page : -1, count: pages.length, slideId, direction,
  });
  $('#detail-prev').disabled = state.page === 0;
  $('#detail-next').disabled = state.page >= pages.length - 1;
  $$('#detail-menu-items button').forEach(button => {
    button.setAttribute('aria-current', String(Number(button.dataset.i) === state.detailTheme));
  });
  updateDetailRoute();
}

function showPage(page) {
  const next = Math.max(0, Math.min(pagesFor(state.detailTheme).length - 1, page));
  if (next === state.page) return;
  const direction = Math.sign(next - state.page);
  state.page = next;
  renderDetail(direction);
}

function enterDetail(theme, target = '') {
  if (!DETAIL_ENABLED) return;
  touched();
  const [pageId, slideId] = target.split('/');
  const pages = pagesFor(theme);
  const page = /^\d+$/.test(pageId) ? Number(pageId) - 1 : pages.findIndex(item => item.id === pageId);
  state.detailTheme = theme;
  state.page = Math.max(0, Math.min(pages.length - 1, page));
  setMode('detail');
  toggleDetailMenu(false);
  renderDetail(0, slideId);
}

function openFaceDetail() {
  enterDetail(state.index, faceFor(state.index, state.face).target);
}

function readDetailRoute() {
  const [id, page, slide] = location.hash.slice(1).split('/');
  const theme = THEMES.findIndex(item => item.id === id);
  if (theme >= 0) enterDetail(theme, [page, slide].filter(Boolean).join('/'));
  else if (state.mode === 'detail') setMode('home');
}

let renderedTopic;
function renderFace() {
  const topic = `${state.index}/${state.face}`;
  if (topic === renderedTopic) return;
  renderedTopic = topic;
  const face = faceFor(state.index, state.face);
  const count = topicCount(state.index);
  $('#home-topic-count').textContent = `${pad2(state.face)} / ${pad2(count - 1)}`;
  $('#topic-prev').disabled = $('#topic-next').disabled = count === 1;
  const heading = $('#home-topic-title');
  heading.textContent = face.title;
  renderHomeContent($('#home-topic-body'), face, pagesFor(state.index), homeFor(state.index).story, reportImageError, heading);
}

// Theme changes are serialized; the latest requested theme wins while animating.
let cube, lastTouch=0, themeRequest=0, faceRequest=0;
let pendingFace = null;
const activePointers=new Set();
const demo={active:true,turns:0,nextAt:Infinity,working:false,generation:0};
async function selectTheme(index,{automatic=false}={}) {
  const request=++themeRequest;
  if(!automatic)touched();
  faceRequest++;
  pendingFace = null;
  stage.dataset.pending='true';
  while(cube.busy || stage.dataset.phase === 'drag') {
    await new Promise(resolve => setTimeout(resolve,40));
    if(request!==themeRequest)return;
  }
  if(request!==themeRequest)return;
  await cube.switchTheme(topicCount(index), () => {
    state.index = index;
    state.face = 0;
    drawCubeFaces();
    renderTheme();
  });
  if (request !== themeRequest) return;
  stage.dataset.pending = 'false';
}

function setMode(mode) {
  if (!DETAIL_ENABLED || state.mode === mode) return;
  const detail = mode === 'detail';
  state.mode = mode;
  stage.dataset.mode = mode;
  reader.inert = !detail;
  $('#detail-controls').hidden = !detail;
  $('#exhibit-console').inert = detail;
  $('#menu').inert = detail;
  cube.setPose(mode);
  if (!detail) {
    detailView.pause();
    toggleDetailMenu(false);
    updateDetailRoute();

  }
}
function touched(){
  lastTouch=performance.now();
  if(demo.active){demo.active=false;demo.generation++;cube?.cancelAutomatic();}
  demo.turns=0;stage.dataset.idle='false';
}
async function advanceDemo(){
  if(demo.working||cube.busy||state.mode!=='home'||stage.dataset.pending==='true')return;
  demo.working=true;const generation=demo.generation;
  demo.nextAt=performance.now()+DEMO_INTERVAL;
  try{
    const count = topicCount(state.index);
    if (count > 1 && demo.turns < 2) {
      const completed = await cube.goTo((cube.front + 1) % count, {duration:.7, automatic:true, direction:1});
      if(completed&&demo.active&&generation===demo.generation)demo.turns++;
    }else{
      await selectTheme((state.index+1)%THEMES.length,{automatic:true});
      if(demo.active&&generation===demo.generation){demo.turns=0;demo.nextAt=performance.now()+DEMO_INTERVAL;}
    }
  }finally{demo.working=false;}
}
function heartbeat(){
  const now=performance.now();
  const timeout = state.mode === 'detail' ? READER_IDLE_AFTER : IDLE_AFTER;
  if(!demo.active&&!activePointers.size&&now-lastTouch>=timeout){
    demo.active=true;demo.turns=0;demo.generation++;
    demo.nextAt=now+DEMO_INTERVAL;stage.dataset.idle='true';
    if(state.mode==='detail')setMode('home');
  }
  if(demo.active&&now>=demo.nextAt)void advanceDemo();
}

async function stepFace(step) {
  touched();
  if (state.mode !== 'home' || stage.dataset.pending === 'true' || stage.dataset.phase === 'drag') return;
  const count = topicCount(state.index);
  if (count < 2) return;
  const request = ++faceRequest;
  const index = ((pendingFace ?? cube.front) + step + count) % count;
  pendingFace = index;
  try {
    while (cube.busy) {
      await new Promise(resolve => setTimeout(resolve, 32));
      if (request !== faceRequest || state.mode !== 'home' || stage.dataset.pending === 'true' ||
          stage.dataset.phase === 'drag') return;
    }
    await cube.goTo(index, {duration:.7, direction:step});
  } finally {
    if (request === faceRequest) pendingFace = null;
  }
}

function bind() {
  let grip=null;
  stage.addEventListener('pointerdown',e=>{
    activePointers.add(e.pointerId);touched();
    if(state.mode!=='home'||e.target.closest('button,#reader,#exhibit-console')||stage.dataset.pending==='true')return;
    if(!cube.hit(e.clientX,e.clientY)||!cube.beginDrag())return;
    grip={id:e.pointerId,x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!grip||grip.id!==e.pointerId)return;
    cube.drag((e.clientX-grip.x)/stageScale,(e.clientY-grip.y)/stageScale);
    grip.x=e.clientX;grip.y=e.clientY;touched();
  });
  const release=e=>{
    if(!grip||grip.id!==e.pointerId)return;grip=null;
    if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
    cube.endDrag();touched();
  };
  stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
  stage.addEventListener('lostpointercapture',release);
  $('#menu').addEventListener('click', e => {
    const button = e.target.closest('button[data-i]');
    if (button && Number(button.dataset.i) !== state.index) void selectTheme(Number(button.dataset.i));
  });
  $('#topic-prev').addEventListener('click', () => void stepFace(-1));
  $('#topic-next').addEventListener('click', () => void stepFace(1));
  if (DETAIL_ENABLED) bindDetail();
  window.addEventListener('keydown', e => {
    touched();
    if (e.target.closest('button') && (e.key === 'Enter' || e.key === ' ')) return;
    if (e.key === 'Escape') {
      if (DETAIL_ENABLED && !detailMenu.hidden) toggleDetailMenu(false, true);
      else if (DETAIL_ENABLED) setMode('home');
      return;
    }
    if (!detailMenu.hidden) return;
    if (DETAIL_ENABLED && e.key === 'Enter' && state.mode === 'home') openFaceDetail();
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const step = e.key === 'ArrowLeft' ? -1 : 1;
    if (state.mode === 'detail') showPage(state.page + step);
    else void stepFace(step);
  });
  stage.addEventListener('wheel',touched,{passive:true});
  const contactEnd=e=>{if(activePointers.delete(e.pointerId))touched();};
  window.addEventListener('pointerup',contactEnd);
  window.addEventListener('pointercancel',contactEnd);
  stage.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('resize',fitStage);
}

function bindDetail() {
  stage.addEventListener('pointerdown', event => {
    if (!detailMenu.hidden && !event.target.closest('#detail-menu, #detail-menu-toggle')) toggleDetailMenu(false);
  });
  let start = null;
  reader.addEventListener('pointerdown', e => {
    if (!detailMenu.hidden || start || e.target.closest('button, summary')) return;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY, carousel: detailView.isCarousel(e.target) };
  });
  window.addEventListener('pointercancel', e => {
    if (start?.id === e.pointerId) start = null;
  });
  window.addEventListener('pointerup', e => {
    if (start?.id !== e.pointerId) return;
    const gesture = start;
    start = null;
    if (state.mode !== 'detail') return;
    const dx = (e.clientX - gesture.x) / stageScale;
    const dy = (e.clientY - gesture.y) / stageScale;
    if (Math.abs(dx) > 115 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const direction = dx < 0 ? 1 : -1;
      if (gesture.carousel) detailView.step(direction);
      else showPage(state.page + direction);
    }
  });
  menuToggle.addEventListener('click', () => toggleDetailMenu(detailMenu.hidden, true));
  detailMenu.addEventListener('click', e => {
    const button = e.target.closest('button[data-i]');
    if (!button) return;
    const theme = Number(button.dataset.i);
    if (theme !== state.detailTheme) enterDetail(theme);
    toggleDetailMenu(false, true);
  });
  $('#detail-prev').addEventListener('click', () => showPage(state.page - 1));
  $('#detail-next').addEventListener('click', () => showPage(state.page + 1));
  $('#btn-detail').addEventListener('click',openFaceDetail);
  $('#detail-home').addEventListener('click', () => setMode('home'));
  window.addEventListener('hashchange', readDetailRoute);
}

// ------------------------------------------------------------------ local folder diagnostics
function updateFolderNotice() {
  const notice = $('#folder-notice');
  notice.hidden = !detailContent.issues.length;
  $('#folder-issue-toggle').textContent = '资料检查 · ' + detailContent.issues.length + ' 项提示';
  const lines = detailContent.issues.map(issue => {
    const item = document.createElement('li');
    item.textContent = issue.file + '：' + issue.message;
    return item;
  });
  $('#folder-issue-list').replaceChildren(...lines);
}

function reportImageError(src) {
  const file = decodeURIComponent(new URL(src, location.href).pathname.slice('/media/'.length));
  if (detailContent.issues.some(issue => issue.file === file)) return;
  detailContent.issues.push({ file, message: '浏览器无法解码图片。请用正常的原图替换，然后刷新。' });
  updateFolderNotice();
}

async function readFolder() {
  try {
    const response = await fetch('/api/exhibit-content', { cache: 'no-store' });
    if (!response.ok) throw new Error('Local folder request failed');
    const data = await response.json();
    if (!data.themes || !data.home || !Array.isArray(data.issues)) throw new Error('Invalid folder response');
    detailContent = data;
  } catch {
    detailContent.issues.push({ file: '本地资料服务', message: '当前无法读取。请双击启动展项，打开本地预览地址后刷新。' });
  }
  updateFolderNotice();
}

// ------------------------------------------------------------------ boot
async function boot() {
  fitStage();
  renderChrome();
  const [background] = await Promise.all([loadImage(BACKGROUND), readFolder()]);
  const capacity = Math.max(...THEMES.map((_, index) => topicCount(index)));
  for (let index = 0; index < capacity; index++) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = FACE_TEXTURE_SIZE;
    cubeFaces.push({ canvas, accents: 0 });
  }
  drawCubeFaces();
  cube = createCube($('#gl'), cubeFaces, topicCount(state.index), background);
  cube.cameraBloomEnabled = true;
  cube.onFace(i=>{state.face=i;renderFace();});
  cube.onPhase(phase => {
    stage.dataset.phase = phase;
    if (DETAIL_ENABLED) $('#btn-detail').disabled = phase !== 'idle';
  });
  window.__kiosk = { snapshot:()=>{
    const detail = state.mode === 'detail';
    const theme = detail ? state.detailTheme : state.index;
    return {theme,face:state.face,topicCount:topicCount(theme),detail:state.page,mode:state.mode,title:detail?L(THEMES[theme].title):faceFor(theme, state.face).title,detailPages:pagesFor(theme).length};
  }, faceImages:()=>cubeFaces.slice(0,topicCount(state.index)).map(({canvas})=>canvas.toDataURL()), demo:()=>({active:demo.active,turns:demo.turns,working:demo.working,nextIn:Math.max(0,demo.nextAt-performance.now()),inactiveFor:performance.now()-lastTouch}) };
  window.__cube = cube; // for diagnostics
  cube.setLayout(1246, 1246);
  fitStage();
  bind();
  $('#folder-issue-toggle').addEventListener('click', event => {
    const issues = $('#folder-issues');
    issues.hidden = !issues.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!issues.hidden));
  });
  renderTheme();
  stage.classList.add('ready');
  lastTouch=performance.now();demo.nextAt=lastTouch+DEMO_INTERVAL;stage.dataset.idle='true';

  if (DETAIL_ENABLED) readDetailRoute();
  setInterval(heartbeat, 100);
}
boot();
