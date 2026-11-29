// levels.js — the three built-in levels and the free sandbox.
// Each level is a workbench with a starter ball, some parts already bolted
// down, a gap for the player to close, and target bells to ring.
// `preplaced` parts are fixed; the player spends `budget` extra parts.

'use strict';

const LEVELS = [
  {
    id: 'first-domino',
    name: 'Level 1 — First Domino',
    hint: 'Press RUN and watch the ball topple the dominoes into the bell. Add parts to make it fancier!',
    par: 3,
    budget: 4,
    starter: { x: 230, y: 80 },
    preplaced: [
      { id: 'ramp', x: 250, y: 190, angle: 0.5 },
      { id: 'domino', x: 470, y: 660 },
      { id: 'domino', x: 504, y: 660 },
      { id: 'domino', x: 538, y: 660 },
      { id: 'domino', x: 572, y: 660 },
      { id: 'domino', x: 606, y: 660 },
      { id: 'domino', x: 640, y: 660 },
      { id: 'domino', x: 674, y: 660 },
      { id: 'domino', x: 708, y: 660 },
      { id: 'bell', x: 770, y: 634 },
    ],
  },
  {
    id: 'over-the-wall',
    name: 'Level 2 — Over the Wall',
    hint: 'The spring launches the ball over the wall, the fan carries it on — mind the portal!',
    par: 4,
    budget: 5,
    starter: { x: 220, y: 80 },
    preplaced: [
      { id: 'ramp', x: 240, y: 200, angle: 0.5 },
      { id: 'spring', x: 430, y: 660 },
      { id: 'wall', x: 660, y: 625 },
      { id: 'fan', x: 780, y: 600 },
      { id: 'portal', x: 950, y: 520 },
      { id: 'bell', x: 1130, y: 634 },
    ],
  },
  {
    id: 'grand-contraption',
    name: 'Level 3 — Grand Contraption',
    hint: 'Dominoes tip the seesaw, the seesaw flings a ball, the hammer finishes the job. Two bells!',
    par: 5,
    budget: 6,
    starter: { x: 210, y: 80 },
    preplaced: [
      { id: 'ramp', x: 230, y: 190, angle: 0.5 },
      { id: 'domino', x: 400, y: 660 },
      { id: 'domino', x: 434, y: 660 },
      { id: 'domino', x: 468, y: 660 },
      { id: 'seesaw', x: 620, y: 600 },
      { id: 'ball', x: 700, y: 560 },
      { id: 'hammer', x: 900, y: 240 },
      { id: 'crate', x: 1010, y: 660 },
      { id: 'bell', x: 790, y: 634 },
      { id: 'bell', x: 960, y: 380 },
    ],
  },
];

// Free sandbox: no goal, no budget, just the bench and your imagination.
const SANDBOX = {
  id: 'sandbox',
  name: 'Sandbox — Free Build',
  hint: 'No goal, no limit. Build the wildest contraption you can dream up!',
  par: 0,
  budget: 999,
  starter: { x: 230, y: 80 },
  preplaced: [],
};

// A big showpiece contraption, pre-built for the sandbox screenshot.
const SANDBOX_SHOWCASE = [
  { id: 'ramp', x: 230, y: 190, angle: 0.5 },
  { id: 'domino', x: 400, y: 660 },
  { id: 'domino', x: 434, y: 660 },
  { id: 'domino', x: 468, y: 660 },
  { id: 'domino', x: 502, y: 660 },
  { id: 'domino', x: 536, y: 660 },
  { id: 'spring', x: 640, y: 660 },
  { id: 'fan', x: 800, y: 600 },
  { id: 'seesaw', x: 950, y: 600 },
  { id: 'ball', x: 1030, y: 560 },
  { id: 'hammer', x: 1120, y: 240 },
  { id: 'crate', x: 1150, y: 660 },
  { id: 'bell', x: 1200, y: 634 },
  { id: 'wall', x: 330, y: 625 },
  { id: 'portal', x: 700, y: 420 },
];

// Build a fresh world for a level (or the sandbox). Returns the world plus
// bookkeeping the game loop needs.
function loadLevel(def) {
  const world = createWorld();
  buildBench(world);
  for (const p of def.preplaced) spawnPart(world, p.id, p.x, p.y, p.angle || 0);
  const starter = spawnStarterBall(world, def.starter.x, def.starter.y);
  return {
    world,
    def,
    starter,
    placed: [],          // bodies the player added this attempt
    spent: 0,            // part cost spent
    score: 0,
    rings: 0,
    totalBells: world.bodies.filter((b) => b.bell).length,
    runTime: 0,
    won: false,
  };
}
