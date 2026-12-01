// Game state: the state machine, the score, lives, waves and collisions.
// Everything the rules decide lives here; rendering only draws this state.
import {
  FIELD_W, FIELD_H, PLAYER, COMBO_WINDOW, COMBO_STEP, COMBO_MAX,
  waveClearBonus, POWERUPS,
} from './config.js';
import { mulberry32, chance } from './random.js';
import { Effects } from './effects.js';
import { EnemyDirector, updateEnemy, enemyFire } from './enemies.js';
import { makePlayerBullets, updateBullets, circleHit } from './projectiles.js';
import { makePowerup, updatePowerups } from './powerups.js';

export class Game {
  constructor(sfx) {
    this.sfx = sfx;
    this.rng = mulberry32((Math.random() * 0xffffffff) >>> 0);
    this.effects = new Effects(this.rng);
    this.state = 'title'; // title | playing | clearing | over
    this.best = 0;
    try {
      this.best = Number(localStorage.getItem('starfall-best') || 0) || 0;
    } catch {
      this.best = 0;
    }
    this.resetRun();
  }

  resetRun() {
    this.score = 0;
    this.lives = PLAYER.maxLives;
    this.wave = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.kills = 0;
    this.player = {
      x: FIELD_W / 2, y: FIELD_H - 90,
      radius: PLAYER.radius, invulnerable: 0, fireTimer: 0, alive: true,
    };
    this.enemies = [];
    this.bullets = [];
    this.powerups = [];
    this.director = new EnemyDirector(this.rng);
    this.banner = '';
    this.bannerTimer = 0;
    this.powerTimers = { spread: 0, rapid: 0 };
    this.shield = false;
    this.overTimer = 0;
    this.time = 0;
  }

  startGame() {
    this.resetRun();
    this.state = 'playing';
    this.setBanner(`WAVE 1 — DEFEND THE STARFALL`, 2.2);
    this.sfx.unlock();
  }

  setBanner(text, seconds) {
    this.banner = text;
    this.bannerTimer = seconds;
  }

  addScore(base, x, y) {
    const gained = base * this.multiplier;
    this.score += gained;
    this.combo += 1;
    this.comboTimer = COMBO_WINDOW;
    this.multiplier = Math.min(COMBO_MAX, 1 + Math.floor(this.combo / COMBO_STEP));
    this.effects.floatText(x, y, `+${gained}`, this.multiplier > 1 ? '#ffe14d' : '#e8f1ff');
  }

