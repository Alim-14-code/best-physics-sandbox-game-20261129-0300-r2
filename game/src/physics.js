// physics.js — CHAINWORKS custom 2D physics engine.
// Circles + rectangles, gravity, impulse collision with restitution and
// friction, seesaw pivot + pendulum constraints, fans, springs, portals.
// No external library: every line below is ours.

'use strict';

const GRAVITY = 1500; // px / s^2, workshop scale
const WORLD_W = 1280;
const WORLD_H = 720;
const BENCH_Y = 660; // top of the wooden bench / floor

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }

// ---- world ---------------------------------------------------------------
function createWorld() {
  return {
    bodies: [],       // every physical body in the scene
    events: [],       // {type, x, y, power, body} drained once per frame
    time: 0,
    running: false,
    shake: 0,         // screen-shake energy, set by hard impacts
    nextId: 1,
  };
}

function addBody(world, spec) {
  const b = {
    id: world.nextId++,
    shape: spec.shape || 'circle',
    type: spec.type || 'ball',
    x: spec.x || 0, y: spec.y || 0,
    vx: spec.vx || 0, vy: spec.vy || 0,
    angle: spec.angle || 0, av: spec.av || 0,
    w: spec.w || 0, h: spec.h || 0, r: spec.r || 16,
    rest: spec.rest !== undefined ? spec.rest : 0.35,
    fric: spec.fric !== undefined ? spec.fric : 0.45,
    statik: !!spec.statik,          // never moves (walls, ramps, floor)
    pin: spec.pin || null,          // {x,y} pivot: position locked, rotation free
    pendulum: spec.pendulum || null,// {px, py, len}: swings from a pivot
    spring: spec.spring || 0,       // launch power when hit (0 = not a spring)
    fan: spec.fan || null,          // {dx, dy, range, power}
    portal: spec.portal || null,    // {pair, exitX, exitY, cd}
    bell: !!spec.bell,              // target bell
    crate: !!spec.crate,            // breakable
    rung: false,                    // bell already rung?
    broken: false,
    color: spec.color || '#888888',
    label: spec.label || '',
    sleep: 0,
  };
  b.mass = b.statik ? 0 : (b.shape === 'circle'
    ? Math.PI * b.r * b.r * 0.001
    : b.w * b.h * 0.001);
  b.invMass = b.mass > 0 ? 1 / b.mass : 0;
  // moment of inertia (about centre)
  b.inertia = b.statik ? 0 : (b.shape === 'circle'
    ? 0.5 * b.mass * b.r * b.r
    : b.mass * (b.w * b.w + b.h * b.h) / 12);
  b.invInertia = b.inertia > 0 ? 1 / b.inertia : 0;
  if (b.pin) { b.invMass = 0; b.x = b.pin.x; b.y = b.pin.y; }
  world.bodies.push(b);
  return b;
}

function removeBody(world, body) {
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
}

// ---- geometry helpers ----------------------------------------------------
function rectCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function projectOnto(points, ax, ay) {
  let mn = Infinity, mx = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < mn) mn = d;
    if (d > mx) mx = d;
  }
  return { mn, mx };
}

// ---- main step -----------------------------------------------------------
function stepWorld(world, dt) {
  const sub = 2, h = dt / sub;
  for (let s = 0; s < sub; s++) {
    applyForces(world, h);
    integrateBodies(world, h);
    handlePortals(world);
    collideAll(world);
  }
  world.time += dt;
}

function applyForces(world, dt) {
  for (const b of world.bodies) {
    if (b.statik || b.pin || b.pendulum) continue;
    b.vy += GRAVITY * dt;
    // gentle air drag so chaos settles
    b.vx *= (1 - 0.02 * dt * 60 * 0.016);
    b.vy *= (1 - 0.005 * dt * 60 * 0.016);
  }
  // fans push nearby dynamic bodies
  for (const f of world.bodies) {
    if (!f.fan) continue;
    for (const b of world.bodies) {
      if (b.statik || b === f) continue;
      const dx = b.x - f.x, dy = b.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d > f.fan.range) continue;
      // only push bodies in front of the fan
      const dot = (dx * f.fan.dx + dy * f.fan.dy) / (d || 1);
      if (dot < 0.15) continue;
      const fall = 1 - d / f.fan.range;
      b.vx += f.fan.dx * f.fan.power * fall * dt;
      b.vy += f.fan.dy * f.fan.power * fall * dt;
    }
  }
}

