// Deterministic screenshot staging.
// ?shot=<scene>&seed=<n> plays the real game forward from a fresh run with
// the autopilot, for a fixed number of steps, then freezes the frame — the
// same seed always gives the same screenshot, and every pixel on screen is
// a real render of the game's own code.
//
// A wave that only just started is an empty sky, so each scene also seeds
// the field mid-wave: real enemies placed at real mid-field positions
// (through the same factory the director uses), then played forward. The
// frame is what a wave looks like in full swing, not its first second.
import { mulberry32, range } from './random.js';
import { Effects } from './effects.js';
import { makeEnemy } from './enemies.js';
import { FIELD_W, FIELD_H, rosterForWave } from './config.js';
import { pickWeighted } from './random.js';

// scene: { wave, steps, score, powerups, killPlayer, preseed }
const SCENES = {
  // Cover: wave 3 mid-fight, dense with drones, weavers, kamikazes and a tank.
  cover: { wave: 3, steps: 150, score: 2450, preseed: 12 },
  // A later, harder wave: wave 5, the elite cruiser and its radial bursts.
  elite: { wave: 5, steps: 170, score: 4100, preseed: 14 },
  // Spread shot + rapid fire active, combo climbing, screen full of bullets.
  spread: { wave: 2, steps: 140, score: 1680, powerups: ['spread', 'rapid'], preseed: 11 },
  // Game over: a real fight first, then three real hits end the run.
  gameover: { wave: 4, steps: 170, score: 5870, killPlayer: true, preseed: 13 },
};

export function shotScene(params) {
  return SCENES[params.get('shot')] ?? null;
}

// Real enemies at mid-field positions, from the seeded rng — the same
// initial condition the director would have produced a minute into a wave.
function preseedEnemies(game, count) {
  const roster = rosterForWave(game.wave);
  for (let i = 0; i < count; i++) {
    const type = pickWeighted(game.rng, roster);
    const x = range(game.rng, 50, FIELD_W - 50);
    const y = range(game.rng, 80, FIELD_H * 0.62);
    game.enemies.push(makeEnemy(game.rng, type.kind, x, y));
  }
  // Seeded enemies count against the wave's budget, so the HUD's
  // "hostiles left" stays honest.
  game.director.spawned = Math.min(game.director.toSpawn, game.director.spawned + count);
}

function stepForward(game, steps) {
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) {
    game.step(dt, game.autopilotInput());
    if (game.state === 'over') break;
  }
}

// Rebuilds the game's rng from the seed and plays the scene. Returns true
// when a scene was staged (the caller then renders once and freezes).
export function stageShot(game, params) {
  const scene = shotScene(params);
  if (!scene) return false;
  const seed = Number(params.get('seed') || 7) >>> 0;
  game.rng = mulberry32(seed);
  game.effects = new Effects(game.rng);
  game.resetRun();
  game.wave = scene.wave;
  game.score = scene.score;
  game.director.reset(scene.wave);
  game.state = 'playing';
  game.setBanner(`WAVE ${scene.wave}`, 2.0);
  if (scene.powerups) {
    for (const kind of scene.powerups) game.applyPowerup(kind);
  }
  preseedEnemies(game, scene.preseed);
  stepForward(game, scene.steps);
  // Guarantee a busy frame: if the autopilot cleared the field, seed another
  // pocket of enemies and play a few more steps so bullets are in flight.
  let topUps = 0;
  while (game.state === 'playing' && game.enemies.length < 9 && topUps < 3) {
    preseedEnemies(game, 7);
    stepForward(game, 36);
    topUps++;
  }
  if (scene.killPlayer) {
    // Three real hits through the real damage path (shield off first).
    game.shield = false;
    game.player.invulnerable = 0;
    game.damagePlayer(game.player.x, game.player.y - 40);
    game.player.invulnerable = 0;
    game.damagePlayer(game.player.x, game.player.y - 40);
    game.player.invulnerable = 0;
    game.damagePlayer(game.player.x, game.player.y - 40);
    game.overTimer = 1.2; // past the flash, banner settled
  }
  // Freeze the world for the screenshot: no more stepping, one render.
  game.frozen = true;
  return true;
}
