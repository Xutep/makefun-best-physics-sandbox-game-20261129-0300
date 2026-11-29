// Gravitas physics engine: circles and rotated boxes, semi-implicit Euler
// integration, position-based distance/pin constraints, and impulse-based
// collisions with restitution and friction. No libraries, no dependencies.
// Bodies are plain objects; the engine owns the arrays and the step loop.

let nextId = 1;

export function nextGroup() {
  return nextId++;
}

export function createEngine() {
  return {
    bodies: [],
    constraints: [],
    gravity: 900,
    wind: 0,
    substeps: 2,
    iterations: 4,
    events: [],
  };
}

function circleMass(r, density) {
  return Math.PI * r * r * density * 0.001;
}

function boxMass(w, h, density) {
  return w * h * density * 0.001;
}

export function addCircle(engine, x, y, r, opts = {}) {
  const density = opts.density ?? 1;
  const body = {
    id: nextId++,
    shape: 'circle',
    x, y, r,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    angle: 0,
    angVel: opts.angVel ?? 0,
    invMass: opts.static ? 0 : 1 / circleMass(r, density),
    invInertia: 0,
    restitution: opts.restitution ?? 0.3,
    friction: opts.friction ?? 0.5,
    material: opts.material ?? 'metal',
    color: opts.color ?? '#8d9aa8',
    static: !!opts.static,
    group: opts.group ?? 0,
    label: opts.label ?? '',
    born: Date.now(),
  };
  if (!body.static) body.invInertia = 1 / (0.5 * circleMass(r, density) * r * r);
  engine.bodies.push(body);
  return body;
}

export function addBox(engine, x, y, w, h, opts = {}) {
  const density = opts.density ?? 1;
  const body = {
    id: nextId++,
    shape: 'box',
    x, y, w, h,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    angle: opts.angle ?? 0,
    angVel: opts.angVel ?? 0,
    invMass: opts.static ? 0 : 1 / boxMass(w, h, density),
    invInertia: 0,
    restitution: opts.restitution ?? 0.2,
    friction: opts.friction ?? 0.6,
    material: opts.material ?? 'wood',
    color: opts.color ?? '#b07a3f',
    static: !!opts.static,
    group: opts.group ?? 0,
    label: opts.label ?? '',
    born: Date.now(),
  };
  if (!body.static) body.invInertia = 1 / (boxMass(w, h, density) * (w * w + h * h) / 12);
  engine.bodies.push(body);
  return body;
}

export function removeBody(engine, body) {
  const i = engine.bodies.indexOf(body);
  if (i >= 0) engine.bodies.splice(i, 1);
  engine.constraints = engine.constraints.filter((c) => c.a !== body && c.b !== body);
}

export function clearDynamic(engine) {
  engine.bodies = engine.bodies.filter((b) => b.static);
  engine.constraints = engine.constraints.filter((c) => !c.a && !c.b);
}

// A distance constraint between two anchor points. Either end may be a body
// (with a local offset) or a fixed world point (body null, x/y world).
// kind 'rod' holds its length rigidly; 'spring' pulls with Hooke force.
export function addDistance(engine, a, ax, ay, b, bx, by, rest, kind = 'rod', stiffness = 1) {
  const c = { type: 'distance', kind, a, ax, ay, b, bx, by, rest, stiffness };
  engine.constraints.push(c);
  return c;
}

export function addPin(engine, body, lx, ly) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const c = {
    type: 'pin',
    a: body,
    ax: lx,
    ay: ly,
    wx: body.x + lx * cos - ly * sin,
    wy: body.y + lx * sin + ly * cos,
  };
  engine.constraints.push(c);
  return c;
}

export function removeConstraint(engine, c) {
  const i = engine.constraints.indexOf(c);
  if (i >= 0) engine.constraints.splice(i, 1);
}

function worldPoint(body, lx, ly) {
  if (!body) return { x: lx, y: ly };
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return { x: body.x + lx * cos - ly * sin, y: body.y + lx * sin + ly * cos };
}

