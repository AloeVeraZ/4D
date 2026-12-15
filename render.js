import { camera, sectionView, halfSide, wScale } from './volume.js';
import { W_REACH } from './history.js';
import { sphere, ring, line, cross, typeSize } from './ascii.js';

const turn = Math.PI * 2;
const {abs, min, max, hypot} = Math;
const ice = '155,219,236';

function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, turn);
  ctx.fillStyle = color;
  ctx.fill();
}

function glow(ctx, x, y, r, color, power) {
  ctx.save();
  ctx.translate(x, y);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  gradient.addColorStop(0, 'rgba(' + color + ',' + power + ')');
  gradient.addColorStop(.45, 'rgba(' + color + ',' + power * .42 + ')');
  gradient.addColorStop(1, 'rgba(' + color + ',0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
}

// A fixed seed keeps the sky still during camera moves and resizes.
let seed = 7903;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const dust = Array.from({ length: 1250 }, () => [random(), random(), random(), random()]);

function stars(ctx, width, height) {
  const count = min(dust.length, width * height / 820);
  for (let i = 0; i < count; i++) {
    const [x, y, z, a] = dust[i];
    const r = .34 + z ** 6 * .93;
    ctx.globalAlpha = .11 + a * .52;
    if (r > 1.18) glow(ctx, width * x, height * y, 6, ice, .52);
    dot(ctx, width * x, height * y, r, i % 3 ? '#dcecf0' : '#70d4ea');
  }
  ctx.globalAlpha = 1;
}

// Put the fine dotted mesh on the far faces only. Brighter punctuation
// marks the edges and vertices of the XYZ box.
function cube(ctx,view) {
  const {project,eye,unit}=view;
  const e=halfSide, size=typeSize(unit);
  for (let axis=0; axis<3; axis++) {
    const d=eye[axis]>0 ? -e : e;
    const face=(u,v)=>axis===0 ? project(d,u,v) : axis===1 ? project(v,d,u) : project(u,v,d);
    for (let n=-2; n<=2; n++) {
      const a=n*e/3;
      line(ctx,face(a,-e),face(a,e),'#749eac88',size-1,'.');
      line(ctx,face(-e,a),face(e,a),'#749eac88',size-1,'.');
    }
  }
  for (const i of [-e,e]) for (const j of [-e,e]) {
    line(ctx,project(i,j,-e),project(i,j,e),'#75959f',size);
    line(ctx,project(i,-e,j),project(i,e,j),'#75959f',size);
    line(ctx,project(-e,i,j),project(e,i,j),'#75959f',size);
    for (const k of [-e,e]) cross(ctx,...project(i,j,k),size+2);
  }
}

function plane(ctx,view,dimensions) {
  const {project,unit}=view;
  const e=1.36, size=typeSize(unit);
  for(let i=-4;i<=4;i++) {
    if (!i) continue;
    const p=e*i/4;
    const edge=abs(i)===4;
    const color=edge ? '#82a3ac' : '#7299a3ce';
    const symbol=edge ? null : '.';
    line(ctx,project(-e,p,0),project(e,p,0),color,size,symbol);
    line(ctx,project(p,-e,0),project(p,e,0),color,size,symbol);
  }
  axes(ctx,view,dimensions,2.05,2.42);
}

function axisLabel(ctx,name,x,y) {
  ctx.save();
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font='500 13px "Martian Mono", monospace';
  ctx.lineJoin='round';
  ctx.lineWidth=3;
  ctx.strokeStyle='#03090ccb';
  ctx.strokeText(name,x,y);
  ctx.fillStyle='#d5eef1';
  ctx.fillText(name,x,y);
  ctx.restore();
}

function axes(ctx,view,dimensions,length,zLength=length) {
  const {project,x,y}=view;
  const ends=[[length,0,0,'x'],[0,length,0,'y'],[0,0,zLength,'z']];
  ctx.save();
  for(const [i,j,k,name] of ends.slice(0,dimensions)) {
    const p=project(-i,-j,-k), q=project(i,j,k);
    const distance=hypot(q[0]-x,q[1]-y);
    if (distance<5) continue;
    const dx=(q[0]-x)/distance, dy=(q[1]-y)/distance;
    line(ctx,p,q,'#b8d2d9',typeSize(view.unit)+1);
    axisLabel(ctx,name,q[0]+11*dx,q[1]+11*dy);
  }
  cross(ctx,x,y,12);
  ctx.restore();
}

// Only the part of the XY plane in front of the ball covers it.
function foregroundPlane(ctx,view,result,cx,cy) {
  const {x,y,unit,s,c}=view;
  if (abs(s)<.001) return;
  const limit=unit*4;
  // Below the grid the opposite half of the plane faces the viewer.
  // Constrain the split to the ball's bounds near a top-down view.
  const split=max(cy-unit, min(cy+unit, y+unit*s*s*result.z/c));
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx,cy,unit*result.radius,0,turn);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(x-limit,split,2*limit,Math.sign(s)*limit);
  ctx.clip();
  if (result.circle>0) {
    ctx.beginPath();
    ctx.rect(x-limit,y-limit,2*limit,2*limit);
    ctx.ellipse(x,y,unit*result.circle,unit*result.circle*abs(s),0,0,turn);
    ctx.clip('evenodd');
  }
  plane(ctx,view,2);
  ctx.restore();
}

