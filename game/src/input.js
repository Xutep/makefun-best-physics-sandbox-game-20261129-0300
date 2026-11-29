// Mouse and keyboard input for Gravitas Sandbox: every tool the toolbar
// offers is driven from here. Pointer coordinates are converted to canvas
// space once, and each tool gets a press / drag / release lifecycle.
import {
  addDistance,
  addPin,
  attachMouse,
  bodyAt,
  explode,
  pointInBody,
  removeBody,
  removeConstraint,
} from './physics.js';
import { spawnBall, spawnCrate, spawnPlank, spawnRope, spawnVehicle, spawnWheel } from './world.js';

function canvasPos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function localOffset(body, wx, wy) {
  const cos = Math.cos(-body.angle);
  const sin = Math.sin(-body.angle);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}

export function attachInput(canvas, game) {
  const state = game.state;
  const engine = game.engine;
  let mouseConstraint = null;
  let springFirst = null;

  function onDown(event) {
    const p = canvasPos(canvas, event);
    state.mouse = p;
    canvas.setPointerCapture(event.pointerId);
    const tool = state.tool;
    if (tool === 'grab') {
      const body = bodyAt(engine, p.x, p.y);
      if (body) {
        const off = localOffset(body, p.x, p.y);
        mouseConstraint = attachMouse(engine, body, off.x, off.y, p.x, p.y);
        state.grabbed = body;
      }
      return;
    }
    if (tool === 'ball') {
      game.spawn('ball', p.x, p.y);
      return;
    }
    if (tool === 'box') {
      game.spawn('box', p.x, p.y);
      return;
    }
    if (tool === 'wheel') {
      game.spawn('wheel', p.x, p.y);
      return;
    }
    if (tool === 'bomb') {
      game.detonate(p.x, p.y);
      return;
    }
    if (tool === 'erase') {
      const body = bodyAt(engine, p.x, p.y);
      if (body) {
        removeBody(engine, body);
        game.note('Removed a part.');
      }
      return;
    }
    if (tool === 'pin') {
      const body = bodyAt(engine, p.x, p.y);
      if (body) {
        const off = localOffset(body, p.x, p.y);
        addPin(engine, body, off.x, off.y);
        game.note('Pinned in place. Click it with Erase to free it.');
      }
      return;
    }
    if (tool === 'spring') {
      const body = bodyAt(engine, p.x, p.y);
      const pick = body
        ? { body, ...localOffset(body, p.x, p.y) }
        : { body: null, x: p.x, y: p.y };
      if (!springFirst) {
        springFirst = pick;
        game.note('Spring: now click a second body or point.');
      } else {
        const a = springFirst;
        const b = pick;
        const ax = a.body ? a.x : a.x;
        const ay = a.body ? a.y : a.y;
        const bx = b.body ? b.x : b.x;
        const by = b.body ? b.y : b.y;
        const pa = a.body ? { x: a.body.x, y: a.body.y } : { x: a.x, y: a.y };
        const pb = b.body ? { x: b.body.x, y: b.body.y } : { x: b.x, y: b.y };
        const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
        addDistance(engine, a.body, ax, ay, b.body, bx, by, Math.max(30, rest), 'spring', 0.35);
        game.note('Spring linked.');
        springFirst = null;
      }
      return;
    }
    if (tool === 'plank' || tool === 'rope') {
      state.dragStart = p;
    }
  }

  function onMove(event) {
    const p = canvasPos(canvas, event);
    state.mouse = p;
    if (mouseConstraint) {
      mouseConstraint.mx = p.x;
      mouseConstraint.my = p.y;
    }
  }

  function onUp(event) {
    const p = canvasPos(canvas, event);
    state.mouse = p;
    if (mouseConstraint) {
      removeConstraint(engine, mouseConstraint);
      mouseConstraint = null;
      state.grabbed = null;
    }
    if (state.dragStart) {
      const start = state.dragStart;
      state.dragStart = null;
      if (state.tool === 'plank') {
        if (Math.hypot(p.x - start.x, p.y - start.y) > 20) {
          spawnPlank(engine, start.x, start.y, p.x, p.y);
          game.placed();
        }
      } else if (state.tool === 'rope') {
        if (Math.hypot(p.x - start.x, p.y - start.y) > 30) {
          spawnRope(engine, start.x, start.y, p.x, p.y);
          game.placed();
        }
      }
    }
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const tool = game.toolByKey(key);
    if (tool) {
      game.setTool(tool);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      game.togglePause();
    } else if (key === 'r') {
      game.reset();
    } else if (key === 'c') {
      game.clear();
    } else if (key === 'v') {
      game.spawn('vehicle', 640, 300);
    } else if (key === 'h') {
      game.toggleHelp();
    } else if (key === 'g') {
      game.flipGravity();
    }
  });
}

export { spawnBall, spawnCrate, spawnPlank, spawnRope, spawnVehicle, spawnWheel, pointInBody, explode };