function bodyPointVelocity(body, wx, wy) {
  if (!body || body.static) return { x: 0, y: 0 };
  const rx = wx - body.x;
  const ry = wy - body.y;
  return { x: body.vx - body.angVel * ry, y: body.vy + body.angVel * rx };
}

function applyImpulseAt(body, ix, iy, wx, wy) {
  if (!body || body.static) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = wx - body.x;
  const ry = wy - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

function effMassAlong(body, wx, wy, nx, ny) {
  if (!body || body.static) return 0;
  const rx = wx - body.x;
  const ry = wy - body.y;
  const lever = rx * ny - ry * nx;
  return body.invMass + body.invInertia * lever * lever;
}

function solveDistance(c) {
  const pa = c.a ? worldPoint(c.a, c.ax, c.ay) : { x: c.ax, y: c.ay };
  const pb = c.b ? worldPoint(c.b, c.bx, c.by) : { x: c.bx, y: c.by };
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const nx = dx / dist;
  const ny = dy / dist;
  const err = dist - c.rest;
  const dynA = !!(c.a && !c.a.static);
  const dynB = !!(c.b && !c.b.static);
  if (c.kind === 'rod') {
    // Rigid rods split the error equally between their two ends, whatever
    // the masses: a heavy ball hanging from a light chain must hang, not
    // drag the chain down link by link. A fixed end takes nothing.
    const move = err;
    if (dynA && dynB) {
      c.a.x += nx * move * 0.5;
      c.a.y += ny * move * 0.5;
      c.b.x -= nx * move * 0.5;
      c.b.y -= ny * move * 0.5;
    } else if (dynA) {
      c.a.x += nx * move;
      c.a.y += ny * move;
    } else if (dynB) {
      c.b.x -= nx * move;
      c.b.y -= ny * move;
    }
    // Velocity: each end's velocity along the rod moves halfway toward the
    // other (or all the way, when the other end is fixed), so the joint
    // actually carries the load instead of passing it down the chain.
    const va = bodyPointVelocity(c.a, pa.x, pa.y);
    const vb = bodyPointVelocity(c.b, pb.x, pb.y);
    const vn = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    if (vn !== 0) {
      const wA = effMassAlong(c.a, pa.x, pa.y, nx, ny);
      const wB = effMassAlong(c.b, pb.x, pb.y, nx, ny);
      const shareA = dynA && dynB ? 0.5 : 1;
      const shareB = dynA && dynB ? 0.5 : 1;
      if (wA > 0) applyImpulseAt(c.a, ((shareA * vn) / wA) * nx, ((shareA * vn) / wA) * ny, pa.x, pa.y);
      if (wB > 0) applyImpulseAt(c.b, ((-shareB * vn) / wB) * nx, ((-shareB * vn) / wB) * ny, pb.x, pb.y);
    }
    return;
  }
  // Soft spring: mass-weighted, partial correction.
  const wA = c.a ? c.a.invMass : 0;
  const wB = c.b ? c.b.invMass : 0;
  const wSum = wA + wB;
  if (wSum === 0) return;
  const diff = err / dist;
  const corr = diff * c.stiffness;
  if (c.a && !c.a.static) {
    c.a.x += dx * corr * (wA / wSum);
    c.a.y += dy * corr * (wA / wSum);
  }
  if (c.b && !c.b.static) {
    c.b.x -= dx * corr * (wB / wSum);
    c.b.y -= dy * corr * (wB / wSum);
  }
}

function solvePin(c) {
  if (!c.a || c.a.static) return;
  const p = worldPoint(c.a, c.ax, c.ay);
  // Put the anchor exactly on the pin; rotation about the pin stays free.
  c.a.x += c.wx - p.x;
  c.a.y += c.wy - p.y;
  // Cancel the anchor point's velocity exactly (2x2 solve), so the pin is
  // a true fixed joint: the body may swing around it, never drift off it.
  const v = bodyPointVelocity(c.a, c.wx, c.wy);
  const rx = c.wx - c.a.x;
  const ry = c.wy - c.a.y;
  const m = c.a.invMass;
  const I = c.a.invInertia;
  const a11 = m + I * ry * ry;
  const a12 = -I * rx * ry;
  const a22 = m + I * rx * rx;
  const det = a11 * a22 - a12 * a12;
  if (det > 1e-9) {
    const jx = (-v.x * a22 + v.y * a12) / det;
    const jy = (v.x * a12 - v.y * a11) / det;
    applyImpulseAt(c.a, jx, jy, c.wx, c.wy);
  }
}

function solveConstraints(engine) {
  for (let i = 0; i < engine.iterations; i++) {
    for (const c of engine.constraints) {
      if (c.type === 'distance') solveDistance(c);
      else if (c.type === 'pin') solvePin(c);
      else if (c.type === 'mouse') solveMouse(c);
    }
  }
}

// The mouse drag: a stiff spring from the cursor to a point on the body.
function solveMouse(c) {
  const body = c.a;
  if (!body || body.static) return;
  const p = worldPoint(body, c.ax, c.ay);
  const dx = c.mx - p.x;
  const dy = c.my - p.y;
  const k = 0.25;
  body.vx += dx * k;
  body.vy += dy * k;
  body.angVel *= 0.92;
}

export function attachMouse(engine, body, lx, ly, mx, my) {
  const c = { type: 'mouse', a: body, ax: lx, ay: ly, mx, my };
  engine.constraints.push(c);
  return c;
}

// ---- collision helpers ----

function boxCorners(b) {
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [
    [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
  ];
  return pts.map(([lx, ly]) => ({
    x: b.x + lx * cos - ly * sin,
    y: b.y + lx * sin + ly * cos,
  }));
}

function project(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function collideCircleCircle(a, b, engine) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;
  resolveImpulse(a, b, a.x + nx * a.r, a.y + ny * a.r, nx, ny, overlap, engine);
}

function collideCircleBox(circle, box, engine) {
  const cos = Math.cos(-box.angle);
  const sin = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let nx = cx - lx;
  let ny = cy - ly;
  let dist = Math.hypot(nx, ny);
  let px;
  let py;
  if (dist === 0) {
    // Circle centre is inside the box: push out along the smallest axis.
    // The normal points from the circle toward the box, so it points back
    // into the box, away from the nearest face (the body moves along -n).
    const ox = hw - Math.abs(lx);
    const oy = hh - Math.abs(ly);
    if (ox < oy) {
      nx = lx > 0 ? -1 : 1;
      ny = 0;
      dist = ox;
    } else {
      nx = 0;
      ny = ly > 0 ? -1 : 1;
      dist = oy;
    }
    px = box.x + cx * Math.cos(box.angle) - cy * Math.sin(box.angle);
    py = box.y + cx * Math.sin(box.angle) + cy * Math.cos(box.angle);
  } else {
    px = box.x + cx * Math.cos(box.angle) - cy * Math.sin(box.angle);
    py = box.y + cx * Math.sin(box.angle) + cy * Math.cos(box.angle);
    nx /= dist;
    ny /= dist;
  }
  if (dist >= circle.r) return;
  // Rotate the normal back into world space.
  const wnx = nx * Math.cos(box.angle) - ny * Math.sin(box.angle);
  const wny = nx * Math.sin(box.angle) + ny * Math.cos(box.angle);
  resolveImpulse(circle, box, px, py, wnx, wny, circle.r - dist, engine);
}

function collideBoxBox(a, b, engine) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const [bx, by] of [[a, 0], [b, 0]]) {
    const cos = Math.cos(bx.angle);
    const sin = Math.sin(bx.angle);
    axes.push([cos, sin]);
    axes.push([-sin, cos]);
  }
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const [ax, ay] of axes) {
    const pa = project(ca, ax, ay);
    const pb = project(cb, ax, ay);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = [ax, ay];
    }
  }
  let [nx, ny] = bestAxis;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * nx + dy * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact points: the corners of each box that lie inside the other box,
  // plus, for each corner, the closest point on the other box when it is
  // near the contact. A crate that overhangs a plank by a couple of pixels
  // still rests on the plank across its whole bottom face — but only its
  // inner corner lies inside the plank, so without the closest points the
  // pair gets a single contact at the inner edge and the crate tips off.
  // The closest point of the overhanging corner is the plank's edge, which
  // restores the full contact face.
  const closestPointOnBox = (box, px, py) => {
    const cos = Math.cos(-box.angle);
    const sin = Math.sin(-box.angle);
    const dx = px - box.x;
    const dy = py - box.y;
    let lx = dx * cos - dy * sin;
    let ly = dx * sin + dy * cos;
    lx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
    ly = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
    const c2 = Math.cos(box.angle);
    const s2 = Math.sin(box.angle);
    return { x: box.x + lx * c2 - ly * s2, y: box.y + lx * s2 + ly * c2 };
  };
  const insideA = cb.filter((p) => pointInBody(a, p.x, p.y));
  const insideB = ca.filter((p) => pointInBody(b, p.x, p.y));
  const contacts = [...insideA, ...insideB];
  const reach = minOverlap + 4;
  for (const p of ca) {
    const q = closestPointOnBox(b, p.x, p.y);
    if (Math.hypot(q.x - p.x, q.y - p.y) <= reach) contacts.push(q);
  }
  for (const p of cb) {
    const q = closestPointOnBox(a, p.x, p.y);
    if (Math.hypot(q.x - p.x, q.y - p.y) <= reach) contacts.push(q);
  }
  let points = [];
  if (contacts.length === 0) {
    // Edge crossing with no corner inside: fall back to the midpoint of the
    // two centres, pulled onto the separating axis.
    points = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }];
  } else if (contacts.length === 1) {
    points = contacts;
  } else {
    const tx = -ny;
    const ty = nx;
    let lo = contacts[0];
    let hi = contacts[0];
    let loD = Infinity;
    let hiD = -Infinity;
    for (const p of contacts) {
      const d = p.x * tx + p.y * ty;
      if (d < loD) {
        loD = d;
        lo = p;
      }
      if (d > hiD) {
        hiD = d;
        hi = p;
      }
    }
    points = [lo, hi];
    if (Math.hypot(hi.x - lo.x, hi.y - lo.y) < 1) points = [lo];
  }
  // Each point corrects its share of the overlap (position only: no torque).
  const share = minOverlap / points.length;
  for (const pt of points) {
    positionalCorrection(a, b, pt.x, pt.y, nx, ny, share);
  }
  // Normal impulse: one per contact point, but every point's impulse is
  // computed from the SAME velocities — the pair's velocities snapshotted
  // before any point is applied — so a flat landing cannot spin the box:
  // the two points of a face get equal impulses from equal approach speeds
  // and their torques cancel, while a tilted landing gets a bigger impulse
  // at the corner that hits harder, which straightens it. Solving the
  // points in sequence from live velocities does the opposite: the first
  // point's impulse turns the body and the second is then computed from
  // the turned velocity, leaving a residual spin every substep.
  const snapA = { vx: a.vx, vy: a.vy, w: a.angVel };
  const snapB = { vx: b.vx, vy: b.vy, w: b.angVel };
  const snapPointVel = (snap, body, px, py) => {
    if (!body || body.static) return { x: 0, y: 0 };
    const rx = px - body.x;
    const ry = py - body.y;
    return { x: snap.vx - snap.w * ry, y: snap.vy + snap.w * rx };
  };
  let totalJn = 0;
  for (const pt of points) {
    const va = snapPointVel(snapA, a, pt.x, pt.y);
    const vb = snapPointVel(snapB, b, pt.x, pt.y);
    const vn = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    if (vn >= 0) continue;
    const wA = effMassAlong(a, pt.x, pt.y, nx, ny);
    const wB = effMassAlong(b, pt.x, pt.y, nx, ny);
    const wSum = wA + wB;
    if (wSum <= 0) continue;
    const restitution = vn < -60 ? Math.min(a.restitution, b.restitution) : 0;
    const jn = (-(1 + restitution) * vn) / wSum;
    totalJn += jn;
    applyImpulseAt(a, -jn * nx, -jn * ny, pt.x, pt.y);
    applyImpulseAt(b, jn * nx, jn * ny, pt.x, pt.y);
  }
  if (totalJn > 6) {
    const mx = points.reduce((s, p) => s + p.x, 0) / points.length;
    const my = points.reduce((s, p) => s + p.y, 0) / points.length;
    engine.events.push({ type: 'impact', x: mx, y: my, mag: totalJn });
  }
  for (const pt of points) {
    applyFriction(a, b, pt.x, pt.y, nx, ny, totalJn / points.length);
  }
}

