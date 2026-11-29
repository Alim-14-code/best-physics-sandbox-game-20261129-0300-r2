// render.js — everything the player sees.
// Warm workshop look: pegboard wall, wooden bench, bold coloured parts,
// motion trails, impact particles, screen shake and a glowing bell.

'use strict';

function drawGame(ctx, state) {
  const world = state.world;
  ctx.save();
  // screen shake from hard impacts
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    world.shake *= 0.86;
    if (world.shake < 0.3) world.shake = 0;
  }
  drawWall(ctx, state);
  drawBench(ctx);
  if (state.mode === 'build') drawGrid(ctx);
  drawTrails(ctx, state);
  for (const b of world.bodies) drawBody(ctx, b, world.time);
  drawParticles(ctx, state);
  if (state.mode === 'build' && state.ghost) drawGhost(ctx, state.ghost);
  drawReleaseGate(ctx, state);
  ctx.restore();
}

function drawWall(ctx, state) {
  // pegboard wall
  const g = ctx.createLinearGradient(0, 0, 0, BENCH_Y);
  g.addColorStop(0, '#e8c795');
  g.addColorStop(1, '#d9b380');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, BENCH_Y);
  ctx.fillStyle = 'rgba(120, 80, 40, 0.25)';
  for (let y = 30; y < BENCH_Y; y += 44) {
    for (let x = 22; x < WORLD_W; x += 44) ctx.fillRect(x, y, 4, 4);
  }
  // pinned blueprints / posters on the wall
  ctx.fillStyle = '#fff3cf';
  ctx.fillRect(1020, 40, 180, 110);
  ctx.strokeStyle = '#a34d16'; ctx.lineWidth = 3; ctx.strokeRect(1020, 40, 180, 110);
  ctx.fillStyle = '#a34d16';
  ctx.font = 'bold 15px Trebuchet MS, sans-serif';
  ctx.fillText('CHAINWORKS', 1032, 66);
  ctx.font = '12px Trebuchet MS, sans-serif';
  ctx.fillStyle = '#3a2a18';
  ctx.fillText('1. BUILD  2. RUN', 1032, 88);
  ctx.fillText('3. RING THE BELL!', 1032, 106);
  ctx.fillText('★ fewer parts = more stars', 1032, 128);
  // hanging tools on the left wall: a hammer and a wrench
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(62, 78, 6, 52); // hammer handle
  ctx.fillRect(52, 62, 26, 16); // hammer head
  ctx.fillRect(96, 84, 6, 46); // wrench handle
  ctx.beginPath(); ctx.arc(99, 74, 11, 0, Math.PI * 2); ctx.fill(); // wrench ring
  ctx.fillStyle = '#e8c795';
  ctx.beginPath(); ctx.arc(99, 74, 5, 0, Math.PI * 2); ctx.fill();
}

function drawBench(ctx) {
  // wooden workbench top
  const g = ctx.createLinearGradient(0, BENCH_Y, 0, WORLD_H);
  g.addColorStop(0, '#a9713d');
  g.addColorStop(1, '#7a4e24');
  ctx.fillStyle = g;
  ctx.fillRect(0, BENCH_Y, WORLD_W, WORLD_H - BENCH_Y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 0; x < WORLD_W; x += 128) ctx.fillRect(x, BENCH_Y, 2, WORLD_H - BENCH_Y);
  ctx.fillStyle = '#c98f4e';
  ctx.fillRect(0, BENCH_Y, WORLD_W, 6);
  // bench legs
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(40, BENCH_Y + 14, 26, WORLD_H - BENCH_Y - 14);
  ctx.fillRect(WORLD_W - 66, BENCH_Y + 14, 26, WORLD_H - BENCH_Y - 14);
}

function drawGrid(ctx) {
  ctx.fillStyle = 'rgba(90, 50, 20, 0.28)';
  for (let y = 20; y < BENCH_Y; y += 40) {
    for (let x = 20; x < WORLD_W; x += 40) ctx.fillRect(x, y, 3, 3);
  }
}

