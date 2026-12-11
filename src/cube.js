// The Rubik's Cube: 27 glass pieces, six themed faces, layer-twist transitions,
// and the light that runs through it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { U, ADD, tileMaterial, bodyMaterial, floorMaterial } from './shaders.js';
import { createGlow } from './glow.js';
import { createReflection } from './reflection.js';
import { createCameraBloom } from './camera-bloom.js';
import { createThemeBurstLight, THEME_APEX_SECONDS, THEME_BURST_SECONDS } from './theme-burst-light.js';
import { createBurstTrails } from './burst-trails.js';
import { compileMoves, samplePiece, yawAt, planTransfers } from './gesture-plan.js';
import { GESTURE_RECIPES } from './gesture-recipes.js';

export const STAGE_W = 2160;
export const STAGE_H = 3840;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const AXES = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) };
const qAxis = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(AXES[axis], angle);
const H = Math.PI / 2;

// Face i carries theme i. n = outward normal, u/v = image right/up on the solved cube,
// q = whole-cube orientation that brings this face to the front, upright.
const FACES = [
  { n: V(0, 0, 1), u: V(1, 0, 0), v: V(0, 1, 0), q: new THREE.Quaternion() },
  { n: V(1, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0), q: qAxis('y', -H) },
  { n: V(0, 0, -1), u: V(-1, 0, 0), v: V(0, 1, 0), q: qAxis('y', 2 * H) },
  { n: V(-1, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0), q: qAxis('y', H) },
  { n: V(0, 1, 0), u: V(1, 0, 0), v: V(0, 0, -1), q: qAxis('x', H) },
  { n: V(0, -1, 0), u: V(1, 0, 0), v: V(0, 0, 1), q: qAxis('x', -H) },
];

const GENERATORS = [
  ['y', 1], ['y', -1], ['x', 1], ['x', -1], ['z', 1], ['z', -1],
].map(([axis, dir]) => ({ axis, dir, q: qAxis(axis, dir * H) }));

const sameRot = (a, b) => Math.abs(a.dot(b)) > 0.999;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function roundedRectShape(s, r) {
  const h = s / 2;
  const sh = new THREE.Shape();
  sh.moveTo(-h + r, -h);
  sh.lineTo(h - r, -h); sh.absarc(h - r, -h + r, r, -H, 0, false);
  sh.lineTo(h, h - r); sh.absarc(h - r, h - r, r, 0, H, false);
  sh.lineTo(-h + r, h); sh.absarc(-h + r, h - r, r, H, 2 * H, false);
  sh.lineTo(-h, -h + r); sh.absarc(-h + r, -h + r, r, 2 * H, 3 * H, false);
  return sh;
}

