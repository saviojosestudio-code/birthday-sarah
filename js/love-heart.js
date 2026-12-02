/**
 * love-heart.js
 * Faithful HTML5 Canvas port of `loveYou-main/love.py` — Multilingual Love Heart
 * background for Section 2 (Main Birthday Message).
 *
 * Preserves the exact design and mathematics of `love.py`:
 * - Parametric heart curve & 720-segment scanline boundary packing
 * - All 20 multilingual "I love you" phrases with shuffled cycling & row justification
 * - Wine -> crimson -> blood radial + edge color grading
 * - Edge-first clockwise reveal followed by outside-in interior fill over ~10s
 * - Cubic ease-out vertical float-in with shadow, soft halo & arrival flash
 * - Continuous ambient post-render shimmer on random phrases
 * - Starts automatically when Section 2 scrolls into view, pauses off-screen or
 *   when tab is hidden, and supports prefers-reduced-motion.
 */

(function initLoveHeartNamespace(global) {
  'use strict';

  const DURATION = 10; // seconds to spawn all phrases
  const TICK = 16; // ~60fps frame step matching love.py
  const ANIM = 42; // frames per phrase float-in
  const LIFT = 34;
  const GAP = 7;
  const BASE_SIZES = [9, 10, 11, 12];
  const FONT = 'Arial, "Noto Sans", "Segoe UI", sans-serif';

  const PHRASES = [
    'I love you',
    'Seni seviyorum',
    'Te amo',
    "Je t'aime",
    'Ich liebe dich',
    'Ti amo',
    'Eu te amo',
    'Я тебя люблю',
    '사랑해',
    '愛してる',
    '我爱你',
    'मैं तुमसे प्यार करता हूँ',
    "Σ' αγαπώ",
    'Ik hou van jou',
    'Jag älskar dig',
    'Kocham cię',
    'ฉันรักเธอ',
    'Anh yêu em',
    'Aku cinta kamu',
    'Я тебе кохаю'
  ];

  const BGC = [0.0, 0.0, 0.0]; // Pure black matching the website background
  const WINE = [0.58, 0.0, 0.09];
  const CRIMSON = [0.90, 0.05, 0.14];
  const BLOOD = [0.98, 0.10, 0.16];
  const FLASH = [1.0, 0.78, 0.78];

  // Deterministic PRNG (Mulberry32 seeded cleanly like Random(11))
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

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function mix(a, b, k) {
    return [
      a[0] + (b[0] - a[0]) * k,
      a[1] + (b[1] - a[1]) * k,
      a[2] + (b[2] - a[2]) * k
    ];
  }

  function dim(c, k) {
    return [c[0] * k, c[1] * k, c[2] * k];
  }

  function rgbCss(c) {
    const r = Math.round(clamp01(c[0]) * 255);
    const g = Math.round(clamp01(c[1]) * 255);
    const b = Math.round(clamp01(c[2]) * 255);
    return `rgb(${r},${g},${b})`;
  }

  /**
   * Builds the exact parametric heart polygon and packs multilingual phrases
   * along horizontal scanlines just like love.py.
   */
  function buildHeartLayout(ctx, width, height) {
    const rng = createRng(11);
    // Fit parametric heart cleanly inside BOTH width (32 * SC) and height (~30.4 * SC)
    // with safe breathing margin on every screen from 320px phones to 4K monitors
    const maxHalfW = width * 0.45;
    const maxHalfH = height * 0.43;
    const SC = Math.max(7.2, Math.min(25, maxHalfW / 16, maxHalfH / 15.2));
    const scaleFactor = SC / 21;
    const OY = 20 * scaleFactor;
    const gap = Math.max(3.5, GAP * scaleFactor);
    const lift = LIFT * scaleFactor;
    const sizes = BASE_SIZES.map((s) => Math.max(6, Math.round(s * scaleFactor * 1.12)));

    // 720-point parametric heart boundary
    const poly = new Array(720);
    let ymax = -Infinity;
    let ymin = Infinity;
    for (let i = 0; i < 720; i++) {
      const a = (2 * Math.PI * i) / 720;
      const sinA = Math.sin(a);
      const x = 16 * sinA * sinA * sinA * SC;
      const y =
        (13 * Math.cos(a) -
          5 * Math.cos(2 * a) -
          2 * Math.cos(3 * a) -
          Math.cos(4 * a)) *
          SC +
        OY;
      poly[i] = [x, y];
      if (y > ymax) ymax = y;
      if (y < ymin) ymin = y;
    }
    const cy = (ymax + ymin) / 2;

    const edges = new Array(720);
    for (let i = 0; i < 720; i++) {
      edges[i] = [poly[i], poly[(i + 1) % 720]];
    }

    function spans(y) {
      const xs = [];
      for (let i = 0; i < edges.length; i++) {
        const p1 = edges[i][0];
        const p2 = edges[i][1];
        const y1 = p1[1];
        const y2 = p2[1];
        if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) {
          xs.push(p1[0] + ((y - y1) * (p2[0] - p1[0])) / (y2 - y1));
        }
      }
      xs.sort((a, b) => a - b);
      const out = [];
      for (let i = 0; i + 1 < xs.length; i += 2) {
        out.push([xs[i], xs[i + 1]]);
      }
      return out;
    }

    function intersect(A, B) {
      const out = [];
      const minSpan = 14 * scaleFactor;
      for (let i = 0; i < A.length; i++) {
        for (let j = 0; j < B.length; j++) {
          const lo = Math.max(A[i][0], B[j][0]);
          const hi = Math.min(A[i][1], B[j][1]);
          if (hi - lo > minSpan) {
            out.push([lo, hi]);
          }
        }
      }
      return out;
    }

    // Shuffled phrase cycle
    let bag = [];
    function nextPhrase() {
      if (bag.length === 0) {
        bag = PHRASES.slice();
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = bag[i];
          bag[i] = bag[j];
          bag[j] = tmp;
        }
      }
      return bag.pop();
    }

    // Text width measurement cache
    const measureCache = new Map();
    function measureText(text, size) {
      const key = `${size}|${text}`;
      let w = measureCache.get(key);
      if (w === undefined) {
        ctx.font = `bold ${size}px ${FONT}`;
        w = ctx.measureText(text).width;
        measureCache.set(key, w);
      }
      return w;
    }

    const maxSize = sizes[sizes.length - 1];
    const rowH = Math.round(maxSize * 1.38) + 4 * scaleFactor;
    const half = rowH / 2;
    const placed = [];

    let y = ymax - half;
    while (y > ymin + half) {
      const row = intersect(spans(y + half), spans(y - half));
      for (let ri = 0; ri < row.length; ri++) {
        let lo = row[ri][0] + 4 * scaleFactor;
        let hi = row[ri][1] - 4 * scaleFactor;
        let cur = lo + rng() * 8 * scaleFactor;
        const line = [];

        while (true) {
          let fit = null;
          for (let tries = 0; tries < 10; tries++) {
            const text = nextPhrase();
            const size = sizes[Math.floor(rng() * sizes.length)];
            const w = measureText(text, size);
            if (cur + w <= hi) {
              fit = [text, size, w];
              break;
            }
          }
          if (!fit) break;
          const [text, size, w] = fit;
          line.push([cur + w / 2, text, size, w]);
          cur += w + gap;
        }

        if (line.length === 0) continue;

        if (line.length > 1) {
          const last = line[line.length - 1];
          const leftover = hi - (last[0] + last[3] / 2);
          for (let i = 0; i < line.length; i++) {
            line[i][0] += (leftover * i) / (line.length - 1);
          }
        } else {
          line[0][0] = (lo + hi) / 2;
        }

        for (let i = 0; i < line.length; i++) {
          const isEdge = i === 0 || i === line.length - 1;
          placed.push({
            x: line[i][0],
            y,
            text: line[i][1],
            size: line[i][2],
            font: `bold ${line[i][2]}px ${FONT}`,
            haloFont: `bold ${line[i][2] + 1}px ${FONT}`,
            edge: isEdge
          });
        }
      }
      y -= rowH;
    }

    // Color grading & radial distance matching love.py
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      const rad = Math.min(1.0, Math.hypot(p.x / (16 * SC), (p.y - cy) / (14.5 * SC)));
      let base = mix(WINE, CRIMSON, 0.25 + 0.75 * rad);
      base = mix(base, BLOOD, rng() * 0.35 + (p.edge ? 0.3 : 0));
      p.color = [Math.min(1, base[0]), Math.min(1, base[1]), Math.min(1, base[2])];
      p.colorCss = rgbCss(p.color);
      p.shadowCss = rgbCss(dim(p.color, 0.30));
      p.haloCss = rgbCss(dim(p.color, 0.20));
      p.rad = rad;
      p.dx = (rng() * 20 - 10) * scaleFactor;
      p.sortJitter = rng() * 0.08;
      // Animation runtime state
      p.spawned = false;
      p.f = 0;
      p.settled = false;
      p.shimmerUntil = 0;
    }

    const edgeItems = placed.filter((p) => p.edge);
    const innerItems = placed.filter((p) => !p.edge);

    edgeItems.sort((a, b) => {
      const angA = ((Math.atan2(a.x, a.y - cy) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const angB = ((Math.atan2(b.x, b.y - cy) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      return angA - angB;
    });
    innerItems.sort((a, b) => -a.rad + a.sortJitter - (-b.rad + b.sortJitter));

    return {
      items: edgeItems.concat(innerItems),
      lift,
      scaleFactor
    };
  }

  /**
   * Main Canvas Engine Class for Section 2 Multilingual Love Heart Background
   */
  class MultilingualLoveHeart {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.reducedMotion = Boolean(options.reducedMotion);
      this.paused = false;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = 1;
      this.presence = 0;

      this.items = [];
      this.lift = LIFT;
      this.scaleFactor = 1;

      // Spawn & shimmer state matching love.py
      this.started = false;
      this.spawnIndex = 0;
      this.spawnAcc = 0;
      this.spawnRate = 1;
      this.allSettled = false;
      this.nextShimmerAt = 0;
      this.shimmerRng = createRng(99);

      this.rafId = null;
      this.lastTickTime = 0;
      this.resizeTimer = null;

      this.handleResize = this.handleResize.bind(this);
      this.tick = this.tick.bind(this);

      this.init();
    }

    init() {
      this.resizeCanvas();
      this.rebuildLayout(false);
      window.addEventListener('resize', this.handleResize, { passive: true });
      window.addEventListener('orientationchange', this.handleResize, { passive: true });

      if (this.reducedMotion) {
        this.settleAllImmediately();
        this.render(performance.now());
      } else if (this.presence > 0.01) {
        this.start();
      }
    }

    resizeCanvas() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(1, Math.round(rect.width || document.documentElement.clientWidth || window.innerWidth));
      this.height = Math.max(1, Math.round(rect.height || window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, this.width <= 680 ? 1.5 : 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    rebuildLayout(preserveProgress) {
      const prevRatio =
        preserveProgress && this.items.length > 0 ? this.spawnIndex / this.items.length : 0;
      const wasSettled = preserveProgress && this.allSettled;

      const built = buildHeartLayout(this.ctx, this.width, this.height);
      this.items = built.items;
      this.lift = built.lift;
      this.scaleFactor = built.scaleFactor;
      this.spawnRate = this.items.length / ((DURATION * 1000) / TICK);

      if (this.reducedMotion || wasSettled) {
        this.settleAllImmediately();
      } else if (preserveProgress && prevRatio > 0) {
        const count = Math.min(this.items.length, Math.floor(prevRatio * this.items.length));
        this.spawnIndex = count;
        for (let i = 0; i < count; i++) {
          this.items[i].spawned = true;
          this.items[i].f = ANIM;
          this.items[i].settled = true;
        }
        this.allSettled = count >= this.items.length;
      } else {
        this.spawnIndex = 0;
        this.spawnAcc = 0;
        this.allSettled = false;
      }
    }

    settleAllImmediately() {
      this.started = true;
      this.spawnIndex = this.items.length;
      this.allSettled = true;
      for (let i = 0; i < this.items.length; i++) {
        this.items[i].spawned = true;
        this.items[i].f = ANIM;
        this.items[i].settled = true;
      }
    }

    handleResize() {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => {
        const prevW = this.width;
        const prevH = this.height;
        const rect = this.canvas.getBoundingClientRect();
        const nextW = Math.max(1, Math.round(rect.width || document.documentElement.clientWidth || window.innerWidth));
        const nextH = Math.max(1, Math.round(rect.height || window.innerHeight));
        // Ignore minor mobile browser address-bar height-only jiggles during scroll
        if (nextW === prevW && Math.abs(nextH - prevH) < 110) return;

        this.resizeCanvas();
        this.rebuildLayout(true);
        this.render(performance.now());
      }, 150);
    }

    setPresence(nextPresence) {
      const clamped = clamp01(nextPresence);
      const wasVisible = this.presence > 0.01;
      const isVisible = clamped > 0.01;
      this.presence = clamped;

      if (this.reducedMotion) {
        this.render(performance.now());
        return;
      }

      if (isVisible && !wasVisible && !this.paused) {
        this.started = true;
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
        this.settleAllImmediately();
        this.render(performance.now());
      } else if (!this.paused && this.presence > 0.01) {
        this.start();
      }
    }

    setPaused(isPaused) {
      this.paused = Boolean(isPaused);
      if (this.paused) {
        this.stop();
      } else if (!this.reducedMotion && this.presence > 0.01) {
        this.lastTickTime = performance.now();
        this.start();
      }
    }

    start() {
      if (this.rafId !== null || this.reducedMotion || this.paused) return;
      this.lastTickTime = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    stepSimulation(now) {
      if (!this.allSettled) {
        // Spawn new phrases at exact love.py cadence
        if (this.spawnIndex < this.items.length) {
          this.spawnAcc += this.spawnRate;
          while (this.spawnAcc >= 1 && this.spawnIndex < this.items.length) {
            this.spawnAcc -= 1;
            const p = this.items[this.spawnIndex];
            p.spawned = true;
            p.f = 0;
            p.settled = false;
            this.spawnIndex += 1;
          }
        }

        // Advance active float-in animations
        let anyActive = false;
        for (let i = 0; i < this.spawnIndex; i++) {
          const p = this.items[i];
          if (!p.settled) {
            p.f += 1;
            if (p.f >= ANIM) {
              p.f = ANIM;
              p.settled = true;
            } else {
              anyActive = true;
            }
          }
        }

        if (this.spawnIndex >= this.items.length && !anyActive) {
          this.allSettled = true;
          this.nextShimmerAt = now + 140;
        }
      } else if (this.items.length > 0 && now >= this.nextShimmerAt) {
        // Post-render ambient shimmer matching love.py (every 140ms, lasts 260ms)
        const idx = Math.floor(this.shimmerRng() * this.items.length);
        this.items[idx].shimmerUntil = now + 260;
        this.nextShimmerAt = now + 140;
      }
    }

    tick(now) {
      if (this.paused || this.reducedMotion || this.presence <= 0.01) {
        this.rafId = null;
        return;
      }

      this.rafId = requestAnimationFrame(this.tick);
      if (now - this.lastTickTime < TICK) return;
      this.lastTickTime = now;

      this.stepSimulation(now);
      this.render(now);
    }

    render(now) {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);

      const presence = this.reducedMotion ? Math.max(this.presence, 0.85) : this.presence;
      if (presence <= 0.01 || this.items.length === 0) return;

      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      // Restrained atmospheric presence so Sarah's birthday message stays effortlessly readable
      const displayOpacity = presence * (this.width <= 680 ? 0.56 : 0.62);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = displayOpacity;

      const count = this.spawnIndex;
      const shOffX = 2 * this.scaleFactor;
      const shOffY = 3 * this.scaleFactor;

      for (let i = 0; i < count; i++) {
        const p = this.items[i];
        const x = p.x;
        const y = -p.y; // Invert math y to screen y (matching love.py's `-p["y"]`)

        if (p.settled) {
          // Settled state: shadow -> halo -> main (with optional ambient shimmer)
          ctx.font = p.font;
          ctx.fillStyle = p.shadowCss;
          ctx.fillText(p.text, x + shOffX, y + shOffY);

          ctx.font = p.haloFont;
          ctx.fillStyle = p.haloCss;
          ctx.fillText(p.text, x, y);

          ctx.font = p.font;
          if (!this.reducedMotion && p.shimmerUntil > now) {
            const rem = (p.shimmerUntil - now) / 260;
            const k = 0.6 * Math.sin(Math.PI * clamp01(rem));
            ctx.fillStyle = rgbCss(mix(p.color, FLASH, k));
          } else {
            ctx.fillStyle = p.colorCss;
          }
          ctx.fillText(p.text, x, y);
        } else {
          // Animated float-in state (cubic ease-out + arrival flash matching love.py)
          const u = clamp01(p.f / ANIM);
          const e = 1 - Math.pow(1 - u, 3);
          const hover = (1 - e) * this.lift;
          const px = x + p.dx * (1 - e);
          const py = y - hover;

          ctx.font = p.font;
          ctx.fillStyle = rgbCss(mix(BGC, dim(p.color, 0.30), e));
          ctx.fillText(p.text, x + shOffX, y + shOffY);

          ctx.font = p.haloFont;
          ctx.fillStyle = rgbCss(mix(BGC, dim(p.color, 0.20), e * e));
          ctx.fillText(p.text, px, py);

          const flash = 0.75 * Math.sin(Math.PI * clamp01((u - 0.55) / 0.45));
          const col = mix(mix(BGC, p.color, Math.pow(e, 1.5)), FLASH, flash);
          ctx.font = p.font;
          ctx.fillStyle = rgbCss(col);
          ctx.fillText(p.text, px, py);
        }
      }

      ctx.restore();
    }

    destroy() {
      this.stop();
      clearTimeout(this.resizeTimer);
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('orientationchange', this.handleResize);
    }
  }

  global.MultilingualLoveHeart = MultilingualLoveHeart;
})(window);
