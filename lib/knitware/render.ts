import { Project, sample } from './pattern';
const cache = new Map<string, HTMLCanvasElement>();
function stitch(color: string): HTMLCanvasElement {
  const existing = cache.get(color); if(existing) return existing;
  const c = document.createElement('canvas'); c.width = 40; c.height = 56;
  const ctx = c.getContext('2d')!;
  for(const side of [-1,1]) {
    ctx.save(); ctx.translate(20,0); ctx.scale(side,1);
    ctx.beginPath(); ctx.moveTo(0,48); ctx.bezierCurveTo(2,32,4,18,15,3); ctx.bezierCurveTo(19,17,17,35,0,48);
    ctx.fillStyle=color; ctx.fill();
    ctx.save(); ctx.clip(); const shade=ctx.createLinearGradient(0,0,18,0); shade.addColorStop(0,'#0009'); shade.addColorStop(.38,'#ffffff38'); shade.addColorStop(.65,'#ffffff08'); shade.addColorStop(1,'#0008'); ctx.fillStyle=shade; ctx.fillRect(0,0,20,56);
    for(let j=0;j<6;j++){ctx.beginPath();ctx.moveTo(1+j*.6,46);ctx.bezierCurveTo(3+j,30,6+j,18,13+j*.4,4);ctx.strokeStyle=j%2?'#00000022':'#ffffff35';ctx.lineWidth=.45;ctx.stroke();} ctx.restore(); ctx.restore();
  }
  if(cache.size > 30) cache.clear(); cache.set(color,c); return c;
}
export function drawFabric(canvas: HTMLCanvasElement, p: Project, width: number, height: number, zoom = 1, progress = 1, scale = 1) {
  canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext('2d')!;ctx.scale(scale,scale);ctx.fillStyle='#12151b';ctx.fillRect(0,0,width,height);
  const sw=11*zoom, sh=sw*1.32, cols=Math.ceil(width/sw), rows=Math.ceil(height/sh);
  const yarns=p.colors.map(stitch);
  for(let y=0;y<Math.ceil(rows*progress);y++) for(let x=-1;x<cols;x++) ctx.drawImage(yarns[sample(p,x,y)],x*sw,y*sh-3,sw+1,sh*1.3);
  const light=ctx.createLinearGradient(0,0,width,height);light.addColorStop(0,'#ffffff09');light.addColorStop(.55,'#00000000');light.addColorStop(1,'#00000038');ctx.fillStyle=light;ctx.fillRect(0,0,width,height);
}
export function drawGrid(canvas: HTMLCanvasElement,p: Project, active?: [number,number]) {
  const s=18;canvas.width=24*s;canvas.height=p.rows*s;const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#1b1d20';ctx.fillRect(0,0,canvas.width,canvas.height);
  for(let y=0;y<p.rows;y++)for(let x=0;x<24;x++){ctx.fillStyle=p.cells[y*24+x]?p.colors[1]:'#252933';ctx.fillRect(x*s+1,y*s+1,s-2,s-2);}
  if(active){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeRect(active[0]*s+1,active[1]*s+1,s-2,s-2);}
}
