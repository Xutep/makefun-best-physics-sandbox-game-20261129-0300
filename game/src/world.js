// World building for Gravitas Sandbox: the static arena, the demo scene, the
// vehicle preset, and the three challenge setups. Every scene is built from
// the same spawn helpers the player's tools use, so what the player builds
// and what the game ships behave identically.
import { WORLD, MATERIALS, CHALLENGES } from './config.js';
import { addBox, addCircle, addDistance, addPin, clearDynamic, nextGroup } from './physics.js';

export function buildArena(engine) {
  engine.bodies.length = 0;
  engine.constraints.length = 0;
  const g = WORLD.groundY;
  const wall = { static: true, material: 'stone', color: '#5d6b7a', friction: 0.7 };
  // Floor (two slabs; the bridge challenge removes the middle one).
  addBox(engine, WORLD.width / 2, g + 30, WORLD.width, 60, wall);
  // Walls and ceiling keep everything in view.
  addBox(engine, -20, WORLD.height / 2, 40, WORLD.height * 2, wall);
  addBox(engine, WORLD.width + 20, WORLD.height / 2, 40, WORLD.height * 2, wall);
  addBox(engine, WORLD.width / 2, -20, WORLD.width, 40, wall);
}

export function buildArenaWithGap(engine, gap) {
  buildArena(engine);
  // Replace the floor with two slabs that leave a gap.
  engine.bodies = engine.bodies.filter((b) => !(b.static && b.y > WORLD.groundY));
  const wall = { static: true, material: 'stone', color: '#5d6b7a', friction: 0.7 };
  const g = WORLD.groundY;
  addBox(engine, gap.x0 / 2, g + 30, gap.x0, 60, wall);
  addBox(engine, (gap.x1 + WORLD.width) / 2, g + 30, WORLD.width - gap.x1, 60, wall);
  return engine;
}

function matProps(material) {
  const m = MATERIALS[material];
  return { density: m.density, restitution: m.restitution, friction: m.friction };
}

export function spawnBall(engine, x, y, r = 22, material = 'rubber') {
  const m = MATERIALS[material];
  return addCircle(engine, x, y, r, {
    ...matProps(material),
    material,
    color: m.colors[0],
  });
}

export function spawnCrate(engine, x, y, size = 44, material = 'wood') {
  const m = MATERIALS[material];
  return addBox(engine, x, y, size, size, {
    ...matProps(material),
    material,
    color: m.colors[0],
  });
}

export function spawnPlank(engine, x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const clamped = Math.max(40, Math.min(220, len));
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const m = MATERIALS.wood;
  return addBox(engine, cx, cy, clamped, 14, {
    ...matProps('wood'),
    material: 'wood',
    color: m.colors[0],
    angle,
  });
}

export function spawnWheel(engine, x, y, r = 26) {
  const m = MATERIALS.rubber;
  const wheel = addCircle(engine, x, y, r, {
    ...matProps('rubber'),
    material: 'rubber',
    color: '#3a3f46',
    restitution: 0.4,
    friction: 0.95,
  });
  // Hub cap, drawn by the renderer from the label.
  wheel.label = 'wheel';
  return wheel;
}

export function spawnVehicle(engine, x, y) {
  const m = MATERIALS.metal;
  const group = nextGroup();
  const chassis = addBox(engine, x, y - 18, 120, 26, {
    ...matProps('metal'),
    material: 'metal',
    color: '#e06565',
    group,
  });
  chassis.label = 'car';
  // Wheels sit exactly on the axle anchors, and share the chassis group so
  // the axle joint never fights the collision solver.
  const w1 = spawnWheel(engine, x - 38, y - 8, 24);
  const w2 = spawnWheel(engine, x + 38, y - 8, 24);
  w1.group = group;
  w2.group = group;
  addDistance(engine, chassis, -38, 10, w1, 0, 0, 0, 'rod', 1);
  addDistance(engine, chassis, 38, 10, w2, 0, 0, 0, 'rod', 1);
  return { chassis, w1, w2 };
}

