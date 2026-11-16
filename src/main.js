import { SITE, THEMES } from './content.js';
import { FACE_PAGES } from './face-pages.js';
import { DETAIL_PAGES } from './detail-pages.js';
import { drawFaceArt, FACE_MOTIFS } from './face-art.js';
import { createCube, STAGE_W, STAGE_H } from './cube.js';
// Face images are inlined as data URLs at build time so the page also works from file://
import talent from '../assets/faces/v2/talent.jpg';
import platform from '../assets/faces/v2/platform.jpg';
import system from '../assets/faces/v2/system.jpg';
import biomining from '../assets/faces/v2/biomining.jpg';
import standard from '../assets/faces/v2/standard.jpg';
import results from '../assets/faces/v2/results.jpg';

const FACE_SRC = [talent, platform, system, biomining, standard, results];

// ---- timing (seconds) ----
const IDLE_AFTER = 30000;
const DEMO_INTERVAL = 3000;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const SANS = '"HarmonyOS Sans SC","MiSans","PingFang SC","Microsoft YaHei","Noto Sans SC","Source Han Sans SC",sans-serif';
const NUM = '"DIN Alternate","Bahnschrift","DIN Condensed","Roboto Condensed","Arial Narrow",' + SANS;

const state = { lang: 'zh', mode: 'home', index: 0, face: 0, page: 0 };
const L = (o) => (o == null ? '' : typeof o === 'string' ? o : o[state.lang] ?? o.zh);
const pad2 = (n) => String(n + 1).padStart(2, '0');

// ------------------------------------------------------------------ stage
const stage = $('#stage');
let stageScale = 1;
function fitStage() {
  stageScale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  stage.style.transform = `translate(-50%, -50%) scale(${stageScale})`;
  cube?.resize(stageScale);
}

// ------------------------------------------------------------------ cube face textures
const TEX = 2048;
const CELL = TEX / 3;
const faceCanvases = THEMES.map(() => Object.assign(document.createElement('canvas'), { width: TEX, height: TEX }));
const faceImages = [];

