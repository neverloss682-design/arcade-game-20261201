// STARFALL DEFENDER — tuning constants.
// One file, one job: every number the game balances on lives here so a
// balance change never means hunting through the update code.
export const FIELD_W = 960;
export const FIELD_H = 600;

export const PLAYER = {
  radius: 14,
  speed: 340,
  fireInterval: 0.13,
  maxLives: 3,
  respawnInvulnerable: 2.0,
};

export const BULLET = {
  playerSpeed: 660,
  playerRadius: 4,
  enemySpeed: 230,
  enemyRadius: 5,
};

export const COMBO_WINDOW = 2.5;
export const COMBO_STEP = 5; // every 5 chained kills raises the multiplier
export const COMBO_MAX = 5;

// Wave director: wave n fields this many enemies, spawned this fast.
export const waveSize = (wave) => 8 + wave * 5;
export const spawnInterval = (wave) => Math.max(0.35, 0.85 - wave * 0.06);
export const waveClearBonus = (wave) => 250 * wave;

// Enemy roster. hp = hits to kill, score = base points, speed in px/s.
export const ENEMY_TYPES = {
  drone: { hp: 1, score: 50, speed: 95, radius: 15, color: '#ff5d73', firstWave: 1, weight: 10 },
  weaver: { hp: 1, score: 75, speed: 165, radius: 13, color: '#ffb02e', firstWave: 1, weight: 7 },
  kamikaze: { hp: 1, score: 100, speed: 150, radius: 13, color: '#ff2e63', firstWave: 2, weight: 5 },
  tank: { hp: 4, score: 200, speed: 55, radius: 24, color: '#b388ff', firstWave: 2, weight: 4 },
  elite: { hp: 8, score: 500, speed: 70, radius: 30, color: '#39d0ff', firstWave: 4, weight: 2 },
};

// Which types the director may pick on a given wave, with weights.
export function rosterForWave(wave) {
  return Object.entries(ENEMY_TYPES)
    .filter(([, t]) => t.firstWave <= wave)
    .map(([kind, t]) => ({ kind, ...t }));
}

export const POWERUPS = {
  spread: { label: 'SPREAD SHOT', color: '#39d0ff', duration: 12 },
  rapid: { label: 'RAPID FIRE', color: '#7dff5e', duration: 8 },
  shield: { label: 'SHIELD', color: '#ffe14d', duration: 0 }, // one hit, no timer
  life: { label: '+1 LIFE', color: '#ff5d73', duration: 0 },
};

export const COLORS = {
  bg: '#070a18',
  hud: '#e8f1ff',
  hudDim: '#8fa3c8',
  score: '#ffe14d',
  danger: '#ff2e63',
};
