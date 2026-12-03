/**
 * gallery.js
 * Data-driven, dynamically expandable asymmetric masonry gallery supporting
 * both photographs and muted, smoothly looping ambient videos.
 *
 * HOW TO UPDATE MEDIA:
 * 1. Place images (.jpg, .jpeg, .png, .webp) or videos (.mp4, .webm) in `assets/images/`.
 * 2. Update `GALLERY_PHOTOS` below (`type: 'video'` is optional — auto-detected from .mp4/.webm).
 * 3. Optional `layout` choices for editorial rhythm:
 *    'tall' | 'portrait' | 'wide' | 'landscape' | 'square' | 'feature' | 'editorial'
 */

(function initGalleryNamespace(global) {
  'use strict';

  const GALLERY_PHOTOS = [
    {
      src: 'assets/images/memory-01.jpeg',
      alt: 'Sarah memory photo 1',
      type: 'image',
      layout: 'editorial'
    },
    {
      src: 'assets/images/memory-03.mp4',
      alt: 'Sarah memory video 1',
      type: 'video',
      layout: 'feature'
    },
    {
      src: 'assets/images/memory-02.jpeg',
      alt: 'Sarah memory photo 2',
      type: 'image',
      layout: 'feature'
    },
    {
      src: 'assets/images/memory-04.mp4',
      alt: 'Sarah memory video 2',
      type: 'video',
      layout: 'editorial'
    }
  ];

  // Fallback rhythmic sequence when newly added items do not specify a `layout`
  const AUTO_RHYTHM = [
    'editorial',
    'feature',
    'tall',
    'wide',
    'square',
    'portrait',
    'landscape'
  ];

  const VALID_LAYOUTS = new Set(AUTO_RHYTHM);
  const VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov)(\?.*)?$/i;

  function isVideoItem(item) {
    return item.type === 'video' || VIDEO_EXT_RE.test(item.src || '');
  }

  class AsymmetricGallery {
    constructor(options = {}) {
      this.container = document.getElementById(options.containerId || 'masonry-gallery');
      this.photos = Array.isArray(options.photos) ? options.photos : GALLERY_PHOTOS;
      this.reducedMotion = Boolean(options.reducedMotion);
      this.onLayoutReady = typeof options.onLayoutReady === 'function' ? options.onLayoutReady : null;

      this.revealObserver = null;
      this.videoObserver = null;
      this.videos = [];
      this.timers = [];
    }

    init() {
      if (!this.container) return;

      this.render();
      this.observeItems();
      this.observeVideos();
    }

    render() {
      const fragment = document.createDocumentFragment();
      this.container.textContent = '';
      this.videos = [];

      this.photos.forEach((photo, index) => {
        if (!photo || !photo.src) return;

        const layoutKey =
          photo.layout && VALID_LAYOUTS.has(photo.layout)
            ? photo.layout
            : AUTO_RHYTHM[index % AUTO_RHYTHM.length];

        const figure = document.createElement('figure');
        figure.className = `gallery-item gallery-item--${layoutKey}`;
        figure.setAttribute('role', 'listitem');
        if (this.reducedMotion) {
          figure.classList.add('is-visible');
        }

        if (isVideoItem(photo)) {
          const video = document.createElement('video');
          video.className = 'gallery-photo gallery-video';
          video.src = photo.src;
          video.muted = true;
          video.defaultMuted = true;
          video.loop = true;
          video.playsInline = true;
          video.preload = 'metadata';
          video.setAttribute('muted', '');
          video.setAttribute('playsinline', '');
          video.setAttribute('webkit-playsinline', '');
          video.setAttribute('aria-label', photo.alt || `Memory video ${index + 1}`);
          video.draggable = false;

          video.addEventListener(
            'loadedmetadata',
            () => {
              if (this.onLayoutReady) this.onLayoutReady();
            },
            { once: true }
          );

          figure.appendChild(video);
          this.videos.push(video);
        } else {
          const img = document.createElement('img');
          img.className = 'gallery-photo';
          img.src = photo.src;
          img.alt = photo.alt || `Photograph ${index + 1}`;
          img.loading = 'lazy';
          img.decoding = 'async';
          img.draggable = false;

          img.addEventListener(
            'load',
            () => {
              if (this.onLayoutReady) this.onLayoutReady();
            },
            { once: true }
          );

          figure.appendChild(img);
        }

        fragment.appendChild(figure);
      });

      this.container.appendChild(fragment);
      if (this.onLayoutReady) {
        this.onLayoutReady();
      }
    }

    observeItems() {
      const items = Array.from(this.container.querySelectorAll('.gallery-item'));
      if (items.length === 0) return;

      if (this.reducedMotion || !('IntersectionObserver' in global)) {
        items.forEach((item) => item.classList.add('is-visible'));
        return;
      }

      this.revealObserver = new IntersectionObserver(
        (entries) => {
          let revealIndex = 0;
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = entry.target;
            const delay = revealIndex * 90;
            revealIndex += 1;

            const timerId = setTimeout(() => {
              target.classList.add('is-visible');
            }, delay);
            this.timers.push(timerId);

            this.revealObserver.unobserve(target);
          });
        },
        {
          threshold: 0.14,
          rootMargin: '0px 0px -6% 0px'
        }
      );

      items.forEach((item) => this.revealObserver.observe(item));
    }

    /**
     * Smoothly plays muted gallery videos only when visible in the viewport
     * and pauses them off-screen (respecting prefers-reduced-motion).
     */
    observeVideos() {
      if (this.videos.length === 0) return;

      if (this.reducedMotion) {
        this.videos.forEach((v) => v.pause());
        return;
      }

      if (!('IntersectionObserver' in global)) {
        this.videos.forEach((v) => {
          const p = v.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        });
        return;
      }

      this.videoObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const video = entry.target;
            if (this.reducedMotion) {
              video.pause();
              return;
            }
            if (entry.isIntersecting) {
              video.muted = true;
              const playPromise = video.play();
              if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(() => {});
              }
            } else {
              video.pause();
            }
          });
        },
        {
          threshold: 0.15
        }
      );

      this.videos.forEach((video) => this.videoObserver.observe(video));
    }

    setReducedMotion(isReduced) {
      this.reducedMotion = Boolean(isReduced);
      if (this.reducedMotion) {
        this.timers.forEach((id) => clearTimeout(id));
        this.timers = [];
        if (this.container) {
          this.container
            .querySelectorAll('.gallery-item')
            .forEach((item) => item.classList.add('is-visible'));
        }
        this.videos.forEach((v) => v.pause());
      } else {
        if (this.videoObserver) {
          this.videoObserver.disconnect();
          this.videoObserver = null;
        }
        this.observeVideos();
      }
    }

    destroy() {
      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];
      if (this.revealObserver) {
        this.revealObserver.disconnect();
        this.revealObserver = null;
      }
      if (this.videoObserver) {
        this.videoObserver.disconnect();
        this.videoObserver = null;
      }
      this.videos.forEach((v) => v.pause());
      this.videos = [];
    }
  }

  global.GALLERY_PHOTOS = GALLERY_PHOTOS;
  global.AsymmetricGallery = AsymmetricGallery;
})(window);