function positionalCorrection(a, b, px, py, nx, ny, overlap) {
  // Split by inverse mass alone, not by the effective mass at the point:
  // the angular term makes a contact far from a body's centre correct
  // sluggishly, so one end of a plank sinks faster than the other, the
  // plank tilts, and everything stacked on it slides off. Position is a
  // translation here — rotation is the velocity solver's job.
  const wSum = a.invMass + b.invMass;
  if (wSum === 0) return;
  const corr = overlap / wSum;
  if (!a.static) {
    a.x -= nx * corr * a.invMass;
    a.y -= ny * corr * a.invMass;
  }
  if (!b.static) {
    b.x += nx * corr * b.invMass;
    b.y += ny * corr * b.invMass;
  }
}

function applyFriction(a, b, px, py, nx, ny, jn) {
  const va = bodyPointVelocity(a, px, py);
  const vb = bodyPointVelocity(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const wA = a.invMass + (a.invInertia * Math.pow((px - a.x) * ny - (py - a.y) * nx, 2) || 0);
  const wB = b.invMass + (b.invInertia * Math.pow((px - b.x) * ny - (py - b.y) * nx, 2) || 0);
  const wSum = wA + wB;
  if (wSum === 0) return;
  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const jt = Math.max(-jn * mu, Math.min(jn * mu, -vt / wSum));
  applyImpulseAt(a, -jt * tx, -jt * ty, px, py);
  applyImpulseAt(b, jt * tx, jt * ty, px, py);
}

function resolveImpulse(a, b, px, py, nx, ny, overlap, engine) {
  positionalCorrection(a, b, px, py, nx, ny, overlap);
  // Velocity impulse with restitution and friction.
  const va = bodyPointVelocity(a, px, py);
  const vb = bodyPointVelocity(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const wA = a.invMass + (a.invInertia * Math.pow((px - a.x) * ny - (py - a.y) * nx, 2) || 0);
    const wB = b.invMass + (b.invInertia * Math.pow((px - b.x) * ny - (py - b.y) * nx, 2) || 0);
    const wSum = wA + wB;
    if (wSum === 0) return;
    // Restitution only for real impacts: a resting contact that bounces a
    // little every substep injects energy and slowly tips a stack over.
    const restitution = vn < -60 ? Math.min(a.restitution, b.restitution) : 0;
    const jn = (-(1 + restitution) * vn) / wSum;
    const ix = jn * nx;
    const iy = jn * ny;
    applyImpulseAt(a, -ix, -iy, px, py);
    applyImpulseAt(b, ix, iy, px, py);
    if (jn > 6) {
      engine.events.push({ type: 'impact', x: px, y: py, mag: jn });
    }
    applyFriction(a, b, px, py, nx, ny, jn);
  }
}

function collidePair(a, b, engine) {
  if (a.static && b.static) return;
  if (a.group && a.group === b.group) return; // parts of one assembly
  if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b, engine);
  else if (a.shape === 'circle' && b.shape === 'box') collideCircleBox(a, b, engine);
  else if (a.shape === 'box' && b.shape === 'circle') collideCircleBox(b, a, engine);
  else collideBoxBox(a, b, engine);
}