function integrateBodies(world, dt) {
  for (const b of world.bodies) {
    if (b.statik) continue;
    if (b.pendulum) {
      // pendulum dynamics: gravity torque around the pivot
      const p = b.pendulum;
      const acc = -(GRAVITY / p.len) * Math.sin(b.angle) - b.av * 0.9;
      b.av += acc * dt;
      b.angle += b.av * dt;
      b.angle = clamp(b.angle, -1.25, 1.25);
      if (b.angle <= -1.25 || b.angle >= 1.25) b.av *= -0.35;
      b.x = p.px + Math.sin(b.angle) * p.len;
      b.y = p.py + Math.cos(b.angle) * p.len;
      // head velocity (tangential) for collisions
      b.vx = Math.cos(b.angle) * b.av * p.len;
      b.vy = -Math.sin(b.angle) * b.av * p.len;
      continue;
    }
    if (b.pin) {
      // seesaw: only rotation, damped, clamped swing
      b.x = b.pin.x; b.y = b.pin.y;
      b.vx = 0; b.vy = 0;
      b.av *= (1 - 0.4 * dt);
      b.angle += b.av * dt;
      if (b.angle > 0.55) { b.angle = 0.55; b.av *= -0.4; }
      if (b.angle < -0.55) { b.angle = -0.55; b.av *= -0.4; }
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.av * dt;
    b.av *= (1 - 0.35 * dt);
    // world bounds: floor is the bench, walls keep parts in
    if (b.shape === 'circle') {
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * b.rest; }
      if (b.x > WORLD_W - b.r) { b.x = WORLD_W - b.r; b.vx = -Math.abs(b.vx) * b.rest; }
      if (b.y > BENCH_Y - b.r) {
        b.y = BENCH_Y - b.r;
        if (Math.abs(b.vy) > 60) world.events.push({ type: 'bounce', x: b.x, y: b.y, power: Math.abs(b.vy) });
        b.vy = -b.vy * b.rest;
        if (Math.abs(b.vy) < 24) b.vy = 0;
        b.vx *= (1 - b.fric * 0.12);
      }
    } else {
      const ext = Math.max(b.w, b.h) / 2;
      if (b.y > BENCH_Y - 6 && Math.abs(b.av) < 0.05) { /* rects rest on bench via collision */ }
      if (b.x < ext) b.x = ext;
      if (b.x > WORLD_W - ext) b.x = WORLD_W - ext;
      if (b.y > BENCH_Y + ext) { b.y = BENCH_Y + ext; b.vy = 0; b.av *= 0.5; }
    }
  }
}

function handlePortals(world) {
  for (const p of world.bodies) {
    if (!p.portal) continue;
    if (p.portal.cd > 0) { p.portal.cd -= 1 / 120; continue; }
    for (const b of world.bodies) {
      if (b.statik || b.shape !== 'circle' || b === p) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < p.r + b.r * 0.4) {
        const other = world.bodies.find((q) => q.portal && q.portal.pair === p.portal.pair && q !== p);
        if (!other) continue;
        b.x = other.x + other.portal.dx * (other.r + b.r + 2);
        b.y = other.y + other.portal.dy * (other.r + b.r + 2);
        const sp = Math.hypot(b.vx, b.vy) || 200;
        b.vx = other.portal.dx * sp;
        b.vy = other.portal.dy * sp;
        other.portal.cd = 0.6;
        world.events.push({ type: 'portal', x: b.x, y: b.y, power: sp });
      }
    }
  }
}

// ---- collisions ----------------------------------------------------------
function collideAll(world) {
  const bs = world.bodies;
  for (let i = 0; i < bs.length; i++) {
    for (let j = i + 1; j < bs.length; j++) {
      const A = bs[i], B = bs[j];
      if (A.statik && B.statik) continue;
      if (A.broken || B.broken) continue;
      if (A.shape === 'circle' && B.shape === 'circle') collideCircleCircle(world, A, B);
      else if (A.shape === 'circle' && B.shape === 'rect') collideCircleRect(world, A, B);
      else if (A.shape === 'rect' && B.shape === 'circle') collideCircleRect(world, B, A);
      else collideRectRect(world, A, B);
    }
  }
}

