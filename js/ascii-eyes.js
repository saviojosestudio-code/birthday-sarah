/**
 * ascii-eyes.js
 * Canvas-based Animated ASCII Feminine Eyes Engine for Section 2 (Main Message) —
 * upgraded to the exact vector-to-ASCII rasterization aesthetic of bouquet.js
 * and ascii-background.js for seamless visual consistency across the entire site.
 *
 * How it works:
 * - Paints sculptural, anatomically graceful feminine eyes (arched brows, upper
 *   eyelid crease, almond clipped eye aperture, soft shaded sclera, radial
 *   golden-amber irises with limbal rings, velvety pupils, twin starlight
 *   catchlights, winged eyeliner, and individual curled upper & lower lashes)
 *   onto a low-res offscreen canvas (1 pixel per character cell).
 * - Renders a soft blurred CRT glow underneath and converts every lit cell into
 *   a coloured ASCII glyph from ` .:-=+*cxoaX#%&@` with subtle living shimmer.
 * - Features natural asymmetric blinking (single & occasional double-blink),
 *   smooth lash sweep during closure, dreamy gaze drift, gentle damped pointer
 *   awareness, calm breathing motion, off-screen auto-sleep, and reduced-motion support.
 */

(function initAsciiEyesNamespace(global) {
  'use strict';

  const RAMP = ' .:-=+*cxoaX#%&@';
  const FPS = 30;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, t) => {
    const x = clamp((t - a) / (b - a || 1), 0, 1);
    return x * x * (3 - 2 * x);
  };

  /**
   * Natural asymmetric blink curve: fast graceful close, brief serene beat, softer open.
   */
  function evaluateBlinkCurve(progress) {
    if (progress <= 0 || progress >= 1) return 0;
    if (progress < 0.34) {
      const t = progress / 0.34;
      return Math.pow(Math.sin(t * Math.PI * 0.5), 1.45);
    }
    if (progress < 0.48) {
      return 1;
    }
    const t = (progress - 0.48) / 0.52;
    const inv = 1 - t;
    return inv * inv * (3 - 2 * inv);
  }

  /**
   * Anatomical curve definitions for one feminine eye in normalized local space:
   *   u in [-1, 1]: -1 = inner tear-duct corner, +1 = lifted outer corner
   *   v: vertical coordinate in units of eye half-width W (negative = up, positive = down)
   */
  function eyeBaselineV(u) {
    return -0.058 * u;
  }

  function upperLidOpenV(u) {
    const t = clamp((u + 1) * 0.5, 0, 1);
    const arch = Math.sin(Math.PI * Math.pow(t, 0.80));
    return eyeBaselineV(u) - 0.375 * arch;
  }

  function lowerLidOpenV(u) {
    const t = clamp((u + 1) * 0.5, 0, 1);
    const arch = Math.sin(Math.PI * Math.pow(t, 1.14));
    return eyeBaselineV(u) + 0.21 * arch;
  }

  function closedLidLineV(u) {
    const t = clamp((u + 1) * 0.5, 0, 1);
    return eyeBaselineV(u) * 0.42 + 0.095 * Math.sin(Math.PI * t);
  }

  function upperLidV(u, blink) {
    return lerp(upperLidOpenV(u), closedLidLineV(u), blink);
  }

  function lowerLidV(u, blink) {
    return lerp(lowerLidOpenV(u), closedLidLineV(u), blink);
  }

  function upperCreaseV(u, blink) {
    const t = clamp((u + 1) * 0.5, 0, 1);
    const offset = 0.13 + 0.052 * Math.sin(Math.PI * Math.pow(t, 0.90));
    return upperLidOpenV(u) - offset + blink * 0.13;
  }

  function browCenterV(u, browLift) {
    const bt = clamp((u + 1.14) / 2.54, 0, 1);
    const archRise = Math.sin(Math.PI * Math.pow(bt, 0.72));
    const tailDrop = Math.pow(Math.max(0, (bt - 0.62) / 0.38), 1.40);
    return -0.78 - 0.23 * archRise + 0.185 * tailDrop - browLift;
  }

  function browHalfThick(u) {
    const bt = clamp((u + 1.14) / 2.54, 0, 1);
    const headFade = smooth(0, 0.12, bt);
    const taper = lerp(0.056, 0.011, Math.pow(bt, 0.86));
    const tailFade = 1 - smooth(0.84, 1.0, bt) * 0.85;
    return taper * headFade * tailFade;
  }

  /**
   * Main Canvas Engine Class (preserves public API used by main.js & parallax.js)
   */
  class AsciiFeminineEyes {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.off = document.createElement('canvas');
      this.octx = this.off.getContext('2d', { willReadFrequently: true });

      this.reducedMotion = Boolean(options.reducedMotion);
      this.paused = false;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = 1;
      this.deviceTier = 'desktop';

      // ASCII grid metrics matching bouquet.js & ascii-background.js
      this.cols = 0;
      this.rows = 0;
      this.cellW = 6;
      this.cellH = 10;
      this.fontSize = 10;
      this.fontString = 'bold 10px Menlo, Consolas, "DejaVu Sans Mono", monospace';
      this.styleCache = new Map();

      // Scroll-driven presence from parallax.js
      this.presence = 0;

      // Natural blinking state
      this.blink = 0;
      this.blinkActive = false;
      this.blinkElapsed = 0;
      this.blinkDuration = 0.31;
      this.nextBlinkIn = 2.6;
      this.pendingDoubleBlink = false;

      // Subtle expressive gaze & micro-movement
      this.gazeX = 0;
      this.gazeY = 0;
      this.targetGazeX = 0;
      this.targetGazeY = 0;
      this.nextGazeShiftIn = 3.0;

      // Gentle damped pointer tracking
      this.pointerNormX = 0;
      this.pointerNormY = 0;
      this.pointerActive = false;

      this.rafId = null;
      this.lastFrameTime = 0;
      this.lastDrawTime = 0;
      this.elapsedTime = 0;
      this.resizeTimer = null;

      this.handleResize = this.handleResize.bind(this);
      this.handlePointerMove = this.handlePointerMove.bind(this);
      this.handlePointerLeave = this.handlePointerLeave.bind(this);
      this.tick = this.tick.bind(this);

      this.init();
    }

    init() {
      this.resizeCanvas();
      this.bindEvents();
      this.render(0);

      if (!this.reducedMotion && this.presence > 0.01) {
        this.start();
      }
    }

    getDeviceTier(w) {
      if (w <= 680) return 'mobile';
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
      this.width = Math.max(1, Math.round(rect.width || window.innerWidth));
      this.height = Math.max(1, Math.round(rect.height || window.innerHeight));
      this.deviceTier = this.getDeviceTier(this.width);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Exact same crisp monospace cell sizing formula as bouquet.js & ascii-background.js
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

    bindEvents() {
      window.addEventListener('resize', this.handleResize, { passive: true });
      window.addEventListener('mousemove', this.handlePointerMove, { passive: true });
      window.addEventListener('mouseleave', this.handlePointerLeave, { passive: true });
    }

    handleResize() {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => {
        this.resizeCanvas();
        this.render(this.elapsedTime);
      }, 150);
    }

    handlePointerMove(e) {
      if (this.reducedMotion) return;
      this.pointerNormX = clamp((e.clientX / Math.max(1, this.width) - 0.5) * 2, -1, 1);
      this.pointerNormY = clamp((e.clientY / Math.max(1, this.height) - 0.5) * 2, -1, 1);
      this.pointerActive = true;
    }

    handlePointerLeave() {
      this.pointerActive = false;
    }

    setPresence(nextPresence) {
      const clamped = clamp(nextPresence, 0, 1);
      const wasVisible = this.presence > 0.01;
      const isVisible = clamped > 0.01;
      this.presence = clamped;

      if (this.reducedMotion) {
        this.render(0);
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
        this.blink = 0;
        this.gazeX = 0;
        this.gazeY = 0;
        this.render(0);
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
      // 1. Natural blinking schedule (with occasional delicate double-blink or slow dreamy blink)
      if (this.blinkActive) {
        this.blinkElapsed += dt;
        const progress = this.blinkElapsed / this.blinkDuration;
        if (progress >= 1) {
          this.blinkActive = false;
          this.blink = 0;
          if (this.pendingDoubleBlink) {
            this.pendingDoubleBlink = false;
            this.nextBlinkIn = 0.24 + Math.random() * 0.14;
          } else {
            this.nextBlinkIn = 3.2 + Math.random() * 3.4;
          }
        } else {
          this.blink = evaluateBlinkCurve(progress);
        }
      } else {
        this.nextBlinkIn -= dt;
        if (this.nextBlinkIn <= 0) {
          this.blinkActive = true;
          this.blinkElapsed = 0;
          const isSlowDreamy = Math.random() < 0.24;
          this.blinkDuration = isSlowDreamy
            ? 0.42 + Math.random() * 0.12
            : 0.28 + Math.random() * 0.08;
          this.pendingDoubleBlink = !isSlowDreamy && Math.random() < 0.22;
        }
      }

      // 2. Subtle dreamy gaze drift + gentle damped pointer tracking
      this.nextGazeShiftIn -= dt;
      if (this.nextGazeShiftIn <= 0) {
        if (Math.random() < 0.42) {
          this.targetGazeX = (Math.random() - 0.5) * 0.06;
          this.targetGazeY = (Math.random() - 0.5) * 0.025;
        } else {
          this.targetGazeX = (Math.random() - 0.5) * 0.24;
          this.targetGazeY = (Math.random() - 0.5) * 0.075;
        }
        this.nextGazeShiftIn = 2.8 + Math.random() * 3.2;
      }

      const pointerGazeX = this.pointerActive ? this.pointerNormX * 0.09 : 0;
      const pointerGazeY = this.pointerActive ? this.pointerNormY * 0.038 : 0;

      const goalX = clamp(this.targetGazeX + pointerGazeX, -0.19, 0.19);
      const goalY = clamp(this.targetGazeY + pointerGazeY, -0.065, 0.055);

      const gazeSmoothing = 1 - Math.exp(-dt * 2.6);
      this.gazeX = lerp(this.gazeX, goalX, gazeSmoothing);
      this.gazeY = lerp(this.gazeY, goalY, gazeSmoothing);
    }

    /**
     * Paints a single sculptural, photorealistic feminine eye in vector shapes onto the
     * low-res offscreen pixel-cell buffer.
     */
    drawSingleVectorEye(g, cx, cy, W, side, blink, gazeX, gazeY, browLift, time) {
      g.save();
      g.translate(cx, cy);
      // Mirror horizontally by `side` (-1 = left eye, +1 = right eye) so inner corner is always u = -1
      g.scale(side, 1);

      const SAMPLES = 44;

      // -----------------------------------------------------------------------
      // 1. Sculpted Arched Feminine Eyebrow (softly tapered silhouette)
      // -----------------------------------------------------------------------
      g.beginPath();
      for (let i = 0; i <= SAMPLES; i++) {
        const u = lerp(-1.14, 1.40, i / SAMPLES);
        const y = (browCenterV(u, browLift) - browHalfThick(u)) * W;
        i === 0 ? g.moveTo(u * W, y) : g.lineTo(u * W, y);
      }
      for (let i = SAMPLES; i >= 0; i--) {
        const u = lerp(-1.14, 1.40, i / SAMPLES);
        const y = (browCenterV(u, browLift) + browHalfThick(u)) * W;
        g.lineTo(u * W, y);
      }
      g.closePath();

      const browGrad = g.createLinearGradient(-1.14 * W, 0, 1.40 * W, 0);
      browGrad.addColorStop(0.0, 'rgba(138, 102, 46, 0.25)');
      browGrad.addColorStop(0.18, 'rgba(196, 152, 74, 0.78)');
      browGrad.addColorStop(0.60, 'rgba(222, 180, 98, 0.85)');
      browGrad.addColorStop(0.88, 'rgba(194, 150, 74, 0.62)');
      browGrad.addColorStop(1.0, 'rgba(140, 104, 48, 0.15)');
      g.fillStyle = browGrad;
      g.fill();

      // Subtle brow highlight along arch underside
      g.beginPath();
      for (let i = 0; i <= 28; i++) {
        const u = lerp(-0.55, 1.15, i / 28);
        const y = (browCenterV(u, browLift) + browHalfThick(u) + 0.032) * W;
        i === 0 ? g.moveTo(u * W, y) : g.lineTo(u * W, y);
      }
      g.strokeStyle = 'rgba(166, 128, 62, 0.24)';
      g.lineWidth = Math.max(2, W * 0.022);
      g.lineCap = 'round';
      g.stroke();

      // -----------------------------------------------------------------------
      // 2. Delicate Upper Eyelid Crease (graceful 3D feminine depth)
      // -----------------------------------------------------------------------
      g.beginPath();
      for (let i = 0; i <= 32; i++) {
        const u = lerp(-0.84, 0.94, i / 32);
        const y = upperCreaseV(u, blink) * W;
        i === 0 ? g.moveTo(u * W, y) : g.lineTo(u * W, y);
      }
      const creaseGrad = g.createLinearGradient(-0.84 * W, 0, 0.94 * W, 0);
      creaseGrad.addColorStop(0.0, 'rgba(140, 104, 46, 0.0)');
      creaseGrad.addColorStop(0.25, 'rgba(176, 134, 62, 0.45)');
      creaseGrad.addColorStop(0.70, 'rgba(196, 152, 76, 0.48)');
      creaseGrad.addColorStop(1.0, 'rgba(140, 104, 46, 0.0)');
      g.strokeStyle = creaseGrad;
      g.lineWidth = Math.max(2.2, W * 0.024);
      g.lineCap = 'round';
      g.stroke();

      // -----------------------------------------------------------------------
      // 3. Clipped Almond Eye Aperture: Sclera, Radial Golden Iris, Pupil & Catchlights
      // -----------------------------------------------------------------------
      if (blink < 0.95) {
        const openFade = 1 - smooth(0.68, 0.95, blink);

        g.save();
        g.beginPath();
        for (let i = 0; i <= SAMPLES; i++) {
          const u = lerp(-1.0, 1.0, i / SAMPLES);
          const y = upperLidV(u, blink) * W;
          i === 0 ? g.moveTo(u * W, y) : g.lineTo(u * W, y);
        }
        for (let i = SAMPLES; i >= 0; i--) {
          const u = lerp(-1.0, 1.0, i / SAMPLES);
          const y = lowerLidV(u, blink) * W;
          g.lineTo(u * W, y);
        }
        g.closePath();
        g.clip();

        // 3A. Softly shaded warm champagne-ivory sclera (subtle 3D spherical shading)
        const scleraGrad = g.createRadialGradient(
          0,
          0.02 * W,
          W * 0.14,
          0,
          0,
          W * 1.05
        );
        scleraGrad.addColorStop(0.0, `rgba(176, 152, 108, ${(0.34 * openFade).toFixed(3)})`);
        scleraGrad.addColorStop(0.62, `rgba(128, 104, 66, ${(0.24 * openFade).toFixed(3)})`);
        scleraGrad.addColorStop(1.0, `rgba(72, 54, 28, ${(0.16 * openFade).toFixed(3)})`);
        g.fillStyle = scleraGrad;
        g.fillRect(-W * 1.1, -W * 0.6, W * 2.2, W * 1.2);

        // Delicate glowing inner tear-duct highlight
        const ductGrad = g.createRadialGradient(-0.88 * W, 0.04 * W, 0, -0.88 * W, 0.04 * W, W * 0.22);
        ductGrad.addColorStop(0, `rgba(232, 198, 134, ${(0.42 * openFade).toFixed(3)})`);
        ductGrad.addColorStop(1, 'rgba(232, 198, 134, 0)');
        g.fillStyle = ductGrad;
        g.beginPath();
        g.arc(-0.88 * W, 0.04 * W, W * 0.22, 0, Math.PI * 2);
        g.fill();

        // 3B. Synchronized Iris (tucked gracefully ~12% under upper lid for soulful expression)
        const ix = gazeX * side * W;
        const iy = (-0.055 + gazeY) * W;
        const rIris = 0.335 * W;

        // Deep bronze-amber iris base with luminous lower-right golden refraction crescent
        const irisGrad = g.createRadialGradient(
          ix + 0.06 * side * W,
          iy + 0.09 * W,
          rIris * 0.16,
          ix,
          iy,
          rIris
        );
        irisGrad.addColorStop(0.0, `rgba(246, 206, 108, ${(0.95 * openFade).toFixed(3)})`);
        irisGrad.addColorStop(0.50, `rgba(222, 162, 46, ${(0.88 * openFade).toFixed(3)})`);
        irisGrad.addColorStop(0.84, `rgba(156, 98, 24, ${(0.78 * openFade).toFixed(3)})`);
        irisGrad.addColorStop(1.0, `rgba(68, 38, 10, ${(0.90 * openFade).toFixed(3)})`);
        g.fillStyle = irisGrad;
        g.beginPath();
        g.arc(ix, iy, rIris, 0, Math.PI * 2);
        g.fill();

        // Radial iris fibers (gives shimmering botanical/starlight depth when rasterized to ASCII)
        const fiberCount = 24;
        for (let fi = 0; fi < fiberCount; fi++) {
          const ang = (fi / fiberCount) * Math.PI * 2;
          const shimmer = 0.55 + 0.45 * Math.sin(ang * 3 + time * 0.8 + side);
          const innerR = rIris * 0.36;
          const outerR = rIris * (0.82 + 0.08 * (fi % 2));
          g.strokeStyle =
            fi % 2 === 0
              ? `rgba(255, 228, 148, ${(0.34 * shimmer * openFade).toFixed(3)})`
              : `rgba(110, 62, 14, ${(0.45 * openFade).toFixed(3)})`;
          g.lineWidth = Math.max(1.5, W * 0.015);
          g.beginPath();
          g.moveTo(ix + Math.cos(ang) * innerR, iy + Math.sin(ang) * innerR);
          g.lineTo(ix + Math.cos(ang) * outerR, iy + Math.sin(ang) * outerR);
          g.stroke();
        }

        // Crisp limbal ring outline framing the iris
        g.strokeStyle = `rgba(38, 20, 6, ${(0.85 * openFade).toFixed(3)})`;
        g.lineWidth = Math.max(2.6, W * 0.032);
        g.beginPath();
        g.arc(ix, iy, rIris * 0.96, 0, Math.PI * 2);
        g.stroke();

        // 3C. Deep Velvety Pupil (punches clean dark center so ASCII cells go dark inside!)
        g.save();
        g.globalCompositeOperation = 'destination-out';
        g.fillStyle = 'rgba(0, 0, 0, 0.92)';
        g.beginPath();
        g.arc(ix, iy, rIris * 0.39, 0, Math.PI * 2);
        g.fill();
        g.restore();

        // Subtle warm ring right around pupil edge
        g.strokeStyle = `rgba(244, 198, 92, ${(0.55 * openFade).toFixed(3)})`;
        g.lineWidth = Math.max(1.6, W * 0.018);
        g.beginPath();
        g.arc(ix, iy, rIris * 0.41, 0, Math.PI * 2);
        g.stroke();

        // 3D. Upper Eyelid Cast Shadow across the top of sclera & iris (adds realistic depth)
        const shadowGrad = g.createLinearGradient(0, -0.40 * W, 0, -0.04 * W);
        shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
        shadowGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
        shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = shadowGrad;
        g.fillRect(-W * 1.05, -W * 0.48, W * 2.1, W * 0.48);

        // 3E. Twin Radiant Starlight Catchlights (consistent upper-left light source on both eyes!)
        const twinkle = this.reducedMotion ? 0.95 : 0.88 + 0.12 * Math.sin(time * 2.1 + side);
        const c1x = ix - 0.105 * side * W;
        const c1y = iy - 0.115 * W;
        const c1r = Math.max(4, W * 0.068);
        const catchGrad1 = g.createRadialGradient(c1x, c1y, 0, c1x, c1y, c1r * 1.45);
        catchGrad1.addColorStop(0, `rgba(255, 250, 232, ${(1.0 * twinkle * openFade).toFixed(3)})`);
        catchGrad1.addColorStop(0.55, `rgba(255, 236, 178, ${(0.82 * twinkle * openFade).toFixed(3)})`);
        catchGrad1.addColorStop(1, 'rgba(255, 224, 140, 0)');
        g.fillStyle = catchGrad1;
        g.beginPath();
        g.arc(c1x, c1y, c1r * 1.45, 0, Math.PI * 2);
        g.fill();

        // Secondary delicate lower-right shimmer glint
        const c2x = ix + 0.115 * side * W;
        const c2y = iy + 0.12 * W;
        const c2r = Math.max(2.6, W * 0.036);
        g.fillStyle = `rgba(255, 240, 198, ${(0.78 * openFade).toFixed(3)})`;
        g.beginPath();
        g.arc(c2x, c2y, c2r, 0, Math.PI * 2);
        g.fill();

        g.restore();
      }

      // -----------------------------------------------------------------------
      // 4. Soft Lower Eyelid Contour & Delicate Outer Lower Lashes
      // -----------------------------------------------------------------------
      if (blink < 0.88) {
        const lowerFade = 1 - smooth(0.55, 0.88, blink);

        g.beginPath();
        for (let i = 0; i <= 36; i++) {
          const u = lerp(-0.96, 0.98, i / 36);
          const y = lowerLidV(u, blink) * W;
          i === 0 ? g.moveTo(u * W, y) : g.lineTo(u * W, y);
        }
        const lowerGrad = g.createLinearGradient(-W, 0, W, 0);
        lowerGrad.addColorStop(0.0, `rgba(164, 128, 66, ${(0.25 * lowerFade).toFixed(3)})`);
        lowerGrad.addColorStop(0.45, `rgba(204, 166, 94, ${(0.64 * lowerFade).toFixed(3)})`);
        lowerGrad.addColorStop(0.85, `rgba(218, 178, 102, ${(0.58 * lowerFade).toFixed(3)})`);
        lowerGrad.addColorStop(1.0, `rgba(164, 128, 66, ${(0.22 * lowerFade).toFixed(3)})`);
        g.strokeStyle = lowerGrad;
        g.lineWidth = Math.max(2.2, W * 0.025);
        g.lineCap = 'round';
        g.stroke();

        // Whisper-delicate curved lower lashes along the outer lower lid
        const lowerLashCount = this.deviceTier === 'mobile' ? 7 : 11;
        for (let li = 0; li < lowerLashCount; li++) {
          const lt = li / Math.max(1, lowerLashCount - 1);
          const u0 = lerp(-0.24, 0.86, lt);
          const x0 = u0 * W;
          const y0 = lowerLidV(u0, blink) * W;
          const len = W * lerp(0.065, 0.115, Math.sin(lt * Math.PI * 0.85));
          const sweep = lerp(0.18, 0.65, lt);

          g.strokeStyle = `rgba(184, 146, 78, ${(0.42 * lowerFade).toFixed(3)})`;
          g.lineWidth = Math.max(1.6, W * 0.014);
          g.beginPath();
          g.moveTo(x0, y0);
          g.quadraticCurveTo(
            x0 + sweep * len * 0.45,
            y0 + len * 0.65,
            x0 + sweep * len,
            y0 + len
          );
          g.stroke();
        }
      }

      // -----------------------------------------------------------------------
      // 5. Sculpted Upper Eyeliner + Winged Outer Flick (tapered Bézier ribbon)
      // -----------------------------------------------------------------------
      g.beginPath();
      // Top edge of eyeliner ribbon (thickens gently toward the outer winged corner)
      for (let i = 0; i <= SAMPLES; i++) {
        const t = i / SAMPLES;
        const u = lerp(-0.98, 1.0, t);
        const thick = W * (0.016 + 0.036 * Math.pow(t, 1.25)) * lerp(1.0, 0.58, blink);
        const y = upperLidV(u, blink) * W - thick;
        i === 0 ? g.moveTo(u * W, y) : g.lineTo(u * W, y);
      }
      // Graceful winged cat-eye tip sweeping subtly upward (relaxes softly on blink)
      const wingEndX = lerp(1.24, 1.12, blink) * W;
      const wingEndY = (upperLidV(1.0, blink) - 0.125 * (1 - blink * 0.92)) * W;
      g.quadraticCurveTo(1.12 * W, (upperLidV(1.0, blink) - 0.04 * (1 - blink)) * W, wingEndX, wingEndY);
      g.quadraticCurveTo(1.10 * W, (upperLidV(1.0, blink) + 0.01) * W, 1.0 * W, upperLidV(1.0, blink) * W);

      // Lower edge of eyeliner ribbon back to inner tear-duct corner
      for (let i = SAMPLES; i >= 0; i--) {
        const t = i / SAMPLES;
        const u = lerp(-0.98, 1.0, t);
        const y = upperLidV(u, blink) * W + W * 0.012;
        g.lineTo(u * W, y);
      }
      g.closePath();

      const linerGrad = g.createLinearGradient(-W, 0, 1.24 * W, 0);
      linerGrad.addColorStop(0.0, 'rgba(196, 152, 74, 0.68)');
      linerGrad.addColorStop(0.32, 'rgba(242, 200, 104, 0.95)');
      linerGrad.addColorStop(0.80, 'rgba(252, 220, 134, 0.98)');
      linerGrad.addColorStop(1.0, 'rgba(224, 178, 86, 0.78)');
      g.fillStyle = linerGrad;
      g.fill();

      // -----------------------------------------------------------------------
      // 6. Lush, Individual Curved Feminine Upper Eyelashes
      // -----------------------------------------------------------------------
      const lashCount = this.deviceTier === 'mobile' ? 16 : 24;
      for (let li = 0; li < lashCount; li++) {
        const lt = li / Math.max(1, lashCount - 1); // 0 = inner-mid, 1 = lush outer wing
        const u0 = lerp(-0.62, 1.0, lt);
        const x0 = u0 * W;
        const y0 = upperLidV(u0, blink) * W;

        // Graceful feminine length profile: airy inner lashes -> lush long outer sweep
        const archLen = 0.42 + 0.58 * Math.sin(Math.pow(lt, 0.78) * Math.PI * 0.88);
        const outerSweepBoost = smooth(0.45, 0.96, lt) * 0.34;
        const baseLen = (0.11 + 0.12 * archLen + 0.095 * outerSweepBoost) * W;
        const lashLen = lerp(baseLen, baseLen * 0.76, blink);

        // Fan direction: inner lashes sweep subtly up; outer lashes fan gracefully outward
        const outward = lerp(-0.08, 1.15, Math.pow(lt, 0.92));
        // During blink, lashes sweep cleanly downward along the serene closed eyelid arc
        const vertDir = lerp(-0.98, 0.78, Math.pow(blink, 1.12));
        const curl = lerp(-0.28, 0.14, blink);
        const flutter = this.reducedMotion ? 0 : Math.sin(time * 1.15 + li * 0.52 + side) * 0.025;

        const cpx = x0 + outward * 0.48 * lashLen;
        const cpy = y0 + vertDir * 0.58 * lashLen;
        const tipX = x0 + (outward + 0.28 * (0.35 + lt)) * lashLen;
        const tipY = y0 + (vertDir + curl + flutter) * lashLen;

        // Draw tapering lash stroke with warm gold root -> soft champagne tip
        const lashGrad = g.createLinearGradient(x0, y0, tipX, tipY);
        lashGrad.addColorStop(0.0, `rgba(248, 210, 114, ${lerp(0.68, 0.96, lt).toFixed(3)})`);
        lashGrad.addColorStop(0.55, `rgba(232, 198, 134, ${lerp(0.52, 0.82, lt).toFixed(3)})`);
        lashGrad.addColorStop(1.0, 'rgba(196, 158, 92, 0.12)');

        g.strokeStyle = lashGrad;
        g.lineWidth = Math.max(1.8, W * lerp(0.015, 0.025, lt));
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(cpx, cpy, tipX, tipY);
        g.stroke();
      }

      g.restore();
    }

    /**
     * Master Canvas Render Frame — exact vector-to-ASCII + CRT bloom pipeline
     * matching bouquet.js and ascii-background.js.
     */
    render(time) {
      const ctx = this.ctx;
      const octx = this.octx;
      const cols = this.cols;
      const rows = this.rows;

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);

      const presence = this.reducedMotion ? Math.max(this.presence, 0.85) : this.presence;
      if (presence <= 0.01 || cols <= 0 || rows <= 0) return;

      // Responsive sculptural eye sizing
      const targetSpan =
        this.deviceTier === 'mobile'
          ? this.width * 0.94
          : this.deviceTier === 'tablet'
            ? Math.min(this.width * 0.88, 760)
            : Math.min(this.width * 0.80, 1020);

      const W = clamp(targetSpan / 6.72, 48, 154);
      const eyeOffsetX = W * 1.94;
      const centerX = this.width * 0.5;
      const breathY = this.reducedMotion ? 0 : Math.sin(time * 0.78) * 2.6;
      const centerY = this.height * (this.deviceTier === 'mobile' ? 0.49 : 0.50) + breathY;

      const blink = this.reducedMotion ? 0 : this.blink;
      const gazeX = this.reducedMotion ? 0 : this.gazeX;
      const gazeY = this.reducedMotion ? 0 : this.gazeY;
      const browLift =
        (this.reducedMotion ? 0 : Math.sin(time * 0.78 - 0.5) * 0.012) -
        gazeY * 0.25 +
        blink * 0.016;

      // 1. Paint vector feminine eyes onto transparent low-res offscreen pixel-cell buffer
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.clearRect(0, 0, cols, rows);
      octx.setTransform(1 / this.cellW, 0, 0, 1 / this.cellH, 0, 0);

      // Left eye (side = -1) & Right eye (side = +1)
      this.drawSingleVectorEye(octx, centerX - eyeOffsetX, centerY, W, -1, blink, gazeX, gazeY, browLift, time);
      this.drawSingleVectorEye(octx, centerX + eyeOffsetX, centerY, W, 1, blink, gazeX, gazeY, browLift, time);

      const data = octx.getImageData(0, 0, cols, rows).data;

      // Restrained atmospheric alpha so the eyes glow cinematically while keeping Sarah's letter crystal-clear
      const displayOpacity = presence * (this.deviceTier === 'mobile' ? 0.52 : 0.58);

      // 2. Soft blurred CRT bloom underneath the ASCII glyphs (exact bouquet.js style)
      ctx.save();
      ctx.globalAlpha = 0.42 * displayOpacity;
      ctx.filter = `blur(${Math.round(this.cellH * 0.4)}px)`;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.off, 0, 0, cols * this.cellW, rows * this.cellH);
      ctx.restore();

      // 3. Crisp coloured ASCII glyph pass (exact bouquet.js ramp, luminance curve & shimmer)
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

          // Premultiply brightness by pixel alpha so feathered edges taper cleanly into RAMP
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
      window.removeEventListener('mousemove', this.handlePointerMove);
      window.removeEventListener('mouseleave', this.handlePointerLeave);
    }
  }

  global.AsciiFeminineEyes = AsciiFeminineEyes;
})(window);
