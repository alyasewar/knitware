import fs from 'node:fs';
const solid=k=>({a:0,k});
const color=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).concat(1);
const keys=values=>({a:1,k:values.map(([t,s],i)=>({t,s:Array.isArray(s)?s:[s],...(i<values.length-1?{o:{x:[.23],y:[1]},i:{x:[.32],y:[1]}}:{})}))});
const tr={ty:'tr',p:solid([0,0]),a:solid([0,0]),s:solid([100,100]),r:solid(0),o:solid(100)};
const layers=[];
function layer(name,shapes,position=[0,0,0],opacity=solid(100)){layers.push({ty:4,nm:name,ip:0,op:240,st:0,ks:{o:opacity,r:solid(0),a:solid([0,0,0]),s:solid([100,100,100]),p:Array.isArray(position)?solid(position):position},shapes:[{ty:'gr',nm:name,it:[...shapes,tr]}]});}
const fill=sid=>({ty:'fl',c:{sid},o:solid(100)});
const rect=(x,y,w,h,r=0)=>({ty:'rc',p:solid([x,y]),s:solid([w,h]),r:solid(r)});
const ellipse=(x,y,d)=>({ty:'el',p:solid([x,y]),s:solid([d,d])});
const path=vertices=>({ty:'sh',ks:solid({i:vertices.map(()=>[0,0]),o:vertices.map(()=>[0,0]),v:vertices,c:false})});
const stroke=(sid,w)=>({ty:'st',c:{sid},o:solid(100),w:solid(w),lc:2,lj:2});
for(let y=0;y<12;y++)for(let x=0;x<12;x++){
 const dx=(x-5.5)/5,dy=(y-5.5)/5,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);const bit=r<.67+.25*Math.cos(6*a)&&r>.19;
 const px=65+x*16,py=175+y*16, cx=385+x*16, rx=705+x*16;
 layer(`Stitch ${x+1}:${y+1}`,[path([[-5,-6],[0,6],[5,-6]]),stroke(bit?'yarnColor':'groundColor',4.5)],keys([[112+y*3,[cx,py,0]],[152+y*3,[rx,py,0]],[239,[rx,py,0]]]),keys([[110+y*3,0],[125+y*3,100],[239,100]]));
 if(bit)layer(`Punch ${x+1}:${y+1}`,[ellipse(0,0,7),fill('bgColor')],keys([[30+y*3,[px,py,0]],[64+y*3,[cx,py,0]],[239,[cx,py,0]]]),keys([[30+y*3,0],[40+y*3,100],[239,100]]));
 layer(`Pixel ${x+1}:${y+1}`,[rect(0,0,14,14,1),fill(bit?'yarnColor':'gridColor')],[px,py,0]);
}
// Numeric headings are paths to avoid font dependencies.
const digits={0:[[[0,0],[10,0],[10,16],[0,16],[0,0]]],1:[[[1,3],[5,0],[5,16]],[[0,16],[10,16]]],2:[[[0,0],[10,0],[10,8],[0,8],[0,16],[10,16]]],3:[[[0,0],[10,0],[10,16],[0,16]],[[2,8],[10,8]]]};
for(let i=0;i<3;i++){let shapes=[];for(const [j,d] of [0,i+1].entries())for(const verts of digits[d])shapes.push(path(verts.map(([x,y])=>[x+j*16,y])),stroke('yarnColor',1.7));layer(`Stage 0${i+1}`,shapes,[66+i*320,105,0]);}
for(const x of [305,625])layer('Flow arrow',[path([[-10,0],[10,0],[4,-6]]),path([[10,0],[4,6]]),stroke('yarnColor',1.5)],[x,265,0],keys([[0,25],[65,100],[239,100]]));
layer('Card',[rect(0,0,223,231,8),fill('paperColor')],[473,263,0],keys([[0,0],[35,100],[239,100]]));
layer('Background',[rect(480,270,960,540),fill('bgColor')]);
const doc={v:'5.7.0',fr:60,ip:0,op:240,w:960,h:540,nm:'Knitware — Pixel / Punch / Knit',assets:[],slots:{bgColor:{p:solid(color('#141617'))},yarnColor:{p:solid(color('#E5F36A'))},groundColor:{p:solid(color('#465DFF'))},gridColor:{p:solid(color('#282E38'))},paperColor:{p:solid(color('#E3E7D8'))}},layers};
const directory='animation-player/public/projects/main-project/scene-1';fs.mkdirSync(directory,{recursive:true});const json=JSON.stringify(doc);fs.writeFileSync(directory+'/lottie.json',json);fs.writeFileSync('public/animation/lottie.json',json);fs.writeFileSync(directory+'/controls.json',JSON.stringify({controls:[{sid:'bgColor',label:'Background color'},{sid:'yarnColor',label:'Motif yarn'},{sid:'groundColor',label:'Ground yarn'},{sid:'paperColor',label:'Punch card paper'}]},null,2));
console.log('Created 240-frame Lottie with editable background and yarn slots.');