// Fit both extremes of the pass as well as the box. On narrower
// screens a steeper W axis gives the sphere room to leave diagonally.
function layout(w,h) {
  const end=W_REACH*wScale;
  const angle=max(.5,min(Math.PI/4,Math.atan2(h,w)));
  const dx=Math.cos(angle), dy=Math.sin(angle);
  const inset=w<1.5*h ? 23 : 12;
  const unit=min((w/2-inset)/(end*dx+1),(h/2-inset)/(end*dy+1));
  return {unit,angle};
}

function fourthAxis(ctx,view) {
  const {x,y,unit,dx,dy}=view;
  const extent=(W_REACH*wScale+1)*unit;
  line(ctx,[x-extent*dx,y-extent*dy],[x+extent*dx,y+extent*dy],'#7eabba',typeSize(unit)+2,':');
  axisLabel(ctx,'w',x+(extent+15)*dx,y+(extent+15)*dy);
}

function surface(canvas) {
  const ctx=canvas.getContext('2d');
  const background=document.createElement('canvas');
  const sky=background.getContext('2d');
  const layer={ctx};
  layer.resize=()=>{
    const ratio=min(2,window.devicePixelRatio || 1);
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (w===layer.w && h===layer.h && ratio===layer.ratio) return;
    Object.assign(layer,{w,h,ratio,key:null});
    if (w < 32 || h < 32) return;
    for(const el of [canvas,background]) {
      el.width=Math.round(w*ratio);
      el.height=Math.round(h*ratio);
      el.getContext('2d').setTransform(ratio,0,0,ratio,0,0);
    }
  };
  // Cache the fixed glyphs between camera movements.
  layer.base=(key,draw)=>{
    const {w,h}=layer;
    if (layer.key!==key) {
      sky.clearRect(0,0,w,h);
      stars(sky,w,h);
      draw(sky);
      layer.key=key;
    }
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(background,0,0,w,h);
  };
  return layer;
}

export function renderer(canvas,preview) {
  const upper=surface(canvas), lower=surface(preview);
  function resize() {
    upper.resize();
    lower.resize();
  }
  function draw(state,result,orbit) {
    const {ctx}=upper, panel=lower.ctx;
    const w=min(upper.w,lower.w), h=min(upper.h,lower.h);
    if (min(w,h)<68) return;
    const panX=w*orbit.panX, panY=h*orbit.panY;
    const x=upper.w/2+panX, y=upper.h/2+panY;
    const bx=lower.w/2, by=lower.h/2;
    const key=[state.view,orbit.yaw,orbit.pitch,x,y,w,h,document.fonts.status].join(',');
    if (state.view==='4D') {
      const {unit,angle}=layout(w,h);
      const top=sectionView(camera(x,y,unit,orbit),result.w,angle);
      upper.base(key,sky=>{
        cube(sky,top);
        axes(sky,top,3,2.03);
        fourthAxis(sky,top);
      });
      sphere(ctx,top.cx,top.cy,unit*state.size,typeSize(unit),orbit,false);
      const scale=min((w-36)/4,(h-36)/4);
      const bottom=camera(bx+panX,by+panY,scale,orbit);
      lower.base(key,sky=>axes(sky,bottom,3,1.97));
      if (result.radius>0) {
        sphere(ctx,x,y,unit*result.radius,typeSize(unit),orbit,true,angle,top.compression);
        sphere(panel,bottom.x,bottom.y,scale*result.radius,typeSize(scale),orbit,true);
      }
    } else {
      const unit=min((w-36)/4.25,(h-36)/4.86);
      const top=camera(x,y,unit,orbit);
      const [cx,cy]=top.project(0,0,result.z);
      upper.base(key,sky=>plane(sky,top,3));
      sphere(ctx,cx,cy,unit*result.radius,typeSize(unit),orbit,false);
      foregroundPlane(ctx,top,result,cx,cy);
      const bottom=camera(bx,by,unit);
      lower.base('flat',sky=>axes(sky,bottom,2,1.96));
      if (result.circle>0) {
        ring(ctx,top,result.circle);
        ring(panel,bottom,result.circle);
      }
    }
  }
  return {resize,draw};
}
