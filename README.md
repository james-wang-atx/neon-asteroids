# Neon Asteroids

A neon-styled HTML5 Canvas Asteroids game where you pilot a thruster-powered ship against randomly moving asteroids.

## Features
- **Thruster-powered neon ship** starting in the center with smooth 360° aiming (`Mouse`, `←`/`→`, or `A`/`D`), forward thrust (`↑`/`W` or Right-Click), retro-braking (`↓`/`S`), inertia, thruster flames/exhaust, and screen-edge wrapping.
- **Multi-stage asteroid fragmentation**:
  - **Large** (magenta) → splits into 2 **Medium** (orange)
  - **Medium** → splits into 2 **Small** (gold)
  - **Small** → splits into 2 **Tiny** (lime)
  - **Tiny** → vaporized and removed from the game on hit
- **11 escalating difficulty levels with starting level selection**:
  - **Levels 1–10**: Progressively more asteroids and more frequent random alien saucer appearances. Saucers cross the screen once and leave permanently if not destroyed. Clearing all asteroids and active saucers automatically advances to the next level while preserving your ship's exact position and velocity.
  - **Level 11 (Alien Armada)**: Features a fixed fleet of 12 persistent alien saucers (no asteroids) that stay in the arena until every saucer is destroyed.
  - Choose any starting level (1–11) on the launch screen.
- **Score & `localStorage` high score tracking**, shield lives with temporary invulnerability, particle explosions, screen shake, victory screen, and synthesized Web Audio sound effects.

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
