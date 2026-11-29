// main.js — CHAINWORKS game state, loop, scoring and screenshot hooks.
// Build -> Run -> ring the bells. Owns the frame loop, particles, trails,
// score and the ?shot= presets the screenshots are taken from.

'use strict';

window.addEventListener('error', (e) => {
  document.documentElement.setAttribute('data-err', String(e.message || e.error));
});

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  mode: 'build',           // 'build' | 'run'
  levelIndex: 0,
  level: null,
  particles: [],
  trails: new Map(),       // body id -> {color, points}
  ghost: null,
  ui: null,
  input: null,
  lastHitSound: 0,
  shot: null,

  // ---- level lifecycle ----
  loadLevelIndex(i) {
    this.levelIndex = i;
    this.level = loadLevel(LEVELS[i]);
    this.resetFx();
    this.mode = 'build';
    this.ui.updateHUD();
    this.ui.flashHint(LEVELS[i].hint);
  },

  loadSandbox(showcase) {
    this.level = loadLevel(SANDBOX);
    if (showcase) for (const p of SANDBOX_SHOWCASE) spawnPart(this.level.world, p.id, p.x, p.y, p.angle || 0);
    this.level.totalBells = this.level.world.bodies.filter((b) => b.bell).length;
    this.resetFx();
    this.mode = 'build';
    this.ui.updateHUD();
    this.ui.flashHint(SANDBOX.hint);
  },

  resetLevel() {
    if (this.level.def.id === 'sandbox') this.loadSandbox(false);
    else this.loadLevelIndex(this.levelIndex);
    AudioSys.play('click');
  },

  toggleSandbox() {
    if (this.level.def.id === 'sandbox') this.loadLevelIndex(this.levelIndex);
    else this.loadSandbox(false);
  },

  resetFx() {
    this.particles = [];
    this.trails = new Map();
  },

  // ---- building ----
  selectPart(partId) {
    this.input.selectedPart = partId;
    this.input.ghostAngle = 0;
    this.ui.selectTool(partId);
    const part = partById(partId);
    if (part) this.ui.flashHint(part.name + ': ' + part.desc);
    AudioSys.play('click');
  },

  placePart(partId, x, y, angle) {
    const part = partById(partId);
    if (!part) return [];
    if (this.level.spent + part.cost > this.level.def.budget) return [];
    const bodies = spawnPart(this.level.world, partId, x, y, angle || 0);
    for (const b of bodies) this.level.placed.push(b);
    this.level.spent += part.cost;
    this.ui.updateHUD();
    return bodies;
  },

  removePlaced(body) {
    const i = this.level.placed.indexOf(body);
    if (i < 0) {
      this.ui.flashHint('That part is bolted down — build around it!');
      AudioSys.play('deny');
      return;
    }
    this.level.placed.splice(i, 1);
    const part = partById(body.partId);
    if (part) this.level.spent = Math.max(0, this.level.spent - part.cost);
    removeBody(this.level.world, body);
    // a portal pair goes together
    if (body.partId === 'portal') {
      const twin = this.level.placed.find((b) => b.partId === 'portal');
      if (twin) { this.level.placed.splice(this.level.placed.indexOf(twin), 1); removeBody(this.level.world, twin); }
    }
    this.ui.updateHUD();
    AudioSys.play('click');
  },

  // ---- running ----
  toggleRun() {
    if (this.mode === 'run') this.stopRun();
    else this.startRun();
  },

  startRun() {
    if (this.mode === 'run') return;
    this.mode = 'run';
    this.level.world.running = true;
    this.level.runTime = 0;
    // wake the starter ball: it was held still during build
    this.level.starter.vx = 0; this.level.starter.vy = 0;
    this.ui.updateHUD();
    AudioSys.play('run');
  },

  stopRun() {
    if (this.mode !== 'run') return;
    this.mode = 'build';
    this.level.world.running = false;
    // rebuild the attempt fresh so the player can adjust and retry
    const def = this.level.def;
    const placed = this.level.placed.map((b) => ({ id: b.partId, x: b.x, y: b.y, angle: b.angle }));
    const spent = this.level.spent;
    this.level = loadLevel(def);
    for (const p of placed) spawnPart(this.level.world, p.id, p.x, p.y, p.angle || 0);
    this.level.placed = this.level.world.bodies.filter((b) => b.partId && b.partId !== 'starter' && !def.preplaced.some((pp) => pp.id === b.partId && Math.abs(pp.x - b.x) < 1 && Math.abs(pp.y - b.y) < 1));
    this.level.spent = spent;
    this.resetFx();
    this.ui.updateHUD();
  },

  toggleHelp(force) { this.ui.toggleHelp(force); },
  flashHint(t) { this.ui.flashHint(t); },

  // ---- effects ----
  burst(x, y, color, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (power || 200) * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        life: 0.7 + Math.random() * 0.5, maxLife: 1.2,
        size: 2 + Math.random() * 4, color,
      });
    }
  },

  drainEvents() {
    const world = this.level.world;
    const now = performance.now();
    for (const ev of world.events) {
      if (ev.type === 'hit') {
        if (ev.power > 150 && now - this.lastHitSound > 70) {
          AudioSys.play('hit', ev.power);
          this.lastHitSound = now;
        }
        this.burst(ev.x, ev.y, '#c9a86a', 4, ev.power * 0.4);
        if (ev.a && ev.a.spring || ev.b && ev.b.spring) AudioSys.play('boing');
      } else if (ev.type === 'bounce') {
        this.burst(ev.x, ev.y + 8, '#d9c9a8', 2, 60);
      } else if (ev.type === 'ring') {
        this.level.rings++;
        this.level.score += 500;
        this.burst(ev.x, ev.y, '#ffd76a', 26, 320);
        this.burst(ev.x, ev.y, '#fff3cf', 14, 200);
        AudioSys.play('ring');
        this.checkWin();
        this.ui.updateHUD();
      } else if (ev.type === 'break') {
        this.burst(ev.x, ev.y, '#c9a86a', 22, 300);
        AudioSys.play('break');
        removeBody(world, ev.body);
      } else if (ev.type === 'portal') {
        this.burst(ev.x, ev.y, '#b45fd0', 16, 220);
        AudioSys.play('portal');
      }
    }
    world.events.length = 0;
  },

  checkWin() {
    const lv = this.level;
    if (lv.def.id === 'sandbox') return;
    if (lv.totalBells > 0 && lv.rings >= lv.totalBells && !lv.won) {
      lv.won = true;
      const timeBonus = Math.max(0, 1000 - Math.floor(lv.runTime) * 20);
      const partBonus = Math.max(0, lv.def.budget - lv.spent) * 100;
      lv.score += timeBonus + partBonus;
      const stars = starsFor(lv);
      this.ui.showScorePopup(
        'LEVEL CLEAR! ' + '★'.repeat(stars) + '☆'.repeat(3 - stars),
        'Score ' + lv.score + ' · +' + timeBonus + ' time bonus · +' + partBonus + ' parts bonus',
      );
      AudioSys.play('win');
      this.ui.updateHUD();
    }
  },

  // ---- per-frame ----
  step(dt) {
    const world = this.level.world;
    if (this.mode === 'run') {
      stepWorld(world, dt);
      this.level.runTime += dt;
      this.drainEvents();
    }
    // trails: follow the starter ball and any fast ball
    for (const b of world.bodies) {
      if (b.type !== 'starter' && b.type !== 'ball') continue;
      const speed = Math.hypot(b.vx, b.vy);
      let t = this.trails.get(b.id);
      if (!t) { t = { color: b.type === 'starter' ? '#d94f3d' : '#5b7fa6', points: [] }; this.trails.set(b.id, t); }
      if (speed > 120) {
        t.points.push({ x: b.x, y: b.y });
        if (t.points.length > 22) t.points.shift();
      } else if (t.points.length) {
        t.points.shift();
      }
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += GRAVITY * 0.4 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  },

  render() {
    drawGame(ctx, {
      world: this.level.world,
      mode: this.mode,
      ghost: this.ghost,
      particles: this.particles,
      trails: [...this.trails.values()],
      level: this.level,
    });
  },
};