export function spawnRope(engine, x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const links = Math.max(3, Math.min(14, Math.round(len / 18)));
  const bodies = [];
  let prev = null;
  for (let i = 0; i < links; i++) {
    const t = i / (links - 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const link = addCircle(engine, x, y, 6, {
      density: 0.6, restitution: 0.1, friction: 0.5, material: 'metal', color: '#8a6a44',
    });
    link.label = 'rope';
    if (i === 0) {
      addPin(engine, link, 0, 0);
      // Pin the first link where the drag started.
      const pin = engine.constraints[engine.constraints.length - 1];
      pin.wx = x0;
      pin.wy = y0;
    }
    if (prev) addDistance(engine, prev, 0, 0, link, 0, 0, 18, 'rod', 1);
    bodies.push(link);
    prev = link;
  }
  return bodies;
}

export function demoScene(engine, rng) {
  clearDynamic(engine);
  const g = WORLD.groundY;
  // A wooden tower on the left: two crates wide, four rows high. Crates
  // stack directly on each other — the engine holds a plain crate stack
  // steady indefinitely — with a ball resting on top.
  for (let row = 0; row < 4; row++) {
    const y = g - 22 - row * 46;
    spawnCrate(engine, 300, y, 44, row % 2 ? 'wood' : 'stone');
    spawnCrate(engine, 348, y, 44, row % 2 ? 'stone' : 'wood');
  }
  spawnBall(engine, 300, g - 4 * 46 - 42, 20, 'rubber');
  spawnBall(engine, 200, g - 60, 22, 'gold');
  spawnBall(engine, 460, g - 40, 18, 'metal');
  // Ramp of planks on the right, each pinned at both ends so the staircase
  // holds its shape while the car drives over it.
  let px = 760;
  let py = g - 10;
  for (let i = 0; i < 4; i++) {
    const plank = spawnPlank(engine, px, py, px + 90, py - 34);
    addPin(engine, plank, -plank.w / 2 + 4, 0);
    addPin(engine, plank, plank.w / 2 - 4, 0);
    px += 88;
    py -= 34;
  }
  spawnBall(engine, 700, g - 90, 24, 'metal');
  spawnVehicle(engine, 980, g - 60);
  // A hanging rope with a wrecking ball.
  const rope = spawnRope(engine, 620, 60, 620, 220);
  const wreck = spawnBall(engine, 620, 250, 30, 'stone');
  addDistance(engine, rope[rope.length - 1], 0, 0, wreck, 0, 0, 34, 'rod', 1);
  void rng;
}

export function challengeScene(engine, challengeId, rng) {
  if (challengeId === 'bridge') {
    buildArenaWithGap(engine, CHALLENGES.bridge.gap);
    spawnBall(engine, 300, WORLD.groundY - 60, 24, 'rubber');
    spawnBall(engine, 360, WORLD.groundY - 60, 24, 'metal');
    spawnCrate(engine, 430, WORLD.groundY - 24, 44, 'wood');
    spawnPlank(engine, 180, WORLD.groundY - 30, 320, WORLD.groundY - 30);
    spawnPlank(engine, 200, WORLD.groundY - 80, 340, WORLD.groundY - 80);
    spawnPlank(engine, 150, WORLD.groundY - 130, 290, WORLD.groundY - 130);
  } else if (challengeId === 'star') {
    buildArena(engine);
    spawnCrate(engine, 420, WORLD.groundY - 24, 44, 'wood');
    spawnCrate(engine, 468, WORLD.groundY - 24, 44, 'wood');
    spawnPlank(engine, 400, WORLD.groundY - 70, 488, WORLD.groundY - 70);
    spawnBall(engine, 200, WORLD.groundY - 60, 22, 'rubber');
    spawnBall(engine, 900, WORLD.groundY - 60, 22, 'gold');
  } else if (challengeId === 'tower') {
    buildArena(engine);
    for (let i = 0; i < 6; i++) {
      spawnCrate(engine, 300 + (rng ? rng.range(-8, 8) : 0), WORLD.groundY - 24 - i * 46, 44, i % 2 ? 'wood' : 'stone');
    }
    spawnPlank(engine, 700, WORLD.groundY - 20, 860, WORLD.groundY - 20);
    spawnPlank(engine, 720, WORLD.groundY - 70, 840, WORLD.groundY - 70);
    spawnBall(engine, 1050, WORLD.groundY - 60, 22, 'rubber');
  } else {
    buildArena(engine);
    demoScene(engine, rng);
  }
}
