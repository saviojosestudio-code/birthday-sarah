/**
 * main.js
 * Application bootstrap, editable birthday message configuration, module coordination,
 * background music integration, tab-visibility pausing, and reduced-motion handling.
 */

(function initBirthdayApp(global) {
  'use strict';

  /**
   * =========================================================================
   * EDITABLE BIRTHDAY MESSAGE CONFIGURATION
   * =========================================================================
   * Replace the placeholder lines in `mainMessage` and `finalMessage` below
   * with Sarah's personal birthday messages.
   *
   * Each line in `mainMessage` supports:
   *   - text:        The line or short paragraph to reveal progressively on scroll.
   *   - highlights:  Optional array of words/phrases inside `text` to illuminate in gold.
   *   - isSignature: Optional boolean (true for a closing sign-off line).
   */
  const BIRTHDAY_CONTENT = {
    heroGreeting: 'You make the world a little brighter. Happy Birthday, Sarah!',

    mainMessage: [
      {
        text: 'I may not always find the right words to express how much you mean to me, but I hope you know how special you are.',
        highlights: ['how special you are']
      },
      {
        text: "Your smile, your laughter, and all the little things that make you who you are bring so much happiness. I'm truly grateful to have you in my life.",
        highlights: ['truly grateful']
      },
      {
        text: 'I hope this year brings you endless happiness, beautiful memories, and everything your heart wishes for. Never stop dreaming, and never lose that beautiful smile.',
        highlights: ['endless happiness', 'beautiful smile']
      },
      {
        text: 'Happy Birthday!',
        highlights: ['Happy Birthday!']
      },
      {
        text: "The world is a little brighter with you in it, and I'm glad to have you in my life.",
        isSignature: true
      }
    ],

    finalMessage:
      'Even if the stars burn out and galaxies disappear, my love for you will remain — an endless universe with no beginning and no end',

    finalHighlights: [
      { phrase: 'my love for you will remain', tone: 'pink' },
      { phrase: 'endless universe', tone: 'gold' }
    ]
  };

  /**
   * Background Music Configuration ("Rathinamo – Female Version")
   */
  const MUSIC_CONFIG = {
    title: 'Rathinamo – Female Version',
    targetVolume: 0.55,
    fadeDurationMs: 650
  };

  /**
   * Manages unobtrusive play/pause toggling with smooth volume fades and
   * graceful handling when the audio file has not been supplied yet.
   */
  class MusicController {
    constructor(audioEl, toggleBtn, noticeEl) {
      this.audio = audioEl;
      this.button = toggleBtn;
      this.notice = noticeEl;

      this.isPlaying = false;
      this.fadeRaf = null;
      this.noticeTimer = null;

      this.handleToggle = this.handleToggle.bind(this);
      this.handleAudioEnded = this.handleAudioEnded.bind(this);

      if (this.button && this.audio) {
        this.audio.volume = 0;
        this.button.addEventListener('click', this.handleToggle);
        this.audio.addEventListener('ended', this.handleAudioEnded);
      }
    }

    showNotice(message) {
      if (!this.notice) return;
      this.notice.textContent = message;
      this.notice.classList.add('is-visible');
      clearTimeout(this.noticeTimer);
      this.noticeTimer = setTimeout(() => {
        this.notice.classList.remove('is-visible');
      }, 3800);
    }

    fadeVolume(from, to, duration, onComplete) {
      if (this.fadeRaf !== null) {
        cancelAnimationFrame(this.fadeRaf);
        this.fadeRaf = null;
      }

      const start = performance.now();
      const step = (now) => {
        const progress = Math.min(1, (now - start) / Math.max(1, duration));
        this.audio.volume = Math.max(0, Math.min(1, from + (to - from) * progress));

        if (progress < 1) {
          this.fadeRaf = requestAnimationFrame(step);
        } else {
          this.fadeRaf = null;
          if (typeof onComplete === 'function') onComplete();
        }
      };

      this.fadeRaf = requestAnimationFrame(step);
    }

    updateButtonState(playing) {
      this.isPlaying = playing;
      if (!this.button) return;

      this.button.classList.toggle('is-playing', playing);
      this.button.setAttribute('aria-pressed', String(playing));
      this.button.setAttribute(
        'aria-label',
        playing
          ? `Pause background music: ${MUSIC_CONFIG.title}`
          : `Play background music: ${MUSIC_CONFIG.title}`
      );
    }

    async handleToggle() {
      if (!this.audio) return;

      if (this.isPlaying) {
        this.updateButtonState(false);
        this.fadeVolume(this.audio.volume, 0, MUSIC_CONFIG.fadeDurationMs * 0.7, () => {
          this.audio.pause();
        });
        return;
      }

      try {
        this.audio.volume = 0;
        const playPromise = this.audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          await playPromise;
        }
        this.updateButtonState(true);
        this.fadeVolume(0, MUSIC_CONFIG.targetVolume, MUSIC_CONFIG.fadeDurationMs);
      } catch (_err) {
        this.updateButtonState(false);
        this.showNotice('Add assets/audio/rathinamo-female.mp3 to play Rathinamo');
      }
    }

    handleAudioEnded() {
      if (!this.audio.loop) {
        this.updateButtonState(false);
      }
    }
  }

  /**
   * Initializes and coordinates all modules once the DOM is ready.
   */
  function bootstrap() {
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isReducedMotion = reducedMotionQuery.matches;

    const canvas = document.getElementById('sunflower-canvas');
    const garden =
      canvas && global.AsciiSunflowerGarden
        ? new global.AsciiSunflowerGarden(canvas, { reducedMotion: isReducedMotion })
        : null;

    const messageBgCanvas = document.getElementById('message-bg-canvas');
    const messageBg =
      messageBgCanvas && global.MultilingualLoveHeart
        ? new global.MultilingualLoveHeart(messageBgCanvas, { reducedMotion: isReducedMotion })
        : null;

    const galleryBgCanvas = document.getElementById('gallery-bg-canvas');
    const galleryBg =
      galleryBgCanvas && global.StarlitAsciiMeadow
        ? new global.StarlitAsciiMeadow(galleryBgCanvas, { reducedMotion: isReducedMotion })
        : null;

    const parallax = global.ParallaxController
      ? new global.ParallaxController({
          reducedMotion: isReducedMotion,
          onUpdate: (state) => {
            if (garden) {
              garden.setScrollState(state);
            }
            if (messageBg) {
              messageBg.setPresence(state.messagePresence);
            }
            if (galleryBg) {
              galleryBg.setPresence(state.galleryPresence);
            }
          }
        })
      : null;

    const animations = global.ExperienceAnimations
      ? new global.ExperienceAnimations({
          content: BIRTHDAY_CONTENT,
          reducedMotion: isReducedMotion
        })
      : null;

    if (animations) {
      animations.init();
    }

    const gallery = global.AsymmetricGallery
      ? new global.AsymmetricGallery({
          containerId: 'masonry-gallery',
          photos: global.GALLERY_PHOTOS,
          reducedMotion: isReducedMotion,
          onLayoutReady: () => {
            if (parallax) {
              parallax.measureSections();
            }
          }
        })
      : null;

    if (gallery) {
      gallery.init();
    }

    // Re-measure sections after dynamic letter & gallery content are in the DOM
    if (parallax) {
      requestAnimationFrame(() => parallax.measureSections());
    }

    // Background Music Integration
    const music = new MusicController(
      document.getElementById('bg-music'),
      document.getElementById('music-toggle'),
      document.getElementById('music-notice')
    );

    // Pause Canvas animations when the browser tab is hidden to conserve battery/CPU
    document.addEventListener('visibilitychange', () => {
      if (garden) {
        garden.setPaused(document.hidden);
      }
      if (messageBg) {
        messageBg.setPaused(document.hidden);
      }
      if (galleryBg) {
        galleryBg.setPaused(document.hidden);
      }
    });

    // React dynamically if the visitor toggles OS reduced-motion preference
    const handleMotionChange = (event) => {
      isReducedMotion = event.matches;
      if (garden) garden.setReducedMotion(isReducedMotion);
      if (messageBg) messageBg.setReducedMotion(isReducedMotion);
      if (galleryBg) galleryBg.setReducedMotion(isReducedMotion);
      if (parallax) parallax.setReducedMotion(isReducedMotion);
      if (animations) animations.setReducedMotion(isReducedMotion);
      if (gallery) gallery.setReducedMotion(isReducedMotion);
    };

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', handleMotionChange);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(handleMotionChange);
    }

    // Expose read-only reference for debugging or future content inspection
    global.SarahBirthdayApp = {
      content: BIRTHDAY_CONTENT,
      garden,
      messageBg,
      galleryBg,
      parallax,
      animations,
      gallery,
      music
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})(window);
