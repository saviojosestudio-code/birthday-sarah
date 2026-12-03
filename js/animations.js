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
      const complexScriptRe = /[\u0900-\u0DFF]/;
      const lines = exactText.split('\n');
      const charSpans = [];

      const visualWrapper = document.createElement('span');
      visualWrapper.setAttribute('aria-hidden', 'true');

      lines.forEach((line, lineIdx) => {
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

            if (complexScriptRe.test(seg)) {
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

          visualWrapper.appendChild(wordSpan);
          if (wordIdx < words.length - 1) {
            visualWrapper.appendChild(document.createTextNode(' '));
          }
        });

        if (lineIdx < lines.length - 1) {
          visualWrapper.appendChild(document.createElement('br'));
        }
      });

      this.greetingEl.appendChild(visualWrapper);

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
      if (!this.reducedMotion) return;

      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];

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
      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];
      this.observers.forEach((obs) => obs.disconnect());
      this.observers = [];
    }
  }

  global.ExperienceAnimations = ExperienceAnimations;
})(window);