function drawTrails(ctx, state) {
  for (const t of state.trails) {
    if (t.points.length < 2) continue;
    ctx.strokeStyle = t.color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(t.points[0].x, t.points[0].y);
    for (const p of t.points) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(p.life / p.maxLife, 0);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBody(ctx, b, time) {
  ctx.save();
  if (b.type === 'bench' || b.type === 'wall' && b.statik && b.w === 40) { ctx.restore(); return; }
  ctx.translate(b.x, b.y);
  switch (b.type) {
    case 'ball':
    case 'starter': {
      const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, b.r + 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.25, b.color);
      g.addColorStop(1, '#2b1d12');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case 'domino': {
      ctx.rotate(b.angle);
      ctx.fillStyle = b.color;
      roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 3);
      ctx.fill();
      ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#3a2a18';
      ctx.fillRect(-2, -b.h / 2 + 8, 4, 4);
      ctx.fillRect(-2, -4, 4, 4);
      ctx.fillRect(-2, b.h / 2 - 12, 4, 4);
      break;
    }
    case 'ramp': {
      ctx.rotate(b.angle);
      ctx.fillStyle = b.color;
      roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 4);
      ctx.fill();
      ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(-b.w / 2 + 8, -b.h / 2 + 3, b.w - 16, 2);
      // support legs
      ctx.fillStyle = '#5d3a1a';
      ctx.fillRect(-b.w / 2 + 6, b.h / 2, 6, 26);
      ctx.fillRect(b.w / 2 - 12, b.h / 2, 6, 26);
      break;
    }
    case 'spring': {
      ctx.fillStyle = b.color;
      roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 5);
      ctx.fill();
      ctx.strokeStyle = '#3e5a2e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#e8f5d8'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const x = -b.w / 2 + 8 + (i * (b.w - 16)) / 4;
        const y = -b.h / 2 - 8 + (i % 2 === 0 ? 0 : -7);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    }
    case 'fan': {
      ctx.fillStyle = '#4a7ba2';
      roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = '#2e5a7a'; ctx.lineWidth = 2; ctx.stroke();
      // spinning blades
      ctx.save();
      ctx.rotate(time * 9);
      ctx.fillStyle = '#e8f5f5';
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath(); ctx.ellipse(0, -12, 6, 12, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#2e5a7a';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      // wind lines
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const yy = -16 + i * 16;
        const off = (time * 160 + i * 40) % 90;
        ctx.beginPath();
        ctx.moveTo(b.w / 2 + 8 + off * 0.4, yy);
        ctx.lineTo(b.w / 2 + 26 + off * 0.4, yy);
        ctx.stroke();
      }
      break;
    }
    case 'seesaw': {
      ctx.rotate(b.angle);
      ctx.fillStyle = b.color;
      roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 5);
      ctx.fill();
      ctx.strokeStyle = '#7a3a10'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = '#5d3a1a';
      ctx.beginPath();
      ctx.moveTo(-16, 8); ctx.lineTo(16, 8); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
      break;
    }
    case 'hammer': {
      // rod from pivot to head
      const p = b.pendulum;
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = '#6b4a26'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#3a2a18';
      ctx.beginPath(); ctx.arc(p.px, p.py, 8, 0, Math.PI * 2); ctx.fill();
      ctx.translate(b.x, b.y);
      const g = ctx.createRadialGradient(-6, -7, 2, 0, 0, b.r + 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.3, b.color);
      g.addColorStop(1, '#3a2440');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case 'portal': {
      const pulse = 1 + Math.sin(time * 4 + b.x) * 0.06;
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = b.color; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, b.r - 7, time * 2, time * 2 + Math.PI * 1.2); ctx.stroke();
      ctx.fillStyle = 'rgba(180, 95, 208, 0.18)';
      ctx.beginPath(); ctx.arc(0, 0, b.r - 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bell': {
      const glow = b.rung ? 0.55 + Math.sin(time * 6) * 0.3 : 0;
      if (glow > 0) {
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r + 26);
        g.addColorStop(0, `rgba(255, 215, 106, ${glow})`);
        g.addColorStop(1, 'rgba(255, 215, 106, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, b.r + 26, 0, Math.PI * 2); ctx.fill();
      }
      // wall mount: a small bracket above the bell so it can hang anywhere
      ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -b.r); ctx.lineTo(0, -b.r - 16); ctx.stroke();
      ctx.fillStyle = '#3a2a18';
      ctx.beginPath(); ctx.arc(0, -b.r - 16, 4, 0, Math.PI * 2); ctx.fill();
      // bell dome
      const g2 = ctx.createLinearGradient(0, -b.r, 0, b.r);
      g2.addColorStop(0, '#fff3cf');
      g2.addColorStop(0.5, b.color);
      g2.addColorStop(1, '#b8860b');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.moveTo(-b.r * 0.8, b.r * 0.5);
      ctx.quadraticCurveTo(-b.r * 0.75, -b.r, 0, -b.r);
      ctx.quadraticCurveTo(b.r * 0.75, -b.r, b.r * 0.8, b.r * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#7a5a10';
      ctx.fillRect(-b.r * 0.85, b.r * 0.45, b.r * 1.7, 5);
      ctx.beginPath(); ctx.arc(0, b.r * 0.75, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a34d16';
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.rung ? '★' : '♪', 0, -b.r - 8);
      ctx.textAlign = 'left';
      break;
    }
    case 'wall': {
      ctx.fillStyle = b.color;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.strokeStyle = '#5d4f3d'; ctx.lineWidth = 2; ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, 0); ctx.lineTo(b.w / 2, 0);
      ctx.moveTo(0, -b.h / 2); ctx.lineTo(0, b.h / 2);
      ctx.stroke();
      break;
    }
    case 'crate': {
      ctx.rotate(b.angle);
      ctx.fillStyle = b.color;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 3; ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, -b.h / 2); ctx.lineTo(b.w / 2, b.h / 2);
      ctx.moveTo(b.w / 2, -b.h / 2); ctx.lineTo(-b.w / 2, b.h / 2);
      ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = b.color;
      if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.rotate(b.angle); ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); }
    }
  }
  ctx.restore();
}

