# Neon Asteroids

A neon-styled HTML5 Canvas Asteroids game where you pilot a thruster-powered ship against randomly moving asteroids.

## Features
- **Thruster-powered neon ship** starting in the center with smooth 360° aiming (`Mouse`, `←`/`→`, or `A`/`D`), forward thrust (`↑`/`W` or Right-Click), retro-braking (`↓`/`S`), inertia, thruster flames/exhaust, and screen-edge wrapping.
- **Multi-stage asteroid fragmentation**:
  - **Large** (magenta) → splits into 2 **Medium** (orange)
  - **Medium** → splits into 2 **Small** (gold)
  - **Small** → splits into 2 **Tiny** (lime)
  - **Tiny** → vaporized and removed from the game on hit
- **Random alien saucer**: Appears at random intervals, travels across the screen once while firing aimed plasma bolts at your ship, awards 500 bonus points if destroyed, and leaves permanently without returning if missed.
- **Wave progression**, score & `localStorage` high score tracking, shield lives with temporary invulnerability, particle explosions, screen shake, and synthesized Web Audio sound effects.

## How to Run
Open `index.html` directly in any modern browser.

## Controls
- **Aim / Rotate**: Mouse pointer, `←` / `→`, or `A` / `D`
- **Thrust**: `↑`, `W`, or Right-Click
- **Retro-Brake**: `↓` or `S`
- **Shoot**: Left Click or `Space` (hold to fire continuously)
- **Pause / Resume**: `P`
- **Mute / Unmute SFX**: `M`
- **Start / Play Again**: `Enter` or click the on-screen button
