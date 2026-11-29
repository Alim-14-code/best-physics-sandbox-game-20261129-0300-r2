// parts.js — the buildable part catalogue for CHAINWORKS.
// Each entry knows its icon, colour, cost and how to spawn its physics body.
// Parts are the player's vocabulary: combine them and the chain reaction writes itself.

'use strict';

// One entry per toolbar slot. `make` returns the body spec(s) for addBody.
const PARTS = [
  {
    id: 'ball', name: 'Ball', icon: '●', color: '#5b7fa6', cost: 1,
    desc: 'A heavy steel ball. Rolls, bounces, knocks things over.',
    make: (x, y) => [{ shape: 'circle', type: 'ball', x, y, r: 16, rest: 0.45, fric: 0.3, color: '#5b7fa6' }],
  },
  {
    id: 'domino', name: 'Domino', icon: '▮', color: '#e8b93c', cost: 1,
    desc: 'Tips over at a touch and passes the push along the row.',
    make: (x, y) => [{ shape: 'rect', type: 'domino', x, y: y - 26, w: 12, h: 52, rest: 0.1, fric: 0.5, color: '#e8b93c' }],
  },
  {
    id: 'ramp', name: 'Ramp', icon: '◢', color: '#a9713d', cost: 1,
    desc: 'A wooden ramp. Angle it with R to steer the ball.',
    make: (x, y, angle) => [{ shape: 'rect', type: 'ramp', x, y, w: 130, h: 14, angle: angle || 0.5, rest: 0.2, fric: 0.25, statik: true, color: '#a9713d' }],
  },
  {
    id: 'spring', name: 'Spring', icon: '⌒', color: '#7fb069', cost: 2,
    desc: 'Launches anything that lands on it high into the air.',
    make: (x, y) => [{ shape: 'rect', type: 'spring', x, y: y - 8, w: 84, h: 16, rest: 1, fric: 0.4, statik: true, spring: 620, color: '#7fb069' }],
  },
  {
    id: 'fan', name: 'Fan', icon: '✻', color: '#6ec6c6', cost: 2,
    desc: 'Blows a steady wind. Pushes balls and dominoes sideways.',
    make: (x, y) => [{ shape: 'rect', type: 'fan', x, y, w: 46, h: 60, rest: 0.2, fric: 0.4, statik: true, fan: { dx: 1, dy: -0.12, range: 300, power: 900 }, color: '#6ec6c6' }],
  },
  {
    id: 'seesaw', name: 'Seesaw', icon: '⚖', color: '#c96a2e', cost: 2,
    desc: 'A pivoted plank. Weight on one end flings the other up.',
    make: (x, y) => [{ shape: 'rect', type: 'seesaw', x, y, w: 190, h: 14, rest: 0.3, fric: 0.5, pin: { x, y }, color: '#c96a2e' }],
  },
  {
    id: 'hammer', name: 'Hammer', icon: '🔨', color: '#8d6b9e', cost: 3,
    desc: 'A swinging hammer. Time its swing to smack the next part.',
    make: (x, y) => {
      const len = 120;
      return [{ shape: 'circle', type: 'hammer', x: x + Math.sin(-0.6) * len, y: y + Math.cos(-0.6) * len,
        r: 22, rest: 0.4, fric: 0.4, angle: -0.6, pendulum: { px: x, py: y, len }, color: '#8d6b9e' }];
    },
  },
  {
    id: 'portal', name: 'Portal', icon: '◎', color: '#b45fd0', cost: 3,
    desc: 'Two linked rings. A ball entering one pops out of the other.',
    make: (x, y) => [
      { shape: 'circle', type: 'portal', x: x - 90, y, r: 26, rest: 0, fric: 0, statik: true, portal: { pair: 'A', dx: 1, dy: 0, cd: 0 }, color: '#b45fd0' },
      { shape: 'circle', type: 'portal', x: x + 90, y, r: 26, rest: 0, fric: 0, statik: true, portal: { pair: 'A', dx: 1, dy: 0, cd: 0 }, color: '#7a3fa0' },
    ],
  },
  {
    id: 'bell', name: 'Bell', icon: '🔔', color: '#ffd76a', cost: 0,
    desc: 'The goal! Hit it hard enough and it rings. Ring them all to win.',
    make: (x, y) => [{ shape: 'circle', type: 'bell', x, y, r: 26, rest: 0.3, fric: 0.3, statik: true, bell: true, color: '#ffd76a' }],
  },
  {
    id: 'wall', name: 'Wall', icon: '▬', color: '#8a7a66', cost: 1,
    desc: 'A solid block. Stops balls, holds ramps, builds funnels.',
    make: (x, y) => [{ shape: 'rect', type: 'wall', x, y, w: 70, h: 70, rest: 0.2, fric: 0.6, statik: true, color: '#8a7a66' }],
  },
  {
    id: 'crate', name: 'Crate', icon: '▣', color: '#c9a86a', cost: 1,
    desc: 'Breakable. Shatters on a hard hit — great for a dramatic finish.',
    make: (x, y) => [{ shape: 'rect', type: 'crate', x, y: y - 22, w: 44, h: 44, rest: 0.2, fric: 0.6, crate: true, color: '#c9a86a' }],
  },
];

function partById(id) {
  return PARTS.find((p) => p.id === id) || null;
}

// Spawn a part into the world. Returns the created bodies.
function spawnPart(world, partId, x, y, angle) {
  const part = partById(partId);
  if (!part) return [];
  const specs = part.make(x, y, angle || 0);
  return specs.map((s) => {
    const b = addBody(world, s);
    b.partId = partId;
    return b;
  });
}

// The starter ball every level begins with: dropped from a release gate.
function spawnStarterBall(world, x, y) {
  const b = addBody(world, {
    shape: 'circle', type: 'starter', x, y, r: 17,
    rest: 0.45, fric: 0.3, color: '#d94f3d',
  });
  b.partId = 'starter';
  return b;
}

// Static bench + side walls that every scene shares.
function buildBench(world) {
  addBody(world, { shape: 'rect', type: 'bench', x: WORLD_W / 2, y: BENCH_Y + 30, w: WORLD_W, h: 60, statik: true, rest: 0.3, fric: 0.7, color: '#8a5a30' });
  addBody(world, { shape: 'rect', type: 'wall', x: -20, y: WORLD_H / 2, w: 40, h: WORLD_H, statik: true, rest: 0.2, fric: 0.4, color: '#8a7a66' });
  addBody(world, { shape: 'rect', type: 'wall', x: WORLD_W + 20, y: WORLD_H / 2, w: 40, h: WORLD_H, statik: true, rest: 0.2, fric: 0.4, color: '#8a7a66' });
}
