// A character cell represents one ray through the surface. Both the
// symbol density and the ink colour follow the light at that point.
const ramp = '.:-=+*#%@';
const levels = 32;
const atlases = new Map();
const {ceil, cos, sin, sqrt, max, min, round, hypot} = Math;

function ink(t, cyan) {
  if (cyan) {
    return `rgb(${round(4+125*t**5)},${round(136+119*min(1,t*1.5))},${round(164+91*min(1,t*1.5))})`;
  }
  return `rgb(${round(87+168*t)},${round(115+140*t)},${round(129+126*t)})`;
}

// Each atlas holds two rows of pre-lit glyphs. Rendering a sphere needs
// no text layout or pixel reads during playback.
function alphabet(px) {
  if (atlases.has(px)) return atlases.get(px);
  const tile = px * 2;
  const atlas = document.createElement('canvas');
  atlas.width = levels*tile;
  atlas.height = 2*tile;
  const ctx = atlas.getContext('2d');
  ctx.font = `bold ${tile}px Menlo, Consolas, "Liberation Mono", monospace`;
  ctx.textAlign = 'center';
  for (let n=0; n<levels; n++) {
    const t = n/(levels-1);
    const char = ramp[round(t*(ramp.length-1))];
    const box = ctx.measureText(char);
    const base = (tile + box.actualBoundingBoxAscent - box.actualBoundingBoxDescent)/2;
    for (let row=0; row<2; row++) {
      ctx.fillStyle = ink(t, row===1);
      ctx.fillText(char, (n+.5)*tile, row*tile + base);
    }
  }
  const font = {atlas, px, tile, stepX:round(px*.7), stepY:round(px*.92)};
  atlases.set(px,font);
  return font;
}

export function typeSize(unit) {
  return min(13,max(6,round(unit/8.6)));
}

// Projected shell, or the foreshortened XYZ section of that shell.
// The characters stay upright even when the section is oblique.
export function sphere(ctx, x, y, radius, fontSize, orbit, cyan, angle=0, compression=1) {
  if (radius<=0) return;
  const {atlas, px, tile, stepX, stepY}=alphabet(fontSize);
  const inkRow=cyan ? tile : 0;
  const c=cos(angle), s=sin(angle);
  const rows=ceil(radius/stepY), cols=ceil(radius/stepX);
  // Mix camera fill with a directional key light anchored in space.
  const lx=-.41-.24*sin(orbit.yaw), ly=-.49-.21*cos(orbit.pitch);
  const lz=sqrt(1-lx*lx-ly*ly);
  const half=1/sqrt(2+2*lz);
  const edge=cyan && compression<1;
  const gap=edge ? 2 : 0;
  ctx.save();
  // Occlude the grid behind the body without painting a solid surface.
  ctx.globalCompositeOperation='destination-out';
  ctx.beginPath();
  ctx.ellipse(x,y,radius*compression+gap,radius+gap,angle,0,Math.PI*2);
  ctx.fillStyle='#000';
  ctx.fill();
  ctx.globalCompositeOperation='source-over';
  for (let j=-rows; j<=rows; j++) {
    const v=j*stepY;
    for (let i=-cols; i<=cols; i++) {
      const u=i*stepX;
      const a=(c*u+s*v)/compression, b=c*v-s*u;
      const d2=(a*a+b*b)/(radius*radius);
      if (d2>1) continue;
      const nx=(c*a-s*b)/radius, ny=(s*a+c*b)/radius, nz=sqrt(1-d2);
      const diffuse=max(0,(lx*nx+ly*ny+lz*nz+.18)/1.18);
      const specular=max(0,(lx*nx+ly*ny+(1+lz)*nz)*half)**45;
      const rim=(1-nz)**1.7;
      const bounce=max(0,.54*nx+.8*ny-.08*nz)**3;
      // Dither in local cell coordinates so the pattern travels with
      // the shell and does not flicker from one frame to the next.
      const grain=(((i*13+j*23+i*j*7)&15)-7.5)/102;
      const light=.065+.75*diffuse+.32*specular+.58*rim+.28*bounce+grain;
      const level=min(levels-1,max(0,round(light*(levels-1))));
      ctx.globalAlpha=min(1,radius*(1-sqrt(d2))/stepX+.36,radius/stepX);
      ctx.drawImage(atlas,level*tile,inkRow,tile,tile,x+u-px/2,y+v-px/2,px,px);
    }
  }
  ctx.restore();
  if (edge) {
    ctx.save();
    ctx.globalAlpha=min(1,radius/(px*2));
    pen(ctx,px,'#60ffff');
    const count=ceil(2*Math.PI*radius/(px*.85));
    for (let k=0;k<count;k++) {
      const phase=2*Math.PI*k/count;
      const u=cos(phase)*radius*compression, v=sin(phase)*radius;
      ctx.fillText('+',x+c*u-s*v,y+s*u+c*v);
    }
    ctx.restore();
  }
}

