// Toolbar, challenge tabs and HUD for Gravitas Sandbox: plain DOM over the
// canvas, wired to the game object. No framework, no network, just buttons.
import { TOOLS, CHALLENGES } from './config.js';
import { isSoundEnabled, setSoundEnabled } from './audio.js';

export function buildUI(game, els) {
  const state = game.state;
  // Tool buttons.
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.dataset.tool = tool.id;
    btn.title = `${tool.name} (${tool.key}) — ${tool.hint}`;
    btn.textContent = `${tool.key} ${tool.name}`;
    btn.addEventListener('click', () => game.setTool(tool.id));
    els.toolbar.appendChild(btn);
  }
  // Challenge tabs.
  for (const c of Object.values(CHALLENGES)) {
    const btn = document.createElement('button');
    btn.className = 'challenge';
    btn.dataset.challenge = c.id;
    btn.textContent = c.name;
    btn.title = c.goal;
    btn.addEventListener('click', () => game.loadChallenge(c.id));
    els.challenges.appendChild(btn);
  }
  els.gravity.addEventListener('input', () => {
    game.setGravity(Number(els.gravity.value));
    els.gravityVal.textContent = `${els.gravity.value}`;
  });
  els.wind.addEventListener('input', () => {
    game.setWind(Number(els.wind.value));
    els.windVal.textContent = `${els.wind.value}`;
  });
  els.pauseBtn.addEventListener('click', () => game.togglePause());
  els.resetBtn.addEventListener('click', () => game.reset());
  els.clearBtn.addEventListener('click', () => game.clear());
  els.demoBtn.addEventListener('click', () => game.loadDemo());
  els.vehicleBtn.addEventListener('click', () => game.spawn('vehicle', 640, 260));
  els.soundBtn.addEventListener('click', () => {
    setSoundEnabled(!isSoundEnabled());
    els.soundBtn.textContent = isSoundEnabled() ? 'Sound: on' : 'Sound: off';
  });
  els.helpBtn.addEventListener('click', () => game.toggleHelp());
  els.helpClose.addEventListener('click', () => game.toggleHelp());
}

export function updateHUD(game, els) {
  const state = game.state;
  const engine = game.engine;
  for (const btn of els.toolbar.querySelectorAll('.tool')) {
    btn.classList.toggle('active', btn.dataset.tool === state.tool);
  }
  for (const btn of els.challenges.querySelectorAll('.challenge')) {
    btn.classList.toggle('active', btn.dataset.challenge === state.challenge);
  }
  els.pauseBtn.textContent = state.paused ? 'Resume' : 'Pause';
  const dyn = engine.bodies.filter((b) => !b.static).length;
  const challenge = CHALLENGES[state.challenge];
  let line = `${challenge.name} — ${challenge.goal}`;
  if (state.challengeWon) line = `🏆 ${challenge.name} complete! ${state.winText}`;
  els.goal.textContent = line;
  els.stats.textContent =
    `Parts: ${dyn} · Placed: ${state.placed} · Score: ${state.score} · FPS: ${state.fps}`;
  els.status.textContent = state.message;
  els.gravityVal.textContent = `${Math.round(game.engine.gravity)}`;
  els.windVal.textContent = `${Math.round(game.engine.wind)}`;
}