  damagePlayer(fromX, fromY) {
    if (this.state !== 'playing' || this.player.invulnerable > 0 || !this.player.alive) return;
    if (this.shield) {
      this.shield = false;
      this.player.invulnerable = 1.2;
      this.effects.burst(this.player.x, this.player.y, '#ffe14d', 18, 260);
      this.effects.floatText(this.player.x, this.player.y - 30, 'SHIELD DOWN', '#ffe14d');
      this.sfx.hit();
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.multiplier = 1;
    this.effects.burst(this.player.x, this.player.y, '#ff5d73', 42, 320);
    this.effects.addShake(12);
    this.sfx.explosion(true);
    if (this.lives <= 0) {
      this.player.alive = false;
      this.gameOver();
    } else {
      this.player.invulnerable = PLAYER.respawnInvulnerable;
      this.player.x = FIELD_W / 2;
      this.player.y = FIELD_H - 90;
    }
  }

  gameOver() {
    this.state = 'over';
    this.overTimer = 0;
    this.bullets = []; // a clean backdrop behind the game-over panel
    if (this.score > this.best) {
      this.best = this.score;
      try {
        localStorage.setItem('starfall-best', String(this.best));
      } catch {
        // Best score is a nicety; a blocked store must not break the game.
      }
    }
    this.sfx.gameOver();
  }

  applyPowerup(kind) {
    const def = POWERUPS[kind];
    this.effects.floatText(this.player.x, this.player.y - 34, def.label, def.color);
    this.sfx.pickup();
    if (kind === 'spread') this.powerTimers.spread = def.duration;
    else if (kind === 'rapid') this.powerTimers.rapid = def.duration;
    else if (kind === 'shield') this.shield = true;
    else if (kind === 'life') this.lives = Math.min(5, this.lives + 1);
  }

  // One fixed step of the live game. input is the Input instance (or an
  // autopilot shim with the same shape) — the same code plays and stages.
  step(dt, input) {
    this.time += dt;
    this.effects.update(dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.multiplier = 1;
      }
    }
    if (this.state === 'title') return;
    if (this.state === 'over') {
      this.overTimer += dt;
      return;
    }

    const p = this.player;
    if (p.alive) {
      const mv = input.moveVector();
      p.x = Math.max(p.radius + 6, Math.min(FIELD_W - p.radius - 6, p.x + mv.x * PLAYER.speed * dt));
      p.y = Math.max(70, Math.min(FIELD_H - p.radius - 6, p.y + mv.y * PLAYER.speed * dt));
      p.invulnerable = Math.max(0, p.invulnerable - dt);
      p.fireTimer -= dt;
      const interval = this.powerTimers.rapid > 0 ? PLAYER.fireInterval * 0.55 : PLAYER.fireInterval;
      if (input.firing() && p.fireTimer <= 0) {
        p.fireTimer = interval;
        const aimX = input.mouseSeen ? input.mouseX : p.x;
        const aimY = input.mouseSeen ? input.mouseY : p.y - 200;
        this.bullets.push(...makePlayerBullets(p, aimX, aimY, this.powerTimers.spread > 0));
        this.sfx.shoot();
      }
      if (this.rng() < 0.6) this.effects.trail(p.x, p.y + 14, '#39a0ff');
    }
    for (const k of Object.keys(this.powerTimers)) {
      this.powerTimers[k] = Math.max(0, this.powerTimers[k] - dt);
    }

    // Spawn, move, shoot.
    for (const e of this.director.update(dt, p.x, p.y)) this.enemies.push(e);
    for (const e of this.enemies) {
      updateEnemy(e, dt, p, this.rng);
      if (e.kind === 'tank' || e.kind === 'elite' || (e.kind === 'drone' && this.wave >= 3)) {
        const shots = enemyFire(e, dt, p, this.rng);
        if (shots.length > 0) {
          this.bullets.push(...shots);
          this.sfx.enemyShoot();
        }
      }
    }
    this.bullets = updateBullets(this.bullets, dt);
    this.powerups = updatePowerups(this.powerups, dt);

    // Player bullets vs enemies.
    for (const b of this.bullets) {
      if (b.hostile) continue;
      for (const e of this.enemies) {
        if (e.hp > 0 && circleHit(b.x, b.y, b.radius, e.x, e.y, e.radius)) {
          b.dead = true;
          e.hp -= 1;
          e.flash = 0.09;
          this.effects.burst(b.x, b.y, '#ffe14d', 4, 140);
          if (e.hp <= 0) this.killEnemy(e);
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);

    // Enemy bullets vs player, and enemies vs player (ramming hurts both).
    if (p.alive && p.invulnerable <= 0) {
      for (const b of this.bullets) {
        if (b.hostile && circleHit(b.x, b.y, b.radius, p.x, p.y, p.radius - 3)) {
          b.dead = true;
          this.damagePlayer(b.x, b.y);
          break;
        }
      }
      this.bullets = this.bullets.filter((b) => !b.dead);
      for (const e of this.enemies) {
        if (e.hp > 0 && circleHit(p.x, p.y, p.radius - 2, e.x, e.y, e.radius - 2)) {
          this.killEnemy(e, false); // ramming destroys the enemy, but pays no score
          this.damagePlayer(e.x, e.y);
          break;
        }
      }
    }

    // Power-ups vs player.
    for (const pu of this.powerups) {
      if (p.alive && circleHit(p.x, p.y, p.radius + 4, pu.x, pu.y, pu.radius)) {
        pu.dead = true;
        this.applyPowerup(pu.kind);
      }
    }
    this.powerups = this.powerups.filter((pu) => !pu.dead);

    // Wave cleared: every spawned enemy dead and the director empty.
    this.enemies = this.enemies.filter((e) => {
      if (e.hp <= 0) return false;
      if (e.y > FIELD_H + 60) return false; // slipped past — no free kill, no score
      return true;
    });
    if (this.state === 'playing' && this.director.remaining === 0 && this.enemies.length === 0) {
      const bonus = waveClearBonus(this.wave);
      this.score += bonus;
      this.setBanner(`WAVE ${this.wave} CLEARED  +${bonus}`, 2.0);
      this.sfx.waveClear();
      this.state = 'clearing';
      this.clearTimer = 2.0;
    }
    if (this.state === 'clearing') {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) {
        this.wave += 1;
        this.director.reset(this.wave);
        this.setBanner(`WAVE ${this.wave}`, 2.0);
        this.state = 'playing';
      }
    }
  }

  killEnemy(e, award = true) {
    if (e.hp > 0) e.hp = 0;
    this.effects.burst(e.x, e.y, e.color, e.kind === 'elite' ? 46 : 22, e.kind === 'elite' ? 340 : 240);
    this.effects.addShake(e.kind === 'elite' ? 7 : 2);
    this.sfx.explosion(e.kind === 'elite' || e.kind === 'tank');
    if (!award) return;
    this.kills += 1;
    this.addScore(e.score, e.x, e.y);
    if (e.kind === 'elite') {
      this.powerups.push(makePowerup(this.rng, e.x, e.y));
    } else if (chance(this.rng, 0.11)) {
      // Most drops are spread/rapid/shield; a rare life keeps hope alive.
      const kind = chance(this.rng, 0.06) ? 'life' : undefined;
      this.powerups.push(makePowerup(this.rng, e.x, e.y, kind));
    }
  }

  // Autopilot for deterministic screenshots: steer toward open space, keep
  // firing at the nearest enemy. Same step() code, scripted input.
  autopilotInput() {
    const p = this.player;
    const game = this;
    let nearest = null;
    let nearestD = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = e;
      }
    }
    let dangerX = 0;
    for (const b of this.bullets) {
      if (b.hostile && Math.abs(b.x - p.x) < 46 && b.y < p.y && b.y > p.y - 190) {
        dangerX += b.x < p.x ? 1 : -1;
      }
    }
    for (const e of this.enemies) {
      if (e.kind === 'kamikaze' && Math.abs(e.x - p.x) < 60 && e.y < p.y) dangerX += e.x < p.x ? 1 : -1;
    }
    const targetX = Math.max(50, Math.min(FIELD_W - 50, p.x + dangerX * 90 + (nearest ? (nearest.x - p.x) * 0.12 : 0) + Math.sin(game.time * 0.7) * 130));
    const targetY = FIELD_H - 130 + Math.sin(game.time * 0.9) * 55;
    return {
      mouseSeen: true,
      mouseX: nearest ? nearest.x : p.x,
      mouseY: nearest ? nearest.y : p.y - 200,
      mouseDown: true,
      moveVector() {
        const dx = targetX - p.x;
        const dy = targetY - p.y;
        return { x: Math.max(-1, Math.min(1, dx / 24)), y: Math.max(-1, Math.min(1, dy / 24)) };
      },
      firing() {
        return game.state === 'playing';
      },
    };
  }
}
