/**
 * cursor.js
 * Custom romantic stardust cursor for desktop fine-pointer devices.
 * Combines an instant luminous star-core, a softly lagging golden halo ring,
 * section-adaptive color tinting, interactive hover feedback, and a subtle
 * JetBrains Mono ASCII sparkle trail.
 */

(function initCursorNamespace(global) {
  'use strict';

  const SPARKLE_GLYPHS = ['✦', '✧', '·', '*', '°'];
  const INTERACTIVE_SELECTOR =
    'a, button, [role="button"], .music-toggle, .gallery-item, .gallery-card, input, textarea, select';

  const SECTION_THEMES = {
    hero: {
      accent: '#ffd86b',
      glow: 'rgba(255, 214, 102, 0.55)',
      ring: 'rgba(248, 221, 148, 0.52)'
    },
    message: {
      accent: '#ff9fb8',
      glow: 'rgba(255, 140, 172, 0.52)',
      ring: 'rgba(255, 178, 198, 0.48)'
    },
    pictures: {
      accent: '#ffe39a',
      glow: 'rgba(245, 200, 105, 0.5)',
      ring: 'rgba(232, 207, 160, 0.48)'
    },
    ending: {
      accent: '#ffabd0',
      glow: 'rgba(255, 158, 201, 0.55)',
      ring: 'rgba(255, 214, 140, 0.5)'
    }
  };

  class MagicalCursor {
    constructor(options = {}) {
      this.reducedMotion = Boolean(options.reducedMotion);
      this.isFinePointer =
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(hover: hover) and (pointer: fine)').matches
          : false;

      this.enabled = this.isFinePointer && !this.reducedMotion;
      this.isPaused = false;
      this.isVisible = false;
      this.isHovering = false;
      this.isPressed = false;
      this.currentSection = 'hero';

      this.targetX = -100;
      this.targetY = -100;
      this.ringX = -100;
      this.ringY = -100;
      this.lastSparkleX = -100;
      this.lastSparkleY = -100;
      this.lastSparkleTime = 0;

      this.rafId = null;
      this.activeSparkles = 0;
      this.maxSparkles = 14;
      this.cleanupTimers = new Set();

      this.rootEl = null;
      this.dotEl = null;
      this.ringEl = null;
      this.trailLayerEl = null;

      this.handleMouseMove = this.handleMouseMove.bind(this);
      this.handleMouseDown = this.handleMouseDown.bind(this);
      this.handleMouseUp = this.handleMouseUp.bind(this);
      this.handleMouseLeave = this.handleMouseLeave.bind(this);
      this.handleMouseEnter = this.handleMouseEnter.bind(this);
      this.handleWindowBlur = this.handleWindowBlur.bind(this);
      this.tick = this.tick.bind(this);

      if (this.enabled) {
        this.mount();
      }
    }

    mount() {
      if (this.rootEl) return;

      const root = document.createElement('div');
      root.className = 'magic-cursor';
      root.setAttribute('aria-hidden', 'true');

      const trailLayer = document.createElement('div');
      trailLayer.className = 'magic-cursor__trail';

      const ring = document.createElement('div');
      ring.className = 'magic-cursor__ring';

      const dot = document.createElement('div');
      dot.className = 'magic-cursor__dot';

      root.appendChild(trailLayer);
      root.appendChild(ring);
      root.appendChild(dot);
      document.body.appendChild(root);

      this.rootEl = root;
      this.trailLayerEl = trailLayer;
      this.ringEl = ring;
      this.dotEl = dot;

      this.applySectionTheme('hero');

      window.addEventListener('mousemove', this.handleMouseMove, { passive: true });
      window.addEventListener('mousedown', this.handleMouseDown, { passive: true });
      window.addEventListener('mouseup', this.handleMouseUp, { passive: true });
      document.addEventListener('mouseleave', this.handleMouseLeave, { passive: true });
      document.addEventListener('mouseenter', this.handleMouseEnter, { passive: true });
      window.addEventListener('blur', this.handleWindowBlur, { passive: true });
    }

    unmount() {
      this.stopLoop();
      this.cleanupTimers.forEach((id) => clearTimeout(id));
      this.cleanupTimers.clear();
      this.activeSparkles = 0;

      window.removeEventListener('mousemove', this.handleMouseMove);
      window.removeEventListener('mousedown', this.handleMouseDown);
      window.removeEventListener('mouseup', this.handleMouseUp);
      document.removeEventListener('mouseleave', this.handleMouseLeave);
      document.removeEventListener('mouseenter', this.handleMouseEnter);
      window.removeEventListener('blur', this.handleWindowBlur);

      document.body.classList.remove('has-custom-cursor');
      if (this.rootEl && this.rootEl.parentNode) {
        this.rootEl.parentNode.removeChild(this.rootEl);
      }

      this.rootEl = null;
      this.trailLayerEl = null;
      this.ringEl = null;
      this.dotEl = null;
      this.isVisible = false;
    }

    applySectionTheme(sectionId) {
      const theme = SECTION_THEMES[sectionId] || SECTION_THEMES.hero;
      this.currentSection = sectionId;
      if (!this.rootEl) return;

      this.rootEl.style.setProperty('--cursor-accent', theme.accent);
      this.rootEl.style.setProperty('--cursor-glow', theme.glow);
      this.rootEl.style.setProperty('--cursor-ring', theme.ring);
    }

    detectSectionFromTarget(target) {
      if (!target || typeof target.closest !== 'function') return;
      const section = target.closest('section[id]');
      const sectionId = section ? section.id : null;
      if (sectionId && SECTION_THEMES[sectionId] && sectionId !== this.currentSection) {
        this.applySectionTheme(sectionId);
      }
    }

    updateInteractiveState(target) {
      const interactive =
        target && typeof target.closest === 'function'
          ? Boolean(target.closest(INTERACTIVE_SELECTOR))
          : false;

      if (interactive !== this.isHovering) {
        this.isHovering = interactive;
        if (this.rootEl) {
          this.rootEl.classList.toggle('is-hovering', interactive);
        }
      }
    }

    handleMouseMove(event) {
      if (!this.enabled || this.isPaused || !this.rootEl) return;

      const x = event.clientX;
      const y = event.clientY;
      this.targetX = x;
      this.targetY = y;

      if (!this.isVisible) {
        this.isVisible = true;
        this.ringX = x;
        this.ringY = y;
        this.lastSparkleX = x;
        this.lastSparkleY = y;
        document.body.classList.add('has-custom-cursor');
        this.rootEl.classList.add('is-visible');
        this.startLoop();
      }

      // Position inner star core immediately for zero perceived lag
      this.dotEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;

      this.updateInteractiveState(event.target);
      this.detectSectionFromTarget(event.target);

      // Emit a subtle stardust ASCII sparkle after moving enough distance
      const dx = x - this.lastSparkleX;
      const dy = y - this.lastSparkleY;
      const distSq = dx * dx + dy * dy;
      const now = performance.now();

      if (distSq >= 780 && now - this.lastSparkleTime >= 55) {
        this.lastSparkleX = x;
        this.lastSparkleY = y;
        this.lastSparkleTime = now;
        this.spawnSparkle(x, y, false);
      }
    }

    handleMouseDown(event) {
      if (!this.enabled || !this.rootEl || !this.isVisible) return;
      this.isPressed = true;
      this.rootEl.classList.add('is-pressed');

      // Delicate burst of 4 golden ASCII sparkles on click
      const x = event.clientX;
      const y = event.clientY;
      for (let i = 0; i < 4; i++) {
        this.spawnSparkle(x, y, true, i);
      }
    }

    handleMouseUp() {
      this.isPressed = false;
      if (this.rootEl) {
        this.rootEl.classList.remove('is-pressed');
      }
    }

    handleMouseLeave() {
      this.hideCursor();
    }

    handleWindowBlur() {
      this.hideCursor();
    }

    handleMouseEnter() {
      // Cursor becomes visible again on next mousemove with exact coordinates
    }

    hideCursor() {
      this.isVisible = false;
      this.isPressed = false;
      this.isHovering = false;
      if (this.rootEl) {
        this.rootEl.classList.remove('is-visible', 'is-pressed', 'is-hovering');
      }
      this.stopLoop();
    }

    spawnSparkle(x, y, isBurst, burstIdx = 0) {
      if (!this.trailLayerEl || this.activeSparkles >= this.maxSparkles) return;

      const el = document.createElement('span');
      el.className = isBurst
        ? 'magic-cursor__sparkle magic-cursor__sparkle--burst'
        : 'magic-cursor__sparkle';

      const glyph = SPARKLE_GLYPHS[Math.floor(Math.random() * SPARKLE_GLYPHS.length)];
      el.textContent = glyph;

      let offsetX;
      let offsetY;
      let driftX;
      let driftY;

      if (isBurst) {
        const angle = (burstIdx / 4) * Math.PI * 2 + Math.random() * 0.7;
        const radius = 14 + Math.random() * 14;
        offsetX = (Math.random() - 0.5) * 4;
        offsetY = (Math.random() - 0.5) * 4;
        driftX = Math.cos(angle) * radius;
        driftY = Math.sin(angle) * radius;
      } else {
        offsetX = (Math.random() - 0.5) * 10;
        offsetY = (Math.random() - 0.5) * 10;
        driftX = (Math.random() - 0.5) * 14;
        driftY = -8 - Math.random() * 12;
      }

      const fontSize = isBurst
        ? 10 + Math.random() * 4
        : 8 + Math.random() * 4;

      el.style.left = `${x + offsetX}px`;
      el.style.top = `${y + offsetY}px`;
      el.style.fontSize = `${fontSize.toFixed(1)}px`;
      el.style.setProperty('--drift-x', `${driftX.toFixed(1)}px`);
      el.style.setProperty('--drift-y', `${driftY.toFixed(1)}px`);

      this.trailLayerEl.appendChild(el);
      this.activeSparkles += 1;

      const duration = isBurst ? 680 : 760;
      const timerId = setTimeout(() => {
        this.cleanupTimers.delete(timerId);
        if (el.parentNode === this.trailLayerEl) {
          this.trailLayerEl.removeChild(el);
        }
        this.activeSparkles = Math.max(0, this.activeSparkles - 1);
      }, duration);
      this.cleanupTimers.add(timerId);
    }

    startLoop() {
      if (this.rafId !== null || !this.enabled || this.isPaused) return;
      this.rafId = requestAnimationFrame(this.tick);
    }

    stopLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    tick() {
      this.rafId = null;
      if (!this.enabled || this.isPaused || !this.isVisible || !this.ringEl) {
        return;
      }

      const ease = 0.17;
      this.ringX += (this.targetX - this.ringX) * ease;
      this.ringY += (this.targetY - this.ringY) * ease;

      this.ringEl.style.transform = `translate3d(${this.ringX.toFixed(2)}px, ${this.ringY.toFixed(2)}px, 0)`;

      this.rafId = requestAnimationFrame(this.tick);
    }

    setPaused(paused) {
      this.isPaused = Boolean(paused);
      if (this.isPaused) {
        this.stopLoop();
      } else if (this.enabled && this.isVisible) {
        this.startLoop();
      }
    }

    setReducedMotion(isReduced) {
      this.reducedMotion = Boolean(isReduced);
      const shouldEnable = this.isFinePointer && !this.reducedMotion;
      if (shouldEnable === this.enabled) return;

      this.enabled = shouldEnable;
      if (this.enabled) {
        this.mount();
      } else {
        this.unmount();
      }
    }

    destroy() {
      this.unmount();
    }
  }

  global.MagicalCursor = MagicalCursor;
})(window);
