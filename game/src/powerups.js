// Power-ups: what drops, how it drifts down, what it does when caught.
import { FIELD_W, FIELD_H, POWERUPS } from './config.js';

export function makePowerup(rng, x, y, forceKind) {
  const kinds = Object.keys(POWERUPS);
  const kind = forceKind ?? kinds[Math.floor(rng() * kinds.length)];
  return { kind, x, y, vy: 70, t: 0, radius: 14 };
}

export function updatePowerups(powerups, dt) {
  for (const p of powerups) {
    p.t += dt;
    p.y += p.vy * dt;
    p.x += Math.sin(p.t * 3) * 22 * dt;
  }
  return powerups.filter((p) => p.y < FIELD_H + 20);
}

export function drawPowerups(ctx, powerups) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of powerups) {
    const def = POWERUPS[p.kind];
    const bob = Math.sin(p.t * 4) * 2;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = 'rgba(7,10,24,0.85)';
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = def.color;
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    const glyph = { spread: 'S', rapid: 'R', shield: '◈', life: '+1' }[p.kind];
    ctx.fillText(glyph, 0, 1);
    ctx.restore();
  }
  ctx.textBaseline = 'alphabetic';
}