function pointVelocity(b, px, py) {
  const rx = px - b.x, ry = py - b.y;
  return { x: b.vx - b.av * ry, y: b.vy + b.av * rx };
}

// Impulse at a contact point; handles pinned seesaws (rotation only) and
// springs, bells and crates through the event channel.
function resolveContact(world, A, B, nx, ny, pen, px, py) {
  const rAx = px - A.x, rAy = py - A.y;
  const rBx = px - B.x, rBy = py - B.y;
  const vA = pointVelocity(A, px, py);
  const vB = pointVelocity(B, px, py);
  const rvx = vB.x - vA.x, rvy = vB.y - vA.y;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return; // separating

  let rest = Math.max(A.rest, B.rest);
  const spring = A.spring || B.spring;
  if (spring) rest = 1.0;
  const rnA = rAx * ny - rAy * nx, rnB = rBx * ny - rBy * nx;
  const kn = A.invMass + B.invMass
    + (A.invInertia * rnA * rnA) + (B.invInertia * rnB * rnB);
  if (kn === 0) return;
  let jn = -(1 + rest) * vn / kn;
  if (spring) jn += spring * 0.9 / Math.max(kn, 0.001) * 0.12;
  const jx = jn * nx, jy = jn * ny;
  applyImpulse(A, -jx, -jy, rAx, rAy);
  applyImpulse(B, jx, jy, rBx, rBy);

  // friction
  const tx = -ny, ty = nx;
  const vt = rvx * tx + rvy * ty;
  const rtA = rAx * ty - rAy * tx, rtB = rBx * ty - rBy * tx;
  const kt = A.invMass + B.invMass + A.invInertia * rtA * rtA + B.invInertia * rtB * rtB;
  if (kt > 0) {
    let jt = -vt / kt;
    const mu = Math.sqrt(A.fric * B.fric);
    jt = clamp(jt, -jn * mu, jn * mu);
    applyImpulse(A, -jt * tx, -jt * ty, rAx, rAy);
    applyImpulse(B, jt * tx, jt * ty, rBx, rBy);
  }

  // positional correction (split by inverse mass; pinned bodies stay put)
  const totalInv = A.invMass + B.invMass;
  const corr = Math.max(pen - 0.5, 0) * 0.6;
  if (totalInv > 0) {
    const cA = corr * (A.invMass / totalInv), cB = corr * (B.invMass / totalInv);
    if (!A.pin && !A.pendulum) { A.x -= nx * cA; A.y -= ny * cA; }
    if (!B.pin && !B.pendulum) { B.x += nx * cB; B.y += ny * cB; }
  }

  const impact = Math.abs(vn);
  if (impact > 90) {
    world.events.push({ type: 'hit', x: px, y: py, power: impact, a: A, b: B });
    if (impact > 420) world.shake = Math.min(world.shake + impact / 900, 9);
  }
  // bells ring on a solid hit
  for (const bellBody of [A, B]) {
    if (bellBody.bell && !bellBody.rung && impact > 110) {
      bellBody.rung = true;
      world.events.push({ type: 'ring', x: bellBody.x, y: bellBody.y, power: impact, body: bellBody });
    }
  }
  // crates shatter on a hard hit
  for (const c of [A, B]) {
    if (c.crate && !c.broken && impact > 260) {
      c.broken = true;
      world.events.push({ type: 'break', x: c.x, y: c.y, power: impact, body: c });
    }
  }
}

function applyImpulse(b, jx, jy, rx, ry) {
  if (b.pin) { // seesaw: impulse becomes torque only
    b.av += (rx * jy - ry * jx) * b.invInertia;
    return;
  }
  if (b.pendulum) { // hammer head: impulse swings the pendulum
    b.av += (rx * jy - ry * jx) * b.invInertia * 0.6;
    return;
  }
  b.vx += jx * b.invMass;
  b.vy += jy * b.invMass;
  b.av += (rx * jy - ry * jx) * b.invInertia;
}