function drawGhost(ctx, ghost) {
  const part = partById(ghost.partId);
  if (!part) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(ghost.x, ghost.y);
  ctx.fillStyle = ghost.valid ? part.color : '#c0392b';
  if (part.id === 'ball' || part.id === 'bell' || part.id === 'portal') {
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  } else if (part.id === 'ramp') {
    ctx.rotate(ghost.angle || 0);
    ctx.fillRect(-65, -7, 130, 14);
  } else if (part.id === 'domino') {
    ctx.fillRect(-6, -52, 12, 52);
  } else {
    ctx.fillRect(-35, -35, 70, 70);
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#3a2a18';
  ctx.font = 'bold 13px Trebuchet MS, sans-serif';
  const label = part.name + ' — click to place, R to rotate';
  const lx = ghost.x > 850 ? ghost.x - 330 : ghost.x + 30;
  ctx.fillText(label, lx, ghost.y - 30);
  ctx.restore();
}

function drawReleaseGate(ctx, state) {
  if (state.mode !== 'build') return;
  const s = state.level.def.starter;
  ctx.save();
  ctx.strokeStyle = '#a34d16'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x, s.y - 46); ctx.lineTo(s.x, s.y - 18); ctx.stroke();
  ctx.fillStyle = '#d94f3d';
  ctx.beginPath(); ctx.moveTo(s.x, s.y - 46); ctx.lineTo(s.x + 22, s.y - 39); ctx.lineTo(s.x, s.y - 32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2a18';
  ctx.font = 'bold 12px Trebuchet MS, sans-serif';
  ctx.fillText('START', s.x - 18, s.y - 52);
  ctx.restore();
}
