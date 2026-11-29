// Canvas rendering for Gravitas Sandbox: sky, arena, bodies with material
// texture, ropes and springs, particles, challenge markers and the drag
// preview. Everything is drawn from the engine state, nothing is an image
// asset, so the game needs no network and no files beyond its own code.
import { WORLD, COLORS, CHALLENGES } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sun with a soft halo.
  const sunX = 1080;
  const sunY = 90;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 90);
  halo.addColorStop(0, 'rgba(255, 236, 160, 0.9)');
  halo.addColorStop(1, 'rgba(255, 236, 160, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 6) % (WORLD.width + 260)) - 130;
    const cy = 60 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 6, 44, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 42, cy + 8, 40, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(ctx, state) {
  const g = WORLD.groundY;
  // The bridge challenge leaves a gap in the floor: draw the ground in two
  // segments with dirt pit walls, so the gap reads as a pit to bridge.
  const gap = state.challenge === 'bridge' ? CHALLENGES.bridge.gap : null;
  const segments = gap
    ? [[0, gap.x0], [gap.x1, WORLD.width]]
    : [[0, WORLD.width]];
  for (const [x0, x1] of segments) {
    const w = x1 - x0;
    ctx.fillStyle = COLORS.dirt;
    ctx.fillRect(x0, g, w, WORLD.height - g);
    ctx.fillStyle = COLORS.groundTop;
    ctx.fillRect(x0, g, w, 10);
    ctx.fillStyle = COLORS.ground;
    ctx.fillRect(x0, g + 10, w, 8);
    ctx.strokeStyle = '#5d8a3e';
    ctx.lineWidth = 2;
    for (let x = x0 + 14; x < x1; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, g);
      ctx.lineTo(x - 4, g - 9);
      ctx.moveTo(x + 6, g);
      ctx.lineTo(x + 10, g - 8);
      ctx.stroke();
    }
  }
  if (gap) {
    // Pit walls: darker dirt faces at the gap's edges.
    ctx.fillStyle = '#6e5233';
    ctx.fillRect(gap.x0 - 6, g, 6, WORLD.height - g);
    ctx.fillRect(gap.x1, g, 6, WORLD.height - g);
    ctx.fillStyle = '#e06565';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GAP — BUILD A BRIDGE', (gap.x0 + gap.x1) / 2, g + 44);
  }
}

function drawStar(ctx, x, y, r, time, lit) {
  const pulse = lit ? 1 + 0.08 * Math.sin(time * 5) : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = lit ? '#ffd94d' : '#e8b93c';
  ctx.strokeStyle = '#a87e14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.shape === 'circle') {
    const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, b.color);
    grad.addColorStop(1, shade(b.color, -40));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (b.label === 'wheel') {
      ctx.fillStyle = '#d7dde3';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3a3f46';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * b.r * 0.85, Math.sin(a) * b.r * 0.85);
        ctx.stroke();
      }
    } else if (b.label === 'rope') {
      ctx.fillStyle = '#5d4326';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // A spoke so spin is visible.
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(b.r * 0.8, 0);
      ctx.stroke();
    }
  } else {
    const grad = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
    grad.addColorStop(0, shade(b.color, 25));
    grad.addColorStop(1, shade(b.color, -35));
    ctx.fillStyle = grad;
    roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (b.material === 'wood') {
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 6, 0);
      ctx.lineTo(b.w / 2 - 6, 0);
      ctx.stroke();
    }
    if (b.label === 'car') {
      ctx.fillStyle = '#bfe3ff';
      ctx.fillRect(-b.w / 2 + 14, -b.h / 2 + 4, 26, 12);
      ctx.fillRect(b.w / 2 - 40, -b.h / 2 + 4, 26, 12);
    }
  }
  ctx.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt;
  let g = ((n >> 8) & 0xff) + amt;
  let b = (n & 0xff) + amt;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `rgb(${r},${g},${b})`;
}

