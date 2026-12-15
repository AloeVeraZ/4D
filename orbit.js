const clamp = (n, limit) => Math.max(-limit, Math.min(limit, n));

// Both canvases share a camera. Pan is relative to the panel size so
// resizing the window keeps the same framing.
export function bindOrbit(canvases, redraw) {
  const orbit = {yaw: .64, pitch: .38, panX: 0, panY: 0};
  const arrows = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};

  for (const canvas of canvases) {
    const pointers = new Map();
    const flat = () => canvas.classList.contains('flat');

    function move(dx, dy, pan) {
      const {clientWidth: w, clientHeight: h} = canvas;
      if (pan) {
        orbit.panX = clamp(orbit.panX + dx / w, .35);
        orbit.panY = clamp(orbit.panY + dy / h, .32);
      } else {
        const speed = Math.PI / Math.max(250, Math.min(w, h));
        orbit.yaw -= dx * speed;
        orbit.pitch = clamp(orbit.pitch + dy * speed, Math.PI / 2 - .001);
      }
      redraw();
    }

    canvas.addEventListener('pointerdown', e => {
      if (flat() || e.button > 2) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, {x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey});
    });

    canvas.addEventListener('pointermove', e => {
      const point = pointers.get(e.pointerId);
      if (!point || flat()) return;
      // Two fingers pan by the movement of their midpoint.
      const count = pointers.size;
      const dx = e.clientX - point.x, dy = e.clientY - point.y;
      point.x = e.clientX;
      point.y = e.clientY;
      move(dx / count, dy / count, count > 1 || point.pan || e.shiftKey);
    });

    const release = e => pointers.delete(e.pointerId);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('contextmenu', e => {
      if (!flat()) e.preventDefault();
    });

    canvas.addEventListener('keydown', e => {
      if (flat() || e.ctrlKey || e.altKey || e.metaKey) return;
      const delta = arrows[e.key];
      if (!delta) return;
      e.preventDefault();
      move(delta[0] * 12, delta[1] * 12, e.shiftKey);
    });
  }
  return orbit;
}
