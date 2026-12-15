// With no orbit the XY plane is viewed face on.
export const halfSide = 1.42;

export function camera(x, y, unit, orbit) {
  const a = orbit ? Math.cos(orbit.yaw) : 1, b = orbit ? Math.sin(orbit.yaw) : 0;
  const c = orbit ? Math.cos(orbit.pitch) : 0, s = orbit ? Math.sin(orbit.pitch) : 1;
  const eye = [c*b, -c*a, s];
  function project(i,j,k) {
    return [x + unit*(a*i+b*j), y + unit*(s*(b*i-a*j)-c*k)];
  }
  return {project, x, y, unit, eye, s, c};
}

// Orbit XYZ in both panels, then rotate W into a screen diagonal in
// the upper panel. This keeps the fourth axis visible even looking
// directly along X, Y or Z. The full shell projects to a circle.
export const wScale = Math.sin(.83);
const compression = Math.cos(.83);

export function sectionView(space, w, angle = .5) {
  const {x, y, unit, eye} = space;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  function project(i,j,k) {
    const [u,v] = space.project(i,j,k);
    const offset = (compression - 1) * (dx*(u-x) + dy*(v-y));
    return [u + offset*dx, v + offset*dy];
  }
  const shift = unit*w*wScale;
  return {project, x, y, unit, eye, cx:x+shift*dx, cy:y+shift*dy, angle, compression, dx, dy};
}
