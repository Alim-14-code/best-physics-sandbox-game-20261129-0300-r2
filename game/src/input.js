// input.js — mouse + keyboard for the build phase.
// Click places the selected part, drag moves a placed part, R rotates,
// right-click or Delete removes, Space runs. Snaps to a 10px grid.

'use strict';

function createInput(canvas, game) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    dragging: null,   // body being dragged
    dragOff: { x: 0, y: 0 },
    selectedPart: 'domino',
    ghostAngle: 0,
  };

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / r.width, sy = canvas.height / r.height;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
  }

  function snap(v) { return Math.round(v / 10) * 10; }

  function bodyAt(x, y) {
    const bodies = game.level.world.bodies;
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (b.type === 'bench' || (b.type === 'wall' && b.statik && b.w === 40)) continue;
      if (b.partId === 'starter') continue;
      if (b.shape === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r + 6) return b;
      } else {
        const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        if (Math.abs(lx) <= b.w / 2 + 6 && Math.abs(ly) <= b.h / 2 + 6) return b;
      }
    }
    return null;
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e);
    input.mouse.x = p.x; input.mouse.y = p.y;
    if (input.dragging) {
      const b = input.dragging;
      b.x = snap(p.x + input.dragOff.x);
      b.y = snap(p.y + input.dragOff.y);
      b.x = clamp(b.x, 30, WORLD_W - 30);
      b.y = clamp(b.y, 30, BENCH_Y - 10);
      b.vx = 0; b.vy = 0; b.av = 0;
      if (b.pin) { b.pin.x = b.x; b.pin.y = b.y; }
      if (b.pendulum) { b.pendulum.px = b.x; b.pendulum.py = b.y; }
    }
    game.ghost = game.mode === 'build' && !input.dragging
      ? { partId: input.selectedPart, x: snap(p.x), y: snap(p.y), angle: input.ghostAngle, valid: p.y < BENCH_Y }
      : null;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (game.mode !== 'build') return;
    const p = canvasPos(e);
    if (e.button === 2) { // right-click deletes
      const b = bodyAt(p.x, p.y);
      if (b) game.removePlaced(b);
      return;
    }
    if (e.button !== 0) return;
    const hit = bodyAt(p.x, p.y);
    if (hit) {
      input.dragging = hit;
      input.dragOff = { x: hit.x - p.x, y: hit.y - p.y };
      input.mouse.down = true;
      return;
    }
    // empty bench: place the selected part
    const part = partById(input.selectedPart);
    if (!part) return;
    if (game.level.spent + part.cost > game.level.def.budget) {
      game.flashHint('Not enough budget — delete something first!');
      AudioSys.play('deny');
      return;
    }
    const bodies = game.placePart(input.selectedPart, snap(p.x), snap(p.y), input.ghostAngle);
    if (bodies.length) AudioSys.play('place');
  });

  window.addEventListener('mouseup', () => {
    if (input.dragging) AudioSys.play('place');
    input.dragging = null;
    input.mouse.down = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT')) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') { e.preventDefault(); game.toggleRun(); }
    else if (k === 'r') {
      input.ghostAngle += Math.PI / 8;
      if (input.dragging) {
        input.dragging.angle += Math.PI / 8;
        if (input.dragging.fan) {
          const f = input.dragging.fan;
          const na = Math.atan2(f.dy, f.dx) + Math.PI / 8;
          f.dx = Math.cos(na); f.dy = Math.sin(na);
        }
      }
      if (game.ghost) game.ghost.angle = input.ghostAngle;
      AudioSys.play('click');
    }
    else if (k === 'delete' || k === 'backspace') {
      const b = bodyAt(input.mouse.x, input.mouse.y);
      if (b) game.removePlaced(b);
    }
    else if (k === 'h') { game.toggleHelp(); }
    else if (k === 'escape') { game.stopRun(); }
    else if (k >= '1' && k <= '9') {
      const part = PARTS[parseInt(k, 10) - 1];
      if (part) game.selectPart(part.id);
    }
  });

  return input;
}