// ---- boot ----
game.ui = createUI(game);
game.input = createInput(canvas, game);
game.loadLevelIndex(0);
game.selectPart('domino');

// ---- screenshot presets (?shot=cover|build|success|sandbox) ----
function applyShotPreset() {
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  if (!shot) return;
  game.shot = shot;
  const DT = 1 / 60;
  if (shot === 'cover') {
    // Level 1 mid-chain-reaction: ball rolling, dominoes mid-topple.
    game.loadLevelIndex(0);
    game.startRun();
    for (let i = 0; i < 130; i++) game.step(DT);
    game.render();
  } else if (shot === 'build') {
    // Level 2 build phase: parts placed, ghost preview hovering.
    game.loadLevelIndex(1);
    game.placePart('spring', 880, 660, 0);
    game.placePart('domino', 980, 660, 0);
    game.placePart('domino', 1014, 660, 0);
    game.selectPart('ramp');
    game.ghost = { partId: 'ramp', x: 1080, y: 480, angle: 0.5, valid: true };
    game.render();
  } else if (shot === 'success') {
    // Level 1 run to the bell, frozen just after the ring + burst.
    game.loadLevelIndex(0);
    game.startRun();
    for (let i = 0; i < 600 && game.level.rings === 0; i++) game.step(DT);
    for (let i = 0; i < 14; i++) game.step(DT);
    if (game.level.rings > 0) {
      const bell = game.level.world.bodies.find((b) => b.bell && b.rung);
      if (bell) {
        // fresh burst, frozen mid-explosion for the capture
        game.burst(bell.x, bell.y, '#ffd76a', 26, 320);
        game.burst(bell.x, bell.y, '#fff3cf', 14, 200);
      }
      game.ui.showScorePopup('LEVEL CLEAR! ★★★', 'Score ' + game.level.score + ' · bell rung!');
    }
    game.render();
  } else if (shot === 'sandbox') {
    // Free sandbox with the big showpiece contraption, mid-run.
    game.loadSandbox(true);
    game.startRun();
    for (let i = 0; i < 75; i++) game.step(DT);
    game.render();
  }
}

// ---- frame loop ----
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!game.shot) {
    acc += dt;
    let n = 0;
    while (acc >= 1 / 60 && n < 4) { game.step(1 / 60); acc -= 1 / 60; n++; }
    if (n === 4) acc = 0;
  }
  game.render();
  requestAnimationFrame(frame);
}

applyShotPreset();
requestAnimationFrame(frame);
