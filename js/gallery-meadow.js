/**
 * gallery-meadow.js
 * Original Canvas-based Animated ASCII Starlit Meadow & Fireflies Background
 * for Section 3 (Pictures / Masonry Gallery).
 *
 * Visual style matches the site's pure-black CRT-glow vector-to-ASCII aesthetic:
 * - Midnight sky with a luminous crescent moon, twinkling stars, soft drifting mist,
 *   and occasional delicate shooting stars
 * - Layered rolling meadow terrain with traveling sinusoidal wind waves sweeping
 *   through slender grass blades and swaying white-and-gold wildflowers
 * - Warm golden fireflies drifting gently up out of the meadow
 * - Rasterized onto a 1-pixel-per-cell monospace grid (` .:-=+*cxoaX#%&@`) with
 *   a soft blurred CRT bloom underneath on a pure black backdrop
 * - Auto-pauses when Section 3 is off-screen or the browser tab is hidden,
 *   and renders a peaceful static frame under prefers-reduced-motion.
 */

(function initGalleryMeadowNamespace(global) {
  'use strict';

  const RAMP = ' .:-=+*cxoaX#%&@';
  const FPS = 30;

  function createRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  /**
   * Computes a smooth multi-frequency wind gust wave in [-1, 1] at normalized (nx, depth).
   */
  function sampleWind(nx, depth, time) {
    const wave1 = Math.sin(nx * 5.2 - time * 1.45 + depth * 3.1);
    const wave2 = Math.sin(nx * 2.7 - time * 0.72 - depth * 1.9);
    const wave3 = Math.cos(nx * 8.4 - time * 2.1 + depth * 4.4);
    return 0.56 * wave1 + 0.30 * wave2 + 0.14 * wave3;
  }

  /**
   * Builds all static scene elements (stars, mist clouds, grass blades, wildflowers, fireflies).
   */
  function buildMeadowScene(width, height, deviceTier) {
    const rng = createRng(202604);
    const horizonY = height * 0.48;

    // 1. Twinkling night sky stars
    const starCount = deviceTier === 'mobile' ? 42 : deviceTier === 'tablet' ? 68 : 96;
    const stars = [];
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: rng() * width,
        y: rng() * (horizonY * 0.88),
        r: lerp(0.9, 2.3, Math.pow(rng(), 2.2)),
        phase: rng() * Math.PI * 2,
        speed: lerp(0.6, 2.1, rng()),
        warm: rng() < 0.35
      });
    }

    // 2. Soft drifting twilight cloud wisps across upper sky
    const mistCount = deviceTier === 'mobile' ? 5 : 8;
    const mists = [];
    for (let i = 0; i < mistCount; i++) {
      mists.push({
        x: rng() * width,
        y: lerp(height * 0.08, horizonY * 0.78, rng()),
        rx: lerp(width * 0.14, width * 0.28, rng()),
        ry: lerp(height * 0.035, height * 0.075, rng()),
        speed: lerp(4.5, 11.5, rng()),
        alpha: lerp(0.10, 0.22, rng())
      });
    }

    // 3. Layered grass blades (back-to-front depth in [0.05..1.0])
    const bladeCount = deviceTier === 'mobile' ? 140 : deviceTier === 'tablet' ? 230 : 340;
    const blades = [];
    for (let i = 0; i < bladeCount; i++) {
      const depth = Math.pow(rng(), 0.75); // More near/mid blades for lushness
      const baseY = lerp(horizonY + height * 0.02, height + 24, depth);
      const bladeH = lerp(height * 0.035, height * 0.23, depth) * lerp(0.75, 1.25, rng());
      blades.push({
        nx: rng(),
        x: rng() * width,
        y: baseY,
        depth,
        h: bladeH,
        w: lerp(1.6, 5.2, depth),
        lean: (rng() - 0.5) * 0.32,
        phase: rng() * Math.PI * 2,
        tone: rng()
      });
    }
    blades.sort((a, b) => a.depth - b.depth);

    // 4. Swaying night-meadow wildflowers (daisies & champagne-gold blossoms)
    const flowerCount = deviceTier === 'mobile' ? 42 : deviceTier === 'tablet' ? 68 : 95;
    const flowers = [];
    for (let i = 0; i < flowerCount; i++) {
      const depth = Math.pow(rng(), 0.88);
      const baseY = lerp(horizonY + height * 0.03, height + 10, depth);
      const stalkH = lerp(height * 0.025, height * 0.20, depth) * lerp(0.8, 1.2, rng());
      const headR = lerp(2.2, 13.5, depth) * lerp(0.82, 1.18, rng());
      flowers.push({
        nx: rng(),
        x: rng() * width,
        y: baseY,
        depth,
        stalkH,
        headR,
        petals: 7 + Math.floor(rng() * 5),
        rot: rng() * Math.PI * 2,
        tiltY: lerp(0.55, 0.85, rng()),
        phase: rng() * Math.PI * 2,
        isGolden: rng() < 0.26
      });
    }
    flowers.sort((a, b) => a.depth - b.depth);

    // 5. Floating meadow fireflies
    const fireflyCount = deviceTier === 'mobile' ? 16 : deviceTier === 'tablet' ? 26 : 36;
    const fireflies = [];
    for (let i = 0; i < fireflyCount; i++) {
      fireflies.push({
        x: rng() * width,
        baseY: lerp(horizonY * 0.82, height * 0.94, rng()),
        vx: (rng() - 0.5) * 14,
        ampY: lerp(12, 38, rng()),
        r: lerp(2.6, 5.8, rng()),
        phase: rng() * Math.PI * 2,
        pulseSpeed: lerp(1.1, 2.5, rng()),
        driftSpeed: lerp(0.45, 1.05, rng()),
        warmGold: rng() < 0.55
      });
    }

    return {
      horizonY,
      stars,
      mists,
      blades,
      flowers,
      fireflies
    };
  }

  /**
   * Main Canvas Engine Class for Section 3 Starlit Meadow Background
   */
  class StarlitAsciiMeadow {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.off = document.createElement('canvas');
      this.octx = this.off.getContext('2d', { willReadFrequently: true });

      this.reducedMotion = Boolean(options.reducedMotion);
      this.paused = false;
      this.presence = 0;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = 1;
      this.deviceTier = 'desktop';

      this.cols = 0;
      this.rows = 0;
      this.cellW = 6;
      this.cellH = 10;
      this.fontSize = 10;
      this.fontString = 'bold 10px Menlo, Consolas, "DejaVu Sans Mono", monospace';
      this.styleCache = new Map();

      this.scene = null;

      // Occasional shooting star state
      this.shootingStar = null;
      this.nextMeteorIn = 2.4;

      this.rafId = null;
      this.lastFrameTime = 0;
      this.lastDrawTime = 0;
      this.elapsedTime = 0;
      this.resizeTimer = null;

      this.handleResize = this.handleResize.bind(this);
      this.tick = this.tick.bind(this);

      this.init();
    }

    init() {
      this.resizeCanvas();
      this.scene = buildMeadowScene(this.width, this.height, this.deviceTier);
      window.addEventListener('resize', this.handleResize, { passive: true });
      window.addEventListener('orientationchange', this.handleResize, { passive: true });

      if (this.reducedMotion) {
        this.render(2.5);
      } else if (this.presence > 0.01) {
        this.start();
      }
    }

    getDeviceTier(w, h) {
      if (w <= 680 || h <= 500) return 'mobile';
      if (w <= 1024) return 'tablet';
      return 'desktop';
    }

    style(r, g, b) {
      const key = (r << 16) | (g << 8) | b;
      let s = this.styleCache.get(key);
      if (!s) {
        s = `rgb(${r},${g},${b})`;
        this.styleCache.set(key, s);
      }
      return s;
    }

    resizeCanvas() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(1, Math.round(rect.width || document.documentElement.clientWidth || window.innerWidth));
      this.height = Math.max(1, Math.round(rect.height || window.innerHeight));
      this.deviceTier = this.getDeviceTier(this.width, this.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, this.deviceTier === 'mobile' ? 1.5 : 2);

      // Exact site-consistent ASCII grid sizing matching bouquet.js & ascii-background.js
      this.fontSize = clamp(Math.floor(Math.min(this.width / 100, this.height / 85)), 5, 11);
      this.fontString = `bold ${this.fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
      this.ctx.font = this.fontString;
      this.cellW = this.ctx.measureText('M').width || this.fontSize * 0.6;
      this.cellH = this.fontSize;

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);

      this.cols = Math.max(1, Math.ceil(this.width / this.cellW));
      this.rows = Math.max(1, Math.ceil(this.height / this.cellH));
      this.off.width = this.cols;
      this.off.height = this.rows;
    }

    handleResize() {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => {
        const rect = this.canvas.getBoundingClientRect();
        const nextW = Math.max(1, Math.round(rect.width || document.documentElement.clientWidth || window.innerWidth));
        const nextH = Math.max(1, Math.round(rect.height || window.innerHeight));
        if (nextW === this.width && Math.abs(nextH - this.height) < 110) return;

        this.resizeCanvas();
        this.scene = buildMeadowScene(this.width, this.height, this.deviceTier);
        this.render(this.elapsedTime);
      }, 150);
    }

    setPresence(nextPresence) {
      const clamped = clamp(nextPresence, 0, 1);
      const wasVisible = this.presence > 0.01;
      const isVisible = clamped > 0.01;
      this.presence = clamped;

      if (this.reducedMotion) {
        this.render(2.5);
        return;
      }

      if (isVisible && !wasVisible && !this.paused) {
        this.start();
      } else if (!isVisible && wasVisible) {
        this.stop();
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.ctx.clearRect(0, 0, this.width, this.height);
      }
    }

    setReducedMotion(isReduced) {
      this.reducedMotion = Boolean(isReduced);
      if (this.reducedMotion) {
        this.stop();
        this.shootingStar = null;
        this.render(2.5);
      } else if (!this.paused && this.presence > 0.01) {
        this.start();
      }
    }

    setPaused(isPaused) {
      this.paused = Boolean(isPaused);
      if (this.paused) {
        this.stop();
      } else if (!this.reducedMotion && this.presence > 0.01) {
        this.lastFrameTime = performance.now();
        this.start();
      }
    }

    start() {
      if (this.rafId !== null || this.reducedMotion || this.paused) return;
      this.lastFrameTime = performance.now();
      this.lastDrawTime = 0;
      this.rafId = requestAnimationFrame(this.tick);
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    tick(now) {
      if (this.paused || this.reducedMotion || this.presence <= 0.01) {
        this.rafId = null;
        return;
      }

      this.rafId = requestAnimationFrame(this.tick);
      if (now - this.lastDrawTime < 1000 / FPS) return;

      const dt = Math.min(0.06, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.lastDrawTime = now;
      this.elapsedTime += dt;

      this.updateSimulation(dt);
      this.render(this.elapsedTime);
    }

    updateSimulation(dt) {
      if (!this.scene) return;

      // Drift mist wisps softly rightward
      for (let i = 0; i < this.scene.mists.length; i++) {
        const m = this.scene.mists[i];
        m.x += m.speed * dt;
        if (m.x - m.rx > this.width) {
          m.x = -m.rx;
        }
      }

      // Drift meadow fireflies softly horizontally
      for (let i = 0; i < this.scene.fireflies.length; i++) {
        const f = this.scene.fireflies[i];
        f.x += f.vx * dt;
        if (f.x < -24) f.x = this.width + 24;
        if (f.x > this.width + 24) f.x = -24;
      }

      // Occasional graceful shooting star gliding across the night sky
      if (this.shootingStar) {
        this.shootingStar.age += dt;
        if (this.shootingStar.age >= this.shootingStar.dur) {
          this.shootingStar = null;
          this.nextMeteorIn = 3.8 + Math.random() * 4.5;
        }
      } else {
        this.nextMeteorIn -= dt;
        if (this.nextMeteorIn <= 0) {
          const fromLeft = Math.random() < 0.7;
          this.shootingStar = {
            x0: fromLeft ? this.width * (0.08 + Math.random() * 0.45) : this.width * (0.55 + Math.random() * 0.35),
            y0: this.height * (0.05 + Math.random() * 0.16),
            dx: (fromLeft ? 1 : -1) * this.width * (0.18 + Math.random() * 0.14),
            dy: this.height * (0.08 + Math.random() * 0.08),
            age: 0,
            dur: 0.85 + Math.random() * 0.3
          };
        }
      }
    }

    /**
     * Paints the entire starlit meadow scene onto the low-res offscreen pixel-cell buffer.
     */
    paintVectorMeadow(g, time) {
      const w = this.width;
      const h = this.height;
      const sc = this.scene;
      const horizonY = sc.horizonY;

      // 1. Subtle deep midnight-blue atmospheric horizon glow fading cleanly to pure black top & bottom
      const skyGlow = g.createLinearGradient(0, 0, 0, horizonY * 1.15);
      skyGlow.addColorStop(0.0, 'rgba(4, 10, 26, 0.0)');
      skyGlow.addColorStop(0.62, 'rgba(18, 40, 84, 0.34)');
      skyGlow.addColorStop(1.0, 'rgba(38, 72, 128, 0.42)');
      g.fillStyle = skyGlow;
      g.fillRect(0, 0, w, horizonY * 1.15);

      // 2. Drifting soft night cloud wisps
      for (let i = 0; i < sc.mists.length; i++) {
        const m = sc.mists[i];
        const grad = g.createRadialGradient(m.x, m.y, m.ry * 0.15, m.x, m.y, m.rx);
        grad.addColorStop(0.0, `rgba(92, 134, 210, ${m.alpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(48, 76, 138, ${(m.alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1.0, 'rgba(16, 28, 60, 0)');
        g.save();
        g.translate(m.x, m.y);
        g.scale(1, m.ry / m.rx);
        g.fillStyle = grad;
        g.beginPath();
        g.arc(0, 0, m.rx, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // 3. Serene crescent moon & subtle moonlight halo (upper right)
      const moonX = w * 0.78;
      const moonY = h * 0.17;
      const moonR = clamp(Math.min(w, h) * 0.042, 16, 36);

      const moonHalo = g.createRadialGradient(moonX, moonY, moonR * 0.3, moonX, moonY, moonR * 4.2);
      moonHalo.addColorStop(0.0, 'rgba(220, 232, 255, 0.34)');
      moonHalo.addColorStop(0.35, 'rgba(120, 158, 224, 0.14)');
      moonHalo.addColorStop(1.0, 'rgba(40, 70, 128, 0)');
      g.fillStyle = moonHalo;
      g.beginPath();
      g.arc(moonX, moonY, moonR * 4.2, 0, Math.PI * 2);
      g.fill();

      // Crescent silhouette using destination-out on a small temporary clip or layered disc
      g.fillStyle = '#eef4ff';
      g.beginPath();
      g.arc(moonX, moonY, moonR, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#060c1c';
      g.beginPath();
      g.arc(moonX - moonR * 0.34, moonY - moonR * 0.18, moonR * 0.88, 0, Math.PI * 2);
      g.fill();

      // 4. Twinkling constellations
      for (let i = 0; i < sc.stars.length; i++) {
        const s = sc.stars[i];
        const tw = this.reducedMotion ? 0.72 : 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase));
        g.fillStyle = s.warm
          ? `rgba(248, 226, 162, ${(0.88 * tw).toFixed(3)})`
          : `rgba(218, 234, 255, ${(0.85 * tw).toFixed(3)})`;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }

      // 5. Shooting star streak
      if (this.shootingStar) {
        const ms = this.shootingStar;
        const p = ms.age / ms.dur;
        const fade = Math.sin(Math.PI * clamp(p, 0, 1));
        const hx = ms.x0 + ms.dx * p;
        const hy = ms.y0 + ms.dy * p;
        const tx = hx - ms.dx * 0.28;
        const ty = hy - ms.dy * 0.28;

        const streakGrad = g.createLinearGradient(tx, ty, hx, hy);
        streakGrad.addColorStop(0.0, 'rgba(180, 210, 255, 0)');
        streakGrad.addColorStop(0.65, `rgba(225, 238, 255, ${(0.65 * fade).toFixed(3)})`);
        streakGrad.addColorStop(1.0, `rgba(255, 250, 232, ${(0.98 * fade).toFixed(3)})`);
        g.strokeStyle = streakGrad;
        g.lineWidth = 3.2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(tx, ty);
        g.lineTo(hx, hy);
        g.stroke();
      }

      // 6. Rolling distant meadow ground bed
      const groundGrad = g.createLinearGradient(0, horizonY, 0, h);
      groundGrad.addColorStop(0.0, 'rgba(20, 48, 56, 0.72)');
      groundGrad.addColorStop(0.35, 'rgba(16, 52, 36, 0.78)');
      groundGrad.addColorStop(1.0, 'rgba(10, 34, 22, 0.85)');

      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const nx = x / Math.max(1, w);
        const hillY =
          horizonY +
          Math.sin(nx * Math.PI * 2.1 + 0.4) * h * 0.022 +
          Math.cos(nx * Math.PI * 4.3) * h * 0.008;
        g.lineTo(x, hillY);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fillStyle = groundGrad;
      g.fill();

      // 7. Interleaved Grass Blades & Swaying Meadow Wildflowers (back -> front)
      let fIdx = 0;
      const flowers = sc.flowers;
      const blades = sc.blades;

      for (let bi = 0; bi < blades.length; bi++) {
        const b = blades[bi];

        // Draw any wildflowers behind this grass blade's depth first
        while (fIdx < flowers.length && flowers[fIdx].depth <= b.depth) {
          this.drawMeadowFlower(g, flowers[fIdx], time);
          fIdx += 1;
        }

        const gust = this.reducedMotion ? 0.15 : sampleWind(b.nx, b.depth, time);
        const bendPx = (b.lean + gust * 0.44 + Math.sin(time * 1.9 + b.phase) * 0.05) * b.h;
        const tipX = b.x + bendPx;
        const tipY = b.y - b.h * (1 - Math.abs(gust) * 0.08);
        const ctrlX = b.x + bendPx * 0.36;
        const ctrlY = b.y - b.h * 0.54;

        // Moonlight-caught tips brighten subtly as wind wave passes
        const lit = clamp(0.35 + 0.45 * b.tone + 0.35 * Math.max(0, gust), 0, 1);
        const r = Math.round(lerp(18, 66, lit) * (0.55 + 0.45 * b.depth));
        const gr = Math.round(lerp(62, 162, lit) * (0.55 + 0.45 * b.depth));
        const bl = Math.round(lerp(46, 114, lit) * (0.65 + 0.35 * b.depth));

        g.strokeStyle = `rgb(${r},${gr},${bl})`;
        g.lineWidth = b.w;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(b.x, b.y);
        g.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        g.stroke();
      }

      // Draw any foreground wildflowers remaining
      while (fIdx < flowers.length) {
        this.drawMeadowFlower(g, flowers[fIdx], time);
        fIdx += 1;
      }

      // 8. Glowing meadow fireflies drifting out of the grass
      for (let i = 0; i < sc.fireflies.length; i++) {
        const ff = sc.fireflies[i];
        const pulse = this.reducedMotion
          ? 0.72
          : 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(time * ff.pulseSpeed + ff.phase));
        const fy = ff.baseY + (this.reducedMotion ? 0 : Math.sin(time * ff.driftSpeed + ff.phase) * ff.ampY);
        const glowR = ff.r * 3.8;

        const grad = g.createRadialGradient(ff.x, fy, 0, ff.x, fy, glowR);
        if (ff.warmGold) {
          grad.addColorStop(0.0, `rgba(255, 240, 174, ${(0.95 * pulse).toFixed(3)})`);
          grad.addColorStop(0.40, `rgba(234, 186, 62, ${(0.45 * pulse).toFixed(3)})`);
          grad.addColorStop(1.0, 'rgba(234, 186, 62, 0)');
        } else {
          grad.addColorStop(0.0, `rgba(224, 255, 146, ${(0.95 * pulse).toFixed(3)})`);
          grad.addColorStop(0.40, `rgba(148, 224, 96, ${(0.42 * pulse).toFixed(3)})`);
          grad.addColorStop(1.0, 'rgba(148, 224, 96, 0)');
        }
        g.fillStyle = grad;
        g.beginPath();
        g.arc(ff.x, fy, glowR, 0, Math.PI * 2);
        g.fill();
      }
    }

    /**
     * Draws one wind-swaying wildflower (slender stem + multi-petal blossom + golden center).
     */
    drawMeadowFlower(g, fl, time) {
      const gust = this.reducedMotion ? 0.15 : sampleWind(fl.nx, fl.depth, time);
      const swayX = (gust * 0.42 + Math.sin(time * 1.6 + fl.phase) * 0.08) * fl.stalkH;
      const hx = fl.x + swayX;
      const hy = fl.y - fl.stalkH * (1 - Math.abs(gust) * 0.06);

      // Slender stem
      if (fl.headR > 3.2) {
        g.strokeStyle = `rgba(38, 108, 66, ${(0.45 + 0.45 * fl.depth).toFixed(2)})`;
        g.lineWidth = Math.max(1.5, fl.headR * 0.16);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(fl.x, fl.y);
        g.quadraticCurveTo(fl.x + swayX * 0.35, fl.y - fl.stalkH * 0.55, hx, hy);
        g.stroke();
      }

      // Distant blossoms render as luminous soft dots; closer blossoms show full petals & golden heart
      const bright = 0.52 + 0.48 * fl.depth;
      if (fl.headR < 4.5) {
        g.fillStyle = fl.isGolden
          ? `rgba(244, 206, 98, ${bright.toFixed(2)})`
          : `rgba(206, 224, 250, ${bright.toFixed(2)})`;
        g.beginPath();
        g.arc(hx, hy, fl.headR, 0, Math.PI * 2);
        g.fill();
        return;
      }

      g.save();
      g.translate(hx, hy);
      g.scale(1, fl.tiltY);
      g.rotate(fl.rot + gust * 0.25);

      const pLen = fl.headR;
      const pWid = fl.headR * 0.26;
      const petalCol = fl.isGolden
        ? `rgba(248, 212, 102, ${bright.toFixed(2)})`
        : `rgba(228, 238, 255, ${bright.toFixed(2)})`;

      for (let p = 0; p < fl.petals; p++) {
        const a = (p / fl.petals) * Math.PI * 2;
        g.save();
        g.rotate(a);
        g.fillStyle = petalCol;
        g.beginPath();
        g.ellipse(pLen * 0.58, 0, pLen * 0.48, pWid, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Warm golden flower center
      g.fillStyle = fl.isGolden ? '#b86814' : '#e6b83e';
      g.beginPath();
      g.arc(0, 0, fl.headR * 0.30, 0, Math.PI * 2);
      g.fill();

      g.restore();
    }

    /**
     * Master Canvas Frame — site-consistent vector-to-ASCII + CRT bloom pipeline.
     */
    render(time) {
      const ctx = this.ctx;
      const octx = this.octx;
      const cols = this.cols;
      const rows = this.rows;

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);

      const presence = this.reducedMotion ? Math.max(this.presence, 0.85) : this.presence;
      if (presence <= 0.01 || !this.scene || cols <= 0 || rows <= 0) return;

      // 1. Paint vector starlit meadow onto low-res offscreen pixel-cell buffer
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.clearRect(0, 0, cols, rows);
      octx.setTransform(1 / this.cellW, 0, 0, 1 / this.cellH, 0, 0);

      this.paintVectorMeadow(octx, time);

      const data = octx.getImageData(0, 0, cols, rows).data;

      // Restrained atmospheric opacity so the 6 photographs remain the clear focus
      const displayOpacity = presence * (this.deviceTier === 'mobile' ? 0.54 : 0.62);

      // 2. Soft blurred CRT bloom underneath the ASCII glyphs
      ctx.save();
      ctx.globalAlpha = 0.42 * displayOpacity;
      ctx.filter = `blur(${Math.round(this.cellH * 0.4)}px)`;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.off, 0, 0, cols * this.cellW, rows * this.cellH);
      ctx.restore();

      // 3. Crisp coloured ASCII glyph pass (` .:-=+*cxoaX#%&@`)
      ctx.font = this.fontString;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.globalAlpha = displayOpacity;

      const n = RAMP.length - 1;
      const flick = this.reducedMotion ? 0 : Math.floor(time * 8);

      for (let y = 0; y < rows; y++) {
        const py = y * this.cellH;
        const rowOff = y * cols;
        for (let x = 0; x < cols; x++) {
          const i = (rowOff + x) * 4;
          const a = data[i + 3];
          if (a < 18) continue;

          const af = a / 255;
          const r = data[i] * af;
          const g = data[i + 1] * af;
          const b = data[i + 2] * af;
          const m = r > g ? (r > b ? r : b) : (g > b ? g : b);
          if (m < 14) continue;

          const v = m / 255;
          const h = ((x * 73856093) ^ (y * 19349663) ^ (flick * 83492791)) >>> 0;
          const j = !this.reducedMotion && h % 7 === 0 ? (h & 8 ? 1 : -1) : 0;
          const idx = clamp(Math.round(Math.pow(v, 0.7) * n) + j, 1, n);
          const k = Math.min(1.25, (40 + 215 * v) / m);

          ctx.fillStyle = this.style(
            Math.min(255, (r * k) | 0) & 0xf8,
            Math.min(255, (g * k) | 0) & 0xf8,
            Math.min(255, (b * k) | 0) & 0xf8
          );
          ctx.fillText(RAMP[idx], x * this.cellW, py);
        }
      }

      ctx.globalAlpha = 1;
    }

    destroy() {
      this.stop();
      clearTimeout(this.resizeTimer);
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('orientationchange', this.handleResize);
    }
  }

  global.StarlitAsciiMeadow = StarlitAsciiMeadow;
})(window);