function collideCircleCircle(world, A, B) {
  const dx = B.x - A.x, dy = B.y - A.y;
  const d = Math.hypot(dx, dy), rSum = A.r + B.r;
  if (d >= rSum || d === 0) return;
  const nx = dx / d, ny = dy / d;
  resolveContact(world, A, B, nx, ny, rSum - d, (A.x + B.x) / 2, (A.y + B.y) / 2);
}

function collideCircleRect(world, C, R) {
  // circle C against rect R: work in the rect's local frame
  const c = Math.cos(-R.angle), s = Math.sin(-R.angle);
  const lx = (C.x - R.x) * c - (C.y - R.y) * s;
  const ly = (C.x - R.x) * s + (C.y - R.y) * c;
  const hw = R.w / 2, hh = R.h / 2;
  const qx = clamp(lx, -hw, hw), qy = clamp(ly, -hh, hh);
  let dx = lx - qx, dy = ly - qy;
  let dist = Math.hypot(dx, dy);
  let nx, ny, pen;
  // The normal must point from the circle (A) into the rect (B): the
  // opposite of (circle centre - closest point). Pointing it the other way
  // makes approaching bodies read as separating and fall through.
  if (dist > 0) {
    if (dist >= C.r) return;
    nx = -dx / dist; ny = -dy / dist; pen = C.r - dist;
  } else {
    // centre inside the rect: push out along the smallest axis
    const pxa = hw - Math.abs(lx), pya = hh - Math.abs(ly);
    if (pxa < pya) { nx = lx >= 0 ? -1 : 1; ny = 0; pen = pxa + C.r; }
    else { nx = 0; ny = ly >= 0 ? -1 : 1; pen = pya + C.r; }
  }
  // rotate the normal back to world space
  const c2 = Math.cos(R.angle), s2 = Math.sin(R.angle);
  const wnx = nx * c2 - ny * s2, wny = nx * s2 + ny * c2;
  // contact point in world space
  const cc = Math.cos(R.angle), ss = Math.sin(R.angle);
  const wx = R.x + qx * cc - qy * ss, wy = R.y + qx * ss + qy * cc;
  resolveContact(world, C, R, wnx, wny, pen, wx, wy);
}

function collideRectRect(world, A, B) {
  const axes = [];
  for (const b of [A, B]) {
    const c = Math.cos(b.angle), s = Math.sin(b.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  const ca = rectCorners(A), cb = rectCorners(B);
  let bestPen = Infinity, bestAxis = null;
  for (const ax of axes) {
    const pa = projectOnto(ca, ax.x, ax.y);
    const pb = projectOnto(cb, ax.x, ax.y);
    const overlap = Math.min(pa.mx, pb.mx) - Math.max(pa.mn, pb.mn);
    if (overlap <= 0) return; // separating axis: no collision
    if (overlap < bestPen) { bestPen = overlap; bestAxis = ax; }
  }
  // normal must point from A to B
  let nx = bestAxis.x, ny = bestAxis.y;
  if ((B.x - A.x) * nx + (B.y - A.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Contact point: the deepest vertex of the dynamic body into the other
  // (averaged when both move). Averaging every corner would put the contact
  // far from a small body resting on a huge one (e.g. a domino on the bench)
  // and the impulse would spin it wildly.
  const ca2 = rectCorners(A), cb2 = rectCorners(B);
  let da = ca2[0], db = cb2[0];
  let bestA = -Infinity, bestB = Infinity;
  for (const p of ca2) { const d = p.x * nx + p.y * ny; if (d > bestA) { bestA = d; da = p; } }
  for (const p of cb2) { const d = p.x * nx + p.y * ny; if (d < bestB) { bestB = d; db = p; } }
  let px, py;
  if (A.statik && !B.statik) { px = db.x; py = db.y; }
  else if (B.statik && !A.statik) { px = da.x; py = da.y; }
  else { px = (da.x + db.x) / 2; py = (da.y + db.y) / 2; }
  resolveContact(world, A, B, nx, ny, bestPen, px, py);
}
