// Gravitas Sandbox — boot, game loop and challenge rules. This is the only
// module that knows about the page: it owns the canvas, the frame loop, the
// score and the win conditions, and hands tools and input the engine.
import { WORLD, PHYSICS, TOOLS, CHALLENGES } from './config.js';
import { makeRng } from './rng.js';
import { createEngine, step as physicsStep, explode, clearDynamic } from './physics.js';
import {
  buildArena,
  challengeScene,
  demoScene,
  spawnBall,
  spawnCrate,
  spawnPlank,
  spawnVehicle,
  spawnWheel,
} from './world.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { buildUI, updateHUD } from './ui.js';
import { playBoom, playChime, playClick, playSpawn, playThud } from './audio.js';
import { setupShot, burst } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD.width;
canvas.height = WORLD.height;

const els = {
  toolbar: document.getElementById('toolbar'),
  challenges: document.getElementById('challenges'),
  gravity: document.getElementById('gravity'),
  gravityVal: document.getElementById('gravityVal'),
  wind: document.getElementById('wind'),
  windVal: document.getElementById('windVal'),
  pauseBtn: document.getElementById('pauseBtn'),
  resetBtn: document.getElementById('resetBtn'),
  clearBtn: document.getElementById('clearBtn'),
  demoBtn: document.getElementById('demoBtn'),
  vehicleBtn: document.getElementById('vehicleBtn'),
  soundBtn: document.getElementById('soundBtn'),
  helpBtn: document.getElementById('helpBtn'),
  helpClose: document.getElementById('helpClose'),
  help: document.getElementById('help'),
  goal: document.getElementById('goal'),
  stats: document.getElementById('stats'),
  status: document.getElementById('status'),
};

const engine = createEngine();
engine.gravity = PHYSICS.gravity;
engine.substeps = PHYSICS.substeps;
engine.iterations = PHYSICS.iterations;

const state = {
  tool: 'grab',
  paused: false,
  challenge: 'free',
  challengeWon: false,
  winText: '',
  starLit: false,
  starTouch: 0,
  bridgeDone: false,
  towerHeight: 0,
  towerBest: 0,
  towerStill: 0,
  placed: 0,
  score: 0,
  fps: 60,
  time: 0,
  particles: [],
  message: 'Welcome to Gravitas Sandbox — pick a tool and build something.',
  mouse: { x: 0, y: 0 },
  dragStart: null,
  grabbed: null,
};

const rng = makeRng(20261129);

const game = {
  engine,
  state,
  setTool(id) {
    state.tool = id;
    const tool = TOOLS.find((t) => t.id === id);
    state.message = tool ? `${tool.name}: ${tool.hint}` : state.message;
    playClick();
  },
  toolByKey(key) {
    const tool = TOOLS.find((t) => t.key === key);
    return tool ? tool.id : null;
  },
  togglePause() {
    state.paused = !state.paused;
    state.message = state.paused ? 'Paused.' : 'Running.';
  },
  toggleHelp() {
    els.help.classList.toggle('open');
  },
  flipGravity() {
    engine.gravity = engine.gravity > 0 ? -Math.abs(engine.gravity) : Math.abs(engine.gravity);
    state.message = engine.gravity < 0 ? 'Gravity reversed — everything falls up!' : 'Gravity normal.';
  },
  setGravity(v) {
    engine.gravity = v;
  },
  setWind(v) {
    engine.wind = v;
  },
  note(text) {
    state.message = text;
  },
  placed() {
    state.placed += 1;
    state.score += 1;
  },
  spawn(kind, x, y) {
    if (engine.bodies.filter((b) => !b.static).length >= PHYSICS.maxBodies) {
      state.message = 'Too many parts — erase some first.';
      return;
    }
    if (kind === 'ball') spawnBall(engine, x, y, 22, rng.pick(['rubber', 'metal', 'gold']));
    else if (kind === 'box') spawnCrate(engine, x, y, 44, rng.pick(['wood', 'stone', 'glass']));
    else if (kind === 'wheel') spawnWheel(engine, x, y, 26);
    else if (kind === 'vehicle') spawnVehicle(engine, x, y);
    state.placed += 1;
    state.score += 1;
    playSpawn();
  },
  detonate(x, y) {
    const events = explode(engine, x, y, 220, 950);
    state.particles.push(...burst(x, y, 34, '#ffb703', rng));
    state.particles.push(...burst(x, y, 22, '#e06565', rng));
    state.particles.push(...burst(x, y, 16, '#8d9aa8', rng));
    void events;
    playBoom();
    state.message = 'Boom! Physics did the rest.';
  },
  reset() {
    loadChallenge(state.challenge);
    state.message = 'Scene reset.';
  },
  clear() {
    clearDynamic(engine);
    state.placed = 0;
    state.message = 'Cleared. Empty sky, full of possibility.';
  },
  loadDemo() {
    state.challenge = 'free';
    state.challengeWon = false;
    buildArena(engine);
    demoScene(engine, rng);
    state.message = 'Demo scene loaded — tower, ramp, rope and a car.';
  },
  loadChallenge(id) {
    state.challenge = id;
    state.challengeWon = false;
    state.winText = '';
    state.starTouch = 0;
    state.bridgeDone = false;
    state.towerStill = 0;
    state.towerHeight = 0;
    challengeScene(engine, id, rng);
    state.message = `${CHALLENGES[id].name}: ${CHALLENGES[id].goal}`;
    playClick();
  },
};