export function createCube(canvas, faces, initialPageCount, backgroundImage = null) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const glow = createGlow(renderer);
  let cameraBloom = null;
  let cameraBloomEnabled = false;
  let reflectionEnabled = true;

  const scene = new THREE.Scene();
  const FOV = 28;
  const DIST = 18.5;
  const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const camera = new THREE.PerspectiveCamera(FOV, STAGE_W / STAGE_H, 4, 60);
  camera.position.set(0, 0, DIST);
  U.uFullProjection.value.copy(camera.projectionMatrix);
  if (backgroundImage) {
    const background = new THREE.Texture(backgroundImage);
    background.colorSpace = THREE.SRGBColorSpace;
    background.needsUpdate = true;
    U.uBackdrop.value = background;
    U.uHasBackdrop.value = 1;
  }
  const UNIT_PX = STAGE_H / (2 * DIST * TAN); // px per world unit at z=0

  // --- cube ------------------------------------------------------------
  const pivot = new THREE.Group(); // position / scale / sway
  const root = new THREE.Group(); // cubies live here
  pivot.add(root);
  scene.add(pivot);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  let pageCount = initialPageCount;
  const mod = index => (index % pageCount + pageCount) % pageCount;
  const textures = faces.map(({ canvas }) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  });
  const TILE = .952; // a hairline gap reveals each glass bevel
  const TILE_R = .038;
  const accentMasks = faces.map(face => ({ value: face.accents }));
  function refreshTextures() {
    faces.slice(0, pageCount).forEach((face, index) => {
      accentMasks[index].value = face.accents;
      textures[index].needsUpdate = true;
    });
  }
  const tileMats = textures.map((map, index) => tileMaterial(map, TILE / 2, TILE_R, accentMasks[index]));
  const tileShape = roundedRectShape(TILE, TILE_R);
  // assembled, neighbouring pieces share faces, so only front faces are drawn; apart, the glass shows both sides
  const bodyFront = bodyMaterial();
  bodyFront.side = THREE.FrontSide;
  const bodyBoth = bodyMaterial();
  const bodyGeo = new RoundedBoxGeometry(.973, .973, .973, 2, .043);

  const cubies = [];
  const bodies = [];
  const tiles = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const cubie = new THREE.Group();
    cubie.position.set(x, y, z);
    cubie.userData.home = V(x, y, z);
    const vis = new THREE.Group(); // visual offset used when the cube flies apart
    cubie.add(vis);
    cubie.userData.vis = vis;
    const pieceGeometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(bodyGeo.attributes)) pieceGeometry.setAttribute(name, attribute);
    pieceGeometry.setIndex(bodyGeo.index);
    const pieceIndex = (geometry) => new THREE.BufferAttribute(
      new Float32Array(geometry.attributes.position.count).fill(cubies.length), 1);
    pieceGeometry.setAttribute('aPiece', pieceIndex(pieceGeometry));
    const body = new THREE.Mesh(pieceGeometry, bodyFront);
    vis.add(body);
    bodies.push(body);
    const pos = V(x, y, z);
    FACES.forEach((f, i) => {
      if (pos.dot(f.n) < 0.5) return;
      const geo = new THREE.ShapeGeometry(tileShape, 6);
      const p = geo.attributes.position;
      const uv = geo.attributes.uv;
      const local = new Float32Array(p.count * 2);
      const cubiePositions = new Float32Array(p.count * 3);
      const cu = pos.dot(f.u);
      const cv = pos.dot(f.v);
      for (let k = 0; k < p.count; k++) {
        local[k * 2] = p.getX(k); local[k * 2 + 1] = p.getY(k);
        uv.setXY(k, (cu + p.getX(k) + 1.5) / 3, (cv + p.getY(k) + 1.5) / 3);
        cubiePositions[k * 3] = f.u.x * p.getX(k) + f.v.x * p.getY(k) + f.n.x * .502;
        cubiePositions[k * 3 + 1] = f.u.y * p.getX(k) + f.v.y * p.getY(k) + f.n.y * .502;
        cubiePositions[k * 3 + 2] = f.u.z * p.getX(k) + f.v.z * p.getY(k) + f.n.z * .502;
      }
      geo.setAttribute('aOldUv', uv.clone());
      geo.setAttribute('aTile', new THREE.BufferAttribute(local, 2));
      geo.setAttribute('aPiece', pieceIndex(geo));
      geo.setAttribute('aCubiePosition', new THREE.BufferAttribute(cubiePositions, 3));
      geo.setAttribute('aRevealDelay', new THREE.BufferAttribute(new Float32Array(p.count).fill((cubies.length % 3) * .06 + (y+1)*.03), 1));
      const page = mod(i);
      const m = new THREE.Mesh(geo, tileMats[page]);
      m.matrixAutoUpdate = false;
      m.matrix.makeBasis(f.u, f.v, f.n).setPosition(f.n.clone().multiplyScalar(0.502));
      vis.add(m);
      const homeUV = [(cu+1.5)/3,1/3,0,(cv+1.5)/3,0,1/3];
      tiles.push({index:tiles.length,cubie:cubies.length,mesh:m,n:f.n,u:f.u,v:f.v,homeSlot:i,homeUV,descriptor:{page,uv:homeUV}});
    });
    root.add(cubie);
    cubies.push(cubie);
  }

  // --- light -----------------------------------------------------------
  const glowTex = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.12, 'rgba(200,230,255,0.5)');
    gr.addColorStop(0.35, 'rgba(150,200,255,0.16)');
    gr.addColorStop(0.65, 'rgba(130,185,255,0.04)');
    gr.addColorStop(1, 'rgba(120,180,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const sprite = (color) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity: 0, ...ADD }));

  // Soft light separates the glass from the backdrop, even as pieces move.
  const halo = sprite(0x3f8ff0);
  const nucleus = sprite(0xb9ddff);
  pivot.add(halo, nucleus);

  const reflection = createReflection(renderer, scene, camera, root, STAGE_W, STAGE_H);

  // The disc of light under the cube, with rings rippling outward. It faces the viewer and
  // follows the cube's height and size without turning with it.
  const floor = new THREE.Group();
  const floorDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMaterial());
  floorDisc.position.set(0, -1.90, -.35);
  floorDisc.scale.set(5.9, .64, 1);
  floor.add(floorDisc);
  scene.add(floor);
  const shock = { start: -9, power: 0 };
  const fireShock = power => { shock.start = now; shock.power = power; };
  const SHOCK_SECONDS = 1.6;
  const themeBurstLight = createThemeBurstLight(scene, cubies.map(piece => piece.userData.vis));
  const trails = createBurstTrails(scene, cubies.map(piece => piece.userData.vis));

  const fx = { activity: 0, apart: 0, rate: .22, both: false };
  const pulse = { start: -9, strength: 0 };
  const sweep = { start: -9 };
  const firePulse = (strength) => { pulse.start = now; pulse.strength = strength; sweep.start = now + .05; };

  function stepLight(t, dt) {
    const working = (activePlan && progress>0 && progress<1) || burst.turning ? 1 : 0;
    fx.activity += (working - fx.activity) * (1 - Math.exp(-dt * 7));
    const rate = .22 + .7 * fx.activity + .9 * fx.apart;
    fx.rate += (rate - fx.rate) * (1 - Math.exp(-dt * 6));
    U.uFlow.value += fx.rate * dt;
    if (U.uFlow.value > 512 && fx.activity < .005 && fx.apart === 0) U.uFlow.value -= 512; // keep precision over long days

    const k = (t - pulse.start) / 0.9;
    const live = k >= 0 && k <= 1;
    const flash = live ? pulse.strength * Math.max(0, 1 - k * 1.6) : 0;
    const sk = (t - sweep.start) / 1.3;
    if (!busy && !dragging && sk > 11.5) sweep.start = t; // an occasional glint while the cube is still

    U.uEnergy.value = fx.activity;
    U.uApart.value = fx.apart;
    U.uFlash.value = flash;
    U.uSweep.value = sk >= 0 && sk <= 1 ? -3.6 + 7.2 * ease(sk) : -9;
    U.uScale.value = pivot.scale.x;
    U.uCenter.value.set(0, pivot.position.y, -DIST);
    pivot.updateMatrixWorld(true);
    U.uInvPivot.value.copy(pivot.matrixWorld).invert();
    themeBurstLight.update(pivot.position, burst.active, burst.active ? burst.flightTime : t - burst.start, fx.apart, burst.start);
    glow.strength.value = 1.01 + .04 * Math.sin(t * .85) + .21 * flash;

    const both = fx.apart > 0.05;
    if (both !== fx.both) { fx.both = both; for (const b of bodies) b.material = both ? bodyBoth : bodyFront; }

    halo.scale.setScalar(7.4 + .85 * fx.activity + 1.2 * fx.apart);
    halo.material.opacity = .11 + .012 * Math.sin(t * .85) + (burst.active ? .018 : .08) * fx.apart;
    nucleus.scale.setScalar(1.1 + 1.4 * fx.apart);
    nucleus.material.opacity = burst.active ? 0 : .27 * fx.apart;

  }

  // All visible motion and hidden sticker transfers are evaluated from the
  // same scalar. No solver, timers, or random choices run after a drag.
  const IDENT = new THREE.Quaternion();
  const DRAG_DISTANCE = 960, SNAP_DURATION = .16;
  let now=0,front=0,busy=false,dragging=false;
  let onFace=()=>{},onPhase=()=>{},snap=null;
  let gesture=null,activePlan=null,progress=0,signedTravel=0,sequence=0,lastRecipe=[];
  const burst={active:false,start:0,done:null};
  const tumble={start:0,end:0,dir:1};
  function selectFace(index){if(front!==index){front=index;onFace(index);}}
  function descriptor(tile,d){
    if(tile.descriptor===d)return;
    tile.descriptor=d;tile.mesh.material=tileMats[d.page];
    const uv=tile.mesh.geometry.attributes.uv,local=tile.mesh.geometry.attributes.aTile;
    const [a,b,c,d0,e,f]=d.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,a+b*local.getX(i)+c*local.getY(i),d0+e*local.getX(i)+f*local.getY(i));
    uv.needsUpdate=true;
  }
  function capture(){return {face:front,base:cubies.map(c=>({p:c.position.clone(),q:c.quaternion.clone()})),decals:tiles.map(t=>t.descriptor),plans:{}};}
  function restore(g){
    root.quaternion.identity();
    cubies.forEach((c,i)=>{c.position.copy(g.base[i].p);c.quaternion.copy(g.base[i].q);});
    tiles.forEach((t,i)=>descriptor(t,g.decals[i]));selectFace(g.face);
  }
  function prepare(g,direction,target=mod(g.face+direction),recipeIndex=sequence){
    const key=direction+':'+target;if(g.plans[key])return g.plans[key];
    const variants=GESTURE_RECIPES[direction];
    const recipe=variants[recipeIndex%variants.length];
    const plan=compileMoves(g.base,direction,recipe);
    const transfers=planTransfers(plan,tiles);
    if(!transfers)throw new Error('Gesture recipe has no hidden transfer window');
    plan.source=g;plan.target=target;plan.recipe=recipe;
    plan.transfers=transfers.map(t=>({...t,descriptor:{page:target,uv:[(t.end.center.x+1.5)/3,t.end.u.x/3,t.end.v.x/3,(t.end.center.y+1.5)/3,t.end.u.y/3,t.end.v.y/3]}}));
    g.plans[key]=plan;return plan;
  }
  function applyPlan(plan,p){
    activePlan=plan;progress=Math.max(0,Math.min(1,p));lastRecipe=plan.recipe;
    root.quaternion.copy(yawAt(plan,progress));
    cubies.forEach((c,i)=>{const pose=samplePiece(plan,i,progress);c.position.copy(pose.p);c.quaternion.copy(pose.q);});
    // A per-sticker descriptor is replaced only at its precomputed, back-facing
    // point. Reversing the gesture crosses the same hidden point in reverse.
    const changes=new Map(plan.transfers.map(t=>[t.tile,progress>=t.cut?t.descriptor:plan.source.decals[t.tile.index]]));
    tiles.forEach((tile,i)=>descriptor(tile,changes.get(tile)||plan.source.decals[i]));
    selectFace(progress>=.5?plan.target:plan.source.face);
  }
  function endpoint(plan){
    const yaw=yawAt(plan,1);
    const base=cubies.map((_,i)=>{
      const pose=samplePiece(plan,i,1);pose.p.applyQuaternion(yaw);pose.q.premultiply(yaw).normalize();
      pose.p.set(Math.round(pose.p.x),Math.round(pose.p.y),Math.round(pose.p.z));return pose;
    });
    const decals=[...plan.source.decals];
    plan.transfers.forEach(t=>{decals[t.tile.index]=t.descriptor;});
    return {face:plan.target,base,decals,plans:{}};
  }
  function startGesture(){
    gesture={nodes:new Map([[0,capture()]]),edges:new Map(),position:0,seed:sequence};
    signedTravel=0;progress=0;
  }
  function ensureEdge(index){
    if(gesture.edges.has(index))return gesture.edges.get(index);
    if(!gesture.nodes.has(index)&&!gesture.nodes.has(index+1))ensureEdge(index>=0?index-1:index+1);
    const from=gesture.nodes.has(index)?index:index+1,direction=from===index?1:-1;
    const node=gesture.nodes.get(from);
    const plan=prepare(node,direction,mod(node.face+direction),gesture.seed+Math.abs(from));
    plan.from=from;plan.to=from+direction;
    gesture.edges.set(index,plan);gesture.nodes.set(plan.to,endpoint(plan));
    return plan;
  }
  function applyTravel(value){
    const integer=Math.round(value);
    if(Math.abs(value-integer)<1e-8){
      if(!gesture.nodes.has(integer))ensureEdge(integer>0?integer-1:integer);
      restore(gesture.nodes.get(integer));activePlan=null;progress=0;value=integer;
    }else{
      const plan=ensureEdge(Math.floor(value));
      applyPlan(plan,(value-plan.from)*plan.direction);
    }
    gesture.position=value;signedTravel=value;
  }
  function finishGesture(target){
    applyTravel(target);sequence+=Math.abs(target);
    gesture=null;activePlan=null;progress=0;signedTravel=0;busy=false;onPhase('idle');
  }
  function stepSnap(){
    if(!snap)return;
    const current=snap,k=Math.min(1,(now-current.start)/current.duration);
    applyTravel(current.from+(current.to-current.from)*ease(k));
    if(k===1){snap=null;finishGesture(current.to);current.resolve(true);}
  }
  function settle(to,{duration=SNAP_DURATION,automatic=false}={}){
    if(!gesture)return Promise.resolve(true);
    if(Math.abs(gesture.position-to)<.00001){finishGesture(to);return Promise.resolve(true);}
    busy=true;onPhase('snap');
    return new Promise(resolve=>{snap={from:gesture.position,to,start:now,duration,automatic,resolve};});
  }
  function beginDrag(){
    if(pageCount < 2 || burst.active||openTarget||openAmount>.01||dragging)return false;
    if(snap){const old=snap;snap=null;busy=false;old.resolve(false);}
    if(busy)return false;
    if(!gesture)startGesture();
    dragging=true;onPhase('drag');return true;
  }
  function drag(dx,dy){
    if(!dragging||!dx)return;
    applyTravel(gesture.position+dx/DRAG_DISTANCE);
  }
  function endDrag(){if(!dragging)return;dragging=false;return settle(Math.round(gesture.position));}
  function goTo(index, {direction: requestedDirection, ...options} = {}){
    if(busy||dragging)return Promise.resolve(false);
    index=mod(index);if(index===front)return Promise.resolve(true);
    startGesture();
    const delta = mod(index - front);
    const direction = requestedDirection ?? (delta <= pageCount / 2 ? 1 : -1);
    const plan=prepare(gesture.nodes.get(0),direction,index,gesture.seed);
    plan.from=0;plan.to=direction;
    gesture.edges.set(direction>0?0:-1,plan);gesture.nodes.set(direction,endpoint(plan));
    return settle(direction,options);
  }
  function cancelAutomatic(){
    if(!snap?.automatic)return;
    const current=snap;snap=null;current.resolve(false);
    // Keep the current pose and allow an immediate pointer drag to take over.
    // A simple tap gets a quick nearest-page settle, never another demo turn.
    void settle(Math.round(gesture.position));
  }
  // Stable slots preserve the outline of the cloud even when paths and spins vary.
  const burstLayout=cubies.map((_,i)=>{
    const slot=(i*11+7)%27,angle=slot*Math.PI*(3-Math.sqrt(5))+.26;
    const radius=Math.sqrt((slot+.35)/27);
    const noise=n=>Math.sin((i+1)*n);
    return {
      target:V(Math.cos(angle)*radius,Math.sin(angle)*2.24*radius,(i%3-1)*.85+noise(2.17)*.28),
      arc:V(noise(1.31)*.32,noise(2.83)*.24,noise(3.7)*.22),
      delay:.025+(noise(1.79)+1)*.065,
      scale:.82+(noise(2.39)+1)*.065,
    };
  });
  // Equalise the two wings of the staggered cloud and limit horizontal overshoot.
  const spreadX = 4.42;
  const leftRadius = Math.max(...burstLayout.map(piece => -piece.target.x));
  const rightRadius = Math.max(...burstLayout.map(piece => piece.target.x));
  for (const piece of burstLayout) {
    piece.target.x *= spreadX / (piece.target.x < 0 ? leftRadius : rightRadius);
    piece.arc.x *= 1 - .85 * Math.abs(piece.target.x) / spreadX;
  }
  const { randFloat, smoothstep, clamp } = THREE.MathUtils;
  function createBurstFlights() {
    return burstLayout.map(layout => {
      const heading = randFloat(0, Math.PI * 2);
      const edgeRoom = 1 - .88 * Math.abs(layout.target.x) / spreadX;
      const axis = V(Math.cos(heading), Math.sin(heading), randFloat(-.68, .68)).normalize();
      return {
        target: layout.target,
        arc: layout.arc.clone().add(V(randFloat(-.31, .31) * edgeRoom, randFloat(-.23, .23), randFloat(-.25, .25))),
        launch: Math.max(.013, layout.delay * .94 + randFloat(-.029, .035)),
        apex: THEME_APEX_SECONDS + .44 * (layout.delay - .09) + randFloat(-.046, .046),
        scale: layout.scale,
        axis,
        direction: Math.random() < .5 ? -1 : 1,
        spinBias: randFloat(.025, .18),
        bank: randFloat(-.72, .72),
      };
    });
  }
  const inversePivot = new THREE.Quaternion();
  const inverseRoot = new THREE.Quaternion();
  const inversePiece = new THREE.Quaternion();
  const bankRotation = new THREE.Quaternion();
  const localAxis = new THREE.Vector3();
  const localBank = new THREE.Vector3();
  const target = new THREE.Vector3();
  let oldTextures=[],themeMaterials=[];
  // changedFaces: the faces whose artwork change() redraws (all by default). Only those are
  // snapshotted and re-uploaded, which keeps the first frame of the transition light.
  let oldCopies=[];
  function switchTheme(nextPageCount, change, changedFaces=null){
    if(busy||dragging)return Promise.resolve(false);
    busy=true;onPhase('theme');
    const changed=index=>!changedFaces||changedFaces.includes(index);
    oldCopies=[];
    oldTextures=faces.slice(0,pageCount).map(({canvas},index)=>{
      if(!changed(index))return textures[index];
      const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);
      const tx=new THREE.CanvasTexture(copy);tx.colorSpace=THREE.SRGBColorSpace;oldCopies.push(tx);return tx;
    });
    U.uThemeProgress.value=0;
    const oldAccents = accentMasks.map(mask => ({ value: mask.value }));
    pageCount = nextPageCount;
    burst.from=root.quaternion.clone();burst.poses=cubies.map(c=>({p:c.position.clone(),q:c.quaternion.clone()}));
    burst.flights = createBurstFlights();
    burst.active=true;burst.start=now;burst.launched=false;burst.landed=false;burst.locked=false;burst.flightTime=-LEAD;
    burst.turns=pickTurns();
    tiles.forEach(tile=>{
      const geo=tile.mesh.geometry;
      geo.attributes.aOldUv.copy(geo.attributes.uv);geo.attributes.aOldUv.needsUpdate=true;
      const previousPage=tile.descriptor.page;
      const nextPage = mod(tile.homeSlot);
      descriptor(tile, { page: nextPage, uv: tile.homeUV });
      const mat=tileMaterial(textures[nextPage],TILE/2,TILE_R,accentMasks[nextPage],oldAccents[previousPage]);
      mat.uniforms.oldMap.value=oldTextures[previousPage];tile.mesh.material=mat;themeMaterials.push(mat);
    });
    change();
    faces.slice(0,pageCount).forEach((face,index)=>{
      accentMasks[index].value=face.accents;
      if(changed(index))textures[index].needsUpdate=true;
    });
    return new Promise(resolve=>{burst.done=resolve;});
  }
  // ---- theme change timeline (seconds) -----------------------------------------------------------
  // 1. A layer of the cube is turned, like a hand twisting it.
  // 2. As that turn finishes, the pieces burst apart (the flight is the scatter/regroup timeline of
  //    theme-burst-light.js, played a little faster), then come back together …
  // 3. … landing two turns away from solved: one layer turns home, then a second layer on another
  //    axis turns home with a slight overshoot, and the cube locks with a flash.
  // The stages overlap so the motion never stops between them.
  const TURN_IN = .44;               // opening turn
  const LEAD = .24;                  // pieces start to leave while the opening turn is finishing
  const FLIGHT = 1.62;               // the scatter and regroup (THEME_BURST_SECONDS of the light timeline)
  const CLOSE_AT = LEAD + FLIGHT - .22; // first closing turn starts as the pieces are seating
  const TURN_C1 = .36;               // first closing turn
  const CLOSE2_AT = CLOSE_AT + TURN_C1;
  const TURN_C2 = .44;               // second (last) closing turn, with overshoot
  const TOTAL = CLOSE2_AT + TURN_C2;
  const FLIGHT_RATE = THEME_BURST_SECONDS / FLIGHT;
  const easeInOut = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeOutBack = x => { const s = 1.5; return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
  // Turns use layers in view: the top, the right column and the front face. Consecutive turns are
  // on different axes.
  function pickTurns() {
    const open = pick([['y', 1], ['x', 1], ['y', 1], ['x', -1]]);
    const close = pick([['z', 1], ['z', 1], ['y', 1], ['x', 1]].filter(([axis]) => axis !== open[0]));
    const last = pick([['y', 1], ['x', 1], ['z', 1]].filter(([axis]) => axis !== close[0]));
    const turn = ([axis, layer]) => ({ axis, layer, dir: Math.random() < .5 ? -1 : 1 });
    return { open: turn(open), close: turn(close), last: turn(last) };
  }
  const turnA = new THREE.Quaternion(), turnB = new THREE.Quaternion(), turnC = new THREE.Quaternion();
  const where = new THREE.Vector3();
  // rotation of piece i (around the cube centre) for a turn of `quarters` quarter turns of a layer,
  // if the piece is in that layer at `position` (its solved position by default)
  function layerTurn(out, turn, i, quarters, position = cubies[i].userData.home) {
    if (Math.round(position[turn.axis]) !== turn.layer) return out.identity();
    return out.setFromAxisAngle(AXES[turn.axis], turn.dir * H * quarters);
  }
  // Rotation of piece i during the two closing turns; e1/e2 = progress of the first/second turn.
  // Worked backwards from solved: before the last turn the piece sat where `last` had moved it from,
  // and before the first turn, where `close` had moved it from there.
  function closingTurns(out, i, e1, e2) {
    const { close, last } = burst.turns;
    if (e1 >= 1) return layerTurn(out, last, i, -(1 - e2));
    layerTurn(turnC, last, i, -1);
    where.copy(cubies[i].userData.home).applyQuaternion(turnC);
    return layerTurn(out, close, i, -(1 - e1), where).multiply(turnC);
  }
  function stepBurst(){
    if(!burst.active)return;
    const elapsed = now - burst.start;
    const complete = elapsed >= TOTAL;
    // the scatter/regroup runs on the light timeline's clock
    const fe = Math.min(THEME_BURST_SECONDS, (elapsed - LEAD) * FLIGHT_RATE);
    burst.flightTime = fe;
    const t = clamp(fe / THEME_BURST_SECONDS, 0, 1);
    const orientation = ease(t);
    U.uThemeProgress.value = t;
    root.quaternion.copy(burst.from).slerp(IDENT,orientation);
    inversePivot.copy(pivot.quaternion).invert();
    inverseRoot.copy(root.quaternion).invert();

    const { open } = burst.turns;
    const opening = easeInOut(clamp(elapsed / TURN_IN, 0, 1));
    const closing1 = easeInOut(clamp((elapsed - CLOSE_AT) / TURN_C1, 0, 1));
    const closing2 = elapsed >= CLOSE2_AT ? easeOutBack(clamp((elapsed - CLOSE2_AT) / TURN_C2, 0, 1)) : 0;
    // while the pieces are apart, the opening turn's layout changes into the closing turn's start
    const swap = smoothstep(elapsed, LEAD + .3, CLOSE_AT - .12);
    burst.turning = elapsed < TURN_IN || (elapsed >= CLOSE_AT && !complete);

    let maxApart=0;
    cubies.forEach((c,i)=>{
      c.position.copy(burst.poses[i].p).lerp(c.userData.home,orientation);
      c.quaternion.copy(burst.poses[i].q).slerp(IDENT,orientation);
      if (elapsed >= CLOSE_AT) closingTurns(turnA, i, elapsed >= CLOSE2_AT ? 1 : closing1, closing2);
      else {
        layerTurn(turnA, open, i, opening);
        if (swap > 0) turnA.slerp(closingTurns(turnB, i, 0, 0), swap);
      }
      c.position.applyQuaternion(turnA);
      c.quaternion.premultiply(turnA);

      const flight = burst.flights[i];
      const { launch, apex } = flight;
      const amount = fe < launch ? 0 : fe < apex
        ? smoothstep(fe, launch, apex)
        : 1 - smoothstep(fe, apex, THEME_BURST_SECONDS);
      maxApart=Math.max(maxApart,amount);
      const k = clamp((fe - launch) / (THEME_BURST_SECONDS - launch), 0, 1);
      const arc = Math.sin(Math.PI * k);
      inversePiece.copy(c.quaternion).invert();
      target.copy(flight.target).addScaledVector(flight.arc, arc).applyQuaternion(inversePivot).applyQuaternion(inverseRoot);
      const vis=c.userData.vis;
      vis.position.copy(target).sub(c.position).applyQuaternion(inversePiece).multiplyScalar(amount);

      // The spin continues through the apex and completes one full revolution
      // as the piece seats. A separate bank brings different facets into light.
      const spin = smoothstep(k + flight.spinBias * arc, 0, 1);
      localAxis.copy(flight.axis).applyQuaternion(inversePivot).applyQuaternion(inverseRoot).applyQuaternion(inversePiece);
      localBank.copy(AXES.z).applyQuaternion(inversePivot).applyQuaternion(inverseRoot).applyQuaternion(inversePiece);
      vis.quaternion.setFromAxisAngle(localAxis, flight.direction * Math.PI * 2 * spin);
      vis.quaternion.multiply(bankRotation.setFromAxisAngle(localBank, flight.bank * arc * arc));
      vis.scale.setScalar(1+(flight.scale-1)*amount);
    });
    fx.apart=maxApart;
    if(!burst.launched&&elapsed>=LEAD){burst.launched=true;fireShock(.55);}
    if(!burst.landed&&fe>=THEME_BURST_SECONDS-.14){burst.landed=true;firePulse(.45);}
    if(!burst.locked&&elapsed>=CLOSE2_AT+TURN_C2*.55){burst.locked=true;fireShock(1.25);firePulse(1);}
    if(complete){
      burst.active=false;burst.turning=false;fx.apart=0;front=0;busy=false;gesture=null;activePlan=null;progress=0;sequence=0;
      cubies.forEach(c=>{c.position.copy(c.userData.home);c.quaternion.identity();});
      tiles.forEach(tile=>{tile.mesh.material=tileMats[tile.descriptor.page];});
      themeMaterials.forEach(mat=>mat.dispose());themeMaterials=[];oldCopies.forEach(tx=>tx.dispose());oldCopies=[];oldTextures=[];
      onFace(0);onPhase('idle');burst.done?.(true);
    }
  }

  // --- pose (home vs detail) -------------------------------------------
  // y = stage pixel of the cube's centre. On the home screen the cube is the hero at eye level;
  // while a page is being read it rests low on the screen, out of the way (see the zones in styles.css).
  // Tilt of the cube towards the viewer, so the top face shows as in the mockup.
  const TILT_X = .40;
  const POSES = {
    home: { y: 815, scale: 0.715, sway: 0.4 },
    detail: { y: 815, scale: 0.715, sway: 0.4 },
  };
  let pose = POSES.home;
  const cur = { y: POSES.home.y, scale: 0.6, sway: 1 };
  let openAmount = 0, openTarget = 0;
  const scatter = cubies.map((c, i) => {
    const angle = (i / cubies.length) * Math.PI * 2;
    return {
      offset: V(Math.cos(angle) * (5.8 + i % 3), Math.sin(angle) * (7.5 + i % 2), -1.5 - i % 4),
      rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(.7 + i * .09, -.6 + i * .07, i * .17)),
    };
  });
  function setPose(name) { pose = POSES[name]; openTarget = name === 'detail' ? 1 : 0; }
  function stepOpen(dt) {
    openAmount += Math.sign(openTarget - openAmount) * Math.min(Math.abs(openTarget - openAmount), dt / .78);
    if (burst.active) return;
    const amount = ease(openAmount);
    cubies.forEach((c, i) => {
      // Offsets are in the individual cubie's local coordinates after layer turns.
      const vis = c.userData.vis;
      vis.scale.setScalar(1);
      vis.position.copy(scatter[i].offset).applyQuaternion(c.quaternion.clone().invert()).multiplyScalar(amount);
      vis.quaternion.copy(IDENT).slerp(scatter[i].rotation, amount);
    });
    fx.apart = amount;
  }
  function setLayout(homeY, detailY) {
    POSES.home.y = homeY; POSES.detail.y = detailY;
    cur.y = pose.y;
  }

  // --- sizing ----------------------------------------------------------
  let stageScale = 1;
  let quality = 0.3; // internal resolution factor; see watch()
  function applySize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.min(STAGE_W, Math.round(STAGE_W * stageScale * dpr * quality)));
    const h = Math.max(2, Math.min(STAGE_H, Math.round(STAGE_H * stageScale * dpr * quality)));
    renderer.setSize(w, h, false);
    glow.setSize(w, h);
  }
  function resize(scale) { stageScale = scale; applySize(); }

  // Performance guard for an unknown graphics card. The first frames are drawn very small to learn
  // how fast the screen refreshes; then full resolution is used. If frames at full resolution take
  // much longer than that for several seconds, the internal resolution drops one step (never below 60%).
  const perf = { samples: [], base: 0, slow: 0 };
  function watch(gap) {
    if (document.hidden || gap > 0.25) { perf.slow = 0; return; }
    if (!perf.base) {
      perf.samples.push(gap);
      if (perf.samples.length < 24) return;
      const sorted = perf.samples.slice(4).sort((x, y) => x - y);
      perf.base = sorted[Math.floor(sorted.length / 4)];
      quality = 1;
      applySize();
      return;
    }
    perf.slow = gap > perf.base * 1.6 + 0.002 ? perf.slow + gap : Math.max(0, perf.slow - gap * 2);
    if (perf.slow > 3 && quality > 0.6) { quality = Math.max(0.6, quality - 0.2); perf.slow = 0; applySize(); }
  }

  // --- loop ------------------------------------------------------------
  const beforeGlow = () => { U.uGlow.value = 1; halo.visible = false; };
  const afterGlow = () => { U.uGlow.value = 0; halo.visible = true; };

  let last = 0;
  let clock = 0; // animation time; runs at timeScale (1 = real time; lower values are for inspection)
  let timeScale = 1;
  let idleAmount = 1;
  function frame(ms) {
    const real = ms / 1000;
    const gap = real - last;
    const dt = Math.min(0.05, gap || 0.016) * timeScale;
    last = real;
    clock += dt;
    const t = clock;
    now = t;
    stepSnap();
    stepBurst();
    stepOpen(dt);

    const k = 1 - Math.exp(-dt * 4.2);
    cur.y += (pose.y - cur.y) * k;
    cur.scale += (pose.scale - cur.scale) * k;
    cur.sway += (pose.sway - cur.sway) * k;

    // while the cube is being worked, it tumbles toward the viewer and settles back
    let p = tumble.end > tumble.start ? (t - tumble.start) / (tumble.end - tumble.start + 0.5) : 1;
    p = p < 0 || p > 1 ? 0 : p;
    const swell = Math.sin(Math.PI * p);
    const wob = Math.sin(2 * Math.PI * p);

    idleAmount += ((busy||dragging||openTarget||openAmount>.01?0:1)-idleAmount)*(1-Math.exp(-dt*5));
    const hover=(Math.sin(t*.92)*.060+Math.sin(t*.47+.8)*.018)*idleAmount;
    pivot.position.y = (STAGE_H / 2 - cur.y - (burst.active ? 120 * fx.apart : 0)) / UNIT_PX + hover;
    pivot.scale.setScalar(cur.scale * (burst.active ? 1 - .28 * fx.apart : 1) * (1 - .16 * swell));
    pivot.rotation.x = TILT_X + Math.sin(t*.63)*.009*idleAmount;
    pivot.rotation.y = -.28 + Math.sin(t*.51)*.012*idleAmount;
    pivot.rotation.z = Math.sin(t*.46)*.005*idleAmount;



    U.uTime.value = t;
    const shockAge = (t - shock.start) / SHOCK_SECONDS;
    floorDisc.material.uniforms.uShock.value = shockAge >= 0 && shockAge < 1 ? shockAge : -1;
    floorDisc.material.uniforms.uShockPower.value = shock.power;
    trails.update(burst.active ? Math.min(1, fx.apart * 2.2) : 0, .28);
    floor.position.set(0, (STAGE_H / 2 - cur.y) / UNIT_PX, 0);
    floor.scale.setScalar(cur.scale * (1 - .12 * fx.apart));
    stepLight(t, dt);

    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(scene, camera);
    // Keep the existing ground light exposure when sampling the brighter blocks.
    U.uAccentFinish.value = 0;
    if (reflectionEnabled) reflection.render(cur.y, .90 * (1 - openAmount) * (1 - .72 * fx.apart));
    U.uAccentFinish.value = 1;
    glow.render(scene, camera, beforeGlow, afterGlow);
    if (cameraBloomEnabled) cameraBloom.render(canvas.width, canvas.height);
    watch(gap);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // --- picking ---------------------------------------------------------
  const ray = new THREE.Raycaster();
  function hit(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(root, true).length > 0;
  }

  return {
    check() {
      const solved=cubies.filter(c=>['x','y','z'].every(k=>Math.abs(c.position[k]-Math.round(c.position[k]))<.001)).length;
      const faceTiles=tiles.filter(tile=>tile.n.clone().applyQuaternion(cubies[tile.cubie].quaternion).applyQuaternion(root.quaternion).z>.999);
      const correctTiles=faceTiles.filter(tile=>{
        if(tile.descriptor.page!==front)return false;
        const c=cubies[tile.cubie],q=root.quaternion.clone().multiply(c.quaternion);
        const center=c.position.clone().applyQuaternion(root.quaternion).add(tile.n.clone().multiplyScalar(.502).applyQuaternion(q));
        const u=tile.u.clone().applyQuaternion(q),v=tile.v.clone().applyQuaternion(q);
        const expected=[(center.x+1.5)/3,u.x/3,v.x/3,(center.y+1.5)/3,u.y/3,v.y/3];
        return expected.every((value,i)=>Math.abs(value-tile.descriptor.uv[i])<.001);
      }).length;
      return {front,solved,correctTiles,busy,dragging,progress,signedTravel,dragDistance:DRAG_DISTANCE,idleAmount,pivotPosition:pivot.position.toArray(),pivotRotation:pivot.rotation.toArray(),clock:now,recipe:lastRecipe,openAmount,themeProgress:U.uThemeProgress.value,spread:fx.apart,quality,quaternion:root.quaternion.toArray(),transfers:activePlan?.transfers.map(t=>({cut:t.cut,facing:t.visibility}))||[],pose:cubies.map(c=>[...c.position.toArray(),...c.quaternion.toArray()]),decals:tiles.map(t=>[t.descriptor.page,...t.descriptor.uv]),phase:burst.active?'theme':snap?'snap':dragging?'drag':'idle'};
    },
    beginDrag, drag, endDrag, goTo, switchTheme, cancelAutomatic,
    onFace(fn) { onFace=fn; },
    onPhase(fn) { onPhase=fn; },
    setPose,
    setLayout,
    resize,
    hit,
    refreshTextures,
    refreshFace(index) { accentMasks[index].value = faces[index].accents; textures[index].needsUpdate = true; },
    firePulse,
    set cameraBloomEnabled(enabled) {
      if (enabled) cameraBloom ??= createCameraBloom(renderer);
      cameraBloomEnabled = enabled;
    },
    get cameraBloomEnabled() { return cameraBloomEnabled; },
    set reflectionEnabled(enabled) { reflectionEnabled = enabled; },
    set timeScale(v) { timeScale = v; },
    get front() { return front; },
    get busy() { return busy || dragging; },
  };
}
