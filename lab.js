import {SECTIONS, at} from './history.js';
import {renderer} from './render.js';
import {bindOrbit} from './orbit.js';

const $ = id => document.getElementById(id);
const world = $('world');
const result = $('result');
const scene = renderer(world, result);
const tabs = document.querySelectorAll('[data-view]');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const state = {view: '4D', progress: 0, size: 1, height: 1.28, seconds: 12};
const orbit = bindOrbit([world, result], render);
let playing = !motion.matches;
let phase = 0;
let frame, lastTime;

function text(id, value) {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
}

function render() {
  const slice = at(state);
  text('position', String(slice.section));
  text('size', state.view === '4D'
    ? slice.volume.toFixed(3) + ' u³'
    : slice.circle.toFixed(3) + ' u');
  text('elapsed', (state.progress * state.seconds).toFixed(2));
  scene.draw(state, slice, orbit);
}

function tick(now) {
  if (lastTime != null) {
    // One outward pass, then the same path in reverse. Preserve overshoot.
    phase = (phase + (now - lastTime) / (state.seconds * 1000)) % 2;
    state.progress = phase <= 1 ? phase : 2 - phase;
  }
  lastTime = now;
  render();
  frame = requestAnimationFrame(tick);
}

function syncPlayback() {
  cancelAnimationFrame(frame);
  lastTime = null;
  text('action', playing ? 'Pause' : 'Play');
  text('icon', playing ? '||' : '>');
  if (playing && !document.hidden) frame = requestAnimationFrame(tick);
}

function select(view) {
  const is4D = view === '4D';
  state.view = view;
  state.seconds = is4D ? 12 : 8;
  result.classList.toggle('flat', !is4D);
  result.tabIndex = is4D ? 0 : -1;
  if (is4D) result.setAttribute('aria-description', world.getAttribute('aria-description'));
  else result.removeAttribute('aria-description');
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.view === view);
  text('sourceLabel', view);
  text('observer', is4D ? '3D' : '2D');
  text('quantity', is4D ? 'Volume' : 'Radius');
  text('length', String(state.seconds));
  world.setAttribute('aria-label', is4D ? 'A hypersphere passing through XYZ space' : 'A sphere passing through the XY plane');
  result.setAttribute('aria-label', is4D ? 'The sphere visible in 3D' : 'The circle visible in 2D');
  render();
}

for (const tab of tabs) tab.onclick = () => {
  if (tab.dataset.view !== state.view) select(tab.dataset.view);
};
$('playback').onclick = () => {
  playing = !playing;
  syncPlayback();
};
motion.addEventListener('change', e => {
  if (e.matches) {
    playing = false;
    syncPlayback();
  }
});
document.addEventListener('visibilitychange', syncPlayback);

const resize = new ResizeObserver(() => {
  scene.resize();
  render();
});
resize.observe(world);
resize.observe(result);
document.fonts.ready.then(render);
text('count', String(SECTIONS));
scene.resize();
select('4D');
syncPlayback();
