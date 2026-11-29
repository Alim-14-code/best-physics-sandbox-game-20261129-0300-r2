// ui.js — the DOM around the canvas: toolbar, HUD, buttons, help overlay.
// The canvas is the game; this file is the workbench around it.

'use strict';

function createUI(game) {
  const $ = (id) => document.getElementById(id);
  const toolsEl = $('tools');
  const levelSel = $('levelSel');

  // Toolbar: one button per part, with cost and hotkey.
  PARTS.forEach((part, i) => {
    const b = document.createElement('button');
    b.className = 'tool';
    b.dataset.part = part.id;
    b.title = part.name + ' — ' + part.desc + ' (cost ' + part.cost + ')';
    b.innerHTML = '<span class="ic">' + part.icon + '</span><span>' + part.name + '</span>';
    b.addEventListener('click', () => game.selectPart(part.id));
    toolsEl.appendChild(b);
  });

  // Level picker
  LEVELS.forEach((lv, i) => {
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = lv.name;
    levelSel.appendChild(o);
  });
  levelSel.addEventListener('change', () => game.loadLevelIndex(parseInt(levelSel.value, 10)));

  $('runBtn').addEventListener('click', () => game.toggleRun());
  $('resetBtn').addEventListener('click', () => game.resetLevel());
  $('modeBtn').addEventListener('click', () => game.toggleSandbox());
  $('muteBtn').addEventListener('click', (e) => {
    const muted = AudioSys.toggleMute();
    e.target.textContent = muted ? '✕' : '♪';
    e.target.title = muted ? 'Unmute sounds' : 'Mute sounds';
  });
  $('helpBtn').addEventListener('click', () => game.toggleHelp());
  $('helpClose').addEventListener('click', () => game.toggleHelp(false));

  function selectTool(partId) {
    for (const b of toolsEl.children) b.classList.toggle('sel', b.dataset.part === partId);
  }

  function updateHUD() {
    const lv = game.level;
    $('hudLevel').textContent = lv.def.name;
    $('hudParts').textContent = 'Parts: ' + lv.spent + ' / ' + lv.def.budget + (lv.def.budget >= 999 ? ' ∞' : '');
    $('hudBells').textContent = 'Bells: ' + lv.rings + ' / ' + lv.totalBells;
    $('hudScore').textContent = 'Score: ' + lv.score;
    const stars = lv.def.id === 'sandbox' ? 0 : starsFor(lv);
    $('hudStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    const runBtn = $('runBtn');
    runBtn.textContent = game.mode === 'run' ? '■ STOP' : '▶ RUN';
    runBtn.classList.toggle('running', game.mode === 'run');
    $('modeBtn').textContent = lv.def.id === 'sandbox' ? 'Levels' : 'Sandbox';
    levelSel.value = String(game.levelIndex);
    levelSel.disabled = lv.def.id === 'sandbox';
  }

  function flashHint(text) {
    const el = $('hudHint');
    el.textContent = text;
    el.style.color = '#ffd76a';
    setTimeout(() => { el.style.color = ''; }, 2500);
  }

  function showScorePopup(title, sub) {
    const el = $('scorePop');
    el.innerHTML = title + '<small>' + sub + '</small>';
    el.classList.add('show');
    // screenshot presets keep the popup on screen for the capture
    if (!game.shot) setTimeout(() => el.classList.remove('show'), 3200);
  }

  function toggleHelp(force) {
    const el = $('helpOverlay');
    const open = force !== undefined ? force : !el.classList.contains('open');
    el.classList.toggle('open', open);
  }

  return { selectTool, updateHUD, flashHint, showScorePopup, toggleHelp };
}

// Stars: 3 if the player used at most par parts and rang every bell fast,
// 2 for clearing within budget, 1 for clearing at all.
function starsFor(lv) {
  if (!lv.won) return 0;
  if (lv.spent <= lv.def.par && lv.runTime < 12) return 3;
  if (lv.spent <= lv.def.budget) return 2;
  return 1;
}
