// Teclado + mouse (com ou sem captura do ponteiro) e toque.
export function createInput(canvas, stick, { onUse, onUnlock }) {
  const keys = new Set(), touch = { x: 0, y: 0 }; let look = [0, 0], enabled = false, moveId = null, lookId = null, last, origin;
  addEventListener('keydown', e => {
    if (!enabled) return;
    keys.add(e.code);
    if (e.code === 'KeyE' && !e.repeat) { e.preventDefault(); onUse(); }
    if (e.code === 'Escape') onUnlock();
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && enabled) onUnlock(); });
  const lock = () => { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* sem captura: arrastar também funciona */ } };
  canvas.addEventListener('pointerdown', e => {
    if (!enabled) return;
    if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && moveId === null) {
      moveId = e.pointerId; origin = [e.clientX, e.clientY]; stick.hidden = false; stick.style.left = origin[0] + 'px'; stick.style.top = origin[1] + 'px';
    } else if (lookId === null) { lookId = e.pointerId; last = [e.clientX, e.clientY]; if (e.pointerType === 'mouse') lock(); }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ponteiro já capturado */ }
  });
  addEventListener('pointermove', e => {
    if (!enabled) return;
    if (document.pointerLockElement) { look[0] += e.movementX; look[1] += e.movementY; return; }
    if (e.pointerId === moveId) {
      let x = (e.clientX - origin[0]) / 50, y = (e.clientY - origin[1]) / 50; const l = Math.max(1, Math.hypot(x, y));
      touch.x = x / l; touch.y = y / l; stick.firstElementChild.style.transform = `translate(${touch.x * 34}px,${touch.y * 34}px)`;
    } else if (e.pointerId === lookId) { const k = e.pointerType === 'touch' ? 2.4 : 1.6; look[0] += (e.clientX - last[0]) * k; look[1] += (e.clientY - last[1]) * k; last = [e.clientX, e.clientY]; }
  });
  const up = e => {
    if (e.pointerId === moveId) { moveId = null; touch.x = touch.y = 0; stick.hidden = true; stick.firstElementChild.style.transform = ''; }
    if (e.pointerId === lookId) lookId = null;
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const has = (...c) => c.some(k => keys.has(k)) ? 1 : 0;
  return {
    lock,
    set enabled(v) { enabled = v; if (!v) { keys.clear(); look = [0, 0]; moveId = lookId = null; touch.x = touch.y = 0; stick.hidden = true; if (document.pointerLockElement) document.exitPointerLock(); } },
    move: () => [has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + touch.x, has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') + touch.y],
    run: () => has('ShiftLeft', 'ShiftRight'),
    look: () => { const l = look; look = [0, 0]; return l; },
  };
}