function pen(ctx,size,color) {
  ctx.font=`bold ${size}px Menlo, Consolas, "Liberation Mono", monospace`;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle=color;
}

// Place characters along the projected line rather than quantizing its
// endpoints. The grid can rotate continuously at any character density.
export function line(ctx,p,q,color,size,char) {
  const dx=q[0]-p[0], dy=q[1]-p[1];
  const horizontal=Math.abs(dy)<.38*Math.abs(dx);
  const vertical=Math.abs(dx)<.38*Math.abs(dy);
  const mark=char || (horizontal ? '-' : vertical ? '|' : dx*dy<0 ? '/' : '\\');
  const count=max(1,round(hypot(dx,dy)/(size*(horizontal ? .7 : .88))));
  pen(ctx,size,color);
  for (let i=0; i<count; i++) {
    const k=(i+.5)/count;
    ctx.fillText(mark,p[0]+dx*k,p[1]+dy*k);
  }
}

export function cross(ctx,x,y,size) {
  pen(ctx,size,'#c8edef');
  ctx.fillText('+',x,y);
}

// Reuse the normalized arc lengths while the radius changes. The shape
// of the ellipse depends only on camera pitch.
const segments=128;
const arcs=[new Float64Array(segments+1),new Float64Array(segments+1)];
const aspects=[-1,-1];
function arcTable(aspect) {
  const id=aspect===1 ? 0 : 1;
  const arc=arcs[id];
  if (aspects[id]!==aspect) {
    const step=Math.PI*2/segments;
    for (let i=1; i<=segments; i++) {
      const angle=(i-.5)*step;
      arc[i]=arc[i-1]+step*hypot(sin(angle),aspect*cos(angle));
    }
    aspects[id]=aspect;
  }
  return arc;
}

// Equally spaced glyphs along the circumference. A nearly edge-on ring
// reduces to a single line instead of piling up symbols at its tips.
export function ring(ctx,view,radius) {
  const {x,y,unit,s}=view;
  const r=radius*unit, h=Math.abs(s)*r;
  const size=typeSize(unit)+1;
  if (r<=0) return;
  ctx.save();
  ctx.globalAlpha=min(1,r/(.6*size));
  pen(ctx,size,'#72fbff');
  ctx.strokeStyle='#03171d';
  ctx.lineWidth=2.5;
  if (r<size*.55) {
    ctx.fillText('+',x,y);
  } else if (h<size*.38) {
    line(ctx,[x-r,y],[x+r,y],'#72fbff',size,'#');
  } else {
    const arc=arcTable(Math.abs(s));
    const length=arc[segments];
    const count=max(4,round(r*length/(size*.7)));
    for (let i=0,k=1;i<count;i++) {
      const d=i*length/count;
      while (arc[k]<d) k++;
      const f=(d-arc[k-1])/(arc[k]-arc[k-1]);
      const a=2*Math.PI*(k-1+f)/segments;
      const tx=x+r*cos(a), ty=y+h*sin(a);
      ctx.strokeText('#',tx,ty);
      ctx.fillText('#',tx,ty);
    }
  }
  ctx.restore();
}