function drawFace(i) {
  const th = THEMES[state.index], face = FACE_PAGES[state.index][i];
  const ctx = faceCanvases[i].getContext('2d'), img = faceImages[state.index];
  ctx.clearRect(0,0,TEX,TEX);
  drawFaceArt(ctx,state.index,i,img);
  const wash=ctx.createLinearGradient(0,0,0,TEX);
  wash.addColorStop(0,'rgba(1,25,45,.32)');wash.addColorStop(.4,'rgba(1,25,45,0)');
  wash.addColorStop(.66,'rgba(1,25,45,.08)');wash.addColorStop(1,'rgba(1,25,45,.78)');
  ctx.fillStyle=wash;ctx.fillRect(0,0,TEX,TEX);
  ctx.textBaseline='middle';ctx.fillStyle='#f2fbff';ctx.shadowColor='#082c49';ctx.shadowBlur=12;
  ctx.textAlign='left';ctx.font=`500 76px ${SANS}`;ctx.fillText(L(th.title),74,136);
  ctx.font=`400 56px ${NUM}`;ctx.fillStyle='#beeeff';ctx.fillText(`0${i+1} / 06`,74,238);
  // Each label lives inside a tile; seams never cut through a word.
  const titleX=TEX/2,titleY=CELL*2.5;
  ctx.textAlign='center';ctx.fillStyle='#fff';let size=112;
  ctx.font=`650 ${size}px ${SANS}`;
  while(ctx.measureText(face.title).width>CELL-68){size-=2;ctx.font=`650 ${size}px ${SANS}`;}
  ctx.fillText(face.title,titleX,titleY);
  ctx.font=`500 86px ${SANS}`;
  while(ctx.measureText(face.metric).width>CELL-110){size-=2;ctx.font=`500 ${Math.max(44,size)}px ${SANS}`;}
  ctx.fillStyle='#bbf2ff';ctx.fillText(face.metric,CELL/2,CELL*2.5-48);
  ctx.font=`400 42px ${SANS}`;ctx.fillStyle='#e0eff7';ctx.fillText(face.label,CELL/2,CELL*2.5+68,CELL-100);
  ctx.font=`500 54px ${SANS}`;ctx.fillText('拖动探索',CELL*2.5,CELL*2.5-30);
  ctx.font=`400 44px ${SANS}`;ctx.fillStyle='#b6d9eb';ctx.fillText('左右拖动',CELL*2.5,CELL*2.5+58);
  ctx.shadowBlur=0;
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

function statHTML(s) {
  const v = L(s.v);
  const numeric = /^\d/.test(v) && !/[A-Za-z—]/.test(v);
  return `<div class="stat ${numeric ? '' : 'word'} ${s.wide ? 'wide' : ''}">
    <div class="stat-v"><span class="num" ${numeric ? `data-count="${esc(v)}"` : ''}>${esc(v)}</span>${s.u && L(s.u) ? `<span class="unit">${esc(L(s.u))}</span>` : ''}</div>
    ${L(s.l) ? `<div class="stat-l">${esc(L(s.l))}</div>` : ''}
    ${s.n ? `<div class="stat-n">${esc(L(s.n))}</div>` : ''}
  </div>`;
}

function sectionHTML(s) {
  const grow = s.grow ? ` style="flex:${s.grow} 1 0"` : '';
  switch (s.type) {
    case 'stats':
      return `<div class="sec stats cols-${s.cols} ${s.words ? 'words' : ''}"${grow}>${s.items.map(statHTML).join('')}</div>
        ${s.cap ? `<p class="sec-cap">${esc(L(s.cap))}</p>` : ''}`;
    case 'cards':
      return `<div class="sec cards cols-${s.cols} ${s.center ? 'vcenter' : ''}"${grow}>${s.items.map((c) => `
        <article class="card">
          <span class="tag">${esc(L(c.k))}</span>
          <h3>${esc(L(c.t))}</h3>
          ${c.d ? `<p>${esc(L(c.d))}</p>` : ''}
          ${c.list ? `<ul>${c.list.map((li) => `<li>${esc(L(li))}</li>`).join('')}</ul>` : ''}
        </article>`).join('')}</div>`;
    case 'feature':
      return `<div class="sec feature ${s.code ? 'code' : ''}">
        <div class="feature-v"><span class="num" ${s.code ? '' : `data-count="${esc(s.v)}"`}>${esc(s.v)}</span>${s.u ? `<span class="unit">${esc(L(s.u))}</span>` : ''}</div>
        <div class="feature-b"><h3>${esc(L(s.t))}</h3><p>${esc(L(s.d))}</p></div>
      </div>`;
    case 'lead':
      return `<div class="sec lead"><span class="tag">${esc(L(s.k))}</span><h3>${esc(L(s.t))}</h3><p>${esc(L(s.d))}</p></div>`;
    case 'heading':
      return `<div class="sec heading"><h3>${esc(L(s.t))}</h3><p>${esc(L(s.s))}</p></div>`;
    case 'flow':
      return `<div class="sec flow">${s.items.map((x) => `<span>${esc(L(x))}</span>`).join('<i></i>')}</div>`;
    case 'chips':
      return `<div class="sec chips"><p>${esc(L(s.label))}</p><div>${s.items.map((x) => `<span>${esc(L(x))}</span>`).join('')}</div></div>`;
    case 'photo':
      return `<figure class="sec photo"${grow}>
        <div class="photo-frame" style="height:${s.h}px"><img src="${s.src}" alt="" style="object-fit:${s.fit || 'cover'};object-position:${s.pos || '50% 50%'}"></div>
        <figcaption>${esc(L(s.cap))}</figcaption></figure>`;
    case 'row':
      return `<div class="sec row">${s.items.map(sectionHTML).join('')}</div>`;
    default:
      return '';
  }
}

function countUp(scope) {
  if (!scope) return;
  scope.querySelectorAll('[data-count]').forEach((el) => {
    const m = el.dataset.count.match(/^(\d+)(.*)$/);
    if (!m) return;
    const end = +m[1];
    const t0 = performance.now();
    const dur = 900 + Math.min(700, end * 3);
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + m[2];
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function restart(el) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }

// Text that does not depend on the theme.
function renderChrome() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  stage.dataset.lang = state.lang;
  $('#brand').textContent = L(SITE.brand);
  $('#mast-title').textContent = L(SITE.title);
  $('#th-brand').textContent = `${L(SITE.brand)} · ${L(SITE.title)}`;
  $('#btn-home span').textContent = '返回魔方';

  $('#menu').innerHTML = THEMES.map((th, i) => `<button data-i="${i}"><em>${pad2(i)}</em>${esc(L(th.title))}</button>`).join('');
}

function renderTheme() {
  const th = THEMES[state.index];

  $$('#menu button').forEach((b) => b.classList.toggle('on', +b.dataset.i === state.index));

  // home: the theme is named just above the menu; its key figures sit below, to be seen from a distance
  $('#cap-index').innerHTML = `${pad2(state.index)}<small> / 06</small>`;
  $('#cap-title').textContent = L(th.title);
  
  $('#cap-tagline').textContent = L(th.tagline);
  const fig = $('#figures');
  fig.innerHTML = th.stats.map(statHTML).join('');
  fig.className = `n${th.stats.length}`;

  restart($('#cap'));
  restart(fig);
  if (state.mode === 'home') countUp(fig);

  // detail: header at the top, pages at eye level, page tabs in the control band
  $('#th-index').textContent = pad2(state.index);
  $('#th-title').textContent = L(th.title);
  
  $('#th-tagline').textContent = L(th.tagline);
  restart($('#thead'));
  $('#pages').innerHTML = DETAIL_PAGES[state.index].map(p => `<div class="page detail-${p.layout}"><div class="page-body" data-zoom="1">${p.sections.map(sectionHTML).join('')}</div></div>`).join('');
  $('#tabs').innerHTML = '<button data-step="-1">← 上一页</button><span id="detail-position"></span><button data-step="1">下一页 →</button>';
  fitPages();
  showPage(0);
  renderFace();
}

// Every page must fit the reader without scrolling. A sparse page may ask to be enlarged
// (zoom in content.js); any page that would overflow is shrunk until it fits.
function fitPages() {
  $$('#pages .page').forEach((page) => {
    const body = page.firstElementChild;
    const cs = getComputedStyle(page);
    const room = page.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    let zoom = +body.dataset.zoom || 1;
    body.style.zoom = zoom;
    for (let i = 0; i < 5; i++) {
      const wide = body.scrollWidth / body.clientWidth; // a long word pushing a card past the edge
      const tall = body.getBoundingClientRect().height / stageScale / room;
      if (wide <= 1.004 && tall <= 1.001) break;
      zoom /= Math.min(1.6, Math.max(wide, tall) * 1.015);
      body.style.zoom = zoom;
    }
  });
}

function showPage(n) {
  const pages=DETAIL_PAGES[state.index],theme=THEMES[state.index];
  state.page=Math.max(0,Math.min(pages.length-1,n));
  $$('#pages .page').forEach((el,i)=>{el.classList.toggle('on',i===state.page);el.classList.toggle('before',i<state.page);});
  $('#page-label').textContent=pages[state.page].label;
  $('#page-count').textContent=pages.length===1?'主题全览':`${state.page+1} / ${pages.length}`;
  $('#detail-position').textContent=pages.length===1?'主题全览':`${state.page+1} / ${pages.length}`;
  $$('#tabs button').forEach(b=>{
    b.hidden=pages.length===1;
    b.disabled=+b.dataset.step<0?state.page===0:state.page===pages.length-1;
  });
  $('#th-title').textContent=L(theme.title);
  $('#th-brand').textContent='中国稀土集团 · 创新驱动';
  $('#th-tagline').textContent=L(theme.tagline);
  if(state.mode==='detail')countUp($('#pages .page.on'));
}

function renderFace() {
  const face=FACE_PAGES[state.index][state.face];
  $('#cap-tagline').textContent=face.summary;
}

// Theme changes are serialized; the latest requested theme wins while animating.
let cube, lastTouch=0, themeRequest=0;
const activePointers=new Set();
const demo={active:true,turns:0,nextAt:Infinity,working:false,generation:0};
async function selectTheme(index,{automatic=false}={}) {
  const request=++themeRequest;
  if(!automatic)touched();
  stage.dataset.pending='true';
  while(cube.busy) { await new Promise(r=>setTimeout(r,40)); if(request!==themeRequest)return; }
  if(request!==themeRequest)return;
  await cube.switchTheme(()=>{
    state.index=index;state.face=0;state.page=0;
    faceCanvases.forEach((_,i)=>drawFace(i));renderTheme();
  });
  if(request===themeRequest)stage.dataset.pending='false';
}
function setMode(mode) {
  if(state.mode===mode)return;
  if(mode==='detail' && (cube.busy || stage.dataset.pending==='true'))return;
  state.mode=mode;stage.dataset.mode=mode;cube.setPose(mode);
  if(mode==='detail'){showPage(0);}
  else {restart($('#cap'));restart($('#figures'));countUp($('#figures'));}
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
    if(demo.turns<2){
      const completed=await cube.goTo((cube.front+1)%6,{duration:.7,automatic:true});
      if(completed&&demo.active&&generation===demo.generation)demo.turns++;
    }else{
      await selectTheme((state.index+1)%THEMES.length,{automatic:true});
      if(demo.active&&generation===demo.generation){demo.turns=0;demo.nextAt=performance.now()+DEMO_INTERVAL;}
    }
  }finally{demo.working=false;}
}
function heartbeat(){
  const now=performance.now();
  if(!demo.active&&!activePointers.size&&now-lastTouch>=IDLE_AFTER){
    demo.active=true;demo.turns=0;demo.generation++;
    demo.nextAt=now+DEMO_INTERVAL;stage.dataset.idle='true';
    if(state.mode==='detail')setMode('home');
  }
  if(demo.active&&now>=demo.nextAt)void advanceDemo();
}

function turnFace(step) {
  touched();
  if(state.mode!=='home'||cube.busy||cube.check().dragging||stage.dataset.pending==='true')return;
  void cube.goTo((cube.front+step+6)%6,{duration:.7});
}
function bind() {
  let grip=null;
  stage.addEventListener('pointerdown',e=>{
    activePointers.add(e.pointerId);touched();
    if(state.mode!=='home'||e.target.closest('button,#reader')||stage.dataset.pending==='true')return;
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
  const reader=$('#reader');let start=null;
  reader.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY};});
  reader.addEventListener('pointercancel',()=>{start=null;});
  reader.addEventListener('pointerup',e=>{
    if(!start)return;const dx=(e.clientX-start.x)/stageScale,dy=(e.clientY-start.y)/stageScale;start=null;
    if(Math.abs(dx)>120&&Math.abs(dx)>Math.abs(dy)*1.5)showPage(state.page+(dx<0?1:-1));
  });
  $('#menu').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(b)selectTheme(+b.dataset.i);});
  $('#tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-step]');if(b)showPage(state.page+Number(b.dataset.step));});
  $('#cube-prev').addEventListener('click',()=>turnFace(-1));
  $('#cube-next').addEventListener('click',()=>turnFace(1));
  $('#btn-detail').addEventListener('click',()=>setMode('detail'));
  $('#btn-home').addEventListener('click',()=>setMode('home'));
  window.addEventListener('keydown',e=>{
    touched();if(e.target.closest('button') && e.key==='Enter')return;
    if(e.key==='Escape')setMode('home');
    if(e.key==='Enter')setMode(state.mode==='home'?'detail':'home');
    if(!e.key.startsWith('Arrow'))return;e.preventDefault();
    if(state.mode==='detail'){showPage(state.page+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1));return;}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')turnFace(e.key==='ArrowLeft'?-1:1);
  });
  stage.addEventListener('wheel',touched,{passive:true});
  const contactEnd=e=>{if(activePointers.delete(e.pointerId))touched();};
  window.addEventListener('pointerup',contactEnd);
  window.addEventListener('pointercancel',contactEnd);
  stage.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('resize',()=>{fitStage();fitPages();});
}

