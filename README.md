# Starfall Defender

A complete 2D arcade space shooter that runs offline in a desktop browser
from its own static files — no network, no libraries, no build step.

## The game

Hold the line against the starfall. Enemy ships rain down in waves: drones
that drift and weave, kamikazes that home in on you, armoured tanks that fire
three-way bursts, and from wave 4 an elite cruiser that fires radial rings.
Destroy them to score, chain kills within a few seconds to raise the combo
multiplier up to x5, and grab falling power-ups: **S** spread shot, **R**
rapid fire, **◈** shield, **+1** extra life. Every wave is bigger and faster
than the last; clearing one pays a wave bonus. Three lives — lose them all
and the game is over.

## Controls

- **WASD / arrow keys** — move the ship
- **Mouse** — aim
- **Hold click or Space** — fire
- **P** — pause, **M** — mute, **R** — restart after game over

## Screens

Title screen with the controls and your best score, live play with the score
at the top, lives in the top-left corner and the wave number top-right, and
a game-over screen showing the final score, the wave reached and the best
score. Restart is instant.

## Run it

```
node serve.ts
```

then open http://localhost:8080. Or open `game/index.html` straight from the
disk — everything is relative paths and `data:` URIs only.

## Layout

- `game/index.html` — the page, a 960×600 canvas
- `game/src/config.js` — tuning: speeds, waves, enemy roster, power-ups
- `game/src/random.js` — seeded RNG (deterministic screenshot staging)
- `game/src/input.js` — keyboard + mouse, mapped to field coordinates
- `game/src/audio.js` — synthesised WebAudio sound effects, no audio files
- `game/src/effects.js` — particles, floating score text, starfield, shake
- `game/src/enemies.js` — enemy kinds, movement, shooting, the wave director
- `game/src/projectiles.js` — player and enemy bullets
- `game/src/powerups.js` — falling power-ups
- `game/src/state.js` — the game itself: state machine, score, lives, waves
- `game/src/render.js` — all drawing, including the HUD and the screens
- `game/src/shots.js` — deterministic staged scenes for the screenshots
- `game/src/main.js` — boot and the frame loop
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes the dossier
- `serve.ts` — tiny static server for local play-testing

## Screenshots

`?shot=cover|elite|spread|gameover&seed=<n>` stages a deterministic scene
from a real played-forward game — the same seed always gives the same frame.
