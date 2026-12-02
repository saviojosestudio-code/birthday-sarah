/**
 * gallery.js
 * Data-driven, dynamically expandable asymmetric masonry gallery.
 *
 * HOW TO REPLACE PLACEHOLDERS WITH SARAH'S PHOTOGRAPHS:
 * 1. Place Sarah's images inside `assets/images/` (e.g., `sarah-01.jpg`, `sarah-02.webp`).
 * 2. Update the `GALLERY_PHOTOS` array below with your filenames and descriptive `alt` text.
 * 3. Add or remove entries freely — the layout adapts automatically to any number of photos.
 * 4. Optional `layout` choices for editorial rhythm:
 *    'tall' | 'portrait' | 'wide' | 'landscape' | 'square' | 'feature' | 'editorial'
 *    If omitted, an asymmetric layout pattern is assigned automatically.
 */

(function initGalleryNamespace(global) {
  'use strict';

  const GALLERY_PHOTOS = [
    {
      src: 'assets/images/photo-01.svg',
      alt: 'Sarah photograph placeholder 1',
      layout: 'feature'
    },
    {
      src: 'assets/images/photo-02.svg',
      alt: 'Sarah photograph placeholder 2',
      layout: 'editorial'
    },
    {
      src: 'assets/images/photo-03.svg',
      alt: 'Sarah photograph placeholder 3',
      layout: 'wide'
    },
    {
      src: 'assets/images/photo-04.svg',
      alt: 'Sarah photograph placeholder 4',
      layout: 'portrait'
    },
    {
      src: 'assets/images/photo-05.svg',
      alt: 'Sarah photograph placeholder 5',
      layout: 'landscape'
    },
    {
      src: 'assets/images/photo-06.svg',
      alt: 'Sarah photograph placeholder 6',
      layout: 'landscape'
    }
  ];

  // Fallback rhythmic sequence when newly added items do not specify a `layout`
  const AUTO_RHYTHM = [
    'tall',
    'wide',
    'square',
    'feature',
    'editorial',
    'portrait',
    'landscape'
  ];

  const VALID_LAYOUTS = new Set(AUTO_RHYTHM);

  class AsymmetricGallery {
    constructor(options = {}) {
      this.container = document.getElementById(options.containerId || 'masonry-gallery');
      this.photos = Array.isArray(options.photos) ? options.photos : GALLERY_PHOTOS;
      this.reducedMotion = Boolean(options.reducedMotion);
      this.onLayoutReady = typeof options.onLayoutReady === 'function' ? options.onLayoutReady : null;

      this.observer = null;
      this.timers = [];
    }

    init() {
      if (!this.container) return;

      this.render();
      this.observeItems();
    }

    render() {
      const fragment = document.createDocumentFragment();
      this.container.textContent = '';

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

        const img = document.createElement('img');
        img.className = 'gallery-photo';
        img.src = photo.src;
        img.alt = photo.alt || `Photograph ${index + 1}`;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.draggable = false;

        // Notify layout coordinator once image settles so section metrics stay accurate
        img.addEventListener(
          'load',
          () => {
            if (this.onLayoutReady) this.onLayoutReady();
          },
          { once: true }
        );

        figure.appendChild(img);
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

      this.observer = new IntersectionObserver(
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

            this.observer.unobserve(target);
          });
        },
        {
          threshold: 0.14,
          rootMargin: '0px 0px -6% 0px'
        }
      );

      items.forEach((item) => this.observer.observe(item));
    }

    setReducedMotion(isReduced) {
      this.reducedMotion = Boolean(isReduced);
      if (!this.reducedMotion || !this.container) return;

      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];
      this.container
        .querySelectorAll('.gallery-item')
        .forEach((item) => item.classList.add('is-visible'));
    }

    destroy() {
      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
    }
  }

  global.GALLERY_PHOTOS = GALLERY_PHOTOS;
  global.AsymmetricGallery = AsymmetricGallery;
})(window);
