/**
 * ascii-background.js
 * Canvas-based Animated ASCII Sunflower Garden Engine — styled to match
 * the exact vector-to-ASCII rasterization aesthetic of bouquet.js:
 *
 * - Draws painterly botanical sunflowers (curving stems, broad veined leaves,
 *   green calyx bracts, dual overlapping golden petal rings, and Fibonacci
 *   seed centers with glowing pollen collars) onto a low-res offscreen canvas
 *   (one pixel per character cell, aspect-corrected).
 * - Converts each cell to a coloured ASCII glyph from ` .:-=+*cxoaX#%&@`
 *   with a soft blurred CRT bloom underneath and subtle living glyph shimmer.
 * - Preserves Hero framing around Sarah's greeting, gentle breeze & pointer
 *   wind response, scroll-driven parallax/fade into Section 2, subtle edge
 *   accents during Section 2, tab-visibility pause, and reduced-motion support.
 */

(function initAsciiEngineNamespace(global) {
  'use strict';

  const RAMP = ' .:-=+*cxoaX#%&@';
  const FPS = 30;
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

  // ---------- helpers (matching bouquet.js) ----------
  function createRng(seed) {
    return () => {
      seed |= 0;
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (T, start, dur) => clamp((T - start) / dur, 0, 1);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const smooth = (a, b, t) => {
    const x = clamp((t - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
  const rad = (d) => (d * Math.PI) / 180;

  function bez(p, t) {
    const u = 1 - t;
    return [
      u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
      u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]
    ];
  }

  function bezAngle(p, t) {
    const a = bez(p, Math.max(0, t - 0.01));
    const b = bez(p, Math.min(1, t + 0.01));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  /**
   * Composed multi-layered sunflower field specs designed to fill the viewport
   * lushly while maintaining an open central clearing for Sarah's hero greeting.
   * Coordinates are normalized to viewport [0..1].
   */
  function getHeroSunflowerSpecs(deviceTier) {
    if (deviceTier === 'mobile') {
      return [
        // Layer 0: Distant golden canopy & lower meadow blooms (5)
        { x: 0.14, y: 0.18, r: 0.16, layer: 0, seed: 101, curve: -0.18, openAt: 0.4 },
        { x: 0.48, y: 0.13, r: 0.14, layer: 0, seed: 104, curve: 0.04, openAt: 1.2 },
        { x: 0.86, y: 0.17, r: 0.17, layer: 0, seed: 102, curve: 0.18, openAt: 0.8 },
        { x: 0.34, y: 0.74, r: 0.15, layer: 0, seed: 105, curve: -0.07, openAt: 1.9 },
        { x: 0.66, y: 0.75, r: 0.16, layer: 0, seed: 103, curve: 0.08, openAt: 1.5 },
        // Layer 1: Midground framing blooms (5)
        { x: 0.06, y: 0.36, r: 0.18, layer: 1, seed: 204, curve: -0.18, openAt: 1.1 },
        { x: 0.94, y: 0.34, r: 0.18, layer: 1, seed: 205, curve: 0.18, openAt: 1.6 },
        { x: 0.08, y: 0.63, r: 0.19, layer: 1, seed: 201, curve: -0.15, openAt: 0.7 },
        { x: 0.92, y: 0.61, r: 0.20, layer: 1, seed: 202, curve: 0.16, openAt: 1.3 },
        { x: 0.50, y: 0.84, r: 0.19, layer: 1, seed: 203, curve: 0.03, openAt: 2.1 },
        // Layer 2: Foreground lush blooms (4)
        { x: 0.12, y: 0.90, r: 0.22, layer: 2, seed: 302, curve: -0.13, openAt: 2.4 },
        { x: 0.31, y: 0.92, r: 0.20, layer: 2, seed: 303, curve: -0.06, openAt: 0.9 },
        { x: 0.72, y: 0.90, r: 0.21, layer: 2, seed: 304, curve: 0.09, openAt: 1.8 },
        { x: 0.88, y: 0.83, r: 0.22, layer: 2, seed: 301, curve: 0.15, openAt: 0.2 }
      ];
    }

    if (deviceTier === 'tablet') {
      return [
        // Layer 0: Distant golden blooms (7)
        { x: 0.13, y: 0.18, r: 0.135, layer: 0, seed: 111, curve: -0.16, openAt: 0.5 },
        { x: 0.31, y: 0.13, r: 0.120, layer: 0, seed: 115, curve: -0.08, openAt: 1.6 },
        { x: 0.50, y: 0.12, r: 0.125, layer: 0, seed: 112, curve: 0.03, openAt: 1.1 },
        { x: 0.69, y: 0.14, r: 0.120, layer: 0, seed: 116, curve: 0.09, openAt: 2.0 },
        { x: 0.87, y: 0.18, r: 0.140, layer: 0, seed: 113, curve: 0.16, openAt: 0.9 },
        { x: 0.36, y: 0.76, r: 0.140, layer: 0, seed: 114, curve: -0.08, openAt: 2.2 },
        { x: 0.64, y: 0.75, r: 0.140, layer: 0, seed: 117, curve: 0.08, openAt: 2.5 },
        // Layer 1: Midground lush framing blooms (7)
        { x: 0.06, y: 0.34, r: 0.170, layer: 1, seed: 211, curve: -0.18, openAt: 0.3 },
        { x: 0.15, y: 0.59, r: 0.160, layer: 1, seed: 215, curve: -0.14, openAt: 1.4 },
        { x: 0.25, y: 0.78, r: 0.165, layer: 1, seed: 213, curve: -0.10, openAt: 1.8 },
        { x: 0.50, y: 0.81, r: 0.160, layer: 1, seed: 216, curve: 0.02, openAt: 2.4 },
        { x: 0.75, y: 0.77, r: 0.170, layer: 1, seed: 214, curve: 0.12, openAt: 2.0 },
        { x: 0.86, y: 0.58, r: 0.165, layer: 1, seed: 217, curve: 0.15, openAt: 1.2 },
        { x: 0.94, y: 0.33, r: 0.175, layer: 1, seed: 212, curve: 0.18, openAt: 0.7 },
        // Layer 2: Foreground richly detailed blooms (5)
        { x: 0.06, y: 0.83, r: 0.205, layer: 2, seed: 311, curve: -0.15, openAt: 0.1 },
        { x: 0.23, y: 0.91, r: 0.190, layer: 2, seed: 314, curve: -0.08, openAt: 1.5 },
        { x: 0.46, y: 0.91, r: 0.185, layer: 2, seed: 312, curve: 0.04, openAt: 2.6 },
        { x: 0.74, y: 0.90, r: 0.195, layer: 2, seed: 315, curve: 0.10, openAt: 0.9 },
        { x: 0.93, y: 0.82, r: 0.210, layer: 2, seed: 313, curve: 0.15, openAt: 1.2 }
      ];
    }

    // Desktop – Abundant, lush 3-layer sunflower garden (26 blooms) framing the central greeting
    return [
      // Layer 0: Distant golden canopy & horizon blooms (10)
      { x: 0.09, y: 0.16, r: 0.125, layer: 0, seed: 126, curve: -0.16, openAt: 0.8 },
      { x: 0.20, y: 0.20, r: 0.135, layer: 0, seed: 121, curve: -0.12, openAt: 0.4 },
      { x: 0.33, y: 0.12, r: 0.115, layer: 0, seed: 122, curve: -0.07, openAt: 1.6 },
      { x: 0.46, y: 0.11, r: 0.110, layer: 0, seed: 127, curve: -0.02, openAt: 2.1 },
      { x: 0.58, y: 0.13, r: 0.115, layer: 0, seed: 123, curve: 0.05, openAt: 1.3 },
      { x: 0.71, y: 0.15, r: 0.125, layer: 0, seed: 128, curve: 0.10, openAt: 1.9 },
      { x: 0.84, y: 0.19, r: 0.135, layer: 0, seed: 124, curve: 0.14, openAt: 0.7 },
      { x: 0.94, y: 0.16, r: 0.125, layer: 0, seed: 129, curve: 0.17, openAt: 1.1 },
      { x: 0.38, y: 0.75, r: 0.130, layer: 0, seed: 130, curve: -0.06, openAt: 2.5 },
      { x: 0.60, y: 0.74, r: 0.130, layer: 0, seed: 125, curve: 0.05, openAt: 2.3 },

      // Layer 1: Midground lush framing blooms (9)
      { x: 0.06, y: 0.32, r: 0.170, layer: 1, seed: 221, curve: -0.18, openAt: 0.3 },
      { x: 0.15, y: 0.48, r: 0.155, layer: 1, seed: 226, curve: -0.15, openAt: 1.2 },
      { x: 0.09, y: 0.62, r: 0.165, layer: 1, seed: 227, curve: -0.14, openAt: 1.7 },
      { x: 0.25, y: 0.70, r: 0.165, layer: 1, seed: 222, curve: -0.10, openAt: 1.5 },
      { x: 0.49, y: 0.79, r: 0.155, layer: 1, seed: 228, curve: 0.01, openAt: 2.6 },
      { x: 0.74, y: 0.69, r: 0.170, layer: 1, seed: 223, curve: 0.11, openAt: 1.9 },
      { x: 0.90, y: 0.61, r: 0.165, layer: 1, seed: 229, curve: 0.15, openAt: 1.4 },
      { x: 0.85, y: 0.47, r: 0.155, layer: 1, seed: 230, curve: 0.14, openAt: 1.0 },
      { x: 0.94, y: 0.33, r: 0.175, layer: 1, seed: 224, curve: 0.18, openAt: 0.6 },

      // Layer 2: Foreground richly detailed close-up blooms (7)
      { x: 0.04, y: 0.76, r: 0.210, layer: 2, seed: 321, curve: -0.15, openAt: 0.0 },
      { x: 0.15, y: 0.89, r: 0.195, layer: 2, seed: 322, curve: -0.09, openAt: 1.1 },
      { x: 0.30, y: 0.89, r: 0.185, layer: 2, seed: 323, curve: -0.05, openAt: 2.0 },
      { x: 0.47, y: 0.92, r: 0.180, layer: 2, seed: 326, curve: -0.01, openAt: 2.8 },
      { x: 0.66, y: 0.90, r: 0.185, layer: 2, seed: 327, curve: 0.06, openAt: 2.2 },
      { x: 0.83, y: 0.88, r: 0.195, layer: 2, seed: 324, curve: 0.11, openAt: 0.9 },
      { x: 0.96, y: 0.75, r: 0.215, layer: 2, seed: 325, curve: 0.16, openAt: 0.2 }
    ];
  }

  /**
   * Subtle edge sunflower accents softly framing the far edges during Section 2.
   */
  function getMessageAccentSpecs(deviceTier) {
    if (deviceTier === 'mobile') {
      return [
        { x: 0.94, y: 0.84, r: 0.20, layer: 1, seed: 401, curve: 0.15, openAt: 0, dim: 0.55 }
      ];
    }
    return [
      { x: 0.05, y: 0.79, r: 0.175, layer: 1, seed: 402, curve: -0.16, openAt: 0, dim: 0.58 },
      { x: 0.95, y: 0.34, r: 0.170, layer: 1, seed: 403, curve: 0.16, openAt: 0, dim: 0.55 }
    ];
  }

  /**
   * Builds a vector botanical sunflower model (curved stem, broad veined leaves,
   * dual petal rings, Fibonacci seed coordinates, and bloom parameters).
   */
  function buildSunflowerModel(spec, width, height, deviceTier) {
    const r = createRng(spec.seed);
    const minDim = Math.min(width, height);
    const radius = spec.r * minDim;
    const diskRadius = radius * 0.34;
    const headX = spec.x * width;
    const headY = spec.y * height;

    // Root sits cleanly below viewport bottom so stems always rise organically
    const rootY = height + Math.max(90, radius * 1.1);
    const curvePx = (spec.curve || 0) * width * 0.45;
    const rootX = headX - curvePx * 0.45 + (r() - 0.5) * radius * 0.35;

    const stemPts = [
      [rootX, rootY],
      [lerp(rootX, headX, 0.22) + curvePx * 0.45, lerp(rootY, headY, 0.34)],
      [lerp(rootX, headX, 0.74) + curvePx * 0.22, lerp(rootY, headY, 0.72)],
      [headX, headY]
    ];

    // Broad heart-shaped sunflower leaves spiralling up the stem
    const leafCount = spec.layer === 0 ? 3 : deviceTier === 'mobile' ? 3 : 4;
    const leaves = [];
    for (let i = 0; i < leafCount; i++) {
      const t = clamp(0.24 + (i / leafCount) * 0.52 + (r() - 0.5) * 0.05, 0.18, 0.80);
      const side = (i + (spec.seed % 2)) % 2 === 0 ? 1 : -1;
      leaves.push({
        t,
        side,
        len: radius * lerp(0.68, 0.96, r()),
        w: radius * lerp(0.24, 0.34, r()),
        spread: rad(34 + r() * 24),
        tint: r(),
        start: 0.3 + t * 0.9 + r() * 0.2
      });
    }

    // Individual slight organic petal variations
    const petalCount = spec.layer === 2 ? 18 : spec.layer === 1 ? 16 : 14;
    const outerPetals = [];
    const innerPetals = [];
    for (let i = 0; i < petalCount; i++) {
      outerPetals.push({
        ang: (i / petalCount) * Math.PI * 2 + (r() - 0.5) * 0.05,
        lenScale: lerp(0.92, 1.10, r()),
        wScale: lerp(0.90, 1.10, r()),
        curl: (r() - 0.5) * 0.32
      });
      innerPetals.push({
        ang: ((i + 0.5) / petalCount) * Math.PI * 2 + (r() - 0.5) * 0.05,
        lenScale: lerp(0.88, 1.06, r()),
        wScale: lerp(0.86, 1.06, r()),
        curl: (r() - 0.5) * 0.28
      });
    }

    // Precompute Fibonacci phyllotaxis seed spiral points for crisp center texture
    const seedCount = spec.layer === 2 ? 64 : spec.layer === 1 ? 48 : 34;
    const seeds = [];
    for (let s = 0; s < seedCount; s++) {
      const rNorm = Math.sqrt((s + 0.5) / seedCount);
      const theta = s * GOLDEN_ANGLE;
      seeds.push({
        x: Math.cos(theta) * rNorm * diskRadius,
        y: Math.sin(theta) * rNorm * diskRadius,
        rNorm,
        size: lerp(1.8, 3.2, 1 - rNorm * 0.35) * (radius / 120)
      });
    }

    // Subtle baby's-breath / golden pollen sprigs tucked near midground/foreground stems
    const sprigs = [];
    if (spec.layer >= 1 && r() < 0.72) {
      const sprigBase = bez(stemPts, 0.55 + r() * 0.22);
      const side = r() < 0.5 ? -1 : 1;
      const puffs = [];
      const puffCount = deviceTier === 'mobile' ? 4 : 7;
      for (let p = 0; p < puffCount; p++) {
        const ang = rad(-90 + side * (25 + r() * 55));
        const dist = radius * lerp(0.55, 1.15, r());
        puffs.push({
          dx: Math.cos(ang) * dist,
          dy: Math.sin(ang) * dist,
          s: lerp(2.8, 5.2, r()) * (radius / 130),
          phase: r() * Math.PI * 2
        });
      }
      sprigs.push({ base: sprigBase, puffs });
    }

    return {
      seed: spec.seed,
      layer: spec.layer,
      headX,
      headY,
      radius,
      diskRadius,
      stemPts,
      stemWidth: clamp(radius * 0.085, 5, 12),
      leaves,
      outerPetals,
      innerPetals,
      seeds,
      sprigs,
      tiltX: lerp(0.90, 1.0, r()),
      tiltY: lerp(0.86, 0.98, r()),
      baseRot: (r() - 0.5) * 0.24,
      dim: spec.dim !== undefined ? spec.dim : spec.layer === 2 ? 1.0 : spec.layer === 1 ? 0.84 : 0.62,
      openAt: spec.openAt || 0,
      openDur: 2.6,
      parallaxFactor: spec.layer === 2 ? 0.34 : spec.layer === 1 ? 0.20 : 0.09,
      swayPhase: spec.x * 4.5 + r() * 2.4,
      windOffset: 0,
      windVelocity: 0
    };
  }

  /**
   * Builds subtle floating golden fireflies for cross-section atmosphere.
   */
  function createParticles(count, width, height, rng) {
    const particles = [];
    for (let i = 0; i < count; i++) {
      const isFirefly = i < count * 0.5;
      particles.push({
        x: rng() * width,
        y: rng() * height,
        vx: (rng() - 0.5) * (isFirefly ? 12 : 6),
        vy: -(isFirefly ? lerp(5, 14, rng()) : lerp(3, 9, rng())),
        radius: isFirefly ? lerp(1.6, 3.0, rng()) : lerp(0.8, 1.6, rng()),
        phase: rng() * Math.PI * 2,
        pulseSpeed: lerp(0.9, 2.2, rng()),
        driftPhase: rng() * Math.PI * 2,
        isFirefly,
        parallax: isFirefly ? lerp(0.14, 0.38, rng()) : lerp(0.08, 0.20, rng()),
        hue: rng() < 0.55 ? '#f8dd94' : '#eab326'
      });
    }
    return particles;
  }

  /**
   * Main Canvas Engine Class (preserves full public interface for main.js & parallax.js)
   */
  class AsciiSunflowerGarden {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.off = document.createElement('canvas');
      this.octx = this.off.getContext('2d', { willReadFrequently: true });

      this.reducedMotion = Boolean(options.reducedMotion);
      this.paused = false;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = 1;
      this.deviceTier = 'desktop';

      // ASCII grid metrics matching bouquet.js
      this.cols = 0;
      this.rows = 0;
      this.cellW = 6;
      this.cellH = 10;
      this.fontSize = 10;
      this.fontString = 'bold 10px Menlo, Consolas, "DejaVu Sans Mono", monospace';
      this.styleCache = new Map();

      this.heroFlowers = [];
      this.messageFlowers = [];
      this.particles = [];

      // Scroll-driven atmospheric states updated by parallax.js
      this.scrollState = {
        scrollY: 0,
        heroFade: 0,
        messagePresence: 0,
        galleryPresence: 0,
        endingPresence: 0
      };

      // Interactive gentle pointer wind state
      this.pointer = {
        x: -9999,
        y: -9999,
        vx: 0,
        vy: 0,
        active: false,
        lastX: 0,
        lastY: 0,
        lastTime: 0
      };

      // Start slightly into bloom so frame 1 is immediately rich while remaining flowers open
      this.initialBloomTime = 2.6;
      this.elapsedTime = this.initialBloomTime;
      this.rafId = null;
      this.lastFrameTime = 0;
      this.lastDrawTime = 0;
      this.resizeTimer = null;

      this.handleResize = this.handleResize.bind(this);
      this.handlePointerMove = this.handlePointerMove.bind(this);
      this.handlePointerLeave = this.handlePointerLeave.bind(this);
      this.handleTouchMove = this.handleTouchMove.bind(this);
      this.tick = this.tick.bind(this);

      this.init();
    }

    init() {
      this.resizeCanvas();
      this.buildScene();
      this.bindEvents();

      // Immediate complete first frame (in reduced motion show fully bloomed garden)
      const firstT = this.reducedMotion ? 8.0 : this.elapsedTime;
      this.render(firstT);

      if (!this.reducedMotion) {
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
      this.width = Math.max(1, document.documentElement.clientWidth || window.innerWidth);
      this.height = Math.max(1, window.innerHeight);
      this.deviceTier = this.getDeviceTier(this.width, this.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, this.deviceTier === 'mobile' ? 1.5 : 2);

      // Same crisp ASCII sizing formula as bouquet.js
      this.fontSize = clamp(Math.floor(Math.min(this.width / 100, this.height / 85)), 5, 11);
      this.fontString = `bold ${this.fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
      this.ctx.font = this.fontString;
      this.cellW = this.ctx.measureText('M').width || this.fontSize * 0.6;
      this.cellH = this.fontSize;

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;

      this.cols = Math.max(1, Math.ceil(this.width / this.cellW));
      this.rows = Math.max(1, Math.ceil(this.height / this.cellH));
      this.off.width = this.cols;
      this.off.height = this.rows;
    }

    buildScene() {
      const heroSpecs = getHeroSunflowerSpecs(this.deviceTier);
      this.heroFlowers = heroSpecs.map((spec) =>
        buildSunflowerModel(spec, this.width, this.height, this.deviceTier)
      );

      const messageSpecs = getMessageAccentSpecs(this.deviceTier);
      this.messageFlowers = messageSpecs.map((spec) =>
        buildSunflowerModel(spec, this.width, this.height, this.deviceTier)
      );

      const particleRng = createRng(9091);
      const particleCount =
        this.deviceTier === 'mobile' ? 18 : this.deviceTier === 'tablet' ? 32 : 48;
      this.particles = createParticles(particleCount, this.width, this.height, particleRng);
    }

    bindEvents() {
      window.addEventListener('resize', this.handleResize, { passive: true });
      window.addEventListener('orientationchange', this.handleResize, { passive: true });
      window.addEventListener('mousemove', this.handlePointerMove, { passive: true });
      window.addEventListener('mouseleave', this.handlePointerLeave, { passive: true });
      window.addEventListener('touchmove', this.handleTouchMove, { passive: true });
      window.addEventListener('touchend', this.handlePointerLeave, { passive: true });
    }

    handleResize() {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => {
        const nextW = Math.max(1, document.documentElement.clientWidth || window.innerWidth);
        const nextH = Math.max(1, window.innerHeight);
        // Avoid rebuilding the sunflower garden on tiny mobile address-bar height shifts
        if (nextW === this.width && Math.abs(nextH - this.height) < 110) return;

        this.resizeCanvas();
        this.buildScene();
        this.render(this.reducedMotion ? 8.0 : this.elapsedTime);
      }, 150);
    }

    updatePointer(clientX, clientY) {
      const now = performance.now();
      if (this.pointer.active && this.pointer.lastTime > 0) {
        const dt = Math.max(8, now - this.pointer.lastTime);
        const rawVx = ((clientX - this.pointer.lastX) / dt) * 16;
        const rawVy = ((clientY - this.pointer.lastY) / dt) * 16;
        this.pointer.vx = lerp(this.pointer.vx, clamp(rawVx, -24, 24), 0.35);
        this.pointer.vy = lerp(this.pointer.vy, clamp(rawVy, -24, 24), 0.35);
      }
      this.pointer.x = clientX;
      this.pointer.y = clientY;
      this.pointer.lastX = clientX;
      this.pointer.lastY = clientY;
      this.pointer.lastTime = now;
      this.pointer.active = true;
    }

    handlePointerMove(e) {
      if (this.reducedMotion) return;
      this.updatePointer(e.clientX, e.clientY);
    }

    handleTouchMove(e) {
      if (this.reducedMotion || !e.touches || !e.touches.length) return;
      const touch = e.touches[0];
      this.updatePointer(touch.clientX, touch.clientY);
    }

    handlePointerLeave() {
      this.pointer.active = false;
    }

    setScrollState(nextState) {
      Object.assign(this.scrollState, nextState);
      if (this.reducedMotion) {
        this.render(8.0);
      }
    }

    setReducedMotion(isReduced) {
      this.reducedMotion = Boolean(isReduced);
      if (this.reducedMotion) {
        this.stop();
        this.render(8.0);
      } else if (!this.paused) {
        this.start();
      }
    }

    setPaused(isPaused) {
      this.paused = Boolean(isPaused);
      if (this.paused) {
        this.stop();
      } else if (!this.reducedMotion) {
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
      if (this.paused || this.reducedMotion) {
        this.rafId = null;
        return;
      }

      this.rafId = requestAnimationFrame(this.tick);
      if (now - this.lastDrawTime < 1000 / FPS) return;

      const dt = Math.min(0.06, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.lastDrawTime = now;
      this.elapsedTime += dt;

      // Skip expensive rasterization when completely covered by Ending bouquet
      if (this.scrollState.endingPresence > 0.96) return;

      this.updateSimulation(dt);
      this.render(this.elapsedTime);
    }

    updateSimulation(dt) {
      this.pointer.vx *= Math.pow(0.08, dt);
      this.pointer.vy *= Math.pow(0.08, dt);

      const springK = 5.2;
      const damping = 3.1;
      const windReach = Math.max(200, this.width * 0.22);
      const heroVisible = 1 - this.scrollState.heroFade > 0.02;

      if (heroVisible) {
        for (let i = 0; i < this.heroFlowers.length; i++) {
          const f = this.heroFlowers[i];
          const parallaxY = this.scrollState.scrollY * f.parallaxFactor;
          const screenY = f.headY - parallaxY;

          if (this.pointer.active) {
            const dx = f.headX - this.pointer.x;
            const dy = screenY - this.pointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < windReach * windReach) {
              const influence = 1 - Math.sqrt(distSq) / windReach;
              const push = (this.pointer.vx * 1.05 + (dx >= 0 ? 1 : -1) * 0.4) * influence * influence;
              f.windVelocity += push * dt * 16;
            }
          }

          const force = -springK * f.windOffset - damping * f.windVelocity;
          f.windVelocity += force * dt;
          f.windOffset = clamp(f.windOffset + f.windVelocity * dt, -30, 30);
        }
      }

      // Drift floating golden pollen / fireflies
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.x += (p.vx + Math.sin(this.elapsedTime * 0.65 + p.driftPhase) * 8) * dt;
        p.y += p.vy * dt;

        if (p.y < -20) {
          p.y = this.height + 20;
          p.x = Math.random() * this.width;
        }
        if (p.x < -20) p.x = this.width + 20;
        if (p.x > this.width + 20) p.x = -20;
      }
    }

    /**
     * Evaluates organic breeze sway matching bouquet.js: higher points sway further.
     */
    swayPoint(x, y, T, windOffset, phase) {
      const lift = clamp((this.height + 80 - y) / Math.max(300, this.height * 0.85), 0, 1);
      const breeze = this.reducedMotion
        ? 0
        : Math.sin(T * 0.88 + y * 0.0055 + phase) * 9 * lift +
          Math.sin(T * 0.43 + x * 0.004 + phase * 0.5) * 4.5 * lift;
      return [x + breeze + windOffset * lift, y];
    }

    /**
     * Draws one painterly vector sunflower onto the offscreen pixel-cell canvas.
     */
    drawVectorSunflower(g, f, T, groupAlpha, parallaxY) {
      const alpha = f.dim * groupAlpha;
      if (alpha <= 0.02) return;

      const drawHeadY = f.headY - parallaxY;
      if (drawHeadY + f.radius * 3.8 < -120 || drawHeadY - f.radius * 1.5 > this.height + 140) {
        return;
      }

      const stemP = this.reducedMotion ? 1 : easeInOut(prog(T, 0, 2.0));
      const open = this.reducedMotion ? 1 : easeInOut(prog(T, f.openAt, f.openDur));

      g.save();
      g.globalAlpha = alpha;

      // Helper to offset stem control points by scroll parallax
      const pts = f.stemPts.map((pt) => [pt[0], pt[1] - parallaxY]);

      // 1. Curved botanical stem
      if (stemP > 0.01) {
        const N = 28;
        g.beginPath();
        for (let i = 0; i <= N; i++) {
          const p = bez(pts, lerp(0, stemP, i / N));
          const q = this.swayPoint(p[0], p[1], T, f.windOffset, f.swayPhase);
          i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
        }
        g.lineWidth = f.stemWidth;
        g.strokeStyle = f.layer === 2 ? '#5a9a30' : f.layer === 1 ? '#4a8528' : '#356620';
        g.lineCap = 'round';
        g.stroke();
      }

      // 2. Broad heart/spade-shaped sunflower leaves with dark edge & vein (matching bouquet.js)
      for (let i = 0; i < f.leaves.length; i++) {
        const lf = f.leaves[i];
        if (stemP < lf.t) continue;
        const lp = this.reducedMotion ? 1 : easeOut(prog(T, lf.start, 1.4));
        if (lp <= 0.01) continue;

        const a = bez(pts, lf.t);
        const [lx, ly] = this.swayPoint(a[0], a[1], T, f.windOffset, f.swayPhase);
        const ang = bezAngle(pts, lf.t) + lf.side * lf.spread * (0.45 + 0.55 * lp);
        const L = lf.len * lp;
        const W = lf.w * (0.45 + 0.55 * lp);
        const bend = lf.side * L * 0.20;

        g.save();
        g.translate(lx, ly);
        g.rotate(ang);

        // Broad sunflower leaf silhouette
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(L * 0.22, -W * 1.15, L * 0.68, -W * 0.85 + bend * 0.45, L, bend);
        g.bezierCurveTo(L * 0.68, W * 0.85 + bend * 0.45, L * 0.22, W * 1.15, 0, 0);

        const grad = g.createLinearGradient(0, 0, L, 0);
        grad.addColorStop(0, '#2a6620');
        grad.addColorStop(0.5, lf.tint > 0.5 ? '#4c9a2e' : '#3d8628');
        grad.addColorStop(1, '#78bc44');
        g.fillStyle = grad;
        g.fill();

        g.strokeStyle = 'rgba(0,0,0,0.6)';
        g.lineWidth = Math.max(3, f.stemWidth * 0.45);
        g.stroke();

        // Central vein
        g.strokeStyle = 'rgba(20,58,14,0.8)';
        g.lineWidth = Math.max(2, f.stemWidth * 0.26);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(L * 0.58, bend * 0.35, L * 0.92, bend * 0.92);
        g.stroke();

        g.restore();
      }

      // 3. Delicate golden-cream filler puffs (echoing bouquet.js baby's breath texture)
      for (let si = 0; si < f.sprigs.length; si++) {
        const sp = f.sprigs[si];
        const spOpen = this.reducedMotion ? 1 : easeOut(prog(T, f.openAt + 0.5, 1.8));
        if (spOpen <= 0.02) continue;
        const [bx, by] = this.swayPoint(sp.base[0], sp.base[1] - parallaxY, T, f.windOffset, f.swayPhase);
        for (let pi = 0; pi < sp.puffs.length; pi++) {
          const pf = sp.puffs[pi];
          const px = bx + pf.dx * spOpen;
          const py = by + pf.dy * spOpen;
          g.strokeStyle = 'rgba(96, 138, 66, 0.72)';
          g.lineWidth = 2.2;
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(px, py);
          g.stroke();

          const tw = this.reducedMotion ? 0.92 : 0.84 + 0.16 * Math.sin(T * 2.4 + pf.phase);
          g.fillStyle = `rgba(252, 240, 200, ${tw.toFixed(2)})`;
          g.beginPath();
          g.arc(px, py, pf.s * spOpen, 0, Math.PI * 2);
          g.fill();
        }
      }

      // 4. Sunflower Head (calyx bracts -> outer golden petals -> inner bright petals -> seed disk)
      if (stemP >= 0.92) {
        const headBase = bez(pts, 1);
        const [hx, hy] = this.swayPoint(headBase[0], headBase[1], T, f.windOffset, f.swayPhase);
        const swayTilt = (hx - headBase[0]) * 0.0055;
        const headScale = 0.52 + 0.48 * open;

        g.save();
        g.translate(hx, hy);
        g.rotate(f.baseRot + swayTilt);
        g.scale(f.tiltX * headScale, f.tiltY * headScale);

        const rDisk = f.diskRadius;
        const outerLen = f.radius * (0.42 + 0.34 * open);
        const innerLen = f.radius * (0.34 + 0.30 * open);
        const outerW = f.radius * 0.125;
        const innerW = f.radius * 0.105;

        // 4A. Green sepal bracts behind outer petals
        const bractCount = 10;
        for (let b = 0; b < bractCount; b++) {
          const a = (b / bractCount) * Math.PI * 2 + 0.15;
          g.save();
          g.rotate(a);
          const bl = rDisk * 1.48;
          const bw = rDisk * 0.32;
          g.beginPath();
          g.moveTo(rDisk * 0.6, 0);
          g.bezierCurveTo(rDisk * 0.9, -bw, bl * 0.85, -bw * 0.5, bl, 0);
          g.bezierCurveTo(bl * 0.85, bw * 0.5, rDisk * 0.9, bw, rDisk * 0.6, 0);
          g.fillStyle = '#3f7e28';
          g.fill();
          g.restore();
        }

        // Helper to paint one tapered golden sunflower petal with dark outline & mid-vein
        const drawPetal = (ang, L, W, curl, baseCol, midCol, tipCol, veinCol) => {
          g.save();
          g.rotate(ang);
          g.translate(rDisk * 0.82, 0);
          const tipY = curl * W * 0.9 * open;

          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(L * 0.28, -W * 0.95, L * 0.72, -W * 0.82 + tipY * 0.3, L, tipY);
          g.bezierCurveTo(L * 0.72, W * 0.82 + tipY * 0.3, L * 0.28, W * 0.95, 0, 0);

          const grad = g.createLinearGradient(0, 0, L, 0);
          grad.addColorStop(0, baseCol);
          grad.addColorStop(0.45, midCol);
          grad.addColorStop(1, tipCol);
          g.fillStyle = grad;
          g.fill();

          // Dark outline separates each petal cleanly in the ASCII rasterizer (bouquet.js trick!)
          g.strokeStyle = 'rgba(0, 0, 0, 0.62)';
          g.lineWidth = Math.max(2.6, f.radius * 0.026);
          g.stroke();

          // Delicate central petal vein
          g.strokeStyle = veinCol;
          g.lineWidth = Math.max(1.8, f.radius * 0.016);
          g.beginPath();
          g.moveTo(L * 0.08, 0);
          g.quadraticCurveTo(L * 0.55, tipY * 0.25, L * 0.88, tipY * 0.85);
          g.stroke();

          g.restore();
        };

        // 4B. Outer back petal ring (rich amber-gold)
        for (let i = 0; i < f.outerPetals.length; i++) {
          const p = f.outerPetals[i];
          drawPetal(
            p.ang,
            outerLen * p.lenScale,
            outerW * p.wScale,
            p.curl,
            '#b86310',
            '#e39b1e',
            '#f5ca48',
            'rgba(148, 68, 12, 0.48)'
          );
        }

        // 4C. Inner front petal ring (luminous sunlit sunflower yellow)
        for (let i = 0; i < f.innerPetals.length; i++) {
          const p = f.innerPetals[i];
          drawPetal(
            p.ang,
            innerLen * p.lenScale,
            innerW * p.wScale,
            p.curl,
            '#d48016',
            '#f7c534',
            '#ffeba4',
            'rgba(176, 94, 16, 0.42)'
          );
        }

        // 4D. Textured Sunflower Seed Center (warm umber core + Fibonacci seeds + golden pollen ring)
        const diskGrad = g.createRadialGradient(0, 0, rDisk * 0.08, 0, 0, rDisk * 1.04);
        diskGrad.addColorStop(0, '#2a1508');
        diskGrad.addColorStop(0.55, '#4b260e');
        diskGrad.addColorStop(0.84, '#7d4416');
        diskGrad.addColorStop(1, '#c97e1c');
        g.fillStyle = diskGrad;
        g.beginPath();
        g.arc(0, 0, rDisk * 1.02, 0, Math.PI * 2);
        g.fill();

        g.strokeStyle = 'rgba(0, 0, 0, 0.65)';
        g.lineWidth = Math.max(2.5, f.radius * 0.025);
        g.stroke();

        // Fibonacci spiral florets & golden pollen crown (rasterizes into organic ASCII seed texture)
        for (let s = 0; s < f.seeds.length; s++) {
          const sd = f.seeds[s];
          if (sd.rNorm > 0.78) {
            g.fillStyle = '#eab430';
          } else if (sd.rNorm > 0.48) {
            g.fillStyle = '#9a581c';
          } else {
            g.fillStyle = '#5e3212';
          }
          g.beginPath();
          g.arc(sd.x, sd.y, Math.max(1.5, sd.size), 0, Math.PI * 2);
          g.fill();
        }

        g.restore();
      }

      g.restore();
    }

    /**
     * Draws subtle floating golden fireflies over the dark canvas.
     */
    drawParticles(ctx, time) {
      const { galleryPresence, endingPresence } = this.scrollState;
      const globalFade = clamp(1 - galleryPresence * 0.55 - endingPresence * 0.95, 0, 1);
      if (globalFade <= 0.02) return;

      const limit = galleryPresence > 0.35
        ? Math.max(8, Math.floor(this.particles.length * 0.3))
        : this.particles.length;

      for (let i = 0; i < limit; i++) {
        const p = this.particles[i];
        const pulse = this.reducedMotion
          ? 0.65
          : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * p.pulseSpeed + p.phase));

        const py =
          (((p.y - this.scrollState.scrollY * p.parallax) % (this.height + 40)) + (this.height + 40)) %
            (this.height + 40) -
          20;
        const alpha = pulse * globalFade * (p.isFirefly ? 0.62 : 0.34);

        if (p.isFirefly) {
          const glowR = p.radius * 4.2;
          const grad = ctx.createRadialGradient(p.x, py, 0, p.x, py, glowR);
          grad.addColorStop(0, `rgba(255, 232, 162, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.38, `rgba(234, 179, 38, ${(alpha * 0.4).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(234, 179, 38, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, py, glowR, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          ctx.arc(p.x, py, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }

    /**
     * Master Canvas Frame:
     * 1. Paint botanical vector sunflowers onto low-res offscreen buffer (1 pixel = 1 ASCII cell).
     * 2. Draw pure dark backdrop + soft CRT blurred bloom underneath (exact bouquet.js pipeline).
     * 3. Convert every lit cell to a coloured ASCII glyph from ` .:-=+*cxoaX#%&@`.
     */
    render(time) {
      const ctx = this.ctx;
      const octx = this.octx;
      const cols = this.cols;
      const rows = this.rows;

      const heroOpacity = clamp(1 - this.scrollState.heroFade * 1.08, 0, 1);
      const msgPresence = this.scrollState.messagePresence;
      const hasFlowers = heroOpacity > 0.015 || msgPresence > 0.02;

      // Clean pure dark base matching bouquet.js so the coloured ASCII & CRT bloom pop vividly
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, this.width, this.height);

      if (hasFlowers && cols > 0 && rows > 0) {
        // Exact 1-pixel-per-cell transform so vector shapes map cleanly onto monospace cells
        octx.setTransform(1, 0, 0, 1, 0, 0);
        octx.fillStyle = '#000';
        octx.fillRect(0, 0, cols, rows);
        octx.setTransform(1 / this.cellW, 0, 0, 1 / this.cellH, 0, 0);

        // 1. Hero multi-layered ASCII sunflower garden
        if (heroOpacity > 0.015) {
          const scrollY = this.reducedMotion ? 0 : this.scrollState.scrollY;
          for (let i = 0; i < this.heroFlowers.length; i++) {
            const flower = this.heroFlowers[i];
            const parallaxY = scrollY * flower.parallaxFactor;
            this.drawVectorSunflower(octx, flower, time, heroOpacity, parallaxY);
          }
        }

        // 2. Subtle edge sunflower accents during Section 2 (Main Message)
        if (msgPresence > 0.02) {
          const gentleDrift = this.reducedMotion ? 0 : (this.scrollState.scrollY - this.height) * 0.06;
          for (let i = 0; i < this.messageFlowers.length; i++) {
            this.drawVectorSunflower(octx, this.messageFlowers[i], time, msgPresence * 0.55, gentleDrift);
          }
        }

        const data = octx.getImageData(0, 0, cols, rows).data;

        // Soft CRT bloom underneath the ASCII glyphs (exact bouquet.js style)
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.filter = `blur(${Math.round(this.cellH * 0.4)}px)`;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.off, 0, 0, cols * this.cellW, rows * this.cellH);
        ctx.restore();

        // Crisp coloured ASCII glyph pass (exact bouquet.js ramp, luminance curve & shimmer)
        ctx.font = this.fontString;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const n = RAMP.length - 1;
        const flick = this.reducedMotion ? 0 : Math.floor(time * 8);

        for (let y = 0; y < rows; y++) {
          const py = y * this.cellH;
          const rowOff = y * cols;
          for (let x = 0; x < cols; x++) {
            const i = (rowOff + x) * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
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
      }

      // Soft golden fireflies floating gently over the garden
      this.drawParticles(ctx, time);
    }

    destroy() {
      this.stop();
      clearTimeout(this.resizeTimer);
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('orientationchange', this.handleResize);
      window.removeEventListener('mousemove', this.handlePointerMove);
      window.removeEventListener('mouseleave', this.handlePointerLeave);
      window.removeEventListener('touchmove', this.handleTouchMove);
      window.removeEventListener('touchend', this.handlePointerLeave);
    }
  }

  global.AsciiSunflowerGarden = AsciiSunflowerGarden;
})(window);
