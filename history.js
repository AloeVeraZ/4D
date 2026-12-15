// The counter partitions a continuous pass. Rendering samples the actual
// elapsed time, so a slow frame skips readings without slowing the motion.
export const SECTIONS = 4096;
const smooth = t => t * t * (3 - 2 * t);
export const W_REACH = 4;

// Spend most of the pass in contact with the plane. Ease into both
// tangencies so the circle grows from a point without a sudden jump.
function pass(t, radius, height, approach) {
  const edge = Math.min(t, 1 - t);
  if (edge < approach) {
    const distance = radius + (height - radius) * smooth(1 - edge / approach);
    return t < .5 ? distance : -distance;
  }
  return radius * Math.cos(Math.PI * (t - approach) / (1 - 2 * approach));
}

export function at(state, t = state.progress) {
  const section = Math.min(SECTIONS, 1 + Math.floor(t * SECTIONS));
  const is4D = state.view === '4D';

  // Outside |w| <= R the XYZ slice is empty, including at each reversal.
  const w = is4D ? pass(t, state.size, W_REACH * state.size, .2) : 0;
  const z = is4D ? 0 : pass(t, state.size, state.height, .1);
  const radius = Math.sqrt(Math.max(0, state.size**2 - w**2));
  const circle = Math.sqrt(Math.max(0, radius**2 - z**2));
  const volume = 4 * Math.PI * radius**3 / 3;
  return {x:0, y:0, z, w, radius, circle, volume, section};
}
