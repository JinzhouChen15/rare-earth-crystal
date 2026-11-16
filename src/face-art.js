// Original code-drawn frosted-glass illustrations: every face has a distinct motif.
export const FACE_MOTIFS = [
 ['hero','steps','network','book','medal','map'],
 ['hero','columns','network','towers','building','bulb'],
 ['hero','transfer','medal','target','document','crystal'],
 ['hero','dna','factory','drop','cycle','microscope'],
 ['hero','cycle','shield','ruler','globe','medal'],
 ['hero','hex','strata','molecule','chip','magnet'],
];
export function drawFaceArt(ctx, theme, face, hero) {
 const motif=FACE_MOTIFS[theme][face];
 if(motif==='hero' && hero){ctx.drawImage(hero,0,0,2048,2048);return;}
 const bg=ctx.createLinearGradient(0,0,2048,2048);
 bg.addColorStop(0,'#285c7b');bg.addColorStop(.48,'#193e5f');bg.addColorStop(1,'#0b2948');
 ctx.fillStyle=bg;ctx.fillRect(0,0,2048,2048);
 const glow=ctx.createRadialGradient(1024,850,100,1024,850,1000);
 glow.addColorStop(0,'#96d6eb30');glow.addColorStop(1,'#96d6eb00');ctx.fillStyle=glow;ctx.fillRect(0,0,2048,2048);
 ctx.save();ctx.translate(1024,900);
 const glass=ctx.createLinearGradient(-350,-400,400,400);
 glass.addColorStop(0,'#e1f8ff90');glass.addColorStop(.24,'#78bedb45');glass.addColorStop(.6,'#38729550');glass.addColorStop(1,'#c6f3ff80');
 ctx.strokeStyle='#b7eaff';ctx.fillStyle=glass;ctx.lineWidth=10;ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor='#66c5eb80';ctx.shadowBlur=22;
 const path=(points,fill=false,close=false)=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));if(close)ctx.closePath();if(fill)ctx.fill();ctx.stroke();};
 const circle=(x,y,r,fill=true)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill)ctx.fill();ctx.stroke();};
 const rect=(x,y,w,h,r=24)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();ctx.stroke();};
 const text=(str,x,y,size=60)=>{ctx.save();ctx.shadowBlur=0;ctx.fillStyle='#e6f8ff';ctx.font=`500 ${size}px "PingFang SC",sans-serif`;ctx.textAlign='center';ctx.fillText(str,x,y);ctx.restore();};
 const person=(x,y,k=1)=>{ctx.save();ctx.translate(x,y);ctx.scale(k,k);circle(0,-85,55);ctx.beginPath();ctx.moveTo(-95,130);ctx.lineTo(-95,35);ctx.quadraticCurveTo(0,-40,95,35);ctx.lineTo(95,130);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();};
 const check=(x,y,k=1)=>path([[x-70*k,y],[x-10*k,y+65*k],[x+110*k,y-85*k]]);
 const arrow=(x,y,dir=1)=>path([[x-40*dir,y-45],[x+15*dir,y],[x-40*dir,y+45]]);
 // An etched pedestal and reflected highlight tie the distinct illustrations together.
 ctx.save();ctx.strokeStyle='#b4ebff30';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,460,530,65,0,0,Math.PI*2);ctx.stroke();ctx.restore();
 switch(motif){
 case 'steps':
   rect(-440,190,250,210);rect(-125,30,250,370);rect(190,-130,250,530);
   person(-315,70,.7);person(0,-90,.7);person(315,-250,.7);
   path([[-410,-270],[-100,-420],[160,-460],[440,-580]]);arrow(440,-580);break;
 case 'network':{
   const pts=[[-350,-250],[350,-250],[-430,240],[430,240],[0,-460],[0,420]];
   for(const [x,y]of pts){path([[0,0],[x,y]]);circle(x,y,72);}
   circle(0,0,155);person(0,12,.76);break;}
 case 'book':
   path([[0,-260],[-200,-340],[-440,-290],[-440,240],[-210,190],[0,270],[210,190],[440,240],[440,-290],[200,-340],[0,-260],[0,270]],true,true);
   path([[-180,-450],[0,-540],[210,-450],[0,-355],[-180,-450]],true);
   path([[210,-450],[210,-270]]);circle(210,-240,20);
   for(let y=-150;y<=90;y+=80){path([[-350,y],[-120,y+25]]);path([[120,y+25],[350,y]]);}break;
 case 'medal':
   path([[-230,-480],[-50,-480],[70,-160],[-100,-90]],true,true);path([[50,-480],[230,-480],[100,-90],[-70,-160]],true,true);
   circle(0,100,270);circle(0,100,225,false);
   {const pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?78:160;pts.push([Math.cos(a)*r,100+Math.sin(a)*r]);}path(pts,true,true);}break;
 case 'map':
   path([[-450,-150],[-330,-330],[-180,-300],[-80,-430],[100,-350],[180,-430],[380,-220],[450,-30],[260,110],[140,360],[-30,440],[-170,210],[-400,170]],true,true);
   for(const[x,y,label]of[[110,-260,'北京'],[70,300,'深圳'],[-90,110,'长沙']]){circle(x,y,30);circle(x,y,62,false);text(label,x+100,y+12,46);}
   ctx.setLineDash([12,18]);path([[110,-260],[-90,110],[70,300]]);ctx.setLineDash([]);break;
 case 'columns':
   for(const x of[-250,250]){rect(x-140,-300,280,650);path([[x-110,-120],[x+110,-120]]);circle(x,-420,105);}
   text('院士',-250,50,74);text('博士后',250,50,65);path([[-110,220],[110,220]]);break;
 case 'towers':case 'building':
   for(const[x,y,w,h]of[[-420,-190,240,540],[-120,-460,280,810],[220,-80,220,430]]){rect(x,y,w,h,8);for(let yy=y+70;yy<y+h-50;yy+=95)path([[x+35,yy],[x+w-35,yy]]);}
   path([[-520,390],[520,390]]);if(motif==='building'){path([[-500,-300],[0,-600],[500,-300]]);text('深圳',0,540,62);}else{circle(370,-360,95);check(370,-360,.4);}break;
 case 'bulb':
   ctx.beginPath();ctx.arc(0,-110,280,Math.PI*.8,Math.PI*2.2);ctx.bezierCurveTo(170,180,150,180,150,250);ctx.lineTo(-150,250);ctx.bezierCurveTo(-150,180,-170,180,-226,55);ctx.closePath();ctx.fill();ctx.stroke();
   for(const y of[290,350,410])path([[-130,y],[130,y]]);
   path([[-100,-130],[0,-30],[100,-130],[45,200],[-45,200],[-100,-130]]);
   for(let i=0;i<7;i++){const a=Math.PI+i*Math.PI/6;path([[Math.cos(a)*355,Math.sin(a)*355-110],[Math.cos(a)*430,Math.sin(a)*430-110]]);}break;
 case 'transfer':
   rect(-470,-220,300,440);rect(170,-220,300,440);path([[-130,-70],[125,-70]]);arrow(125,-70);path([[130,140],[-125,140]]);arrow(-125,140,-1);
   text('科研',-320,30,74);text('成果',320,30,74);circle(0,-400,80);check(0,-400,.4);break;
 case 'target':
   for(const r of[140,270,410])circle(0,0,r,false);
   path([[-470,0],[470,0]]);path([[0,-470],[0,470]]);circle(0,0,45);
   path([[40,-40],[350,-350],[350,-460],[460,-460],[460,-350],[350,-350]]);break;
 case 'document':
   path([[-300,-460],[120,-460],[300,-280],[300,420],[-300,420]],true,true);path([[120,-460],[120,-280],[300,-280]]);
   for(const y of[-180,-70,40])path([[-200,y],[180,y]]);
   circle(120,250,120);check(120,250,.5);text('专利',-95,290,58);break;
 case 'crystal':
   for(const[x,y]of[[-270,-170],[0,-330],[270,-170],[-270,170],[0,10],[270,170],[0,350]]){
    path([[x,y-120],[x+105,y-60],[x+105,y+60],[x,y+120],[x-105,y+60],[x-105,y-60]],true,true);
    path([[x,y-120],[x,y],[x+105,y+60]]);path([[x,y],[x-105,y+60]]);
   }break;
 case 'dna':
   for(let y=-460;y<=440;y+=75){const x=Math.sin((y+460)/140)*210;circle(x,y,24);circle(-x,y,24);path([[x,y],[-x,y]]);}
   for(const sign of[-1,1]){ctx.beginPath();for(let y=-460;y<=460;y+=5){const x=sign*Math.sin((y+460)/140)*210;y===-460?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.stroke();}break;
 case 'factory':
   path([[-440,350],[-440,-70],[-160,-240],[-160,-70],[100,-240],[100,-70],[360,-70],[360,350]],true,true);rect(220,-450,95,380,8);
   for(const x of[-330,-140,50,240])rect(x,100,90,100,4);path([[420,-260],[510,-410],[600,-330]]);break;
 case 'drop':
   ctx.beginPath();ctx.moveTo(0,-490);ctx.bezierCurveTo(70,-220,340,-60,320,180);ctx.bezierCurveTo(300,550,-300,550,-320,180);ctx.bezierCurveTo(-340,-60,-70,-220,0,-490);ctx.fill();ctx.stroke();
   ctx.beginPath();ctx.ellipse(10,140,85,170,.7,0,Math.PI*2);ctx.fill();ctx.stroke();path([[-90,260],[110,30]]);break;
 case 'cycle':
   for(let i=0;i<3;i++){ctx.save();ctx.rotate(i*Math.PI*2/3);ctx.beginPath();ctx.arc(0,0,320,-1.4,.25);ctx.stroke();path([[330,20],[300,145],[200,50]],true,true);ctx.restore();}
   circle(0,0,140);text('循环',0,24,65);break;
 case 'microscope':
   path([[-200,-460],[0,-540],[210,-190],[10,-110]],true,true);circle(160,90,100);path([[200,80],[300,220],[210,350],[-100,350]]);path([[-280,120],[60,120]]);rect(-350,380,720,80,20);circle(-140,80,35);break;
 case 'shield':
   path([[0,-500],[380,-340],[330,140],[180,370],[0,500],[-180,370],[-330,140],[-380,-340]],true,true);check(0,-10,1.4);break;
 case 'ruler':
   rect(-380,-430,220,860,14);for(let y=-350;y<=350;y+=80)path([[-380,y],[-290-(y%160?0:40),y]]);
   rect(-20,-270,400,530,20);check(170,-40,1);path([[40,180],[310,180]]);break;
 case 'globe':
   circle(0,0,410,false);ctx.beginPath();ctx.ellipse(0,0,190,410,0,0,Math.PI*2);ctx.stroke();
   for(const y of[-230,0,230]){ctx.beginPath();ctx.ellipse(0,y,Math.sqrt(410**2-y**2),70,0,0,Math.PI*2);ctx.stroke();}break;
 case 'hex':
   for(const[x,y]of[[-270,-160],[0,-320],[270,-160],[-270,160],[0,0],[270,160],[0,320]]){const pts=[];for(let i=0;i<6;i++)pts.push([x+145*Math.cos(i*Math.PI/3),y+145*Math.sin(i*Math.PI/3)]);path(pts,true,true);circle(x,y,35);}break;
 case 'strata':
   for(let i=0;i<4;i++){const y=-320+i*180;path([[-450,y],[0,y-120],[450,y],[0,y+160]],true,true);}break;
 case 'molecule':{
   const pts=[[-350,-220],[0,-400],[350,-170],[-200,220],[230,260],[0,0]];
   for(const[a,b]of[[0,1],[1,2],[0,3],[3,4],[4,2],[5,0],[5,2],[5,4]])path([pts[a],pts[b]]);
   pts.forEach(([x,y],i)=>circle(x,y,i===5?110:75));break;}
 case 'chip':
   rect(-280,-280,560,560,35);rect(-170,-170,340,340,22);for(let v=-200;v<=200;v+=100){path([[v,-280],[v,-430]]);path([[v,280],[v,430]]);path([[-280,v],[-430,v]]);path([[280,v],[430,v]]);}text('稀土',0,30,75);break;
 case 'magnet':
   ctx.beginPath();ctx.moveTo(-350,-390);ctx.lineTo(-350,100);ctx.bezierCurveTo(-350,550,350,550,350,100);ctx.lineTo(350,-390);ctx.lineTo(150,-390);ctx.lineTo(150,100);ctx.bezierCurveTo(150,300,-150,300,-150,100);ctx.lineTo(-150,-390);ctx.closePath();ctx.fill();ctx.stroke();path([[-350,-180],[-150,-180]]);path([[150,-180],[350,-180]]);break;
 }
 ctx.restore();
}
