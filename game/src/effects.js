// Juice: particles, floating score text, parallax starfield, screen shake.
// Pure visuals — nothing here changes the score or the rules.
import { FIELD_W, FIELD_H } from './config.js';
import { range } from './random.js';

export class Effects {
  constructor(rng) {
    this.rng = rng;
    this.particles = [];
    this.texts = [];
    this.shake = 0;
    this.stars = [];
    for (let layer = 0; layer < 3; layer++) {
      const count = 34 - layer * 8;
      for (let i = 0; i < count; i++) {
        this.stars.push({
          x: rng() * FIELD_W,
          y: rng() * FIELD_H,
          layer,
          size: 1 + layer * 0.7,
          twinkle: rng() * Math.PI * 2,
        });
      }
    }
    // Soft nebula blobs, fixed per seed so a staged frame is stable.
    this.nebulae = [];
    const nebColors = ['#1d2f66', '#3a1d5e', '#0e3a4d', '#4d1d3a'];
    for (let i = 0; i < 4; i++) {
      this.nebulae.push({
        x: rng() * FIELD_W,
        y: rng() * FIELD_H,
        r: range(rng, 130, 230),
        color: nebColors[i % nebColors.length],
      });
    }
  }

  burst(x, y, color, count, speed = 220) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const v = range(this.rng, speed * 0.25, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: range(this.rng, 0.3, 0.8),
        maxLife: 0.8,
        size: range(this.rng, 1.5, 3.5),
        color,
      });
    }
  }

  trail(x, y, color) {
    this.particles.push({
      x: x + range(this.rng, -3, 3),
      y: y + range(this.rng, -3, 3),
      vx: range(this.rng, -12, 12),
      vy: range(this.rng, 30, 80),
      life: 0.35,
      maxLife: 0.35,
      size: range(this.rng, 1, 2.5),
      color,
    });
  }

  floatText(x, y, text, color) {
    this.texts.push({ x, y, text, color, life: 1.0 });
  }

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  update(dt) {
    for (const s of this.stars) {
      s.y += (12 + s.layer * 22) * dt;
      s.twinkle += dt * 3;
      if (s.y > FIELD_H + 2) {
        s.y = -2;
        s.x = this.rng() * FIELD_W;
      }
    }
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vy *= 1 - 1.6 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const t of this.texts) {
      t.y -= 42 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    this.shake = Math.max(0, this.shake - 40 * dt);
  }

  shakeOffset() {
    if (this.shake <= 0.1) return { x: 0, y: 0 };
    return {
      x: (this.rng() * 2 - 1) * this.shake,
      y: (this.rng() * 2 - 1) * this.shake,
    };
  }

  drawBackground(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD_H);
    g.addColorStop(0, '#070a18');
    g.addColorStop(0.6, '#0b1030');
    g.addColorStop(1, '#12082a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    for (const n of this.nebulae) {
      const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      rg.addColorStop(0, n.color);
      rg.addColorStop(1, 'rgba(7,10,24,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = rg;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    ctx.globalAlpha = 1;
    for (const s of this.stars) {
      const a = 0.35 + 0.3 * Math.sin(s.twinkle) + s.layer * 0.15;
      ctx.globalAlpha = Math.max(0.1, Math.min(0.9, a));
      ctx.fillStyle = s.layer === 2 ? '#cfe4ff' : '#7d92c4';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  draw(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 1.6));
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