function drawConstraint(ctx, c) {
  const pa = c.a ? { x: c.a.x, y: c.a.y } : { x: c.ax, y: c.ay };
  const pb = c.b ? { x: c.b.x, y: c.b.y } : { x: c.bx, y: c.by };
  // Anchor points in world space.
  const wa = c.a ? anchorWorld(c.a, c.ax, c.ay) : pa;
  const wb = c.b ? anchorWorld(c.b, c.bx, c.by) : pb;
  if (c.type === 'pin') {
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath();
    ctx.arc(c.wx, c.wy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }
  if (c.type === 'mouse') {
    ctx.strokeStyle = 'rgba(255, 183, 3, 0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(wa.x, wa.y);
    ctx.lineTo(c.mx, c.my);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  if (c.kind === 'spring') {
    ctx.strokeStyle = '#e06565';
    ctx.lineWidth = 3;
    const dx = wb.x - wa.x;
    const dy = wb.y - wa.y;
    const len = Math.hypot(dx, dy) || 1;
    const coils = 8;
    ctx.beginPath();
    ctx.moveTo(wa.x, wa.y);
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const px = wa.x + dx * t;
      const py = wa.y + dy * t;
      const off = (i % 2 === 0 ? 1 : -1) * 7;
      const nx = -dy / len;
      const ny = dx / len;
      ctx.lineTo(px + nx * off, py + ny * off);
    }
    ctx.lineTo(wb.x, wb.y);
    ctx.stroke();
    return;
  }
  // Rod / rope link: a thin line.
  if (c.a && c.a.label === 'rope') return; // rope links are drawn as beads already
  ctx.strokeStyle = 'rgba(60, 45, 25, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(wa.x, wa.y);
  ctx.lineTo(wb.x, wb.y);
  ctx.stroke();
}

function anchorWorld(body, lx, ly) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return { x: body.x + lx * cos - ly * sin, y: body.y + lx * sin + ly * cos };
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function render(ctx, engine, state) {
  drawSky(ctx, state.time);
  drawGround(ctx, state);
  const challenge = CHALLENGES[state.challenge];
  if (state.challenge === 'star') {
    drawStar(ctx, challenge.star.x, challenge.star.y, challenge.star.r, state.time, state.starLit);
  }
  if (state.challenge === 'bridge') {
    const pad = challenge.pad;
    ctx.fillStyle = '#37c978';
    roundRect(ctx, pad.x, pad.y - pad.h, pad.w, pad.h, 4);
    ctx.fill();
    ctx.fillStyle = '#14532d';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('LAND HERE', pad.x - 10, pad.y - pad.h - 30);
  }
  if (state.challenge === 'tower') {
    const best = state.towerBest || 0;
    ctx.fillStyle = 'rgba(20,32,48,0.75)';
    roundRect(ctx, 16, 16, 250, 54, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Tower height: ${state.towerHeight.toFixed(1)} m`, 28, 38);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(`Best: ${best.toFixed(1)} m`, 28, 60);
  }
  // Shadows under dynamic bodies.
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (const b of engine.bodies) {
    if (b.static) continue;
    const r = b.shape === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
    ctx.beginPath();
    ctx.ellipse(b.x, WORLD.groundY + 2, r * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const c of engine.constraints) drawConstraint(ctx, c);
  for (const b of engine.bodies) {
    if (b.static) continue;
    drawBody(ctx, b);
  }
  drawParticles(ctx, state.particles);
  // Drag preview for plank / rope.
  if (state.dragStart && (state.tool === 'plank' || state.tool === 'rope')) {
    ctx.strokeStyle = 'rgba(255, 183, 3, 0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(state.dragStart.x, state.dragStart.y);
    ctx.lineTo(state.mouse.x, state.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(20,32,48,0.55)';
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press Space to resume', WORLD.width / 2, WORLD.height / 2);
  }
}
