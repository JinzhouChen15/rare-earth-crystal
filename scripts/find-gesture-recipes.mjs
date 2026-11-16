import * as T from 'three';
import {compileMoves,planTransfers,stickerPose,facing} from '../src/gesture-plan.js';
const v=(x,y,z)=>new T.Vector3(x,y,z);
const faces=[{n:v(0,0,1),u:v(1,0,0),v:v(0,1,0)},{n:v(1,0,0),u:v(0,0,-1),v:v(0,1,0)},{n:v(0,0,-1),u:v(-1,0,0),v:v(0,1,0)},{n:v(-1,0,0),u:v(0,0,1),v:v(0,1,0)},{n:v(0,1,0),u:v(1,0,0),v:v(0,0,-1)},{n:v(0,-1,0),u:v(1,0,0),v:v(0,0,1)}];
const base=[],tiles=[];
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
 const p=v(x,y,z),cubie=base.length;base.push({p,q:new T.Quaternion()});
 faces.forEach(f=>{if(p.dot(f.n)>.5)tiles.push({...f,cubie});});
}
let seed=7301;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
const layers=[[-1],[0],[1],[-1,0],[0,1],[-1,1],[-1,0,1]];
const result={};
for(const direction of [-1,1]){
 result[direction]=[];
 for(const pattern of ['xyx','yxy','yyx','xyy','yxx','xxy']){
  let found=null,best=Infinity;
  for(let attempt=0;attempt<5000;attempt++){
   const recipe=[...pattern].map(axis=>[axis,layers[rand(layers.length)],[-2,-1,1,2][rand(4)]]);
   if(recipe.filter(m=>m[1].length===3).length>1)continue;
   const cost=recipe.reduce((n,m)=>n+Math.abs(m[2])*2+(m[1].length===3?2:0),0);
   if(cost>=best)continue;
   const plan=compileMoves(base,direction,recipe),transfers=planTransfers(plan,tiles);
   if(!transfers)continue;
   found=recipe;best=cost;
  }
  if(!found)throw Error('No hidden-buffer recipe: '+direction+pattern);
  result[direction].push(found);
 }
}
console.log('export const GESTURE_RECIPES = '+JSON.stringify(result)+';');
