// Deterministic screenshot scenes for Gravitas Sandbox: each shot builds a
// fixed scene from a seed, then the page steps the simulation a fixed number
// of times before the screenshot is taken. The same seed always renders the
// same frame, so the screenshots are reproducible renders of the real game.
import { WORLD, CHALLENGES } from './config.js';
import { makeRng } from './rng.js';
import { addPin, explode } from './physics.js';
import {
  buildArena,
  buildArenaWithGap,
  demoScene,
  spawnBall,
  spawnCrate,
  spawnPlank,
  spawnVehicle,
  spawnWheel,
} from './world.js';

function tower(engine, x, baseY, rows, rng) {
  // A plain crate stack: two wide, rows directly on each other. It stands
  // steady indefinitely, which a plank-layered tower does not.
  for (let row = 0; row < rows; row++) {
    const y = baseY - 22 - row * 46;
    spawnCrate(engine, x, y, 44, row % 2 ? 'wood' : 'stone');
    spawnCrate(engine, x + 48, y, 44, row % 2 ? 'stone' : 'wood');
  }
  spawnBall(engine, x + 24, baseY - rows * 46 - 42, 18, 'gold');
  void rng;
}

export const SHOTS = {
  cover: { steps: 70, seed: 7 },
  collapse: { steps: 42, seed: 11 },
  bridge: { steps: 110, seed: 5 },
  vehicle: { steps: 44, seed: 3 },
};

export function setupShot(engine, state, name, seed) {
  const shot = SHOTS[name] || SHOTS.cover;
  const rng = makeRng(seed ?? shot.seed);
  const g = WORLD.groundY;
  state.challenge = 'free';
  if (name === 'cover') {
    buildArena(engine);
    demoScene(engine, rng);
    // A few extra balls in the air for a lively cover.
    spawnBall(engine, 520, 120, 20, 'rubber');
    spawnBall(engine, 560, 80, 16, 'gold');
    spawnBall(engine, 880, 140, 22, 'metal');
  } else if (name === 'collapse') {
    buildArena(engine);
    tower(engine, 300, g, 5, rng);
    tower(engine, 700, g, 4, rng);
    spawnVehicle(engine, 1000, g - 60);
    // The bomb goes off at the base of the left tower as the shot starts.
    explode(engine, 324, g - 40, 260, 900);
    state.particles.push(...burst(324, g - 60, 26, '#ffb703', rng));
    state.particles.push(...burst(324, g - 60, 18, '#e06565', rng));
  } else if (name === 'bridge') {
    state.challenge = 'bridge';
    buildArenaWithGap(engine, CHALLENGES.bridge.gap);
    // Two planks span the gap, each pinned at BOTH ends so the deck holds
    // while the ball rolls across it.
    const p1 = spawnPlank(engine, 500, g - 8, 720, g - 8);
    addPin(engine, p1, -105, 0);
    addPin(engine, p1, 105, 0);
    const p2 = spawnPlank(engine, 560, g - 26, 780, g - 26);
    addPin(engine, p2, -105, 0);
    addPin(engine, p2, 105, 0);
    spawnPlank(engine, 180, g - 20, 340, g - 20);
    const ball = spawnBall(engine, 540, g - 80, 24, 'rubber');
    ball.vx = 300;
    spawnBall(engine, 420, g - 60, 20, 'gold');
    spawnWheel(engine, 180, g - 60, 26);
  } else if (name === 'vehicle') {
    buildArena(engine);
    // A ramp of planks, pinned at both ends, a car launched off it, balls
    // bouncing below.
    let px = 120;
    let py = g - 10;
    for (let i = 0; i < 5; i++) {
      const plank = spawnPlank(engine, px, py, px + 100, py - 40);
      addPin(engine, plank, -plank.w / 2 + 4, 0);
      addPin(engine, plank, plank.w / 2 - 4, 0);
      px += 98;
      py -= 40;
    }
    const car = spawnVehicle(engine, 300, py - 120);
    car.chassis.vx = 520;
    car.w1.vx = 520;
    car.w2.vx = 520;
    spawnBall(engine, 700, 200, 22, 'rubber');
    spawnBall(engine, 760, 120, 18, 'gold');
    spawnBall(engine, 900, 300, 26, 'metal');
    tower(engine, 1080, g, 3, rng);
  }
  return shot.steps;
}

export function burst(x, y, n, color, rng) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2);
    const sp = rng.range(60, 420);
    out.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      life: rng.range(0.4, 0.9),
      maxLife: 0.9,
      size: rng.range(2, 6),
      color,
    });
  }
  return out;
}
