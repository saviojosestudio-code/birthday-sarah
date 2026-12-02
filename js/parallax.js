/**
 * parallax.js
 * Scroll-driven multi-layer parallax and seamless cross-section transition coordinator.
 *
 * Uses passive scroll listeners, cached section metrics, and requestAnimationFrame
 * scheduling to avoid layout thrashing and preserve completely natural browser scrolling.
 */

(function initParallaxNamespace(global) {
  'use strict';

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
    return t * t * (3 - 2 * t);
  }

  class ParallaxController {
    constructor(options = {}) {
      this.onUpdate = typeof options.onUpdate === 'function' ? options.onUpdate : () => {};
      this.reducedMotion = Boolean(options.reducedMotion);

      this.sections = {
        hero: document.getElementById('hero'),
        message: document.getElementById('message'),
        pictures: document.getElementById('pictures'),
        ending: document.getElementById('ending')
      };

      this.heroTextEl = document.querySelector('[data-parallax-layer="hero-text"]');
      this.rootStyle = document.documentElement.style;

      this.metrics = {
        vh: window.innerHeight,
        heroEnd: window.innerHeight,
        messageTop: window.innerHeight,
        messageHeight: window.innerHeight,
        picturesTop: window.innerHeight * 2,
        picturesHeight: window.innerHeight,
        endingTop: window.innerHeight * 3,
        endingHeight: window.innerHeight
      };

      this.rafScheduled = false;
      this.resizeTimer = null;

      this.handleScroll = this.handleScroll.bind(this);
      this.handleResize = this.handleResize.bind(this);
      this.measureSections = this.measureSections.bind(this);
      this.computeAndApply = this.computeAndApply.bind(this);

      this.init();
    }

    init() {
      this.measureSections();
      this.computeAndApply();

      window.addEventListener('scroll', this.handleScroll, { passive: true });
      window.addEventListener('resize', this.handleResize, { passive: true });
      window.addEventListener('orientationchange', this.handleResize, { passive: true });
      window.addEventListener('load', this.measureSections, { passive: true });
    }

    /**
     * Caches section positions once on init/resize to eliminate layout reads during scroll.
     */
    measureSections() {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const vh = window.innerHeight || 1;
      this.metrics.vh = vh;

      const measure = (el, fallbackTop) => {
        if (!el) return { top: fallbackTop, height: vh };
        const rect = el.getBoundingClientRect();
        return {
          top: rect.top + scrollY,
          height: Math.max(1, rect.height)
        };
      };

      const hero = measure(this.sections.hero, 0);
      const message = measure(this.sections.message, vh);
      const pictures = measure(this.sections.pictures, vh * 2);
      const ending = measure(this.sections.ending, vh * 3);

      this.metrics.heroEnd = hero.top + hero.height;
      this.metrics.messageTop = message.top;
      this.metrics.messageHeight = message.height;
      this.metrics.picturesTop = pictures.top;
      this.metrics.picturesHeight = pictures.height;
      this.metrics.endingTop = ending.top;
      this.metrics.endingHeight = ending.height;

      this.computeAndApply();
    }

    handleResize() {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => {
        this.measureSections();
      }, 140);
    }

    handleScroll() {
      if (this.rafScheduled) return;
      this.rafScheduled = true;
      requestAnimationFrame(() => {
        this.rafScheduled = false;
        this.computeAndApply();
      });
    }

    setReducedMotion(isReduced) {
      this.reducedMotion = Boolean(isReduced);
      if (this.reducedMotion && this.heroTextEl) {
        this.heroTextEl.style.transform = '';
      }
      this.computeAndApply();
    }

    /**
     * Calculates smooth cross-section presence curves and applies parallax offsets.
     */
    computeAndApply() {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const { vh, heroEnd, messageTop, messageHeight, picturesTop, picturesHeight, endingTop } =
        this.metrics;

      // Smooth fade of Hero sunflower field as visitor scrolls toward Section 2
      const heroFade = smoothstep(vh * 0.08, heroEnd * 0.92, scrollY);

      // Section 2 (Main Birthday Message) presence curve
      const msgIn = smoothstep(messageTop - vh * 0.72, messageTop - vh * 0.08, scrollY);
      const msgOut = 1 - smoothstep(messageTop + messageHeight - vh * 0.55, messageTop + messageHeight + vh * 0.12, scrollY);
      const messagePresence = clamp(Math.min(msgIn, msgOut), 0, 1);

      // Section 3 (Gallery) presence curve
      const galIn = smoothstep(picturesTop - vh * 0.65, picturesTop - vh * 0.1, scrollY);
      const galOut = 1 - smoothstep(picturesTop + picturesHeight - vh * 0.6, picturesTop + picturesHeight + vh * 0.1, scrollY);
      const galleryPresence = clamp(Math.min(galIn, galOut), 0, 1);

      // Section 4 (Final Minimal Starry Ending) presence curve
      const endingPresence = smoothstep(endingTop - vh * 0.78, endingTop - vh * 0.12, scrollY);

      // Update CSS variables for synchronized opacity & atmospheric transitions
      this.rootStyle.setProperty('--hero-fade', heroFade.toFixed(4));
      this.rootStyle.setProperty('--message-presence', messagePresence.toFixed(4));
      this.rootStyle.setProperty('--gallery-presence', galleryPresence.toFixed(4));
      this.rootStyle.setProperty('--ending-presence', endingPresence.toFixed(4));

      // Subtle parallax drift on hero greeting text (disabled in reduced-motion)
      if (this.heroTextEl) {
        if (this.reducedMotion) {
          this.heroTextEl.style.transform = '';
        } else {
          const textLift = Math.min(scrollY, heroEnd) * -0.18;
          this.heroTextEl.style.transform = `translate3d(0, ${textLift.toFixed(1)}px, 0)`;
        }
      }

      this.onUpdate({
        scrollY,
        heroFade,
        messagePresence,
        galleryPresence,
        endingPresence
      });
    }

    destroy() {
      clearTimeout(this.resizeTimer);
      window.removeEventListener('scroll', this.handleScroll);
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('orientationchange', this.handleResize);
      window.removeEventListener('load', this.measureSections);
    }
  }

  global.ParallaxController = ParallaxController;
})(window);
