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
    heroGreeting: 'A Thousand Little Reasons to Celebrate You\nTo My Dearest സുന്ദരീ',

    heroRotatingWord: {
      target: 'സുന്ദരീ',
      intervalMs: 3400,
      words: [
        { text: 'സുന്ദരീ', lang: 'ml', label: 'Malayalam', script: true },
        { text: 'Beautiful', lang: 'en', label: 'English' },
        { text: 'Belle', lang: 'fr', label: 'French' },
        { text: 'Hermosa', lang: 'es', label: 'Spanish' },
        { text: 'جميلة', lang: 'ar', label: 'Arabic', dir: 'rtl', script: true },
        { text: '美しい', lang: 'ja', label: 'Japanese', script: true },
        { text: '아름다운', lang: 'ko', label: 'Korean', script: true },
        { text: 'Bella', lang: 'it', label: 'Italian' },
        { text: 'Schöne', lang: 'de', label: 'German' },
        { text: 'सुंदरी', lang: 'hi', label: 'Hindi', script: true },
        { text: 'Linda', lang: 'pt', label: 'Portuguese' },
        { text: 'Όμορφη', lang: 'el', label: 'Greek', script: true },
        { text: 'Красивая', lang: 'ru', label: 'Russian', script: true },
        { text: 'Güzel', lang: 'tr', label: 'Turkish' }
      ]
    },

    mainMessage: [
      {
        text: 'Sometimes, I wish I could find the perfect words to tell you how much you mean to me. But perhaps some feelings are simply too beautiful to be expressed in words. All I hope is that you know how truly special you are to me.',
        highlights: ['how truly special you are to me']
      },
      {
        text: 'There is something about you that I hold close to my heart — the way you treat me, the warmth in your smile, your laughter, your innocence, and all those little things that make you who you are. You may never realise how much joy even the smallest moments with you bring into my life, but they mean more to me than I can ever explain.',
        highlights: ['hold close to my heart', 'mean more to me than I can ever explain']
      },
      {
        text: "What I admire most is the beautiful soul behind that charming smile. Your kindness, your gentle heart, and the goodness you carry remind me that even in a world that isn't always kind, there are still people worth believing in. Somehow, you bring a beautiful balance to my life. You make the difficult days feel lighter and the ordinary moments feel special. You bring a little more goodness into my world just by being yourself.",
        highlights: ['beautiful soul behind that charming smile', 'just by being yourself']
      },
      {
        text: 'You inspire me in ways you may never know. There is so much I wish to learn from you — your kindness, your way of seeing things, and the beautiful way you treat the people around you. Knowing you makes me want to grow, learn, and become a better person.',
        highlights: ['inspire me in ways you may never know', 'become a better person']
      },
      {
        text: 'My only wish is that life is always gentle with you. May it bring you all the happiness your heart can hold, countless reasons to smile, beautiful memories, and dreams that find their way into reality. And whatever life brings, I hope you never lose that innocence, kindness, and light that make you so wonderfully you.',
        highlights: ['life is always gentle with you', 'wonderfully you']
      },
      {
        text: 'Keep being the person you are, Sundari. If there is one thing I hope you never forget, it is that your presence makes this world, and my little corner of it, a much more beautiful place.',
        highlights: ['Sundari', 'much more beautiful place'],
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
   * Background Music Configuration ("Khat – Song by Navjot Ahuja")
   */
  const MUSIC_CONFIG = {
    title: 'Khat – Song by Navjot Ahuja',
    targetVolume: 0.55,
    fadeDurationMs: 650,
    startOffsetSec: 0,
    loop: true
  };

  /**
   * Manages background music playback from the configured start offset with
   * automatic start on page open, seamless first-interaction unlock if blocked
   * by browser autoplay policies, smooth volume fades, and seamless looping.
   */
  class MusicController {
    constructor(audioEl, toggleBtn, noticeEl) {
      this.audio = audioEl;
      this.button = toggleBtn;
      this.notice = noticeEl;

      this.isPlaying = false;
      this.hasStarted = false;
      this.userPaused = false;
      this.isStarting = false;
      this.isLoopingTransition = false;
      this.awaitingUnlock = false;
      this.fadeRaf = null;
      this.noticeTimer = null;

      this.handleToggle = this.handleToggle.bind(this);
      this.handleMetadataLoaded = this.handleMetadataLoaded.bind(this);
      this.handleTimeUpdate = this.handleTimeUpdate.bind(this);
      this.handleAudioEnded = this.handleAudioEnded.bind(this);
      this.handleUnlockGesture = this.handleUnlockGesture.bind(this);

      if (this.button && this.audio) {
        // Ensure looping is managed smoothly around startOffsetSec
        this.audio.loop = false;
        this.audio.volume = 0;
        this.button.addEventListener('click', this.handleToggle);
        this.audio.addEventListener('loadedmetadata', this.handleMetadataLoaded);
        this.audio.addEventListener('timeupdate', this.handleTimeUpdate);
        this.audio.addEventListener('ended', this.handleAudioEnded);

        if (this.audio.readyState >= 1) {
          this.handleMetadataLoaded();
        }

        // Attempt automatic playback right as the website opens
        this.tryAutoplay();
      }
    }

    getStartOffset() {
      const offset = MUSIC_CONFIG.startOffsetSec || 0;
      const duration = this.audio ? this.audio.duration : NaN;
      if (Number.isFinite(duration) && duration > 0 && offset >= duration) {
        return 0;
      }
      return offset;
    }

    seekToStartOffset() {
      if (!this.audio) return;
      const target = this.getStartOffset();
      try {
        this.audio.currentTime = target;
      } catch (_err) {
        // Browser hasn't loaded metadata yet; loadedmetadata / post-play check will apply it
      }
    }

    handleMetadataLoaded() {
      if (!this.hasStarted && !this.isPlaying) {
        this.seekToStartOffset();
        if (!this.userPaused && !this.awaitingUnlock) {
          this.tryAutoplay();
        }
      }
    }

    showNotice(message, durationMs = 3800) {
      if (!this.notice) return;
      this.notice.textContent = message;
      this.notice.classList.add('is-visible');
      clearTimeout(this.noticeTimer);
      if (durationMs > 0) {
        this.noticeTimer = setTimeout(() => {
          this.notice.classList.remove('is-visible');
        }, durationMs);
      }
    }

    hideNotice() {
      if (!this.notice) return;
      clearTimeout(this.noticeTimer);
      this.notice.classList.remove('is-visible');
    }

    bindUnlockListeners() {
      if (this.awaitingUnlock) return;
      this.awaitingUnlock = true;
      window.addEventListener('click', this.handleUnlockGesture, { passive: true });
      window.addEventListener('touchend', this.handleUnlockGesture, { passive: true });
      window.addEventListener('keydown', this.handleUnlockGesture, { passive: true });
    }

    unbindUnlockListeners() {
      if (!this.awaitingUnlock) return;
      this.awaitingUnlock = false;
      window.removeEventListener('click', this.handleUnlockGesture);
      window.removeEventListener('touchend', this.handleUnlockGesture);
      window.removeEventListener('keydown', this.handleUnlockGesture);
    }

    handleUnlockGesture(event) {
      if (this.userPaused || this.isPlaying || this.isStarting) {
        return;
      }
      // Let the music toggle button handle its own click without double-triggering
      if (event && event.target && this.button && this.button.contains(event.target)) {
        this.unbindUnlockListeners();
        return;
      }
      // Pass silent=true so unlock gestures never show an error toast
      this.startPlayback(true);
    }

    async tryAutoplay() {
      if (!this.audio || this.isPlaying || this.isStarting || this.userPaused) return;
      const started = await this.startPlayback(true);
      if (!started && !this.userPaused) {
        this.bindUnlockListeners();
        this.showNotice('Tap anywhere for music', 6000);
      }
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

    async startPlayback(silentOnError) {
      if (!this.audio || this.isStarting) return false;
      this.isStarting = true;
      try {
        const startOffset = this.getStartOffset();
        this.audio.volume = 0;

        // Always begin from startOffset on first playback or if parked before it
        if (!this.hasStarted || this.audio.currentTime < startOffset - 0.15) {
          this.seekToStartOffset();
        }

        const playPromise = this.audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          await playPromise;
        }

        // Guard for browsers that ignore currentTime assignments prior to play()
        if (!this.hasStarted || this.audio.currentTime < startOffset - 0.25) {
          this.seekToStartOffset();
        }

        this.hasStarted = true;
        this.userPaused = false;
        this.unbindUnlockListeners();
        this.hideNotice();
        this.updateButtonState(true);
        this.fadeVolume(0, MUSIC_CONFIG.targetVolume, MUSIC_CONFIG.fadeDurationMs);
        return true;
      } catch (_err) {
        this.updateButtonState(false);
        if (!silentOnError) {
          this.showNotice('Tap again to play music', 3000);
        }
        return false;
      } finally {
        this.isStarting = false;
      }
    }

    async handleToggle() {
      if (!this.audio) return;

      this.unbindUnlockListeners();

      if (this.isPlaying) {
        this.userPaused = true;
        this.updateButtonState(false);
        this.fadeVolume(this.audio.volume, 0, MUSIC_CONFIG.fadeDurationMs * 0.7, () => {
          this.audio.pause();
        });
        return;
      }

      this.userPaused = false;
      await this.startPlayback(false);
    }

    handleTimeUpdate() {
      if (!this.audio || !this.isPlaying) return;
      const startOffset = this.getStartOffset();

      // Prevent stray playback before startOffset
      if (this.audio.currentTime < startOffset - 0.5) {
        this.seekToStartOffset();
        return;
      }

      // Seamless loop back to startOffset right before track end to avoid end-of-stream gap
      const duration = this.audio.duration;
      if (
        MUSIC_CONFIG.loop &&
        !this.isLoopingTransition &&
        Number.isFinite(duration) &&
        duration > startOffset + 1 &&
        duration - this.audio.currentTime <= 0.35
      ) {
        this.isLoopingTransition = true;
        this.fadeVolume(this.audio.volume, 0, 180, () => {
          if (!this.isPlaying) {
            this.isLoopingTransition = false;
            return;
          }
          this.seekToStartOffset();
          this.fadeVolume(0, MUSIC_CONFIG.targetVolume, 260, () => {
            this.isLoopingTransition = false;
          });
        });
      }
    }

    async handleAudioEnded() {
      if (!MUSIC_CONFIG.loop || !this.isPlaying) {
        this.updateButtonState(false);
        return;
      }

      try {
        this.isLoopingTransition = false;
        this.audio.volume = 0;
        this.seekToStartOffset();
        const playPromise = this.audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          await playPromise;
        }
        this.fadeVolume(0, MUSIC_CONFIG.targetVolume, 280);
      } catch (_err) {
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

    // Custom Stardust Cursor (desktop fine-pointer only)
    const cursor = global.MagicalCursor
      ? new global.MagicalCursor({ reducedMotion: isReducedMotion })
      : null;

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
      if (animations && typeof animations.setPaused === 'function') {
        animations.setPaused(document.hidden);
      }
      if (cursor) {
        cursor.setPaused(document.hidden);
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
      if (cursor) cursor.setReducedMotion(isReducedMotion);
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
      cursor,
      music
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})(window);
