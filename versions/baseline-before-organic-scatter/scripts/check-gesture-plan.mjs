import assert from 'node:assert/strict';
import * as THREE from 'three';
import {compileMoves,planTransfers,samplePiece,yawAt,stickerPose,facing} from '../src/gesture-plan.js';
import {GESTURE_RECIPES} from '../src/gesture-recipes.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const faces=[{n:V(0,0,1),u:V(1,0,0),v:V(0,1,0)},{n:V(1,0,0),u:V(0,0,-1),v:V(0,1,0)},{n:V(0,0,-1),u:V(-1,0,0),v:V(0,1,0)},{n:V(-1,0,0),u:V(0,0,1),v:V(0,1,0)},{n:V(0,1,0),u:V(1,0,0),v:V(0,0,-1)},{n:V(0,-1,0),u:V(1,0,0),v:V(0,0,1)}];
let base=[];const tiles=[];
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
 const p=V(x,y,z),cubie=base.length;base.push({p,q:new THREE.Quaternion()});
 faces.forEach(f=>{if(p.dot(f.n)>.5)tiles.push({...f,cubie});});
}
let checks=0,bottomBuffers=0;
for(let turn=0;turn<120;turn++){
 const direction=turn%12<6?1:-1,recipe=GESTURE_RECIPES[direction][turn%6];
 const plan=compileMoves(base,direction,recipe),transfers=planTransfers(plan,tiles);
 assert.equal(transfers?.length,9,'Every target picture needs nine safe transfers');
 assert.equal(new Set(transfers.map(t=>[t.end.center.x,t.end.center.y].map(Math.round).join(','))).size,9);
 for(const transfer of transfers){
  assert.ok(facing(stickerPose(plan,transfer.tile,transfer.cut))<-.22,'Never replace a visible sticker');
  const pose=stickerPose(plan,transfer.tile,transfer.cut);if(pose.n.y<-.5)bottomBuffers++;
 }
 for(const p of [.15,.4,.6,.85]){
  const outward=base.map((_,i)=>samplePiece(plan,i,p));
  base.forEach((_,i)=>samplePiece(plan,i,.98)); // unrelated later samples must not mutate a plan
  const reverse=base.map((_,i)=>samplePiece(plan,i,p));
  outward.forEach((s,i)=>{assert.ok(s.p.distanceTo(reverse[i].p)<1e-10);assert.ok(s.q.angleTo(reverse[i].q)<1e-7);});
 }
 const yaw=yawAt(plan,1);
 base=base.map((_,i)=>{const s=samplePiece(plan,i,1);s.p.applyQuaternion(yaw);s.q.premultiply(yaw).normalize();return s;});
 const cells=base.map(s=>s.p.toArray().map(v=>{assert.ok(Math.abs(v-Math.round(v))<1e-8);return Math.round(v);}).join(','));
 assert.equal(new Set(cells).size,27,'All blocks occupy distinct grid cells at completion');
 checks++;
}
assert.ok(bottomBuffers>0,'The plan library must actually use the bottom buffer');
console.log(JSON.stringify({transitions:checks,hiddenTransfers:checks*9,bottomBufferTransfers:bottomBuffers,rollbackSamples:checks*4,status:'passed'}));
