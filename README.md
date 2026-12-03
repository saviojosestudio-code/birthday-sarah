# Sarah's Birthday – Magical Animated ASCII Sunflower Garden

An intimate, cinematic birthday website dedicated to Sarah, built entirely with lightweight Vanilla HTML5, CSS3, JavaScript, HTML Canvas, `requestAnimationFrame()`, and the Intersection Observer API.

---

## Project Structure

```text
birthday-sarah/
│
├── index.html                  # Semantic 4-section experience & unobtrusive music control
├── css/
│   └── style.css               # Design system, adaptive golden palette, typography & responsive grid
├── js/
│   ├── ascii-background.js     # Canvas ASCII sunflower engine, fireflies & starry night canvas
│   ├── parallax.js             # Multi-layer scroll parallax & cross-section transitions
│   ├── animations.js           # Letter-by-letter hero greeting & progressive text reveals
│   ├── gallery.js              # Data-driven asymmetric masonry photography gallery
│   └── main.js                 # Editable message config, app orchestration & music controller
├── assets/
│   ├── images/                 # Replaceable editorial SVG placeholders (add Sarah's photos here)
│   └── audio/                  # Place tum-se-tum-tak.mp3 here
└── README.md
```

---

## How to Run Locally

Because the site uses zero build steps or external frameworks, you can run it immediately with any lightweight static server (recommended so audio and fonts load cleanly):

### Option 1: Python
```bash
cd birthday-sarah
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

### Option 2: Node.js (`npx serve`)
```bash
cd birthday-sarah
npx serve .
```

### Option 3: Direct File Open
You can also double-click `index.html` to open it directly in any modern browser.

---

## How to Add the Birthday Messages

Open `js/main.js` and edit the `BIRTHDAY_CONTENT` object at the top of the file:

```javascript
const BIRTHDAY_CONTENT = {
  heroGreeting: 'You make the world a little brighter. Happy Birthday, Sarah!',

  mainMessage: [
    {
      text: 'Your first line or short paragraph here.',
      highlights: ['golden phrase'] // Optional words to highlight in radiant gold
    },
    {
      text: 'Your next line here.',
      highlights: []
    },
    {
      text: '— With love',
      isSignature: true // Renders gently italicized in champagne gold
    }
  ],

  finalMessage: 'Your short final birthday wish here.'
};
```

- Each object in `mainMessage` reveals progressively line by line as the visitor scrolls.
- `finalMessage` replaces `[FINAL_BIRTHDAY_MESSAGE]` in the minimal starry ending (Section 4).

---

## How to Replace Photographs

1. Copy Sarah's photographs (`.jpg`, `.jpeg`, `.png`, or `.webp`) into `assets/images/`.
2. Open `js/gallery.js` and update the `GALLERY_PHOTOS` array:

```javascript
const GALLERY_PHOTOS = [
  {
    src: 'assets/images/sarah-01.jpg',
    alt: 'Sarah smiling in golden light',
    layout: 'tall'
  },
  {
    src: 'assets/images/sarah-02.jpg',
    alt: 'Sarah on a sunny afternoon',
    layout: 'wide'
  }
  // Add or remove as many photographs as you like
];
```

### Supported Asymmetric `layout` Options
- `'tall'` – Tall vertical portrait
- `'portrait'` – Classic portrait
- `'feature'` – Prominent vertical editorial piece
- `'wide'` – Wide horizontal centerpiece
- `'editorial'` – Large asymmetric landscape
- `'landscape'` – Balanced horizontal photo
- `'square'` – Compact square accent

If you omit `layout`, the gallery automatically assigns an editorial asymmetric rhythm. Photographs stay static in their gallery positions with subtle hover scaling and brightness transitions (no lightboxes, modals, or captions).

---

## How to Add the Background Music

1. Place the audio file for **"Tum Se Tum Tak – Niyam"** at:
   ```text
   assets/audio/tum-se-tum-tak.mp3
   ```
2. Reload the page and click the small golden music icon in the bottom-right corner.
3. Music starts only on visitor interaction (no autoplay with sound), begins at `00:09`, fades in smoothly, and loops seamlessly across all four sections.

To adjust the playback volume or fade speed, edit `MUSIC_CONFIG` in `js/main.js`:
```javascript
const MUSIC_CONFIG = {
  title: 'Tum Se Tum Tak – Niyam',
  targetVolume: 0.55,
  fadeDurationMs: 650,
  startOffsetSec: 9,
  loop: true
};
```

---

## How to Configure Animations & Sunflower Density

All visual and animation parameters are clearly grouped in `js/ascii-background.js`:

- **Garden Composition**: Edit `getHeroGardenSpecs(deviceTier)` to adjust flower positions (`x`, `y`), sizes (`radiusScale`), depth layers (`0` background, `1` midground, `2` foreground), or counts for desktop, tablet, and mobile.
- **Swaying & Interactive Wind**: Tune `swayAmp`, `swaySpeed`, `springK`, and `damping` inside `buildSunflower()` and `updateSimulation()`.
- **Fireflies & Starfield**: Adjust `particleCount` and `starCount` in `buildScene()`.
- **Accessibility & Performance**:
  - Automatically pauses Canvas animation when the browser tab is hidden (`visibilitychange`).
  - Automatically renders a complete, visually rich static composition when the visitor has `prefers-reduced-motion: reduce` enabled.
