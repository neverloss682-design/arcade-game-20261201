// Bullets — the player's and the enemies' — and what they hit.
// Movement here, damage in state.js: a bullet only ever reports a hit.
import { FIELD_W, FIELD_H } from './config.js';

export function makePlayerBullets(player, aimX, aimY, spread) {
  const out = [];
  const base = Math.atan2(aimY - player.y, aimX - player.x);
  const angles = spread ? [-0.22, 0, 0.22] : [0];
  for (const off of angles) {
    const a = base + off;
    out.push({
      x: player.x + Math.cos(a) * 18,
      y: player.y + Math.sin(a) * 18,
      vx: Math.cos(a) * 660,
      vy: Math.sin(a) * 660,
      radius: 4,
      hostile: false,
    });
  }
  return out;
}

export function updateBullets(bullets, dt) {
  for (const b of bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  return bullets.filter((b) => b.x > -20 && b.x < FIELD_W + 20 && b.y > -20 && b.y < FIELD_H + 20);
}

export function drawBullets(ctx, bullets) {
  for (const b of bullets) {
    if (b.hostile) {
      ctx.fillStyle = '#ff5d73';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // A short glowing streak along the bullet's travel, not a dot.
      const len = 15;
      const mag = Math.hypot(b.vx, b.vy) || 1;
      const nx = b.vx / mag;
      const ny = b.vy / mag;
      ctx.strokeStyle = '#ffe14d';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - nx * len, b.y - ny * len);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function circleHit(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy < r * r;
}
