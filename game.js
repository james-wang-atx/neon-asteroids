(() => {
  'use strict';

  const ASTEROID_TIERS = {
    4: { radius: 46, speedMin: 42, speedMax: 78, points: 20, color: '#ff2e93', glow: 'rgba(255, 46, 147, 0.75)', children: 2 },
    3: { radius: 30, speedMin: 68, speedMax: 112, points: 50, color: '#ff7b29', glow: 'rgba(255, 123, 41, 0.75)', children: 2 },
    2: { radius: 18, speedMin: 95, speedMax: 150, points: 100, color: '#ffd166', glow: 'rgba(255, 209, 102, 0.75)', children: 2 },
    1: { radius: 10, speedMin: 125, speedMax: 190, points: 200, color: '#7dff6b', glow: 'rgba(125, 255, 107, 0.8)', children: 0 }
  };

  const SHIP_RADIUS = 18;
  const SHIP_ROTATION_SPEED = 4.2; // rad/s for keyboard rotation
  const SHIP_THRUST = 440;         // px/s^2 forward acceleration
  const SHIP_MAX_SPEED = 380;      // px/s max ship speed
  const SHIP_DRAG = 0.99;          // passive space drag per 60fps frame
  const SHIP_BRAKE_DRAG = 0.92;    // active retro-brake drag per 60fps frame
  const FIRE_COOLDOWN = 0.16;      // seconds between shots
  const BULLET_SPEED = 640;        // px/s
  const BULLET_LIFETIME = 1.6;     // seconds
  const SAUCER_RADIUS = 22;
  const SAUCER_SPEED_MIN = 115;
  const SAUCER_SPEED_MAX = 165;
  const SAUCER_POINTS = 500;
  const SAUCER_BULLET_SPEED = 390;
  const SAUCER_BULLET_LIFETIME = 2.6;
  const INVULN_DURATION = 2.2;     // seconds after taking a hit
  const INITIAL_LIVES = 3;
  const HIGH_SCORE_KEY = 'neon_asteroids_high_score_v1';

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function wrapCoord(val, max, margin) {
    if (val < -margin) return max + margin;
    if (val > max + margin) return -margin;
    return val;
  }

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playShoot() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    playExplosion(tier) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const duration = 0.1 + tier * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const baseFreq = 90 + (4 - tier) * 55;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + duration);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playShipHit() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.32);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    }

    playThrust() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(72 + Math.random() * 18, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playSaucerHum(step) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const freq = step % 2 === 0 ? 420 : 340;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(step % 2 === 0 ? 360 : 440, now + 0.14);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playSaucerShoot() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }

  class Asteroid {
    constructor(x, y, tier, vx, vy) {
      const spec = ASTEROID_TIERS[tier];
      this.x = x;
      this.y = y;
      this.tier = tier;
      this.radius = spec.radius;
      this.color = spec.color;
      this.glow = spec.glow;
      this.points = spec.points;
      this.vx = vx;
      this.vy = vy;
      this.angle = randRange(0, Math.PI * 2);
      this.spin = randRange(-2.0, 2.0) * (1 + (4 - tier) * 0.25);
      this.vertices = this.buildPolygon();
    }

    buildPolygon() {
      const count = 8 + this.tier * 2;
      const verts = [];
      for (let i = 0; i < count; i++) {
        const theta = (i / count) * Math.PI * 2;
        const jitter = randRange(0.72, 1.18);
        verts.push({
          x: Math.cos(theta) * this.radius * jitter,
          y: Math.sin(theta) * this.radius * jitter
        });
      }
      return verts;
    }

    update(dt, width, height) {
      this.x = wrapCoord(this.x + this.vx * dt, width, this.radius + 10);
      this.y = wrapCoord(this.y + this.vy * dt, height, this.radius + 10);
      this.angle += this.spin * dt;
    }

    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);
      ctx.beginPath();
      for (let i = 0; i < this.vertices.length; i++) {
        const v = this.vertices[i];
        if (i === 0) ctx.moveTo(v.x, v.y);
        else ctx.lineTo(v.x, v.y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(10, 14, 30, 0.55)';
      ctx.fill();
      ctx.strokeStyle = this.color;
      ctx.lineWidth = this.tier === 1 ? 1.8 : 2.2;
      ctx.shadowColor = this.glow;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
    }

    fragment() {
      const spec = ASTEROID_TIERS[this.tier];
      if (spec.children === 0 || this.tier <= 1) {
        return [];
      }

      const nextTier = this.tier - 1;
      const nextSpec = ASTEROID_TIERS[nextTier];
      const fragments = [];
      const baseAngle = Math.atan2(this.vy, this.vx);

      for (let i = 0; i < spec.children; i++) {
        const spread = (i === 0 ? -1 : 1) * randRange(0.45, 1.15) + randRange(-0.2, 0.2);
        const angle = baseAngle + spread;
        const speed = randRange(nextSpec.speedMin, nextSpec.speedMax);
        const offset = nextSpec.radius * 0.7;
        fragments.push(
          new Asteroid(
            this.x + Math.cos(angle) * offset,
            this.y + Math.sin(angle) * offset,
            nextTier,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed
          )
        );
      }
      return fragments;
    }
  }

  class Bullet {
    constructor(x, y, angle, inheritVx = 0, inheritVy = 0) {
      this.x = x;
      this.y = y;
      this.vx = Math.cos(angle) * BULLET_SPEED + inheritVx * 0.35;
      this.vy = Math.sin(angle) * BULLET_SPEED + inheritVy * 0.35;
      this.radius = 3.2;
      this.life = BULLET_LIFETIME;
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.life -= dt;
    }

    isAlive(width, height) {
      return (
        this.life > 0 &&
        this.x >= -20 &&
        this.x <= width + 20 &&
        this.y >= -20 &&
        this.y <= height + 20
      );
    }

    draw(ctx) {
      ctx.save();
      ctx.strokeStyle = '#00f5ff';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0, 245, 255, 0.95)';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.x - this.vx * 0.022, this.y - this.vy * 0.022);
      ctx.lineTo(this.x, this.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(this.x, this.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  class EnemyBullet {
    constructor(x, y, angle) {
      this.x = x;
      this.y = y;
      this.vx = Math.cos(angle) * SAUCER_BULLET_SPEED;
      this.vy = Math.sin(angle) * SAUCER_BULLET_SPEED;
      this.radius = 4;
      this.life = SAUCER_BULLET_LIFETIME;
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.life -= dt;
    }

    isAlive(width, height) {
      return (
        this.life > 0 &&
        this.x >= -24 &&
        this.x <= width + 24 &&
        this.y >= -24 &&
        this.y <= height + 24
      );
    }

    draw(ctx) {
      ctx.save();
      ctx.strokeStyle = '#ff3864';
      ctx.fillStyle = '#ffe5ec';
      ctx.shadowColor = 'rgba(255, 56, 100, 0.95)';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.x - this.vx * 0.028, this.y - this.vy * 0.028);
      ctx.lineTo(this.x, this.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(this.x, this.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  class Saucer {
    constructor(width, height, wave) {
      this.radius = SAUCER_RADIUS;
      this.points = SAUCER_POINTS;
      this.direction = Math.random() < 0.5 ? 1 : -1;
      this.x = this.direction === 1 ? -this.radius - 12 : width + this.radius + 12;
      this.y = randRange(height * 0.14, height * 0.86);
      const speedBoost = 1 + Math.min((wave - 1) * 0.06, 0.4);
      this.vx = this.direction * randRange(SAUCER_SPEED_MIN, SAUCER_SPEED_MAX) * speedBoost;
      this.vy = randRange(-45, 45);
      this.courseTimer = randRange(1.2, 2.4);
      this.fireTimer = randRange(0.9, 1.5);
      this.humTimer = 0;
      this.humStep = 0;
      this.wave = wave;
    }

    update(dt, height) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Gently keep vertical travel inside the viewport without wrapping horizontally
      const pad = this.radius + 32;
      if (this.y < pad) {
        this.y = pad;
        this.vy = Math.abs(this.vy);
      } else if (this.y > height - pad) {
        this.y = height - pad;
        this.vy = -Math.abs(this.vy);
      }

      this.courseTimer -= dt;
      if (this.courseTimer <= 0) {
        this.vy = randRange(-75, 75);
        this.courseTimer = randRange(1.1, 2.3);
      }
    }

    hasExited(width) {
      const margin = this.radius + 20;
      return this.direction === 1 ? this.x > width + margin : this.x < -margin;
    }

    draw(ctx, nowSec) {
      ctx.save();
      ctx.translate(this.x, this.y);

      const glowColor = 'rgba(199, 125, 255, 0.9)';
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 16;

      // Upper glass dome
      ctx.beginPath();
      ctx.arc(0, -4, 11, Math.PI, 0, false);
      ctx.closePath();
      ctx.fillStyle = 'rgba(199, 125, 255, 0.28)';
      ctx.fill();
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Main saucer hull
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(-14, -6);
      ctx.lineTo(14, -6);
      ctx.lineTo(24, 0);
      ctx.lineTo(15, 8);
      ctx.lineTo(-15, 8);
      ctx.closePath();
      ctx.fillStyle = 'rgba(26, 12, 46, 0.85)';
      ctx.fill();
      ctx.strokeStyle = '#ff3864';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Center rim line
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(22, 0);
      ctx.strokeStyle = 'rgba(199, 125, 255, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Pulsing rim lights
      const lightOffsets = [-12, 0, 12];
      for (let i = 0; i < lightOffsets.length; i++) {
        const pulse = 0.55 + 0.45 * Math.sin(nowSec * 10 + i * 2.1);
        ctx.fillStyle = `rgba(255, 230, 109, ${pulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(lightOffsets[i], 3, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  class Particle {
    constructor(x, y, color, opts = null) {
      const angle = opts && opts.angle !== undefined ? opts.angle : randRange(0, Math.PI * 2);
      const speed = opts && opts.speed !== undefined ? opts.speed : randRange(45, 230);
      this.x = x;
      this.y = y;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.color = color;
      this.life = opts && opts.life !== undefined ? opts.life : randRange(0.25, 0.65);
      this.maxLife = this.life;
      this.size = opts && opts.size !== undefined ? opts.size : randRange(1.5, 3.6);
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= 0.97;
      this.vy *= 0.97;
      this.life -= dt;
    }

    draw(ctx) {
      const alpha = Math.max(0, this.life / this.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  class NeonAsteroidsGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d');

      this.scoreEl = document.getElementById('scoreValue');
      this.highScoreEl = document.getElementById('highScoreValue');
      this.waveEl = document.getElementById('waveValue');
      this.livesEl = document.getElementById('livesValue');
      this.waveBannerEl = document.getElementById('waveBanner');

      this.startOverlay = document.getElementById('startOverlay');
      this.pauseOverlay = document.getElementById('pauseOverlay');
      this.gameOverOverlay = document.getElementById('gameOverOverlay');
      this.finalScoreEl = document.getElementById('finalScore');
      this.finalWaveEl = document.getElementById('finalWave');
      this.finalHighScoreEl = document.getElementById('finalHighScore');

      this.muteBtn = document.getElementById('muteBtn');
      this.pauseBtn = document.getElementById('pauseBtn');

      this.sfx = new SoundFX();
      this.stars = [];
      this.asteroids = [];
      this.bullets = [];
      this.enemyBullets = [];
      this.saucer = null;
      this.saucerSpawnTimer = 0;
      this.particles = [];

      this.state = 'start'; // start | playing | paused | gameover
      this.score = 0;
      this.highScore = this.loadHighScore();
      this.wave = 1;
      this.lives = INITIAL_LIVES;

      this.shipX = window.innerWidth / 2;
      this.shipY = window.innerHeight / 2;
      this.shipVx = 0;
      this.shipVy = 0;
      this.shipAngle = -Math.PI / 2;
      this.thrusting = false;
      this.thrustSoundTimer = 0;
      this.invulnTimer = 0;
      this.fireCooldown = 0;
      this.muzzleFlash = 0;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
      this.waveBannerTimer = 0;
      this.nextWaveDelay = 0;

      this.keys = new Set();
      this.pointer = { x: 0, y: 0, active: false, down: false, rightDown: false };

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.lastTime = performance.now();

      this.resize();
      this.buildStars();
      this.spawnAmbientAsteroids();
      this.bindEvents();
      this.updateHUD();

      requestAnimationFrame((t) => this.loop(t));
    }

    loadHighScore() {
      try {
        return Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
      } catch {
        return 0;
      }
    }

    saveHighScore() {
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // Ignore storage errors in restricted environments
      }
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.centerX = this.width / 2;
      this.centerY = this.height / 2;
      if (this.state === 'start') {
        this.shipX = this.centerX;
        this.shipY = this.centerY;
      } else {
        this.shipX = Math.max(0, Math.min(this.width, this.shipX));
        this.shipY = Math.max(0, Math.min(this.height, this.shipY));
      }
    }

    buildStars() {
      this.stars = [];
      const count = 95;
      for (let i = 0; i < count; i++) {
        this.stars.push({
          x: Math.random(),
          y: Math.random(),
          size: randRange(0.7, 2.0),
          alpha: randRange(0.2, 0.75),
          twinkleSpeed: randRange(1, 3.5),
          phase: randRange(0, Math.PI * 2)
        });
      }
    }

    spawnAmbientAsteroids() {
      this.asteroids = [];
      for (let i = 0; i < 6; i++) {
        const tier = i % 2 === 0 ? 4 : 3;
        this.asteroids.push(this.createEdgeAsteroid(tier));
      }
    }

    bindEvents() {
      window.addEventListener('resize', () => this.resize());

      window.addEventListener('keydown', (e) => {
        if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
          e.preventDefault();
        }
        this.keys.add(e.code);

        if (e.code === 'KeyP' && (this.state === 'playing' || this.state === 'paused')) {
          this.togglePause();
        } else if (e.code === 'KeyM') {
          this.toggleMute();
        } else if (e.code === 'Enter' && (this.state === 'start' || this.state === 'gameover')) {
          this.startGame();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.pointer.down = false;
        this.pointer.rightDown = false;
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      this.canvas.addEventListener('pointermove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
        this.pointer.active = true;
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
        this.pointer.active = true;
        if (e.button === 0) {
          this.pointer.down = true;
          if (this.state === 'playing') {
            this.tryFire();
          }
        } else if (e.button === 2) {
          this.pointer.rightDown = true;
        }
      });

      window.addEventListener('pointerup', (e) => {
        if (e.button === 0) this.pointer.down = false;
        if (e.button === 2) this.pointer.rightDown = false;
      });

      document.getElementById('startBtn').addEventListener('click', () => this.startGame());
      document.getElementById('restartBtn').addEventListener('click', () => this.startGame());
      document.getElementById('resumeBtn').addEventListener('click', () => this.togglePause());
      document.getElementById('restartFromPauseBtn').addEventListener('click', () => this.startGame());
      this.pauseBtn.addEventListener('click', () => {
        if (this.state === 'playing' || this.state === 'paused') {
          this.togglePause();
        }
      });
      this.muteBtn.addEventListener('click', () => this.toggleMute());
    }

    startGame() {
      this.sfx.ensureContext();
      this.state = 'playing';
      this.score = 0;
      this.wave = 1;
      this.lives = INITIAL_LIVES;
      this.shipX = this.centerX;
      this.shipY = this.centerY;
      this.shipVx = 0;
      this.shipVy = 0;
      this.shipAngle = -Math.PI / 2;
      this.thrusting = false;
      this.thrustSoundTimer = 0;
      this.invulnTimer = 1.2;
      this.fireCooldown = 0;
      this.muzzleFlash = 0;
      this.shakeTimer = 0;
      this.nextWaveDelay = 0;
      this.asteroids = [];
      this.bullets = [];
      this.enemyBullets = [];
      this.saucer = null;
      this.saucerSpawnTimer = randRange(8, 15);
      this.particles = [];

      this.startOverlay.classList.add('hidden');
      this.pauseOverlay.classList.add('hidden');
      this.gameOverOverlay.classList.add('hidden');
      this.pauseBtn.textContent = 'PAUSE';

      this.spawnWave(this.wave);
      this.updateHUD();
    }

    togglePause() {
      if (this.state === 'playing') {
        this.state = 'paused';
        this.pauseOverlay.classList.remove('hidden');
        this.pauseBtn.textContent = 'RESUME';
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this.pauseOverlay.classList.add('hidden');
        this.pauseBtn.textContent = 'PAUSE';
        this.lastTime = performance.now();
      }
    }

    toggleMute() {
      this.sfx.muted = !this.sfx.muted;
      this.muteBtn.textContent = this.sfx.muted ? 'SFX: OFF' : 'SFX: ON';
    }

    createEdgeAsteroid(tier) {
      const spec = ASTEROID_TIERS[tier];
      const margin = spec.radius + 8;
      const side = Math.floor(Math.random() * 4);
      let x = 0;
      let y = 0;

      if (side === 0) {
        x = randRange(0, this.width);
        y = -margin;
      } else if (side === 1) {
        x = this.width + margin;
        y = randRange(0, this.height);
      } else if (side === 2) {
        x = randRange(0, this.width);
        y = this.height + margin;
      } else {
        x = -margin;
        y = randRange(0, this.height);
      }

      // Aim generally across the arena with plenty of randomness
      const targetX = randRange(this.width * 0.15, this.width * 0.85);
      const targetY = randRange(this.height * 0.15, this.height * 0.85);
      const baseAngle = Math.atan2(targetY - y, targetX - x);
      const angle = baseAngle + randRange(-0.55, 0.55);
      const waveSpeedBoost = 1 + Math.min((this.wave - 1) * 0.07, 0.55);
      const speed = randRange(spec.speedMin, spec.speedMax) * waveSpeedBoost;

      return new Asteroid(x, y, tier, Math.cos(angle) * speed, Math.sin(angle) * speed);
    }

    spawnWave(waveNum) {
      const largeCount = Math.min(3 + waveNum, 10);
      const mediumCount = Math.min(Math.floor(waveNum / 2), 4);

      for (let i = 0; i < largeCount; i++) {
        this.asteroids.push(this.createEdgeAsteroid(4));
      }
      for (let i = 0; i < mediumCount; i++) {
        this.asteroids.push(this.createEdgeAsteroid(3));
      }

      this.waveBannerEl.textContent = `WAVE ${waveNum}`;
      this.waveBannerEl.classList.remove('hidden');
      this.waveBannerTimer = 1.6;
      if (!this.saucer) {
        const minDelay = Math.max(6, 12 - waveNum);
        const maxDelay = Math.max(11, 20 - waveNum);
        this.saucerSpawnTimer = randRange(minDelay, maxDelay);
      }
    }

    spawnSaucer() {
      this.saucer = new Saucer(this.width, this.height, this.wave);
    }

    tryFire() {
      if (this.fireCooldown > 0) return;
      const tipX = this.shipX + Math.cos(this.shipAngle) * (SHIP_RADIUS + 6);
      const tipY = this.shipY + Math.sin(this.shipAngle) * (SHIP_RADIUS + 6);
      this.bullets.push(new Bullet(tipX, tipY, this.shipAngle, this.shipVx, this.shipVy));
      this.fireCooldown = FIRE_COOLDOWN;
      this.muzzleFlash = 0.07;
      this.sfx.playShoot();
    }

    spawnExplosion(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push(new Particle(x, y, color));
      }
    }

    triggerShake(duration, intensity) {
      this.shakeTimer = Math.max(this.shakeTimer, duration);
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    updateHUD() {
      this.scoreEl.textContent = String(this.score);
      this.highScoreEl.textContent = String(this.highScore);
      this.waveEl.textContent = String(this.wave);
      this.livesEl.textContent = '▲'.repeat(Math.max(0, this.lives));
    }

    damageShip() {
      this.spawnExplosion(this.shipX, this.shipY, '#00f5ff', 28);
      this.lives -= 1;
      this.invulnTimer = INVULN_DURATION;
      this.shipX = this.centerX;
      this.shipY = this.centerY;
      this.shipVx = 0;
      this.shipVy = 0;
      this.thrusting = false;
      this.triggerShake(0.32, 10);
      this.sfx.playShipHit();
      this.updateHUD();

      if (this.lives <= 0) {
        this.state = 'gameover';
        this.finalScoreEl.textContent = String(this.score);
        this.finalWaveEl.textContent = String(this.wave);
        this.finalHighScoreEl.textContent = String(this.highScore);
        this.gameOverOverlay.classList.remove('hidden');
      }
    }

    handleShipHit(asteroidIndex) {
      const asteroid = this.asteroids[asteroidIndex];
      this.spawnExplosion(asteroid.x, asteroid.y, asteroid.color, 18);
      this.asteroids.splice(asteroidIndex, 1);
      this.damageShip();
    }

    update(dt) {
      if (this.waveBannerTimer > 0) {
        this.waveBannerTimer -= dt;
        if (this.waveBannerTimer <= 0) {
          this.waveBannerEl.classList.add('hidden');
        }
      }

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      if (this.state !== 'playing') {
        // Gentle background drift on start/gameover screens
        if (this.state === 'start' || this.state === 'gameover') {
          for (const a of this.asteroids) {
            a.update(dt * 0.65, this.width, this.height);
          }
          for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update(dt);
            if (this.particles[i].life <= 0) this.particles.splice(i, 1);
          }
        }
        return;
      }

      // Ship aiming: keyboard rotation overrides pointer while keys are held
      const rotatingLeft = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
      const rotatingRight = this.keys.has('ArrowRight') || this.keys.has('KeyD');
      if (rotatingLeft || rotatingRight) {
        this.pointer.active = false;
        if (rotatingLeft) this.shipAngle -= SHIP_ROTATION_SPEED * dt;
        if (rotatingRight) this.shipAngle += SHIP_ROTATION_SPEED * dt;
      } else if (this.pointer.active) {
        this.shipAngle = Math.atan2(this.pointer.y - this.shipY, this.pointer.x - this.shipX);
      }

      // Ship thrust, braking, inertia & screen wrap
      this.thrusting = this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.pointer.rightDown;
      const braking = this.keys.has('ArrowDown') || this.keys.has('KeyS');

      if (this.thrusting) {
        this.shipVx += Math.cos(this.shipAngle) * SHIP_THRUST * dt;
        this.shipVy += Math.sin(this.shipAngle) * SHIP_THRUST * dt;

        const speed = Math.hypot(this.shipVx, this.shipVy);
        if (speed > SHIP_MAX_SPEED) {
          const scale = SHIP_MAX_SPEED / speed;
          this.shipVx *= scale;
          this.shipVy *= scale;
        }

        // Emit neon thruster exhaust particles
        const rearX = this.shipX - Math.cos(this.shipAngle) * (SHIP_RADIUS * 0.7);
        const rearY = this.shipY - Math.sin(this.shipAngle) * (SHIP_RADIUS * 0.7);
        const exhaustAngle = this.shipAngle + Math.PI + randRange(-0.35, 0.35);
        const exhaustColor = Math.random() < 0.55 ? '#ffaa00' : '#00f5ff';
        this.particles.push(new Particle(rearX, rearY, exhaustColor, {
          angle: exhaustAngle,
          speed: randRange(90, 210),
          life: randRange(0.14, 0.28),
          size: randRange(1.5, 3.0)
        }));

        this.thrustSoundTimer -= dt;
        if (this.thrustSoundTimer <= 0) {
          this.sfx.playThrust();
          this.thrustSoundTimer = 0.065;
        }
      } else {
        this.thrustSoundTimer = 0;
      }

      const dragFactor = Math.pow(braking ? SHIP_BRAKE_DRAG : SHIP_DRAG, dt * 60);
      this.shipVx *= dragFactor;
      this.shipVy *= dragFactor;
      if (Math.hypot(this.shipVx, this.shipVy) < 1.5 && !this.thrusting) {
        this.shipVx = 0;
        this.shipVy = 0;
      }

      this.shipX = wrapCoord(this.shipX + this.shipVx * dt, this.width, SHIP_RADIUS);
      this.shipY = wrapCoord(this.shipY + this.shipVy * dt, this.height, SHIP_RADIUS);

      if (this.fireCooldown > 0) this.fireCooldown -= dt;
      if (this.muzzleFlash > 0) this.muzzleFlash -= dt;
      if (this.invulnTimer > 0) this.invulnTimer -= dt;

      if (this.keys.has('Space') || this.pointer.down) {
        this.tryFire();
      }

      // Update bullets
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.update(dt);
        if (!b.isAlive(this.width, this.height)) {
          this.bullets.splice(i, 1);
        }
      }

      // Update asteroids
      for (const a of this.asteroids) {
        a.update(dt, this.width, this.height);
      }

      // Spawn and update random alien saucer (crosses once and does not return if missed)
      if (!this.saucer && Number.isFinite(this.saucerSpawnTimer)) {
        this.saucerSpawnTimer -= dt;
        if (this.saucerSpawnTimer <= 0 && this.asteroids.length > 0) {
          this.spawnSaucer();
          this.saucerSpawnTimer = Infinity;
        }
      }

      if (this.saucer) {
        this.saucer.update(dt, this.height);

        this.saucer.humTimer -= dt;
        if (this.saucer.humTimer <= 0) {
          this.sfx.playSaucerHum(this.saucer.humStep++);
          this.saucer.humTimer = 0.24;
        }

        // Aim and fire at the player's ship while inside the screen
        this.saucer.fireTimer -= dt;
        if (
          this.saucer.fireTimer <= 0 &&
          this.saucer.x >= 0 &&
          this.saucer.x <= this.width
        ) {
          const aimAngle = Math.atan2(this.shipY - this.saucer.y, this.shipX - this.saucer.x);
          const maxSpread = Math.max(0.06, 0.22 - (this.wave - 1) * 0.02);
          const shotAngle = aimAngle + randRange(-maxSpread, maxSpread);
          this.enemyBullets.push(new EnemyBullet(this.saucer.x, this.saucer.y, shotAngle));
          this.sfx.playSaucerShoot();
          this.saucer.fireTimer = Math.max(0.85, randRange(1.3, 2.0) - (this.wave - 1) * 0.08);
        }

        if (this.saucer.hasExited(this.width)) {
          this.saucer = null;
        }
      }

      // Update enemy saucer bullets
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const eb = this.enemyBullets[i];
        eb.update(dt);
        if (!eb.isAlive(this.width, this.height)) {
          this.enemyBullets.splice(i, 1);
        }
      }

      // Player bullet vs Saucer collisions
      if (this.saucer) {
        for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
          const b = this.bullets[bi];
          const dx = b.x - this.saucer.x;
          const dy = b.y - this.saucer.y;
          const hitDist = this.saucer.radius + b.radius;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            this.bullets.splice(bi, 1);
            this.score += this.saucer.points;
            if (this.score > this.highScore) {
              this.highScore = this.score;
              this.saveHighScore();
            }
            this.spawnExplosion(this.saucer.x, this.saucer.y, '#c77dff', 24);
            this.spawnExplosion(this.saucer.x, this.saucer.y, '#ff3864', 14);
            this.triggerShake(0.24, 8);
            this.sfx.playExplosion(4);
            this.saucer = null;
            this.updateHUD();
            break;
          }
        }
      }

      // Bullet vs Asteroid collisions
      const newlySpawned = [];
      for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
        const b = this.bullets[bi];
        let hit = false;

        for (let ai = this.asteroids.length - 1; ai >= 0; ai--) {
          const a = this.asteroids[ai];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const hitDist = a.radius + b.radius;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            hit = true;
            this.asteroids.splice(ai, 1);

            // Fragment into smaller asteroids, or remove completely if smallest tier
            const children = a.fragment();
            for (const child of children) {
              newlySpawned.push(child);
            }

            this.score += a.points;
            if (this.score > this.highScore) {
              this.highScore = this.score;
              this.saveHighScore();
            }

            this.spawnExplosion(a.x, a.y, a.color, 10 + a.tier * 4);
            this.triggerShake(0.08 + a.tier * 0.02, 2 + a.tier);
            this.sfx.playExplosion(a.tier);
            this.updateHUD();
            break;
          }
        }

        if (hit) {
          this.bullets.splice(bi, 1);
        }
      }

      if (newlySpawned.length > 0) {
        this.asteroids.push(...newlySpawned);
      }

      // Asteroid, Saucer, and Enemy Bullet vs Ship collisions
      if (this.invulnTimer <= 0) {
        let shipDamaged = false;

        for (let ai = this.asteroids.length - 1; ai >= 0; ai--) {
          const a = this.asteroids[ai];
          const dx = a.x - this.shipX;
          const dy = a.y - this.shipY;
          const minDist = a.radius + SHIP_RADIUS * 0.85;
          if (dx * dx + dy * dy <= minDist * minDist) {
            this.handleShipHit(ai);
            shipDamaged = true;
            break;
          }
        }

        if (!shipDamaged && this.saucer) {
          const dx = this.saucer.x - this.shipX;
          const dy = this.saucer.y - this.shipY;
          const minDist = this.saucer.radius + SHIP_RADIUS * 0.85;
          if (dx * dx + dy * dy <= minDist * minDist) {
            this.spawnExplosion(this.saucer.x, this.saucer.y, '#c77dff', 22);
            this.saucer = null;
            this.damageShip();
            shipDamaged = true;
          }
        }

        if (!shipDamaged) {
          for (let ei = this.enemyBullets.length - 1; ei >= 0; ei--) {
            const eb = this.enemyBullets[ei];
            const dx = eb.x - this.shipX;
            const dy = eb.y - this.shipY;
            const minDist = eb.radius + SHIP_RADIUS * 0.85;
            if (dx * dx + dy * dy <= minDist * minDist) {
              this.enemyBullets.splice(ei, 1);
              this.damageShip();
              break;
            }
          }
        }
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.update(dt);
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }

      // Advance wave when all asteroids & fragments are cleared
      if (this.asteroids.length === 0) {
        if (this.nextWaveDelay <= 0) {
          this.nextWaveDelay = 1.1;
        } else {
          this.nextWaveDelay -= dt;
          if (this.nextWaveDelay <= 0) {
            this.wave += 1;
            this.spawnWave(this.wave);
            this.updateHUD();
          }
        }
      }
    }

    drawStars(nowSec) {
      const ctx = this.ctx;
      for (const s of this.stars) {
        const twinkle = 0.65 + 0.35 * Math.sin(nowSec * s.twinkleSpeed + s.phase);
        ctx.fillStyle = `rgba(210, 235, 255, ${(s.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * this.width, s.y * this.height, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawShip(nowSec) {
      const ctx = this.ctx;
      const isInvuln = this.invulnTimer > 0;
      if (isInvuln) {
        const pulse = 0.45 + 0.35 * Math.sin(nowSec * 18);
        ctx.save();
        ctx.strokeStyle = `rgba(0, 245, 255, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(0, 245, 255, 0.8)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(this.shipX, this.shipY, SHIP_RADIUS + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      if (isInvuln && Math.floor(nowSec * 14) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }
      ctx.translate(this.shipX, this.shipY);
      ctx.rotate(this.shipAngle);

      // Thruster flame
      if (this.thrusting && this.state === 'playing') {
        const flameLen = SHIP_RADIUS * (0.95 + 0.45 * Math.sin(nowSec * 55));
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-SHIP_RADIUS * 0.52, -SHIP_RADIUS * 0.34);
        ctx.lineTo(-SHIP_RADIUS * 0.52 - flameLen, 0);
        ctx.lineTo(-SHIP_RADIUS * 0.52, SHIP_RADIUS * 0.34);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 170, 0, 0.85)';
        ctx.shadowColor = 'rgba(255, 120, 0, 0.95)';
        ctx.shadowBlur = 16;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-SHIP_RADIUS * 0.52, -SHIP_RADIUS * 0.16);
        ctx.lineTo(-SHIP_RADIUS * 0.52 - flameLen * 0.58, 0);
        ctx.lineTo(-SHIP_RADIUS * 0.52, SHIP_RADIUS * 0.16);
        ctx.closePath();
        ctx.fillStyle = '#eafcff';
        ctx.fill();
        ctx.restore();
      }

      // Ship hull
      ctx.beginPath();
      ctx.moveTo(SHIP_RADIUS + 4, 0);
      ctx.lineTo(-SHIP_RADIUS * 0.85, -SHIP_RADIUS * 0.72);
      ctx.lineTo(-SHIP_RADIUS * 0.45, 0);
      ctx.lineTo(-SHIP_RADIUS * 0.85, SHIP_RADIUS * 0.72);
      ctx.closePath();

      ctx.fillStyle = 'rgba(0, 245, 255, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = 'rgba(0, 245, 255, 0.9)';
      ctx.shadowBlur = 14;
      ctx.stroke();

      // Cockpit core
      ctx.beginPath();
      ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Muzzle flash
      if (this.muzzleFlash > 0) {
        ctx.beginPath();
        ctx.arc(SHIP_RADIUS + 7, 0, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 245, 255, 0.9)';
        ctx.fill();
      }

      ctx.restore();
    }

    draw(nowSec) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      ctx.save();
      if (this.shakeTimer > 0) {
        const mag = this.shakeIntensity * (this.shakeTimer / 0.35);
        ctx.translate(randRange(-mag, mag), randRange(-mag, mag));
      }

      this.drawStars(nowSec);

      for (const a of this.asteroids) {
        a.draw(ctx);
      }

      if (this.saucer) {
        this.saucer.draw(ctx, nowSec);
      }

      for (const b of this.bullets) {
        b.draw(ctx);
      }

      for (const eb of this.enemyBullets) {
        eb.draw(ctx);
      }

      for (const p of this.particles) {
        p.draw(ctx);
      }

      if (this.state !== 'gameover') {
        this.drawShip(nowSec);
      }

      ctx.restore();
    }

    loop(now) {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.update(dt);
      this.draw(now / 1000);
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.neonAsteroids = new NeonAsteroidsGame();
  });
})();
