// The Rubik's Cube: 27 glass pieces, six themed faces, layer-twist transitions,
// and the light that runs through it.
import * as THREE from 'three';
import {
  U, ADD, tileMaterial, bodyMaterial, sparkMaterial, streakMaterial,
  tetherMaterial, orbitMaterial, pulseMaterial, floorMaterial,
} from './shaders.js';
import { createGlow } from './glow.js';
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
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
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

export function createCube(canvas, faceCanvases, initialIndex = 0) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const glow = createGlow(renderer);

  const scene = new THREE.Scene();
  const FOV = 28;
  const DIST = 18.5;
  const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const camera = new THREE.PerspectiveCamera(FOV, STAGE_W / STAGE_H, 4, 60);
  camera.position.set(0, 0, DIST);
  const UNIT_PX = STAGE_H / (2 * DIST * TAN); // px per world unit at z=0

  // --- cube ------------------------------------------------------------
  const pivot = new THREE.Group(); // position / scale / sway
  const root = new THREE.Group(); // cubies live here
  pivot.add(root);
  scene.add(pivot);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures = faceCanvases.map((c) => {
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  });
  const TILE = 0.992; // picture tiles nearly touch; what is left between them is a line of light
  const TILE_R = 0.009;
  const tileMats = textures.map((map) => tileMaterial(map, TILE / 2, TILE_R));
  const tileShape = roundedRectShape(TILE, TILE_R);
  // assembled, neighbouring pieces share faces, so only front faces are drawn; apart, the glass shows both sides
  const bodyFront = bodyMaterial();
  bodyFront.side = THREE.FrontSide;
  const bodyBoth = bodyMaterial();
  const bodyGeo = new THREE.BoxGeometry(1, 1, 1);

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
    const body = new THREE.Mesh(bodyGeo, bodyFront);
    vis.add(body);
    bodies.push(body);
    const pos = V(x, y, z);
    FACES.forEach((f, i) => {
      if (pos.dot(f.n) < 0.5) return;
      const geo = new THREE.ShapeGeometry(tileShape, 6);
      const p = geo.attributes.position;
      const uv = geo.attributes.uv;
      const local = new Float32Array(p.count * 2);
      const cu = pos.dot(f.u);
      const cv = pos.dot(f.v);
      for (let k = 0; k < p.count; k++) {
        local[k * 2] = p.getX(k); local[k * 2 + 1] = p.getY(k);
        uv.setXY(k, (cu + p.getX(k) + 1.5) / 3, (cv + p.getY(k) + 1.5) / 3);
      }
      geo.setAttribute('aOldUv', uv.clone());
      geo.setAttribute('aTile', new THREE.BufferAttribute(local, 2));
      geo.setAttribute('aRevealDelay', new THREE.BufferAttribute(new Float32Array(p.count).fill((cubies.length % 3) * .06 + (y+1)*.03), 1));
      const m = new THREE.Mesh(geo, tileMats[i]);
      m.matrixAutoUpdate = false;
      m.matrix.makeBasis(f.u, f.v, f.n).setPosition(f.n.clone().multiplyScalar(0.502));
      vis.add(m);
      const homeDescriptor={page:i,uv:[(cu+1.5)/3,1/3,0,(cv+1.5)/3,0,1/3]};
      tiles.push({index:tiles.length,cubie:cubies.length,mesh:m,n:f.n,u:f.u,v:f.v,homeDescriptor,descriptor:homeDescriptor});
    });
    root.add(cubie);
    cubies.push(cubie);
  }

  // --- drifting dust ---------------------------------------------------
  const dustGeo = new THREE.BufferGeometry();
  const DUST_N = 36;
  const dp = new Float32Array(DUST_N * 3);
  for (let i = 0; i < DUST_N; i++) {
    dp[i * 3] = (Math.random() - 0.5) * 7;
    dp[i * 3 + 1] = (Math.random() - 0.5) * 11;
    dp[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9fc6ff, size: 0.026, opacity: 0.04, ...ADD }));
  scene.add(dust);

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

  // core: a wide halo behind the cube, a bright nucleus and a thin horizontal flare
  const halo = sprite(0x3f8ff0);
  const nucleus = sprite(0xd6eaff);
  const flare = sprite(0x9fd0ff);
  pivot.add(halo, nucleus, flare);

  // three thin orbits around the nucleus, each with a comet (seen when the cube is apart)
  const atom = new THREE.Group();
  pivot.add(atom);
  const orbits = [[0.62, 0.9, 0.3, 0.55], [0.84, -0.5, 1.2, -0.42], [1.06, 0.2, -0.9, 0.34]].map(([r, rx, rz, speed], i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 6, 160), orbitMaterial(i * 0.37, speed));
    m.rotation.set(rx, 0, rz);
    atom.add(m);
    return m;
  });

  // particles: sparks, and streaks for a share of them
  const SPARKS = 640, STREAKS = 300;
  const dirs = new Float32Array(SPARKS * 3), seeds = new Float32Array(SPARKS * 4);
  for (let i = 0; i < SPARKS; i++) {
    const d = V(Math.random() - 0.5, (Math.random() - 0.5) * 0.75, Math.random() - 0.5).normalize();
    dirs.set([d.x, d.y, d.z], i * 3);
    const r = Math.random();
    seeds.set([2.25 + Math.random() * 0.75, Math.random(), 0.6 + Math.random() * 0.8, 0.035 + r * r * 0.07], i * 4);
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(dirs, 3));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const sparks = new THREE.Points(sparkGeo, sparkMaterial());
  const sDir = new Float32Array(STREAKS * 6), sSeed = new Float32Array(STREAKS * 8), sEnd = new Float32Array(STREAKS * 2);
  for (let i = 0; i < STREAKS; i++) {
    for (let e = 0; e < 2; e++) {
      sDir.set(dirs.subarray(i * 3, i * 3 + 3), (i * 2 + e) * 3);
      sSeed.set(seeds.subarray(i * 4, i * 4 + 4), (i * 2 + e) * 4);
      sEnd[i * 2 + e] = e;
    }
  }
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(sDir, 3));
  streakGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 4));
  streakGeo.setAttribute('aEnd', new THREE.BufferAttribute(sEnd, 1));
  const streaks = new THREE.LineSegments(streakGeo, streakMaterial());
  sparks.frustumCulled = false; streaks.frustumCulled = false;
  pivot.add(sparks, streaks);

  // tethers from the core to every floating piece
  const tetherPos = new Float32Array(27 * 6);
  const tetherT = new Float32Array(27 * 2), tetherSeed = new Float32Array(27 * 2);
  for (let i = 0; i < 27; i++) { tetherT[i * 2 + 1] = 1; tetherSeed[i * 2] = tetherSeed[i * 2 + 1] = Math.random(); }
  const tetherGeo = new THREE.BufferGeometry();
  tetherGeo.setAttribute('position', new THREE.BufferAttribute(tetherPos, 3));
  tetherGeo.setAttribute('aT', new THREE.BufferAttribute(tetherT, 1));
  tetherGeo.setAttribute('aSeed', new THREE.BufferAttribute(tetherSeed, 1));
  const tethers = new THREE.LineSegments(tetherGeo, tetherMaterial());
  tethers.frustumCulled = false;
  pivot.add(tethers);

  // pulse ring (faces the viewer) and the pool of light under the cube; both follow the cube without turning with it
  const pulseMat = pulseMaterial();
  const pulseRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pulseMat);
  pulseRing.visible = false;
  scene.add(pulseRing);
  const floor = new THREE.Group();
  const floorDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMaterial());
  floorDisc.rotation.x = 0;
  floorDisc.position.set(0, -1.90, -.35);
  floorDisc.scale.set(5.9, .64, 1);
  floor.add(floorDisc);
  scene.add(floor);

  const fx = { activity: 0, apart: 0, inward: false, flowAmt: 0, rate: 0.22, both: false };
  const pulse = { start: -9, strength: 0 };
  const sweep = { start: -9 };
  const firePulse = (strength) => { pulse.start = now; pulse.strength = strength; sweep.start = now + 0.05; };
  let mainPx = 1;

  function stepLight(t, dt) {
    const working = (activePlan && progress>0 && progress<1) ? 1 : 0;
    fx.activity += (working - fx.activity) * (1 - Math.exp(-dt * 7));
    fx.flowAmt += (Math.max(fx.apart, 0.4 * fx.activity) - fx.flowAmt) * (1 - Math.exp(-dt * 5));
    const rate = fx.inward ? -1.25 : 0.22 + 0.7 * fx.activity + 0.9 * fx.apart;
    fx.rate += (rate - fx.rate) * (1 - Math.exp(-dt * 6));
    U.uFlow.value += fx.rate * dt;
    if (U.uFlow.value > 512 && fx.flowAmt < 0.005 && fx.apart === 0) U.uFlow.value -= 512; // keep precision over long days

    const k = (t - pulse.start) / 0.9;
    const live = k >= 0 && k <= 1;
    const flash = live ? pulse.strength * Math.max(0, 1 - k * 1.6) : 0;
    const sk = (t - sweep.start) / 1.3;
    if (!busy && !dragging && sk > 11.5) sweep.start = t; // an occasional glint while the cube is still

    U.uTime.value = t % 3600;
    U.uEnergy.value = fx.activity;
    U.uApart.value = fx.apart;
    U.uAmt.value = fx.flowAmt;
    U.uDir.value = fx.rate >= 0 ? 1 : -1;
    U.uFlash.value = flash;
    U.uSweep.value = sk >= 0 && sk <= 1 ? -3.6 + 7.2 * ease(sk) : -9;
    U.uScale.value = pivot.scale.x;
    U.uCenter.value.set(0, pivot.position.y, -DIST);
    pivot.updateMatrixWorld(true);
    U.uInvPivot.value.copy(pivot.matrixWorld).invert();
    glow.strength.value = 1.22 + 0.06*Math.sin(t*.85) + 0.28 * flash;

    const both = fx.apart > 0.05;
    if (both !== fx.both) { fx.both = both; for (const b of bodies) b.material = both ? bodyBoth : bodyFront; }

    // core
    halo.scale.setScalar(7.6 + 1.2 * fx.activity + 3 * fx.apart + 2 * flash);
    halo.material.opacity = 0.34 + .025*Math.sin(t*.85) + 0.12 * fx.activity + 0.23 * fx.apart + 0.22 * flash;
    nucleus.scale.setScalar(0.5 + 1.3 * fx.apart + 0.6 * flash);
    nucleus.material.opacity = Math.min(1, fx.apart * 1.2);
    flare.scale.set(5 + 6 * fx.apart + 5 * flash, 0.10 + 0.12 * fx.apart + 0.1 * flash, 1);
    flare.material.opacity = 0.4 * fx.apart + 0.32 * flash;
    atom.visible = fx.apart > 0.02;
    atom.scale.setScalar(0.5 + 0.6 * fx.apart);
    atom.rotation.y = t * 0.35;
    for (const o of orbits) o.material.uniforms.uOpacity.value = fx.apart;

    // pulse ring and floor follow the cube
    pulseRing.visible = live;
    pulseRing.position.copy(pivot.position);
    pulseRing.scale.setScalar(pivot.scale.x * 13);
    pulseMat.uniforms.uR.value = 0.2 + 0.68 * easeOut(Math.min(1, Math.max(0, k)));
    pulseMat.uniforms.uOpacity.value = live ? 0.55 * pulse.strength * Math.pow(1 - k, 1.5) : 0;
    floor.position.set(0,(STAGE_H/2-cur.y)/UNIT_PX,0);
    floor.scale.setScalar(cur.scale*(1-.12*fx.apart));

    sparks.visible = fx.apart > 0.01 || fx.activity > 0.2;
    streaks.visible = fx.flowAmt > 0.01;
    tethers.visible = fx.apart > 0.01;
    if (tethers.visible) {
      const v = new THREE.Vector3();
      cubies.forEach((c, i) => {
        v.copy(c.userData.vis.position).applyQuaternion(c.quaternion).add(c.position);
        tetherPos[i * 6 + 3] = v.x; tetherPos[i * 6 + 4] = v.y; tetherPos[i * 6 + 5] = v.z;
      });
      tetherGeo.attributes.position.needsUpdate = true;
    }
  }

  // All visible motion and hidden sticker transfers are evaluated from the
  // same scalar. No solver, timers, or random choices run after a drag.
  const IDENT = new THREE.Quaternion();
  const DRAG_DISTANCE = 960, SNAP_DURATION = .16;
  let now=0,front=initialIndex,busy=false,dragging=false;
  let onFace=()=>{},onPhase=()=>{},snap=null;
  let gesture=null,activePlan=null,progress=0,signedTravel=0,sequence=0,lastRecipe=[];
  const burst={active:false,start:0,done:null};
  const tumble={start:0,end:0,dir:1};
  const mod=n=>(n%6+6)%6;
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
    if(burst.active||openTarget||openAmount>.01||dragging)return false;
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
  function goTo(index,options={}){
    if(busy||dragging)return Promise.resolve(false);
    index=mod(index);if(index===front)return Promise.resolve(true);
    startGesture();const delta=mod(index-front),direction=delta<=3?1:-1;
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
  // A stable, staggered cloud: a broad elliptical silhouette, distinct depth
  // bands and non-aligned centres. Deterministic slots keep retries consistent.
  const burstLayout=cubies.map((c,i)=>{
    const slot=(i*11+7)%27,angle=slot*Math.PI*(3-Math.sqrt(5))+.26;
    const radius=Math.sqrt((slot+.35)/27);
    const noise=n=>Math.sin((i+1)*n);
    return {
      target:V(Math.cos(angle)*3.65*radius,Math.sin(angle)*2.58*radius,(i%3-1)*.85+noise(2.17)*.28),
      arc:V(noise(1.31)*.32,noise(2.83)*.24,noise(3.7)*.22),
      axis:V(.55+noise(1.73),.45+noise(2.31),.55+noise(3.11)).normalize(),
      tilt:V(noise(2.91),noise(1.17),noise(3.27)).normalize(),
      delay:.025+(noise(1.79)+1)*.065,
      scale:.82+(noise(2.39)+1)*.065,
      direction:i%2?1:-1,
    };
  });
  let oldTextures=[],themeMaterials=[];
  function switchTheme(change){
    if(busy||dragging)return Promise.resolve(false);
    busy=true;onPhase('theme');
    oldTextures=faceCanvases.map(canvas=>{
      const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);
      const tx=new THREE.CanvasTexture(copy);tx.colorSpace=THREE.SRGBColorSpace;return tx;
    });
    U.uThemeProgress.value=0;
    burst.from=root.quaternion.clone();burst.poses=cubies.map(c=>({p:c.position.clone(),q:c.quaternion.clone()}));
    burst.active=true;burst.start=now;
    tiles.forEach(tile=>{
      const geo=tile.mesh.geometry;
      geo.attributes.aOldUv.copy(geo.attributes.uv);geo.attributes.aOldUv.needsUpdate=true;
      const previousPage=tile.descriptor.page;
      descriptor(tile,tile.homeDescriptor);
      const mat=tileMaterial(textures[tile.homeDescriptor.page],TILE/2,TILE_R);
      mat.uniforms.oldMap.value=oldTextures[previousPage];tile.mesh.material=mat;themeMaterials.push(mat);
    });
    change();textures.forEach(tx=>{tx.needsUpdate=true;});
    return new Promise(resolve=>{burst.done=resolve;});
  }
  function stepBurst(){
    if(!burst.active)return;
    const t=Math.min(1,(now-burst.start)/2.6);U.uThemeProgress.value=t;
    root.quaternion.copy(burst.from).slerp(IDENT,ease(t));
    let maxApart=0;
    cubies.forEach((c,i)=>{
      c.position.copy(burst.poses[i].p).lerp(c.userData.home,ease(t));
      c.quaternion.copy(burst.poses[i].q).slerp(IDENT,ease(t));
      const layout=burstLayout[i];
      const k=Math.max(0,Math.min(1,(t-layout.delay)/(1-layout.delay)));
      const amount=k<.35?easeOut(k/.35):k<.55?1:1-ease((k-.55)/.45);
      maxApart=Math.max(maxApart,amount);
      // Compose in view coordinates so depth does not turn the cloud back into
      // a 3×3 silhouette. Curved paths and individual holds avoid a single pulse.
      const target=layout.target.clone().addScaledVector(layout.arc,Math.sin(Math.PI*k));
      target.applyQuaternion(pivot.quaternion.clone().invert()).applyQuaternion(root.quaternion.clone().invert());
      const vis=c.userData.vis;
      vis.position.copy(target.sub(c.position)).applyQuaternion(c.quaternion.clone().invert()).multiplyScalar(amount);
      vis.quaternion.setFromAxisAngle(layout.axis,layout.direction*ease(k)*Math.PI*2);
      vis.quaternion.multiply(qAxis('z',layout.direction*.24*amount));
      vis.scale.setScalar(1+(layout.scale-1)*amount);
    });
    fx.apart=maxApart;
    if(t===1){
      burst.active=false;fx.apart=0;front=0;busy=false;gesture=null;activePlan=null;progress=0;sequence=0;
      tiles.forEach(tile=>{tile.mesh.material=tileMats[tile.homeDescriptor.page];});
      themeMaterials.forEach(mat=>mat.dispose());themeMaterials=[];oldTextures.forEach(tx=>tx.dispose());oldTextures=[];
      onFace(0);onPhase('idle');burst.done?.(true);
    }
  }

  // --- pose (home vs detail) -------------------------------------------
  // y = stage pixel of the cube's centre. On the home screen the cube is the hero at eye level;
  // while a page is being read it rests low on the screen, out of the way (see the zones in styles.css).
  const POSES = {
    home: { y: 1200, scale: 0.70, sway: 0.4 },
    detail: { y: 1200, scale: 0.70, sway: 0.4 },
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
    openAmount += Math.sign(openTarget - openAmount) * Math.min(Math.abs(openTarget - openAmount), dt / 1.05);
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
    mainPx = h / (2 * TAN);
    U.uPx.value = mainPx;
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
  const beforeGlow = (height) => { U.uGlow.value = 1; U.uPx.value = height / (2 * TAN); halo.visible = false; dust.visible = false; };
  const afterGlow = () => { U.uGlow.value = 0; U.uPx.value = mainPx; halo.visible = true; dust.visible = true; };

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
    pivot.rotation.x = .28 + Math.sin(t*.63)*.009*idleAmount;
    pivot.rotation.y = -.28 + Math.sin(t*.51)*.012*idleAmount;
    pivot.rotation.z = Math.sin(t*.46)*.005*idleAmount;



    dust.rotation.y = t * 0.03;
    dust.position.y = Math.sin(t * 0.2) * 0.3;

    stepLight(t, dt);

    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(scene, camera);
    glow.render(scene, camera, beforeGlow, afterGlow);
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
      return {front,solved,correctTiles,busy,dragging,progress,signedTravel,dragDistance:DRAG_DISTANCE,idleAmount,pivotPosition:pivot.position.toArray(),pivotRotation:pivot.rotation.toArray(),floorPosition:floor.position.toArray(),clock:now,recipe:lastRecipe,openAmount,themeProgress:U.uThemeProgress.value,spread:fx.apart,quality,quaternion:root.quaternion.toArray(),transfers:activePlan?.transfers.map(t=>({cut:t.cut,facing:t.visibility}))||[],pose:cubies.map(c=>[...c.position.toArray(),...c.quaternion.toArray()]),decals:tiles.map(t=>[t.descriptor.page,...t.descriptor.uv]),phase:burst.active?'theme':snap?'snap':dragging?'drag':'idle'};
    },
    beginDrag, drag, endDrag, goTo, switchTheme, cancelAutomatic,
    onFace(fn) { onFace=fn; },
    onPhase(fn) { onPhase=fn; },
    setPose,
    setLayout,
    resize,
    hit,
    refreshTextures: () => textures.forEach((tx) => { tx.needsUpdate = true; }),
    firePulse,
    set timeScale(v) { timeScale = v; },
    get front() { return front; },
    get busy() { return busy || dragging; },
  };
}
