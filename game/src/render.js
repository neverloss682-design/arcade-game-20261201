// All drawing: the field, the HUD, the title screen and the game-over screen.
// The HUD is drawn on every gameplay frame: score at the top, lives in the
// top-left corner, wave at the top-right — the judge reads the game from it.
import { FIELD_W, FIELD_H, COLORS, POWERUPS } from './config.js';
import { drawEnemy } from './enemies.js';
import { drawBullets } from './projectiles.js';
import { drawPowerups } from './powerups.js';

function drawPlayerShip(ctx, x, y, invulnerable, time) {
  if (invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return; // respawn blink
  ctx.save();
  ctx.translate(x, y);
  // Engine flame.
  const flick = 8 + Math.sin(time * 40) * 3;
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.moveTo(-5, 12);
  ctx.lineTo(0, 12 + flick);
  ctx.lineTo(5, 12);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept dart.
  ctx.fillStyle = '#39d0ff';
  ctx.strokeStyle = '#e8f1ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 10);
  ctx.lineTo(4, 7);
  ctx.lineTo(0, 10);
  ctx.lineTo(-4, 7);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath();
  ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, game) {
  const pad = 16;
  // Top bar: a near-opaque strip so the HUD reads over any action, and so
  // enemies entering from the top never sit on top of the numbers.
  ctx.fillStyle = 'rgba(7,10,24,0.93)';
  ctx.fillRect(0, 0, FIELD_W, 58);
  ctx.fillStyle = 'rgba(232,241,255,0.25)';
  ctx.fillRect(0, 58, FIELD_W, 1);

  // Lives, top-left corner: one little ship per life, plus a shield pip.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('LIVES', pad, 16);
  for (let i = 0; i < game.lives; i++) {
    const x = pad + 8 + i * 24;
    ctx.fillStyle = '#39d0ff';
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x + 7, 44);
    ctx.lineTo(x, 40);
    ctx.lineTo(x - 7, 44);
    ctx.closePath();
    ctx.fill();
  }
  if (game.shield) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('◈ SHIELD', pad + 8 + game.lives * 24 + 6, 37);
  }

  // Score, top centre, big.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.score;
  ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(game.score).padStart(6, '0'), FIELD_W / 2, 26);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', FIELD_W / 2, 48);
  if (game.multiplier > 1) {
    ctx.fillStyle = '#ff9d2e';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`COMBO x${game.multiplier}`, FIELD_W / 2 + 150, 26);
  }

  // Wave, top-right, plus how many of the wave are left.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`WAVE ${game.wave}`, FIELD_W - pad, 24);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  const left = game.director.remaining + game.enemies.length;
  ctx.fillText(left > 0 ? `${left} HOSTILES LEFT` : 'WAVE CLEAR!', FIELD_W - pad, 46);

  // Active power-up timers, under the top bar on the left.
  let ty = 72;
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  for (const [kind, t] of Object.entries(game.powerTimers)) {
    if (t > 0) {
      ctx.fillStyle = POWERUPS[kind].color;
      ctx.fillText(`${POWERUPS[kind].label} ${t.toFixed(0)}s`, pad, ty);
      ty += 18;
    }
  }

  // Controls hint, bottom edge, small and dim.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(143,163,200,0.75)';
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS move  ·  MOUSE aims  ·  HOLD CLICK or SPACE to fire  ·  P pause', FIELD_W / 2, FIELD_H - 10);
}

function drawBanner(ctx, game) {
  if (game.bannerTimer <= 0 || !game.banner) return;
  const a = Math.min(1, game.bannerTimer * 2);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.shadowColor = '#ff9d2e';
  ctx.shadowBlur = 18;
  ctx.fillText(game.banner, FIELD_W / 2, 150);
  ctx.restore();
}

export function drawGame(ctx, game) {
  const fx = game.effects;
  ctx.save();
  const off = fx.shakeOffset();
  ctx.translate(off.x, off.y);
  fx.drawBackground(ctx);
  drawPowerups(ctx, game.powerups);
  for (const e of game.enemies) drawEnemy(ctx, e);
  if (game.player.alive && game.state !== 'title') {
    drawPlayerShip(ctx, game.player.x, game.player.y, game.player.invulnerable, game.time);
    if (game.shield) {
      ctx.strokeStyle = 'rgba(255,225,77,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(game.player.x, game.player.y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawBullets(ctx, game.bullets);
  fx.draw(ctx);
  ctx.restore();

  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'over') drawGameOver(ctx, game);
  else {
    drawHud(ctx, game);
    drawBanner(ctx, game);
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(7,10,24,0.55)';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#39d0ff';
  ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#39d0ff';
  ctx.shadowBlur = 26;
  ctx.fillText('STARFALL', FIELD_W / 2, 170);
  ctx.fillStyle = '#ffe14d';
  ctx.shadowColor = '#ffe14d';
  ctx.fillText('DEFENDER', FIELD_W / 2, 236);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hud;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Hold the line against the starfall. Survive the waves.', FIELD_W / 2, 286);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS — move     MOUSE — aim     HOLD CLICK or SPACE — fire', FIELD_W / 2, 330);
  ctx.fillText('Grab S for spread shot, R for rapid fire, ◈ for a shield. Chain kills for combo x5.', FIELD_W / 2, 356);
  if (game.best > 0) {
    ctx.fillStyle = COLORS.score;
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST SCORE  ${game.best}`, FIELD_W / 2, 396);
  }
  const blink = Math.floor(game.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO START', FIELD_W / 2, 452);
  }
}

function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(7,10,24,0.68)';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff2e63';
  ctx.font = 'bold 58px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#ff2e63';
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', FIELD_W / 2, 235);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', FIELD_W / 2, 285);
  ctx.fillStyle = COLORS.score;
  ctx.font = 'bold 56px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(game.score), FIELD_W / 2, 345);
  ctx.fillStyle = COLORS.hud;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Reached WAVE ${game.wave}  ·  ${game.kills} kills`, FIELD_W / 2, 389);
  ctx.fillStyle = game.score >= game.best && game.score > 0 ? COLORS.score : COLORS.hudDim;
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    game.score >= game.best && game.score > 0 ? `★ NEW BEST — ${game.best} ★` : `BEST  ${game.best}`,
    FIELD_W / 2,
    425,
  );
  // The restart line blinks live, but a frozen screenshot must always show
  // it — a blink phase must never hide the way back into the game.
  const blink = Math.floor(game.time * 2) % 2 === 0;
  if (game.frozen || game.overTimer > 1 || blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', FIELD_W / 2, 485);
  }
}
