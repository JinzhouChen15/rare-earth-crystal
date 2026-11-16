import * as THREE from 'three';
const H = Math.PI / 2;
const AXES = { x: new THREE.Vector3(1,0,0), y: new THREE.Vector3(0,1,0) };
export const smooth = p => p*p*(3-2*p);
const clamp = p => Math.max(0,Math.min(1,p));
export const clonePose = s => ({ p:s.p.clone(), q:s.q.clone() });

// A transition is a pure function of gesture progress. Membership is computed
// at the exact quarter-turn boundaries, never from an intermediate frame.
export function compileMoves(base, direction, recipe) {
  let state=base.map(clonePose);
  const moves=recipe.map(([axis,layers,sign],i)=>{
    const members=state.map(s=>layers.includes(Math.round(s.p[axis])));
    const q=new THREE.Quaternion().setFromAxisAngle(AXES[axis],sign*H);
    state=state.map((s,j)=>members[j]?{p:s.p.clone().applyQuaternion(q),q:q.clone().multiply(s.q)}:clonePose(s));
    return {axis,layers,sign,members,start:i/3,end:(i+1)/3};
  });
  return {base:base.map(clonePose),direction,moves};
}
export function samplePiece(plan,index,p) {
  const pose=clonePose(plan.base[index]);
  for(const move of plan.moves){
    if(!move.members[index])continue;
    const t=smooth(clamp((p-move.start)/(move.end-move.start)));
    if(!t)continue;
    const q=new THREE.Quaternion().setFromAxisAngle(AXES[move.axis],move.sign*H*t);
    pose.p.applyQuaternion(q);pose.q.premultiply(q);
  }
  return pose;
}
export function yawAt(plan,p) {
  return new THREE.Quaternion().setFromAxisAngle(AXES.y,plan.direction*H*smooth(p));
}
export function stickerPose(plan,tile,p) {
  const pose=samplePiece(plan,tile.cubie,p),yaw=yawAt(plan,p);
  const q=yaw.multiply(pose.q);
  const center=pose.p.applyQuaternion(yawAt(plan,p)).add(tile.n.clone().multiplyScalar(.502).applyQuaternion(q));
  return {center,n:tile.n.clone().applyQuaternion(q),u:tile.u.clone().applyQuaternion(q),v:tile.v.clone().applyQuaternion(q)};
}
// Conservative camera position in the unscaled cube's local space. At the
// kiosk's fixed tilt the real camera remains inside this visibility margin.
export const VIEW = new THREE.Vector3(7,4.4,25);
export function facing(pose) {return pose.n.dot(VIEW.clone().sub(pose.center).normalize());}
export function planTransfers(plan,tiles) {
  const transfers=[];
  for(const tile of tiles){
    const end=stickerPose(plan,tile,1);
    if(end.n.z<.999 || end.center.z<1.49)continue;
    let best=1,cut=0;
    for(let k=0;k<=48;k++){
      const p=k/48, visibility=facing(stickerPose(plan,tile,p));
      if(visibility<best){best=visibility;cut=p;}
    }
    // The complete sticker must pass behind the cube. Never mask an unsafe
    // plan with a visible texture swap or a late post-gesture correction.
    if(best>-.22)return null;
    transfers.push({tile,end,cut,visibility:best});
  }
  return transfers.length===9?transfers:null;
}