function loadChallenge(id) {
  game.loadChallenge(id);
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function checkChallenges(dt) {
  if (state.challengeWon) return;
  const g = WORLD.groundY;
  if (state.challenge === 'star') {
    const star = CHALLENGES.star.star;
    let touching = false;
    for (const b of engine.bodies) {
      if (b.static) continue;
      const dx = b.x - star.x;
      const dy = b.y - star.y;
      const r = b.shape === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
      if (Math.hypot(dx, dy) < star.r + r) {
        touching = true;
        break;
      }
    }
    state.starLit = touching;
    if (touching) {
      state.starTouch += dt;
      if (state.starTouch >= CHALLENGES.star.holdSeconds) {
        state.challengeWon = true;
        state.winText = `Held the star for ${CHALLENGES.star.holdSeconds}s with ${state.placed} parts placed.`;
        state.score += 100;
        playChime();
      }
    } else {
      state.starTouch = Math.max(0, state.starTouch - dt);
    }
  } else if (state.challenge === 'bridge') {
    const pad = CHALLENGES.bridge.pad;
    for (const b of engine.bodies) {
      if (b.static || b.shape !== 'circle') continue;
      if (b.x > pad.x && b.x < pad.x + pad.w && b.y > g - 50 && b.y < g + 10) {
        state.challengeWon = true;
        state.bridgeDone = true;
        state.winText = 'A ball rolled across your bridge to the green pad.';
        state.score += 100;
        playChime();
        break;
      }
    }
  } else if (state.challenge === 'tower') {
    let top = g;
    let maxSpeed = 0;
    for (const b of engine.bodies) {
      if (b.static) continue;
      const extent = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
      top = Math.min(top, b.y - extent);
      maxSpeed = Math.max(maxSpeed, Math.hypot(b.vx, b.vy));
    }
    const heightM = Math.max(0, (g - top) / 46);
    state.towerHeight = heightM;
    if (heightM > 1 && maxSpeed < 12) {
      state.towerStill += dt;
      if (state.towerStill >= CHALLENGES.tower.holdSeconds && heightM > state.towerBest) {
        state.towerBest = heightM;
        state.score += Math.round(heightM * 10);
        state.message = `New best tower: ${heightM.toFixed(1)} m — standing still!`;
        playChime();
      }
    } else {
      state.towerStill = 0;
    }
    state.towerBest = Math.max(state.towerBest, state.towerHeight);
  }
}

function handleImpacts() {
  for (const e of engine.events) {
    if (e.mag > 25) {
      state.particles.push(...burst(e.x, e.y, 3, '#d8c9a3', rng));
      playThud(e.mag);
    }
  }
}

buildUI(game, els);
attachInput(canvas, game);

// Debug hook for local playtesting: window.__gravitas exposes the live
// engine and state (body count, positions) so a headless run can verify the
// game actually simulates instead of trusting a picture.
window.__gravitas = { engine, state, game };

// Screenshot mode: ?shot=<name>&seed=<n> builds a fixed scene, steps it a
// fixed number of times and renders exactly one frame. No animation loop,
// no randomness after the seed, so the capture is reproducible.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  const seed = Number(params.get('seed') || 0) || undefined;
  const steps = setupShot(engine, state, shotName, seed);
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) {
    physicsStep(engine, dt);
    updateParticles(dt);
    state.time += dt;
  }
  render(ctx, engine, state);
  updateHUD(game, els);
  document.title = `Gravitas Sandbox — shot ${shotName}`;
} else {
  loadChallenge('free');
  let last = performance.now();
  let acc = 0;
  let frames = 0;
  let fpsTime = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    state.time += dt;
    frames += 1;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      state.fps = Math.round(frames / fpsTime);
      frames = 0;
      fpsTime = 0;
    }
    if (!state.paused) {
      acc += dt;
      const stepDt = 1 / 60;
      let n = 0;
      while (acc >= stepDt && n < 4) {
        physicsStep(engine, stepDt);
        updateParticles(stepDt);
        checkChallenges(stepDt);
        acc -= stepDt;
        n += 1;
      }
      handleImpacts();
    }
    render(ctx, engine, state);
    updateHUD(game, els);
  }
  requestAnimationFrame(frame);
}
