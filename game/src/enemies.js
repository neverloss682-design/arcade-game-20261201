// Enemies and the wave director.
// Each enemy is a plain object with a kind; the director decides what spawns
// and when, the update decides how each kind moves and shoots.
import { FIELD_W, FIELD_H, ENEMY_TYPES, rosterForWave, waveSize, spawnInterval } from './config.js';
import { pickWeighted, range, chance } from './random.js';

export class EnemyDirector {
  constructor(rng) {
    this.rng = rng;
    this.reset(1);
  }

  reset(wave) {
    this.wave = wave;
    this.toSpawn = waveSize(wave);
    this.spawned = 0;
    this.timer = 0.6;
    this.eliteSpawned = false;
  }

  // Called every frame while playing; returns new enemies to add.
  update(dt, playerX, playerY) {
    const out = [];
    if (this.spawned >= this.toSpawn) return out;
    this.timer -= dt;
    if (this.timer > 0) return out;
    this.timer = spawnInterval(this.wave) * range(this.rng, 0.7, 1.3);

    // One elite per wave from wave 4, always in the middle of the pack.
    if (this.wave >= 4 && !this.eliteSpawned && this.spawned >= Math.floor(this.toSpawn / 2)) {
      out.push(makeEnemy(this.rng, 'elite', FIELD_W / 2, -40));
      this.eliteSpawned = true;
      this.spawned++;
      return out;
    }
    const type = pickWeighted(this.rng, rosterForWave(this.wave));
    const x = range(this.rng, 40, FIELD_W - 40);
    out.push(makeEnemy(this.rng, type.kind, x, -type.radius - 8));
    this.spawned++;
    // From wave 2, a third of spawns arrive as a pair — waves should feel
    // like a swarm, not a queue.
    if (this.wave >= 2 && this.spawned < this.toSpawn && chance(this.rng, 0.35)) {
      const type2 = pickWeighted(this.rng, rosterForWave(this.wave));
      out.push(makeEnemy(this.rng, type2.kind, range(this.rng, 40, FIELD_W - 40), -type2.radius - 8));
      this.spawned++;
    }
    return out;
  }

  get remaining() {
    return this.toSpawn - this.spawned;
  }
}

export function makeEnemy(rng, kind, x, y) {
  const t = ENEMY_TYPES[kind];
  return {
    kind,
    x, y,
    hp: t.hp,
    maxHp: t.hp,
    score: t.score,
    speed: t.speed * range(rng, 0.9, 1.1),
    radius: t.radius,
    color: t.color,
    t: range(rng, 0, Math.PI * 2), // phase for wobble / zigzag
    fireTimer: range(rng, 1.2, 2.4),
    vx: 0,
    vy: 0,
    flash: 0, // hit-flash timer
  };
}

export function updateEnemy(e, dt, player, rng) {
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt);
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  switch (e.kind) {
    case 'drone':
      e.y += e.speed * dt;
      e.x += Math.sin(e.t * 2.2) * 42 * dt;
      break;
    case 'weaver':
      e.y += e.speed * 0.75 * dt;
      e.x += Math.sin(e.t * 5) * 190 * dt;
      break;
    case 'kamikaze':
      // Homes in, but never faster than its top speed, and wobbles so it can be dodged.
      e.vx += (dx / dist) * 260 * dt;
      e.vy += (dy / dist) * 260 * dt;
      const sp = Math.hypot(e.vx, e.vy) || 1;
      const cap = e.speed * 1.6;
      if (sp > cap) {
        e.vx = (e.vx / sp) * cap;
        e.vy = (e.vy / sp) * cap;
      }
      e.x += e.vx * dt + Math.sin(e.t * 6) * 26 * dt;
      e.y += e.vy * dt;
      break;
    case 'tank':
      e.y += e.speed * dt;
      if (e.y > 150) e.y = 150 + Math.sin(e.t * 0.8) * 26 * dt;
      e.x += Math.sin(e.t * 0.9) * 34 * dt;
      break;
    case 'elite':
      e.y += e.speed * dt;
      if (e.y > 120) e.y = 120 + Math.sin(e.t * 1.1) * 30 * dt;
      e.x = FIELD_W / 2 + Math.sin(e.t * 0.7) * 300;
      break;
    default:
      e.y += e.speed * dt;
  }
  e.x = Math.max(e.radius, Math.min(FIELD_W - e.radius, e.x));
}

// Returns enemy bullets this enemy fires this frame (empty most frames).
export function enemyFire(e, dt, player, rng) {
  const out = [];
  if (e.kind !== 'tank' && e.kind !== 'elite' && e.kind !== 'drone') return out;
  if (e.y < 0 || e.y > FIELD_H * 0.75) return out;
  e.fireTimer -= dt;
  if (e.fireTimer > 0) return out;
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (e.kind === 'tank') {
    e.fireTimer = range(rng, 1.6, 2.2);
    for (const off of [-0.35, 0, 0.35]) {
      const a = Math.atan2(dy, dx) + off;
      out.push({ x: e.x, y: e.y + e.radius, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, radius: 5, hostile: true });
    }
  } else if (e.kind === 'elite') {
    e.fireTimer = range(rng, 1.1, 1.5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + e.t;
      out.push({ x: e.x, y: e.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, radius: 5, hostile: true });
    }
  } else {
    // Drones only shoot from wave 3, and rarely.
    e.fireTimer = range(rng, 2.4, 3.4);
    out.push({ x: e.x, y: e.y + e.radius, vx: (dx / dist) * 230, vy: (dy / dist) * 230, radius: 5, hostile: true });
  }
  return out;
}

export function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const body = e.flash > 0 ? '#ffffff' : e.color;
  ctx.fillStyle = body;
  ctx.strokeStyle = body;
  ctx.lineWidth = 2;
  if (e.kind === 'drone') {
    // Diamond scout.
    ctx.beginPath();
    ctx.moveTo(0, -e.radius);
    ctx.lineTo(e.radius * 0.8, 0);
    ctx.lineTo(0, e.radius);
    ctx.lineTo(-e.radius * 0.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#070a18';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'weaver') {
    // Arrow dart.
    ctx.rotate(Math.sin(e.t * 5) * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, e.radius);
    ctx.lineTo(-e.radius, -e.radius * 0.7);
    ctx.lineTo(0, -e.radius * 0.3);
    ctx.lineTo(e.radius, -e.radius * 0.7);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'kamikaze') {
    // Pulsing spiked mine — it blinks so the player knows it is dangerous.
    const pulse = 1 + 0.25 * Math.sin(e.t * 14);
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius : e.radius * 0.55;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'tank') {
    // Hexagon gunboat with a health bar.
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * e.radius, Math.sin(a) * e.radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#070a18';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    if (e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(-e.radius, -e.radius - 10, e.radius * 2, 4);
      ctx.fillStyle = '#7dff5e';
      ctx.fillRect(-e.radius, -e.radius - 10, (e.radius * 2 * e.hp) / e.maxHp, 4);
    }
  } else {
    // Elite: big ringed cruiser with a health bar.
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#070a18';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-e.radius, -e.radius - 12, e.radius * 2, 5);
    ctx.fillStyle = '#39d0ff';
    ctx.fillRect(-e.radius, -e.radius - 12, (e.radius * 2 * e.hp) / e.maxHp, 5);
  }
  ctx.restore();
}
