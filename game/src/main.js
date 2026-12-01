// Boot and the frame loop: wire canvas + input + game, then step and draw.
// A staged screenshot (?shot=...) renders once and freezes; a real player
// gets the live loop with pause, start and instant restart.
import { FIELD_W, FIELD_H } from './config.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { Game } from './state.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const sfx = new Sfx();
const game = new Game(sfx);

// Fit the fixed field into the window, keeping its aspect ratio.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD_W, window.innerHeight / FIELD_H);
  canvas.style.width = `${Math.floor(FIELD_W * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Announce state changes for screen readers (and for headless checks).
function announce() {
  if (!statusEl) return;
  if (game.state === 'title') statusEl.textContent = 'Starfall Defender. Press Enter to start.';
  else if (game.state === 'over') statusEl.textContent = `Game over. Final score ${game.score}. Press R to play again.`;
  else statusEl.textContent = `Score ${game.score}. Wave ${game.wave}. Lives ${game.lives}.`;
}
let lastAnnounced = '';
function maybeAnnounce() {
  const key = `${game.state}|${game.score}|${game.wave}|${game.lives}`;
  if (key !== lastAnnounced) {
    lastAnnounced = key;
    announce();
  }
  document.title = `Starfall Defender — score ${game.score} — wave ${game.wave} — ${game.state}`;
}

const params = new URLSearchParams(window.location.search);
const staged = stageShot(game, params);

if (staged) {
  // Deterministic screenshot: one render of the staged frame, then stop.
  drawGame(ctx, game);
  maybeAnnounce();
} else {
  let paused = false;
  let last = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (input.wasPressed('KeyP') && (game.state === 'playing' || game.state === 'clearing')) {
      paused = !paused;
    }
    if (!paused) {
      if (game.state === 'title' && (input.wasPressed('Enter') || input.wasClicked())) {
        game.startGame();
      } else if (game.state === 'over' && game.overTimer > 0.8 && (input.wasPressed('KeyR') || input.wasClicked())) {
        game.startGame();
      } else if (game.state === 'title' || game.state === 'over') {
        game.step(dt, input); // keeps the starfield drifting behind the screens
      } else {
        game.step(dt, input);
      }
    }
    if (input.wasPressed('KeyM')) sfx.enabled = !sfx.enabled;
    drawGame(ctx, game);
    if (paused) {
      ctx.fillStyle = 'rgba(7,10,24,0.6)';
      ctx.fillRect(0, 0, FIELD_W, FIELD_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8f1ff';
      ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PAUSED — press P to resume', FIELD_W / 2, FIELD_H / 2);
    }
    maybeAnnounce();
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