// ------------------------------------------------------------------ boot
async function boot() {
  fitStage();
  renderChrome();
  const imgs = await Promise.all(FACE_SRC.map(loadImage));
  imgs.forEach((im, i) => { faceImages[i] = im; });
  if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
  THEMES.forEach((_, i) => drawFace(i));
  cube = createCube($('#gl'), faceCanvases, 0);
  cube.onFace(i=>{state.face=i;renderFace();});
  cube.onPhase(phase=>{stage.dataset.phase=phase;$('#btn-detail').disabled=phase!=='idle';});
  window.__kiosk = { snapshot:()=>({theme:state.index,face:cube.front,detail:state.page,mode:state.mode,title:state.mode==='detail'?L(THEMES[state.index].title):FACE_PAGES[state.index][cube.front].title,detailPages:DETAIL_PAGES[state.index].length,motifs:FACE_MOTIFS[state.index]}), faceImages:()=>faceCanvases.map(c=>c.toDataURL()), demo:()=>({active:demo.active,turns:demo.turns,working:demo.working,nextIn:Math.max(0,demo.nextAt-performance.now()),inactiveFor:performance.now()-lastTouch}) };
  window.__cube = cube; // for diagnostics
  // the cube follows the same height reference as the rest of the layout (see --band in styles.css)
  const band = parseFloat(getComputedStyle(stage).getPropertyValue('--band')) || 2400;
  cube.setLayout(1200, 1200);
  fitStage();
  bind();
  renderTheme();
  stage.classList.add('ready');
  lastTouch=performance.now();demo.nextAt=lastTouch+DEMO_INTERVAL;stage.dataset.idle='true';

  setInterval(heartbeat, 100);
}
boot();