export function step(engine, dt) {
  engine.events.length = 0;
  const sub = engine.substeps;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of engine.bodies) {
      if (b.static) continue;
      b.vy += engine.gravity * h;
      b.vx += engine.wind * h;
      // Spring constraints pull as forces before integration.
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.angVel *= 0.995;
    }
    for (const c of engine.constraints) {
      if (c.type === 'distance' && c.kind === 'spring') {
        const pa = c.a ? worldPoint(c.a, c.ax, c.ay) : { x: c.ax, y: c.ay };
        const pb = c.b ? worldPoint(c.b, c.bx, c.by) : { x: c.bx, y: c.by };
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const f = (dist - c.rest) * c.stiffness * 0.02;
        const fx = (dx / dist) * f;
        const fy = (dy / dist) * f;
        if (c.a && !c.a.static) {
          c.a.vx += fx * c.a.invMass * 100;
          c.a.vy += fy * c.a.invMass * 100;
        }
        if (c.b && !c.b.static) {
          c.b.vx -= fx * c.b.invMass * 100;
          c.b.vy -= fy * c.b.invMass * 100;
        }
      }
    }
    for (const b of engine.bodies) {
      if (b.static) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
      // Speed cap: nothing may move fast enough to tunnel through a wall.
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 2400) {
        b.vx *= 2400 / sp;
        b.vy *= 2400 / sp;
      }
      if (b.angVel > 20) b.angVel = 20;
      if (b.angVel < -20) b.angVel = -20;
    }
    solveConstraints(engine);
    // Collisions are solved in a few iterations: a face resting on a face
    // has two contact points, and solving them once in sequence leaves a
    // small residual spin each substep (the first point's impulse turns the
    // body, the second only partly undoes it). Re-solving the same pairs
    // converges that away, the way a real solver's velocity iterations do.
    // The pair order flips every substep: solving the left contact before
    // the right one, always, leans a tower steadily to one side, because
    // the first pair solved takes the fresh velocity and the second takes
    // the changed one. Alternating the order makes that bias average out.
    engine.tick = (engine.tick ?? 0) + 1;
    const flip = engine.tick % 2 === 0;
    for (let iter = 0; iter < 8; iter++) {
      const bodies = engine.bodies;
      const n = bodies.length;
      for (let ii = 0; ii < n; ii++) {
        const i = flip ? n - 1 - ii : ii;
        for (let jj = ii + 1; jj < n; jj++) {
          const j = flip ? n - 1 - jj : jj;
          const a = bodies[i];
          const b = bodies[j];
          // Cheap broadphase: bounding circles.
          const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
          const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
          collidePair(a, b, engine);
        }
      }
    }
  }
}

export function pointInBody(b, x, y) {
  if (b.shape === 'circle') {
    const dx = x - b.x;
    const dy = y - b.y;
    return dx * dx + dy * dy <= b.r * b.r;
  }
  const cos = Math.cos(-b.angle);
  const sin = Math.sin(-b.angle);
  const dx = x - b.x;
  const dy = y - b.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

export function bodyAt(engine, x, y) {
  for (let i = engine.bodies.length - 1; i >= 0; i--) {
    const b = engine.bodies[i];
    if (!b.static && pointInBody(b, x, y)) return b;
  }
  return null;
}

export function explode(engine, x, y, radius, power) {
  const events = [];
  for (const b of engine.bodies) {
    if (b.static) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius) continue;
    const fall = 1 - dist / radius;
    const imp = power * fall;
    b.vx += (dx / dist) * imp;
    b.vy += (dy / dist) * imp - imp * 0.35;
    b.angVel += (dx > 0 ? 1 : -1) * imp * 0.01;
    events.push({ type: 'impact', x: b.x, y: b.y, mag: imp });
  }
  return events;
}
