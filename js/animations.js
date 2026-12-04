/**
 * animations.js
 * Orchestrates letter-by-letter hero greeting reveal, progressive line-by-line
 * storytelling reveal for the main birthday message, and minimal ending fade-in.
 */

(function initAnimationsNamespace(global) {
  'use strict';

  /**
   * Escapes a literal string for safe use inside a RegExp pattern.
   */
  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Builds a paragraph element for a birthday letter line with safe text nodes
   * and optional champagne-gold highlight spans for selected words/phrases.
   */
  function createLetterLineElement(lineConfig) {
    const p = document.createElement('p');
    p.className = 'letter-line';
    if (lineConfig.isSignature) {
      p.classList.add('letter-line--signature');
    }

    const text = String(lineConfig.text || '');
    const highlights = Array.isArray(lineConfig.highlights)
      ? lineConfig.highlights.filter(Boolean)
      : [];

    if (highlights.length === 0) {
      p.textContent = text;
      return p;
    }

    const pattern = new RegExp(`(${highlights.map(escapeRegExp).join('|')})`, 'gi');
    const segments = text.split(pattern);

    for (let i = 0; i < segments.length; i++) {
      const part = segments[i];
      if (!part) continue;

      const isMatch = highlights.some((h) => h.toLowerCase() === part.toLowerCase());
      if (isMatch) {
        const span = document.createElement('span');
        span.className = 'letter-highlight';
        span.textContent = part;
        p.appendChild(span);
      } else {
        p.appendChild(document.createTextNode(part));
      }
    }

    return p;
  }

  class ExperienceAnimations {
    constructor(options = {}) {
      this.content = options.content || {};
      this.reducedMotion = Boolean(options.reducedMotion);

      this.greetingEl = document.getElementById('hero-greeting');
      this.scrollIndicatorEl = document.getElementById('scroll-indicator');
      this.letterContainerEl = document.getElementById('birthday-letter');
      this.ornamentEl = document.querySelector('.message-ornament');
      this.finalMessageEl = document.getElementById('final-message');

      this.observers = [];
      this.timers = [];

      this.rotatorEl = null;
      this.rotatorMeasureEl = null;
      this.rotatorActiveEl = null;
      this.rotatorWords = [];
      this.rotatorIndex = 0;
      this.rotatorIntervalMs = 3400;
      this.rotatorTimer = null;
      this.rotatorCleanupTimers = new Set();
      this.rotatorReady = false;
      this.isPaused = false;
      this.resizeRaf = null;

      this.handleResize = this.handleResize.bind(this);
    }

    init() {
      this.initHeroGreeting();
      this.initMainMessage();
      this.initFinalMessage();
    }

    /**
     * Reveals the exact birthday greeting letter by letter with cinematic pacing.
     */
    initHeroGreeting() {
      if (!this.greetingEl) return;

      const exactText =
        this.content.heroGreeting ||
        this.greetingEl.getAttribute('data-greeting') ||
        'A Thousand Little Reasons to Celebrate You\nTo My Dearest സുന്ദരീ';

      this.greetingEl.setAttribute('aria-label', exactText.replace(/\n/g, ' — '));
      this.greetingEl.textContent = '';

      const highlightTokens = new Set(['celebrate', 'favourite', 'brighter.', 'sarah!', 'സുന്ദരീ']);
      const rotatingConfig = this.content.heroRotatingWord || null;
      const rotatingTarget =
        rotatingConfig && typeof rotatingConfig.target === 'string'
          ? rotatingConfig.target
          : 'സുന്ദരീ';
      const rotatingWords =
        rotatingConfig && Array.isArray(rotatingConfig.words) && rotatingConfig.words.length > 0
          ? rotatingConfig.words
          : [{ text: rotatingTarget, lang: 'ml', label: 'Malayalam', script: true }];

      this.rotatorWords = rotatingWords;
      this.rotatorIndex = 0;
      this.rotatorIntervalMs =
        rotatingConfig && Number.isFinite(rotatingConfig.intervalMs)
          ? Math.max(2000, rotatingConfig.intervalMs)
          : 3400;

      const complexScriptRe = /[\u0900-\u0DFF]/;
      const lines = exactText.split('\n');
      const charSpans = [];

      const visualWrapper = document.createElement('span');
      visualWrapper.setAttribute('aria-hidden', 'true');

      lines.forEach((line) => {
        const lineSpan = document.createElement('span');
        lineSpan.className = 'hero-line';
        const words = line.trim().split(/\s+/).filter(Boolean);

        words.forEach((word, wordIdx) => {
          const wordSpan = document.createElement('span');
          wordSpan.className = 'hero-word';

          // Split Latin and complex-script (e.g. Malayalam) runs so conjuncts/vowel signs stay intact
          const segments = word.split(/([\u0900-\u0DFF]+)/).filter(Boolean);
          segments.forEach((seg) => {
            const isHighlight = highlightTokens.has(seg.toLowerCase()) || highlightTokens.has(word.toLowerCase());
            const host = isHighlight ? document.createElement('span') : wordSpan;
            if (isHighlight) {
              host.className = 'hero-word--highlight';
              wordSpan.appendChild(host);
            }

            if (seg === rotatingTarget && this.rotatorWords.length > 1 && !this.rotatorEl) {
              const rotator = document.createElement('span');
              rotator.className = 'hero-rotator';

              const strut = document.createElement('span');
              strut.className = 'hero-rotator__strut';
              strut.setAttribute('aria-hidden', 'true');
              strut.textContent = '\u200B';
              rotator.appendChild(strut);

              const measureEl = document.createElement('span');
              measureEl.className = 'hero-rotator__measure';
              measureEl.setAttribute('aria-hidden', 'true');
              rotator.appendChild(measureEl);

              const firstWord = this.rotatorWords[0];
              const initialItem = this.createRotatorItemElement(firstWord, true);
              if (this.reducedMotion) {
                initialItem.classList.add('is-revealed');
              }
              rotator.appendChild(initialItem);

              host.appendChild(rotator);
              this.rotatorEl = rotator;
              this.rotatorMeasureEl = measureEl;
              this.rotatorActiveEl = initialItem;
              charSpans.push({ el: initialItem, ch: seg });
            } else if (complexScriptRe.test(seg)) {
              // Keep Malayalam word intact in one span so ligatures (ന്ദ, ു, ീ) shape properly
              const unitSpan = document.createElement('span');
              unitSpan.className = 'hero-char hero-char--script';
              unitSpan.setAttribute('lang', 'ml');
              unitSpan.textContent = seg;
              if (this.reducedMotion) {
                unitSpan.classList.add('is-revealed');
              }
              host.appendChild(unitSpan);
              charSpans.push({ el: unitSpan, ch: seg });
            } else {
              for (let i = 0; i < seg.length; i++) {
                const charSpan = document.createElement('span');
                charSpan.className = 'hero-char';
                charSpan.textContent = seg[i];
                if (this.reducedMotion) {
                  charSpan.classList.add('is-revealed');
                }
                host.appendChild(charSpan);
                charSpans.push({ el: charSpan, ch: seg[i] });
              }
            }
          });

          lineSpan.appendChild(wordSpan);
          if (wordIdx < words.length - 1) {
            lineSpan.appendChild(document.createTextNode(' '));
          }
        });

        visualWrapper.appendChild(lineSpan);
      });

      this.greetingEl.appendChild(visualWrapper);

      if (this.rotatorEl) {
        this.syncRotatorWidth(false);
        window.addEventListener('resize', this.handleResize, { passive: true });
        window.addEventListener('orientationchange', this.handleResize, { passive: true });
        if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
          document.fonts.ready.then(() => this.syncRotatorWidth(false));
        }
      }

      if (this.reducedMotion) {
        if (this.scrollIndicatorEl) {
          this.scrollIndicatorEl.classList.add('is-visible');
        }
        return;
      }

      // Smooth letter-by-letter reveal with natural pause after punctuation
      let delay = 360;
      charSpans.forEach(({ el, ch }) => {
        const timerId = setTimeout(() => {
          el.classList.add('is-revealed');
        }, delay);
        this.timers.push(timerId);

        if (ch === '.') {
          delay += 380;
        } else if (ch === ',') {
          delay += 220;
        } else {
          delay += 42;
        }
      });

      // Gently reveal the subtle scroll indicator after the greeting completes
      if (this.scrollIndicatorEl) {
        const indicatorTimer = setTimeout(() => {
          this.scrollIndicatorEl.classList.add('is-visible');
        }, delay + 320);
        this.timers.push(indicatorTimer);
      }

      // Begin the multilingual rotation gently after the initial greeting settles
      if (this.rotatorEl && this.rotatorWords.length > 1) {
        const startRotatorTimer = setTimeout(() => {
          this.rotatorReady = true;
          this.syncRotatorWidth(false);
          if (!this.reducedMotion && !this.isPaused) {
            this.scheduleNextRotation();
          }
        }, delay + 1000);
        this.timers.push(startRotatorTimer);
      }
    }

    /**
     * Creates a single styled span for a word in the multilingual hero rotator.
     */
    createRotatorItemElement(wordEntry, isInitial) {
      const span = document.createElement('span');
      const classes = ['hero-rotator__item'];
      if (isInitial) {
        classes.push('hero-char');
      } else {
        classes.push('hero-rotator__item--enter');
      }
      if (wordEntry.script) {
        classes.push('hero-char--script');
      }
      span.className = classes.join(' ');
      if (wordEntry.lang) {
        span.setAttribute('lang', wordEntry.lang);
      }
      if (wordEntry.dir) {
        span.setAttribute('dir', wordEntry.dir);
      }
      span.textContent = wordEntry.text;
      return span;
    }

    /**
     * Measures the exact rendered pixel width of a translated word using an
     * off-flow sibling mirror with identical typography.
     */
    measureRotatorWordWidth(wordEntry) {
      if (!this.rotatorMeasureEl || !wordEntry) return 0;
      this.rotatorMeasureEl.classList.toggle('hero-char--script', Boolean(wordEntry.script));
      if (wordEntry.lang) {
        this.rotatorMeasureEl.setAttribute('lang', wordEntry.lang);
      } else {
        this.rotatorMeasureEl.removeAttribute('lang');
      }
      this.rotatorMeasureEl.setAttribute('dir', wordEntry.dir || 'ltr');
      this.rotatorMeasureEl.textContent = wordEntry.text;

      const rect = this.rotatorMeasureEl.getBoundingClientRect();
      return rect && rect.width > 0 ? Math.ceil(rect.width) + 2 : 0;
    }

    /**
     * Synchronizes the rotator container width to the currently active word.
     */
    syncRotatorWidth(animate) {
      if (!this.rotatorEl || !this.rotatorWords.length) return;
      const currentWord = this.rotatorWords[this.rotatorIndex];
      const measured = this.measureRotatorWordWidth(currentWord);
      if (measured <= 0) return;

      if (!animate) {
        this.rotatorEl.classList.add('is-measuring');
        this.rotatorEl.style.width = `${measured}px`;
        void this.rotatorEl.offsetWidth;
        this.rotatorEl.classList.remove('is-measuring');
      } else {
        this.rotatorEl.style.width = `${measured}px`;
      }
    }

    handleResize() {
      if (!this.rotatorEl) return;
      if (this.resizeRaf !== null) {
        cancelAnimationFrame(this.resizeRaf);
      }
      this.resizeRaf = requestAnimationFrame(() => {
        this.resizeRaf = null;
        this.syncRotatorWidth(false);
      });
    }

    scheduleNextRotation() {
      this.stopRotationTimer();
      if (this.reducedMotion || this.isPaused || !this.rotatorEl || this.rotatorWords.length < 2) {
        return;
      }
      this.rotatorTimer = setTimeout(() => {
        this.rotatorTimer = null;
        this.advanceRotatingWord();
      }, this.rotatorIntervalMs);
    }

    stopRotationTimer() {
      if (this.rotatorTimer !== null) {
        clearTimeout(this.rotatorTimer);
        this.rotatorTimer = null;
      }
    }

    /**
     * Cross-fades and softly glides from the active language to the next
     * translation of "Beautiful", smoothly interpolating the slot width.
     */
    advanceRotatingWord() {
      if (this.reducedMotion || this.isPaused || !this.rotatorEl || this.rotatorWords.length < 2) {
        return;
      }

      const nextIndex = (this.rotatorIndex + 1) % this.rotatorWords.length;
      const nextWord = this.rotatorWords[nextIndex];
      const outgoingEl = this.rotatorActiveEl;

      const incomingEl = this.createRotatorItemElement(nextWord, false);
      this.rotatorEl.appendChild(incomingEl);

      // Update index and smoothly interpolate container width to incoming word
      this.rotatorIndex = nextIndex;
      this.rotatorActiveEl = incomingEl;
      this.syncRotatorWidth(true);

      // Dissolve outgoing word upward with gentle blur
      if (outgoingEl) {
        outgoingEl.classList.remove('hero-char', 'hero-rotator__item--active', 'is-revealed');
        outgoingEl.classList.add('hero-rotator__item--exit');
      }

      // Bloom incoming word softly after a brief breath so strokes don't clash
      const enterTimer = setTimeout(() => {
        this.rotatorCleanupTimers.delete(enterTimer);
        if (!incomingEl.parentNode) return;
        // Force style flush before transitioning from --enter to --active
        void incomingEl.offsetWidth;
        incomingEl.classList.remove('hero-rotator__item--enter');
        incomingEl.classList.add('hero-rotator__item--active');
      }, 95);
      this.rotatorCleanupTimers.add(enterTimer);

      // Remove outgoing node once exit transition completes
      if (outgoingEl) {
        const removeTimer = setTimeout(() => {
          this.rotatorCleanupTimers.delete(removeTimer);
          if (outgoingEl.parentNode === this.rotatorEl) {
            this.rotatorEl.removeChild(outgoingEl);
          }
        }, 950);
        this.rotatorCleanupTimers.add(removeTimer);
      }

      this.scheduleNextRotation();
    }

    setPaused(paused) {
      this.isPaused = Boolean(paused);
      if (this.isPaused) {
        this.stopRotationTimer();
      } else if (this.rotatorReady && !this.reducedMotion) {
        this.syncRotatorWidth(false);
        this.scheduleNextRotation();
      }
    }

    /**
     * Populates Section 2 from the editable configuration and sets up progressive
     * line-by-line scroll reveals via Intersection Observer.
     */
    initMainMessage() {
      if (!this.letterContainerEl) return;

      const lines = Array.isArray(this.content.mainMessage) ? this.content.mainMessage : [];
      this.letterContainerEl.textContent = '';

      const lineElements = lines.map((lineConfig) => {
        const el = createLetterLineElement(lineConfig);
        if (this.reducedMotion) {
          el.classList.add('is-visible');
        }
        this.letterContainerEl.appendChild(el);
        return el;
      });

      if (this.reducedMotion) {
        if (this.ornamentEl) this.ornamentEl.classList.add('is-visible');
        return;
      }

      if (!('IntersectionObserver' in global)) {
        if (this.ornamentEl) this.ornamentEl.classList.add('is-visible');
        lineElements.forEach((el) => el.classList.add('is-visible'));
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          let batchIndex = 0;
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = entry.target;
            const staggerMs = batchIndex * 140;
            batchIndex += 1;

            const timerId = setTimeout(() => {
              target.classList.add('is-visible');
            }, staggerMs);
            this.timers.push(timerId);

            observer.unobserve(target);
          });
        },
        {
          threshold: 0.22,
          rootMargin: '0px 0px -10% 0px'
        }
      );

      if (this.ornamentEl) {
        observer.observe(this.ornamentEl);
      }
      lineElements.forEach((el) => observer.observe(el));
      this.observers.push(observer);
    }

    /**
     * Sets the editable final message (with optional section-matched phrase highlights)
     * and triggers its slow fade-in.
     */
    initFinalMessage() {
      if (!this.finalMessageEl) return;

      const finalText = this.content.finalMessage || '[FINAL_BIRTHDAY_MESSAGE]';
      const finalHighlights = Array.isArray(this.content.finalHighlights)
        ? this.content.finalHighlights.filter((h) => h && h.phrase)
        : [];

      this.finalMessageEl.textContent = '';

      if (finalHighlights.length === 0) {
        this.finalMessageEl.textContent = finalText;
      } else {
        const pattern = new RegExp(
          `(${finalHighlights.map((h) => escapeRegExp(h.phrase)).join('|')})`,
          'gi'
        );
        const segments = finalText.split(pattern);

        for (let i = 0; i < segments.length; i++) {
          const part = segments[i];
          if (!part) continue;

          const matched = finalHighlights.find(
            (h) => h.phrase.toLowerCase() === part.toLowerCase()
          );
          if (matched) {
            const span = document.createElement('span');
            span.className =
              matched.tone === 'gold'
                ? 'final-highlight final-highlight--gold'
                : 'final-highlight';
            span.textContent = part;
            this.finalMessageEl.appendChild(span);
          } else {
            this.finalMessageEl.appendChild(document.createTextNode(part));
          }
        }
      }

      if (this.reducedMotion || !('IntersectionObserver' in global)) {
        this.finalMessageEl.classList.add('is-visible');
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          });
        },
        {
          threshold: 0.35
        }
      );

      observer.observe(this.finalMessageEl);
      this.observers.push(observer);
    }

    setReducedMotion(isReduced) {
      this.reducedMotion = Boolean(isReduced);
      if (!this.reducedMotion) {
        if (this.rotatorReady && !this.isPaused) {
          this.scheduleNextRotation();
        }
        return;
      }

      this.stopRotationTimer();
      this.rotatorCleanupTimers.forEach((id) => clearTimeout(id));
      this.rotatorCleanupTimers.clear();

      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];

      // Restore the signature Malayalam word statically when reduced motion is active
      if (this.rotatorEl && this.rotatorWords.length > 0) {
        this.rotatorEl
          .querySelectorAll('.hero-rotator__item')
          .forEach((node) => node.remove());
        this.rotatorIndex = 0;
        const staticEl = this.createRotatorItemElement(this.rotatorWords[0], true);
        staticEl.classList.add('is-revealed');
        this.rotatorEl.appendChild(staticEl);
        this.rotatorActiveEl = staticEl;
        this.syncRotatorWidth(false);
      }

      document
        .querySelectorAll('.hero-char')
        .forEach((el) => el.classList.add('is-revealed'));

      if (this.scrollIndicatorEl) this.scrollIndicatorEl.classList.add('is-visible');
      if (this.ornamentEl) this.ornamentEl.classList.add('is-visible');
      if (this.finalMessageEl) this.finalMessageEl.classList.add('is-visible');

      document
        .querySelectorAll('.letter-line')
        .forEach((el) => el.classList.add('is-visible'));
    }

    destroy() {
      this.stopRotationTimer();
      this.rotatorCleanupTimers.forEach((id) => clearTimeout(id));
      this.rotatorCleanupTimers.clear();
      if (this.resizeRaf !== null) {
        cancelAnimationFrame(this.resizeRaf);
        this.resizeRaf = null;
      }
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('orientationchange', this.handleResize);
      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];
      this.observers.forEach((obs) => obs.disconnect());
      this.observers = [];
    }
  }

  global.ExperienceAnimations = ExperienceAnimations;
})(window);
