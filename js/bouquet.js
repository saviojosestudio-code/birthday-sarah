// ASCII Flower Garden (Footer / Ending Section):
// Preserves the central ASCII lily bouquet as the main focal point and surrounds it
// asymmetrically with 6 additional ASCII flower bouquets (roses, sunflowers, daisies,
// tulips), smaller individual flowers & leaves, floating ASCII petals, and soft glowing
// ASCII sparkles — all rendered through the exact coloured ASCII glyph + CRT bloom engine.
(() => {
  'use strict';

  const RAMP = ' .:-=+*cxoaX#%&@';
  const WORLD_W = 1000;
  const WORLD_H = 1100;
  const FPS = 30;

  const PALETTES = [
    { // pink lilies, like the photos
      petal: '#f39ab2', edge: '#f9c3d2', blush: '#d99aa6', throat: '#c9dc78', vein: 'rgba(170,40,80,0.45)',
      anther: '#4a1d10', spots: true,
    },
    { // white oriental lilies
      petal: '#f6f2ea', edge: '#ffffff', blush: '#d8dcc0', throat: '#c8d87a', vein: 'rgba(120,130,90,0.4)',
      anther: '#8a3a16', spots: false,
    },
    { // mixed garden, like the ASCII video
      petal: ['#e3233a', '#d24aa9', '#f08a2a', '#e9c63c', '#f1e4c6', '#f39ab2'], edge: null,
      blush: '#c98a7a', throat: '#e8d070', vein: 'rgba(80,10,20,0.45)', anther: '#3a160a', spots: true,
    },
  ];

  // ---------- helpers ----------
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (T, start, dur) => clamp((T - start) / dur, 0, 1);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const rad = (d) => (d * Math.PI) / 180;

  function rgbOf(c) {
    if (c[0] === '#') {
      const n = parseInt(c.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return c.match(/\d+/g).slice(0, 3).map(Number);
  }
  function mix(a, b, t) {
    const A = rgbOf(a), B = rgbOf(b);
    return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
  }

  function bez(p, t) {
    const u = 1 - t;
    return [
      u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
      u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1],
    ];
  }
  function bezAngle(p, t) {
    const a = bez(p, Math.max(0, t - 0.01)), b = bez(p, Math.min(1, t + 0.01));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  // Gentle breeze + optional interactive spring sway: higher points drift further.
  let T = 0;
  function sway(x, y, phase = 0, amp = 1.0, extraOffset = 0) {
    const lift = clamp((1090 - y) / 800, 0, 1);
    return [
      x + (Math.sin(T * 0.9 + y * 0.006 + phase) * 8 * lift + Math.sin(T * 0.43 + x * 0.004 + phase * 0.6) * 4 * lift) * amp + extraOffset * lift,
      y,
    ];
  }

  // Independent spring-damper interactive state shared by central bouquet,
  // each companion bouquet, and each individual filler flower.
  function createInteractState() {
    return {
      swayOffset: 0,
      swayVel: 0,
      leafFlutter: 0,
      bloomPulse: 0,
      bloomVel: 0,
      lastBurstAt: -10,
      screenX: 0,
      screenY: 0,
      screenRx: 120,
      screenRy: 160,
      active: false,
    };
  }

  // Dynamic ASCII petals spawned when the user brushes or taps flowers
  const burstPetals = [];
  const BURST_GLYPHS = ['*', '~', ',', "'", '+', 'o', '`', '.'];

  function spawnBurstPetals(screenX, screenY, colors, count, vxBias = 0) {
    const maxCap = 72;
    for (let i = 0; i < count; i++) {
      if (burstPetals.length >= maxCap) burstPetals.shift();
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.1;
      const speed = 26 + Math.random() * 54;
      burstPetals.push({
        x: screenX + (Math.random() - 0.5) * 34,
        y: screenY + (Math.random() - 0.5) * 26,
        vx: Math.cos(angle) * speed + vxBias * (0.25 + Math.random() * 0.35),
        vy: Math.sin(angle) * speed - 18 - Math.random() * 22,
        age: 0,
        life: 2.2 + Math.random() * 1.9,
        swayAmp: 14 + Math.random() * 24,
        swaySpeed: 1.6 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        glyph: BURST_GLYPHS[Math.floor(Math.random() * BURST_GLYPHS.length)],
        color: colors[Math.floor(Math.random() * colors.length)],
        sizeBoost: Math.random() < 0.4 ? 2 : 1,
      });
    }
  }

  function stepInteractState(st, dt, springK = 14, damping = 4.2) {
    const force = -springK * st.swayOffset - damping * st.swayVel;
    st.swayVel += force * dt;
    st.swayOffset = clamp(st.swayOffset + st.swayVel * dt, -68, 68);

    const bForce = -11 * st.bloomPulse - 4.4 * st.bloomVel;
    st.bloomVel += bForce * dt;
    st.bloomPulse = clamp(st.bloomPulse + st.bloomVel * dt, 0, 1.1);

    st.leafFlutter *= Math.pow(0.18, dt);
    if (st.leafFlutter < 0.005) st.leafFlutter = 0;
  }

  function nudgeInteractState(st, pushX, bloomKick, flutterKick) {
    st.swayVel = clamp(st.swayVel + pushX, -220, 220);
    st.bloomVel = clamp(st.bloomVel + bloomKick, -6, 6.5);
    st.leafFlutter = clamp(st.leafFlutter + flutterKick, 0, 1.2);
  }

  // =========================================================================
  // 1. PRESERVED CENTRAL FOCAL BOUQUET (Exact Original ASCII Lily Bouquet)
  // =========================================================================
  const STEM_START = 0, STEM_DUR = 2.6;
  const LEAF_START = 1.0;
  const BUD_START = 2.2;
  const BLUSH_START = 3.6;
  const OPEN_START = 5.0, OPEN_GAP = 0.85, OPEN_DUR = 3.2;

  function buildScene() {
    const r = rng(11);
    const S = { stems: [], leaves: [], buds: [] };

    const tops = [
      [310, 470, 2], [395, 360, 2], [500, 300, 3], [600, 350, 2],
      [700, 420, 2], [740, 500, 1], [350, 560, 1], [650, 560, 1],
    ];
    for (const [tx, ty, sides] of tops) {
      const bx = 485 + r() * 30;
      const stem = [[bx, 1090], [bx + (tx - bx) * 0.1, 860], [lerp(bx, tx, 0.7), ty + 220], [tx, ty]];
      const lean = (tx - 500) * 0.1;
      const stemRef = { pts: stem, start: STEM_START + r() * 0.4 };
      S.stems.push(stemRef);

      const n = 5 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const t = 0.22 + (i / n) * 0.5 + r() * 0.04;
        const side = i % 2 ? 1 : -1;
        S.leaves.push({
          stem, t, side, len: 85 + r() * 55, w: 13 + r() * 6,
          spread: rad(28 + r() * 26), start: LEAF_START + t * 1.5 + r() * 0.3, tint: r(),
        });
      }

      S.buds.push({ stem, stemRef, at: 1, ped: null, dir: rad(-90 + lean + (r() - 0.5) * 10) });
      for (let k = 0; k < sides; k++) {
        const side = k % 2 ? 1 : -1;
        const at = 0.82 + r() * 0.12;
        const base = bez(stem, at);
        const ang = rad(-90 + lean + side * (30 + r() * 25));
        const len = 40 + r() * 45;
        const end = [base[0] + Math.cos(ang) * len, base[1] + Math.sin(ang) * len];
        const ped = [base, [lerp(base[0], end[0], 0.3), base[1] - len * 0.35], [lerp(base[0], end[0], 0.8), lerp(base[1], end[1], 0.7)], end];
        S.buds.push({ stem, stemRef, at, ped, dir: ang });
      }
    }

    const order = S.buds.map((_, i) => i).sort(() => r() - 0.5);
    order.forEach((idx, rank) => {
      const b = S.buds[idx];
      b.len = 120 + r() * 40;
      b.width = 19 + r() * 5;
      b.squash = 0.6 + r() * 0.25;
      b.twist = (r() - 0.5) * 0.8;
      b.droop = rad((b.dir > rad(-90) ? 1 : -1) * (15 + r() * 20));
      b.colorIdx = rank;
      b.rnd = Array.from({ length: 12 }, r);
      b.grow = BUD_START + r() * 1.2;
      if (rank < 7) {
        b.maxOpen = 1; b.blush = 1; b.openAt = OPEN_START + rank * OPEN_GAP + r() * 0.3;
      } else if (rank < 11) {
        b.maxOpen = 0.08; b.blush = 0.8; b.openAt = OPEN_START + 2 + r() * 4;
      } else {
        b.maxOpen = 0; b.blush = 0.1 + r() * 0.2; b.openAt = Infinity; b.len *= 0.75;
      }
    });
    addFillers(S);
    return S;
  }

  const RUSCUS_START = 0.6;
  const GYP_START = 2.4;

  function addFillers(S) {
    const r = rng(29);
    S.ruscus = [];
    S.gyp = [];

    const sprig = (base, ang, len, start, depth) => {
      const end = [base[0] + Math.cos(ang) * len, base[1] + Math.sin(ang) * len];
      const bend = (r() - 0.5) * len * 0.3;
      const pts = [base, [lerp(base[0], end[0], 0.33) + bend, lerp(base[1], end[1], 0.33)],
        [lerp(base[0], end[0], 0.7) + bend * 0.5, lerp(base[1], end[1], 0.7)], end];
      const leaves = [];
      for (let t = 0.2 + r() * 0.08, i = 0; t <= 1; t += 0.075 + r() * 0.035, i++) {
        leaves.push({ t, side: i % 2 ? 1 : -1, len: 34 + r() * 18, w: 10 + r() * 4, tint: r() });
      }
      leaves.push({ t: 1, side: 0, len: 46 + r() * 16, w: 11, tint: r() });
      S.ruscus.push({ pts, leaves, start });
      if (depth > 0) {
        for (let k = 0; k < 2; k++) {
          const t = 0.35 + r() * 0.35;
          const p = bez(pts, t);
          const side = k ? 1 : -1;
          sprig(p, ang + side * rad(25 + r() * 20), len * (0.4 + r() * 0.2), start + t * 1.4, depth - 1);
        }
      }
    };
    for (const end of [[210, 560], [270, 340], [420, 215], [600, 205], [750, 320], [810, 560]]) {
      const base = [490 + r() * 20, 820 - r() * 40];
      const ang = Math.atan2(end[1] - base[1], end[0] - base[0]);
      sprig(base, ang, Math.hypot(end[0] - base[0], end[1] - base[1]), RUSCUS_START + r() * 0.8, 0);
    }

    const clouds = [
      [340, 460], [660, 430], [500, 330], [280, 610], [740, 610],
      [450, 610], [590, 640], [400, 340], [620, 340], [520, 520],
    ];
    clouds.forEach(([cx, cy], ci) => {
      const base = [485 + r() * 30, 1000 + r() * 60];
      const start = GYP_START + ci * 0.12 + r() * 0.4;
      const outward = Math.atan2(cy - 620, cx - 500);
      const segs = [], flowers = [];
      const branch = (x, y, ang, len, depth, t) => {
        const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
        segs.push({ x, y, x2, y2, t, w: 1.5 + depth * 0.8 });
        const t2 = t + 0.18;
        if (depth === 0) {
          flowers.push({ x: x2, y: y2, s: 4.5 + r() * 3.5, t: t2 + r() * 0.3, puffs: 2 + Math.floor(r() * 2) });
          return;
        }
        if (depth < 3 && r() < 0.75) flowers.push({ x: x2, y: y2, s: 3.5 + r() * 2.5, t: t2 + r() * 0.3, puffs: 1 });
        const kids = 2 + (r() < 0.45 ? 1 : 0);
        for (let k = 0; k < kids; k++) {
          const spread = rad(lerp(-70, 70, kids === 1 ? 0.5 : k / (kids - 1)) + (r() - 0.5) * 30);
          const target = lerp(ang + spread, outward, 0.25);
          branch(x2, y2, target, len * (0.4 + r() * 0.45), depth - 1, t2);
        }
      };
      const main = [[base[0], base[1]], [lerp(base[0], cx, 0.2), lerp(base[1], cy, 0.5)], [lerp(base[0], cx, 0.8), cy + 60], [cx, cy + 40]];
      branch(cx, cy + 40, outward * 0.5 - Math.PI / 4, 40 + r() * 10, 4, 0.6);
      S.gyp.push({ main, segs, flowers, start, front: ci % 2 === 1 });
    });
  }

  function strokeCurve(g, pts, from, upto, width, color, swayPhase = 0, swayAmp = 1.0, extraOffset = 0) {
    if (upto <= from) return;
    const N = 32;
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = bez(pts, lerp(from, upto, i / N));
      const q = sway(p[0], p[1], swayPhase, swayAmp, extraOffset);
      i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
    }
    g.lineWidth = width;
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.stroke();
  }

  function stemProgress(st, localT) {
    return easeInOut(prog(localT, st.start, STEM_DUR));
  }

  function drawLeaf(g, lf, localT, swayPhase = 0, swayAmp = 1.0, extraOffset = 0, leafFlutter = 0) {
    const p = easeOut(prog(localT, lf.start, 1.4));
    if (!p) return;
    const a = bez(lf.stem, lf.t);
    const [x, y] = sway(a[0], a[1], swayPhase, swayAmp, extraOffset);
    const rustle = leafFlutter > 0 ? lf.side * leafFlutter * 0.28 * Math.sin(T * 8.2 + lf.t * 12) : 0;
    const ang = bezAngle(lf.stem, lf.t) + lf.side * lf.spread * (0.4 + 0.6 * p) + rustle;
    const L = lf.len * p, W = lf.w * (0.4 + 0.6 * p);
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const bend = lf.side * L * 0.18;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(L * 0.3, -W, L * 0.7, -W * 0.8 + bend * 0.5, L, bend);
    g.bezierCurveTo(L * 0.7, W * 0.8 + bend * 0.5, L * 0.3, W, 0, 0);
    const grad = g.createLinearGradient(0, 0, L, 0);
    grad.addColorStop(0, '#2e6e22');
    grad.addColorStop(0.5, lf.tint > 0.5 ? '#4c9a2e' : '#3f8a2a');
    grad.addColorStop(1, '#78bc44');
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = 'rgba(20,60,15,0.8)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.6, bend * 0.3, L * 0.95, bend * 0.95); g.stroke();
    g.restore();
  }

  function tepal(g, L, W, color, edge, throat, vein, open, curl, spots, rnd) {
    const rc = smooth(0.45, 1, open);
    const tipX = L * (1 - 0.12 * rc), tipY = curl * W * 1.6 * rc;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(L * 0.3, -W * 0.85, L * 0.72, -W * 1.05 + tipY * 0.3, tipX, tipY);
    g.bezierCurveTo(L * 0.72, W * 1.05 + tipY * 0.3, L * 0.3, W * 0.85, 0, 0);
    const grad = g.createLinearGradient(0, 0, L, 0);
    grad.addColorStop(0, throat);
    grad.addColorStop(lerp(0.45, 0.22, open), color);
    grad.addColorStop(1, edge);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.65)';
    g.lineWidth = 6;
    g.stroke();
    g.strokeStyle = open > 0.2 ? vein : 'rgba(40,70,20,0.55)';
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(L * 0.05, 0); g.quadraticCurveTo(L * 0.6, tipY * 0.2, tipX * 0.94, tipY * 0.9); g.stroke();
    if (spots && open > 0.6) {
      g.fillStyle = `rgba(110,15,40,${(open - 0.6) * 2})`;
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(L * (0.18 + rnd[i] * 0.22), (rnd[i + 4] - 0.5) * W * 0.8, 3.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function budState(b) {
    const grow = easeOut(prog(T, b.grow, 2.2));
    const blush = smooth(0, 1, prog(T, BLUSH_START + (b.grow - BUD_START), 2.5)) * b.blush;
    const open = easeInOut(prog(T, b.openAt, OPEN_DUR)) * b.maxOpen;
    return { grow, blush, open };
  }

  function drawBud(g, b, pal, centralInteract) {
    const sp = stemProgress(b.stemRef, T);
    const extraSway = centralInteract ? centralInteract.swayOffset + (b.stemRef.localSway || 0) : 0;
    const bloomBoost = centralInteract ? centralInteract.bloomPulse + (b.localBloom || 0) : 0;
    if (b.ped) {
      if (sp < b.at) return;
      const pp = easeOut(prog(T, b.stemRef.start + STEM_DUR * b.at, 1.0));
      strokeCurve(g, b.ped, 0, pp, 5, '#5f9a34', 0, 1.0, extraSway);
      if (pp < 0.6) return;
    } else if (sp < 0.98) {
      return;
    }
    const baseState = budState(b);
    const grow = baseState.grow;
    const blush = baseState.blush;
    // Interactive bloom gently coaxes petals slightly wider & fuller
    const open = clamp(baseState.open + bloomBoost * (b.maxOpen > 0 ? 0.24 : 0.14), 0, 1.12);
    if (!grow) return;

    const base = b.ped ? b.ped[3] : bez(b.stem, 1);
    const [x, y] = sway(base[0], base[1], 0, 1.0, extraSway);
    const multi = Array.isArray(pal.petal);
    const petal = multi ? pal.petal[b.colorIdx % pal.petal.length] : pal.petal;
    const edge = pal.edge || mix(petal, '#ffffff', 0.25);

    const budCol = mix('#9cc63e', pal.blush, blush);
    const color = mix(budCol, petal, smooth(0.05, 0.45, open));
    const edgeCol = mix(mix('#b4d860', pal.blush, blush), edge, smooth(0.05, 0.45, open));
    const throat = mix('#8fbf3a', pal.throat, open);

    const pulseScale = 1 + bloomBoost * 0.12;
    const L = b.len * (0.3 + 0.7 * grow) * (1 + 0.3 * open) * pulseScale;
    const W = b.width * (0.6 + 0.4 * grow) * (1 + 1.4 * open) * pulseScale;

    g.save();
    g.translate(x, y);
    g.rotate(b.dir + b.droop * open);
    g.scale(1, lerp(1, b.squash, open));
    g.fillStyle = '#5f9a34';
    g.beginPath(); g.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2); g.fill();
    g.rotate(b.twist * open);
    for (const k of [3, 1, -1, 2, -2, 0]) {
      g.save();
      g.rotate(rad(k * 60) * open);
      const wob = 1 + (b.rnd[(k + 3) % 12] - 0.5) * 0.12 * open;
      tepal(g, L * wob, W, color, edgeCol, throat, pal.vein, open, k === 0 ? 0.3 : Math.sign(k) || 1, pal.spots, b.rnd);
      g.restore();
    }
    const st = smooth(0.55, 1, open);
    if (st > 0) {
      for (let i = 0; i < 6; i++) {
        const a = rad(-28 + i * 11);
        const l = L * 0.72 * st * (0.92 + b.rnd[i] * 0.16);
        g.strokeStyle = '#d6dca8';
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, a * l * 0.3, Math.cos(a) * l, Math.sin(a) * l); g.stroke();
        g.fillStyle = pal.anther;
        g.beginPath(); g.ellipse(Math.cos(a) * l, Math.sin(a) * l, 11, 4.5, a + Math.PI / 2, 0, Math.PI * 2); g.fill();
      }
      const pl = L * 0.82 * st;
      g.strokeStyle = '#cfe0a0';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(pl, 0); g.stroke();
      g.fillStyle = '#86a83c';
      g.beginPath(); g.arc(pl, 0, 7, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function leafShape(g, L, W, bend) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(L * 0.25, -W, L * 0.7, -W * 0.8 + bend * 0.5, L, bend);
    g.bezierCurveTo(L * 0.7, W * 0.8 + bend * 0.5, L * 0.25, W, 0, 0);
  }

  function drawRuscus(g, S, centralInteract) {
    const extraSway = centralInteract ? centralInteract.swayOffset * 0.85 : 0;
    const flutter = centralInteract ? centralInteract.leafFlutter : 0;
    for (const sp of S.ruscus) {
      const p = easeOut(prog(T, sp.start, 2.2));
      if (!p) continue;
      strokeCurve(g, sp.pts, 0, p, 4, '#4f7a34', 0, 1.0, extraSway);
      for (const lf of sp.leaves) {
        const lp = easeOut(prog(p, lf.t - 0.04, 0.22));
        if (!lp) continue;
        const a = bez(sp.pts, lf.t);
        const [x, y] = sway(a[0], a[1], 0, 1.0, extraSway);
        const rustle = flutter > 0 ? lf.side * flutter * 0.25 * Math.sin(T * 8.5 + lf.t * 14) : 0;
        g.save();
        g.translate(x, y);
        g.rotate(bezAngle(sp.pts, lf.t) + lf.side * rad(38) + rustle);
        const L = lf.len * lp, W = lf.w * lp;
        leafShape(g, L, W, lf.side * L * 0.08);
        const grad = g.createLinearGradient(0, -W, L, W);
        grad.addColorStop(0, lf.tint > 0.5 ? '#356a2c' : '#2c5f30');
        grad.addColorStop(0.55, lf.tint > 0.5 ? '#5aa046' : '#4c9240');
        grad.addColorStop(1, '#3a7436');
        g.fillStyle = grad;
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.6)';
        g.lineWidth = 4;
        g.stroke();
        g.strokeStyle = 'rgba(150,190,110,0.5)';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.85, lf.side * L * 0.06); g.stroke();
        g.restore();
      }
    }
  }

  function drawGyp(g, S, front, centralInteract) {
    const extraSway = centralInteract ? centralInteract.swayOffset * 0.9 : 0;
    for (const c of S.gyp) {
      if (c.front !== front) continue;
      const p = prog(T, c.start, 3.2);
      if (!p) continue;
      strokeCurve(g, c.main, 0, easeOut(Math.min(1, p * 3)), 3, '#6b8a4a', 0, 1.0, extraSway);
      const local = p * 3.2 - 0.6;
      g.strokeStyle = '#6f8f50';
      for (const sg of c.segs) {
        const k = clamp((local - sg.t) / 0.25, 0, 1);
        if (!k) continue;
        const [x, y] = sway(sg.x, sg.y, 0, 1.0, extraSway), [x2, y2] = sway(sg.x2, sg.y2, 0, 1.0, extraSway);
        g.lineWidth = sg.w;
        g.beginPath(); g.moveTo(x, y); g.lineTo(lerp(x, x2, k), lerp(y, y2, k)); g.stroke();
      }
      for (const f of c.flowers) {
        const k = easeOut(clamp((local - f.t) / 0.5, 0, 1));
        if (!k) continue;
        const [x, y] = sway(f.x, f.y, 0, 1.0, extraSway);
        const tw = 0.88 + 0.12 * Math.sin(T * 2.5 + f.x * 0.3);
        g.fillStyle = `rgba(252,250,244,${tw})`;
        for (let i = 0; i < f.puffs; i++) {
          g.beginPath();
          g.arc(x + (i - (f.puffs - 1) / 2) * f.s * 0.9, y - (i % 2) * f.s * 0.6, f.s * k, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }

  function drawScene(g, S, pal, centralInteract) {
    const extraSway = centralInteract ? centralInteract.swayOffset : 0;
    const flutter = centralInteract ? centralInteract.leafFlutter : 0;
    drawRuscus(g, S, centralInteract);
    drawGyp(g, S, false, centralInteract);
    for (const st of S.stems) {
      strokeCurve(g, st.pts, 0, stemProgress(st, T), 9, '#5a9a30', 0, 1.0, extraSway + (st.localSway || 0));
    }
    for (const lf of S.leaves) {
      drawLeaf(g, lf, T, 0, 1.0, extraSway, flutter);
    }
    const sorted = S.buds.slice().sort((a, b) => budState(a).open - budState(b).open || (a.openAt - b.openAt || 0));
    for (const b of sorted) drawBud(g, b, pal, centralInteract);
    drawGyp(g, S, true, centralInteract);
  }

  // =========================================================================
  // 2. SURROUNDING DREAMY ASCII FLOWER GARDEN (6 Bouquets + Individual Flowers + Petals)
  // =========================================================================

  /**
   * Draws a layered spiralling ASCII Rose head (pink/crimson aesthetic).
   */
  function drawRoseHead(g, x, y, R, open, rot, tone, pal) {
    const scale = 0.34 + 0.66 * open;
    const radNow = R * scale;
    const basePink = Array.isArray(pal.petal) ? pal.petal[tone % pal.petal.length] : pal.petal;
    const outerCol = tone % 2 === 0 ? basePink : mix(basePink, '#f6789c', 0.35);
    const midCol = mix(outerCol, '#c62856', 0.42);
    const deepCol = mix(outerCol, '#720d2c', 0.72);
    const edgeCol = mix(outerCol, '#ffe2ec', 0.45);

    g.save();
    g.translate(x, y);
    g.rotate(rot);

    // Subtle green calyx leaves behind rose
    for (let c = 0; c < 5; c++) {
      g.save();
      g.rotate((c / 5) * Math.PI * 2 + 0.3);
      g.fillStyle = '#3f7c2c';
      g.beginPath();
      g.ellipse(radNow * 0.85, 0, radNow * 0.42, radNow * 0.16, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Concentric layered rose petal rings (outer -> middle -> tight spiral heart)
    const rings = [
      { count: 7, dist: 0.56, rw: 0.52, rh: 0.38, col: outerCol, edge: edgeCol, phase: 0.0 },
      { count: 6, dist: 0.38, rw: 0.42, rh: 0.30, col: midCol, edge: outerCol, phase: 0.45 },
      { count: 5, dist: 0.21, rw: 0.28, rh: 0.21, col: deepCol, edge: midCol, phase: 0.9 },
    ];
    for (const ring of rings) {
      for (let i = 0; i < ring.count; i++) {
        const a = (i / ring.count) * Math.PI * 2 + ring.phase + open * 0.35;
        g.save();
        g.rotate(a);
        const cx = radNow * ring.dist * (0.55 + 0.45 * open);
        const grad = g.createRadialGradient(cx * 0.6, 0, radNow * 0.05, cx, 0, radNow * ring.rw);
        grad.addColorStop(0, ring.col);
        grad.addColorStop(1, ring.edge);
        g.fillStyle = grad;
        g.beginPath();
        g.ellipse(cx, 0, radNow * ring.rw, radNow * ring.rh, 0.25, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.58)';
        g.lineWidth = Math.max(2.5, R * 0.055);
        g.stroke();
        g.restore();
      }
    }

    // Inner spiral bud core
    g.fillStyle = deepCol;
    g.beginPath();
    g.arc(0, 0, radNow * 0.20, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = edgeCol;
    g.lineWidth = Math.max(2, R * 0.04);
    g.beginPath();
    g.arc(0, 0, radNow * 0.13, 0.2, Math.PI * 1.65);
    g.stroke();

    g.restore();
  }

  /**
   * Draws a cupped blooming ASCII Tulip head (pink/blush petals with soft inner glow).
   */
  function drawTulipHead(g, x, y, R, open, angle, tone, pal) {
    const basePink = Array.isArray(pal.petal) ? pal.petal[tone % pal.petal.length] : pal.petal;
    const colA = mix(basePink, '#f8a8c0', 0.25);
    const colB = mix(basePink, '#df527c', 0.32);
    const tipCol = mix(basePink, '#fff0f5', 0.55);

    const h = R * (1.15 + 0.22 * open);
    const spread = 0.16 + 0.34 * open;

    g.save();
    g.translate(x, y);
    g.rotate(angle + Math.PI / 2);

    // Back center petal, then two side cupping petals, then front center petal
    const petals = [
      { ang: 0, w: R * 0.52, l: h * 1.04, c1: colB, c2: tipCol },
      { ang: -spread, w: R * 0.46, l: h * 0.98, c1: colA, c2: tipCol },
      { ang: spread, w: R * 0.46, l: h * 0.98, c1: colA, c2: tipCol },
      { ang: 0, w: R * 0.44, l: h * 0.92, c1: colA, c2: mix(colA, '#ffffff', 0.38) },
    ];
    for (const p of petals) {
      g.save();
      g.rotate(p.ang);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-p.w, -p.l * 0.28, -p.w * 0.78, -p.l * 0.85, 0, -p.l);
      g.bezierCurveTo(p.w * 0.78, -p.l * 0.85, p.w, -p.l * 0.28, 0, 0);
      const grad = g.createLinearGradient(0, 0, 0, -p.l);
      grad.addColorStop(0, '#c8d678');
      grad.addColorStop(0.22, p.c1);
      grad.addColorStop(1, p.c2);
      g.fillStyle = grad;
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.58)';
      g.lineWidth = Math.max(2.5, R * 0.055);
      g.stroke();
      g.restore();
    }

    // Green receptacle cup
    g.fillStyle = '#4f8c30';
    g.beginPath();
    g.ellipse(0, 2, R * 0.24, R * 0.14, 0, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  /**
   * Draws a delicate radiating ASCII Daisy head (blush-white petals + sunny gold center).
   */
  function drawDaisyHead(g, x, y, R, open, rot, squash, blushTint) {
    const scale = 0.35 + 0.65 * open;
    const pLen = R * scale;
    const pWid = R * 0.19 * scale;
    const count = 12;

    g.save();
    g.translate(x, y);
    g.scale(1, squash);
    g.rotate(rot);

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      g.save();
      g.rotate(a);
      const grad = g.createLinearGradient(0, 0, pLen, 0);
      grad.addColorStop(0, blushTint ? '#f6c2d2' : '#e6eaf2');
      grad.addColorStop(1, blushTint ? '#fff0f6' : '#ffffff');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(pLen * 0.58, 0, pLen * 0.48, pWid, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.48)';
      g.lineWidth = Math.max(2, R * 0.045);
      g.stroke();
      g.restore();
    }

    // Golden-amber daisy button center
    const cGrad = g.createRadialGradient(-R * 0.06, -R * 0.06, 1, 0, 0, R * 0.32 * scale);
    cGrad.addColorStop(0, '#ffe378');
    cGrad.addColorStop(0.7, '#dfa128');
    cGrad.addColorStop(1, '#9c6212');
    g.fillStyle = cGrad;
    g.beginPath();
    g.arc(0, 0, R * 0.30 * scale, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = Math.max(2, R * 0.04);
    g.stroke();

    g.restore();
  }

  /**
   * Draws a radiant golden ASCII Sunflower head (dual petal rings + textured brown-gold center).
   */
  function drawSunflowerHead(g, x, y, R, open, rot, squash) {
    const scale = 0.42 + 0.58 * open;
    const rDisk = R * 0.36 * scale;
    const outerLen = R * 0.68 * scale;
    const innerLen = R * 0.56 * scale;
    const count = 14;

    g.save();
    g.translate(x, y);
    g.scale(1, squash);
    g.rotate(rot);

    const drawRing = (len, wid, offset, c0, c1) => {
      for (let i = 0; i < count; i++) {
        g.save();
        g.rotate(((i + offset) / count) * Math.PI * 2);
        g.translate(rDisk * 0.78, 0);
        const grad = g.createLinearGradient(0, 0, len, 0);
        grad.addColorStop(0, c0);
        grad.addColorStop(1, c1);
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(len * 0.3, -wid, len * 0.75, -wid * 0.75, len, 0);
        g.bezierCurveTo(len * 0.75, wid * 0.75, len * 0.3, wid, 0, 0);
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.55)';
        g.lineWidth = Math.max(2, R * 0.042);
        g.stroke();
        g.restore();
      }
    };

    drawRing(outerLen, R * 0.14 * scale, 0, '#c97616', '#f2c23c');
    drawRing(innerLen, R * 0.115 * scale, 0.5, '#e29820', '#ffea98');

    // Warm dark umber center with golden pollen edge
    const dGrad = g.createRadialGradient(0, 0, rDisk * 0.1, 0, 0, rDisk);
    dGrad.addColorStop(0, '#2c1608');
    dGrad.addColorStop(0.68, '#5e3212');
    dGrad.addColorStop(1, '#d48d22');
    g.fillStyle = dGrad;
    g.beginPath();
    g.arc(0, 0, rDisk, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.62)';
    g.lineWidth = Math.max(2.2, R * 0.04);
    g.stroke();

    g.restore();
  }

  /**
   * Builds one additional asymmetric companion bouquet (with stems, leaves, ribbon bow,
   * baby's breath accents, and mixed flower heads).
   */
  function buildCompanionBouquet(spec) {
    const r = rng(spec.seed);
    const stems = [];
    const leaves = [];
    const heads = [];
    const puffs = [];

    const stemCount = spec.flowers.length;
    for (let i = 0; i < stemCount; i++) {
      const fSpec = spec.flowers[i];
      const bx = 500 + (r() - 0.5) * 48;
      const by = 1090;
      const tx = fSpec.tx;
      const ty = fSpec.ty;
      const pts = [
        [bx, by],
        [bx + (tx - bx) * 0.14, lerp(by, ty, 0.35)],
        [lerp(bx, tx, 0.72), ty + (by - ty) * 0.28],
        [tx, ty],
      ];
      const start = spec.delay + r() * 0.6;
      const stemRef = { pts, start };
      stems.push(stemRef);

      // Foliage along stem
      const leafCount = fSpec.type === 'tulip' ? 2 : 3 + Math.floor(r() * 2);
      for (let li = 0; li < leafCount; li++) {
        const t = 0.25 + (li / leafCount) * 0.46 + r() * 0.05;
        leaves.push({
          stem: pts,
          t,
          side: (li + i) % 2 ? 1 : -1,
          len: (fSpec.type === 'tulip' ? 120 : 85) + r() * 45,
          w: (fSpec.type === 'tulip' ? 18 : 15) + r() * 6,
          spread: rad(fSpec.type === 'tulip' ? 18 + r() * 14 : 30 + r() * 22),
          start: start + 0.8 + t * 1.1,
          tint: r(),
        });
      }

      heads.push({
        stem: pts,
        stemRef,
        type: fSpec.type,
        r: fSpec.r,
        rot: (r() - 0.5) * 0.7,
        squash: 0.72 + r() * 0.24,
        tone: i + spec.seed,
        blushTint: r() < 0.55,
        openAt: start + 2.4 + i * 0.42 + r() * 0.3,
        openDur: 2.4 + r() * 0.8,
      });

      // Delicate baby's-breath / starry filler puffs tucked around bouquet
      if (r() < 0.75) {
        const pt = bez(pts, 0.72 + r() * 0.18);
        for (let p = 0; p < 3; p++) {
          puffs.push({
            x: pt[0] + (r() - 0.5) * 115,
            y: pt[1] + (r() - 0.5) * 95,
            s: 4.5 + r() * 4.5,
            start: start + 1.8 + r() * 1.2,
            phase: r() * Math.PI * 2,
          });
        }
      }
    }

    // Determine floral petal colors for interactive floating petals from this bouquet
    const hasSunflower = spec.flowers.some((f) => f.type === 'sunflower');
    const hasRose = spec.flowers.some((f) => f.type === 'rose' || f.type === 'tulip');
    const burstColors = hasSunflower && hasRose
      ? ['#f9c3d2', '#f39ab2', '#f7d25c', '#ffea98', '#ffdbe6']
      : hasSunflower
        ? ['#f7d25c', '#eab326', '#ffea98', '#ffffff']
        : ['#f9c3d2', '#f39ab2', '#ffdbe6', '#e87a9e', '#ffffff'];

    return {
      spec,
      stems,
      leaves,
      heads,
      puffs,
      ribbonY: 865,
      burstColors,
      interact: createInteractState(),
    };
  }

  /**
   * Draws one companion ASCII bouquet into the offscreen buffer with its own
   * independent interactive sway, leaf flutter, and joyful bloom reaction.
   */
  function drawCompanionBouquet(g, bq, pal, canvasW, canvasH, cellW, cellH) {
    const sp = bq.spec;
    const st = bq.interact;
    const localT = Math.max(0, T - sp.delay * 0.65);

    const aspect = cellH / cellW;
    const baseSx = Math.min(cols / WORLD_W, (rows * aspect) / WORLD_H) * 0.96;
    const sx = baseSx * sp.scale;
    const sy = sx / aspect;

    // Position bouquet cleanly in cell-space relative to full viewport
    const anchorX = cols * sp.nx;
    const anchorY = rows * sp.ny;
    const tx = anchorX - (WORLD_W * 0.5) * sx;
    const ty = anchorY - WORLD_H * sy;

    // Store real screen-space bounding ellipse so mouse & touch hit-test accurately
    st.active = true;
    st.screenX = (tx + 500 * sx) * cellW;
    st.screenY = (ty + 510 * sy) * cellH;
    st.screenRx = Math.max(58, 285 * sx * cellW);
    st.screenRy = Math.max(76, 340 * sy * cellH);

    const extraSway = st.swayOffset;
    const flutter = st.leafFlutter;
    const bloomBoost = st.bloomPulse;

    g.save();
    g.setTransform(sx, 0, 0, sy, tx, ty);
    g.globalAlpha = clamp(sp.alpha + bloomBoost * 0.14, 0, 1);

    // 1. Stems
    for (const stem of bq.stems) {
      const p = stemProgress(stem, localT);
      if (p > 0.01) {
        strokeCurve(g, stem.pts, 0, p, 8.5, '#4e8c2c', sp.swayPhase, sp.swayAmp, extraSway);
      }
    }

    // 2. Leaves (rustle gently when brushed or touched)
    for (const lf of bq.leaves) {
      drawLeaf(g, lf, localT, sp.swayPhase, sp.swayAmp, extraSway, flutter);
    }

    // 3. Decorative satin ribbon tie gathering the stems (pink-gold aesthetic)
    const ribP = easeOut(prog(localT, sp.delay + 1.2, 1.4));
    if (ribP > 0.02 && sp.hasRibbon) {
      const [rx, ry] = sway(500, bq.ribbonY, sp.swayPhase, sp.swayAmp, extraSway);
      const ribCol = sp.ribbonGold ? '#e8bc58' : '#e6789c';
      const ribHi = sp.ribbonGold ? '#fff0b8' : '#ffd2e2';

      // Ribbon knot band
      g.strokeStyle = ribCol;
      g.lineWidth = 14 * ribP;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(rx - 44 * ribP, ry);
      g.quadraticCurveTo(rx, ry + 10, rx + 44 * ribP, ry);
      g.stroke();

      // Delicate bow loops & trailing tails
      g.strokeStyle = ribHi;
      g.lineWidth = 7 * ribP;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(rx, ry);
        g.bezierCurveTo(rx + side * 62 * ribP, ry - 40 * ribP, rx + side * 74 * ribP, ry + 26 * ribP, rx, ry + 4);
        g.stroke();

        g.beginPath();
        g.moveTo(rx, ry + 6);
        g.quadraticCurveTo(rx + side * 28 * ribP, ry + 55 * ribP, rx + side * 46 * ribP, ry + 115 * ribP);
        g.stroke();
      }
    }

    // 4. Airy baby's breath filler puffs
    for (const pf of bq.puffs) {
      const k = easeOut(prog(localT, pf.start, 1.2));
      if (k <= 0.02) continue;
      const [px, py] = sway(pf.x, pf.y, sp.swayPhase, sp.swayAmp, extraSway);
      const tw = 0.78 + 0.22 * Math.sin(T * 2.4 + pf.phase);
      g.fillStyle = `rgba(255, 244, 248, ${tw.toFixed(2)})`;
      g.beginPath();
      g.arc(px, py, pf.s * k * (1 + bloomBoost * 0.18), 0, Math.PI * 2);
      g.fill();
    }

    // 5. Flower Heads (Roses, Sunflowers, Daisies, Tulips)
    for (const hd of bq.heads) {
      const spProg = stemProgress(hd.stemRef, localT);
      if (spProg < 0.92) continue;
      const grow = easeOut(prog(localT, hd.openAt - 1.2, 1.4));
      if (grow <= 0.02) continue;
      const open = clamp(easeInOut(prog(localT, hd.openAt, hd.openDur)) + bloomBoost * 0.26, 0, 1.18);

      const tip = bez(hd.stem, 1);
      const [hx, hy] = sway(tip[0], tip[1], sp.swayPhase, sp.swayAmp, extraSway);
      const ang = bezAngle(hd.stem, 1) + extraSway * 0.004;
      const rNow = hd.r * (0.35 + 0.65 * grow) * (1 + bloomBoost * 0.15);

      if (hd.type === 'rose') {
        drawRoseHead(g, hx, hy, rNow, open, hd.rot + extraSway * 0.005, hd.tone, pal);
      } else if (hd.type === 'tulip') {
        drawTulipHead(g, hx, hy, rNow, open, ang, hd.tone, pal);
      } else if (hd.type === 'sunflower') {
        drawSunflowerHead(g, hx, hy, rNow, open, hd.rot + extraSway * 0.004, hd.squash);
      } else {
        drawDaisyHead(g, hx, hy, rNow, open, hd.rot + extraSway * 0.005, hd.squash, hd.blushTint);
      }
    }

    g.restore();
  }

  /**
   * Builds 6 asymmetric surrounding bouquets tailored to fill the garden across desktop/tablet/mobile.
   */
  function buildGardenBouquets() {
    return [
      // 1. Distant Upper-Left Soft Daisy & Rose Sprig (back depth layer)
      buildCompanionBouquet({
        seed: 41, nx: 0.19, ny: 0.86, scale: 0.48, alpha: 0.48, delay: 1.6,
        swayPhase: 1.1, swayAmp: 0.8, hasRibbon: false, desktopOnly: true,
        flowers: [
          { type: 'daisy', tx: 370, ty: 380, r: 58 },
          { type: 'rose', tx: 505, ty: 310, r: 64 },
          { type: 'daisy', tx: 630, ty: 415, r: 54 },
          { type: 'tulip', tx: 425, ty: 500, r: 50 },
        ],
      }),
      // 2. Distant Upper-Right Dreamy Rose & Daisy Sprig (back depth layer)
      buildCompanionBouquet({
        seed: 53, nx: 0.81, ny: 0.84, scale: 0.48, alpha: 0.46, delay: 1.9,
        swayPhase: 2.6, swayAmp: 0.8, hasRibbon: false, desktopOnly: true,
        flowers: [
          { type: 'rose', tx: 390, ty: 390, r: 62 },
          { type: 'daisy', tx: 520, ty: 300, r: 58 },
          { type: 'tulip', tx: 645, ty: 405, r: 52 },
          { type: 'daisy', tx: 575, ty: 505, r: 50 },
        ],
      }),
      // 3. Far-Left Lush Pink Rose Bouquet (foreground-mid anchor)
      buildCompanionBouquet({
        seed: 67, nx: 0.10, ny: 1.04, scale: 0.72, alpha: 0.88, delay: 0.5,
        swayPhase: 0.4, swayAmp: 1.05, hasRibbon: true, ribbonGold: false, mobileNx: 0.08, mobileScale: 0.46,
        flowers: [
          { type: 'rose', tx: 330, ty: 455, r: 74 },
          { type: 'rose', tx: 465, ty: 325, r: 84 },
          { type: 'tulip', tx: 620, ty: 365, r: 68 },
          { type: 'rose', tx: 555, ty: 495, r: 76 },
          { type: 'daisy', tx: 385, ty: 585, r: 58 },
          { type: 'daisy', tx: 680, ty: 525, r: 56 },
        ],
      }),
      // 4. Mid-Left Graceful Tulip & Daisy Bouquet
      buildCompanionBouquet({
        seed: 79, nx: 0.27, ny: 1.08, scale: 0.60, alpha: 0.74, delay: 1.1,
        swayPhase: 1.9, swayAmp: 0.95, hasRibbon: true, ribbonGold: true, mobileNx: 0.22, mobileScale: 0.38,
        flowers: [
          { type: 'tulip', tx: 350, ty: 410, r: 72 },
          { type: 'tulip', tx: 495, ty: 315, r: 78 },
          { type: 'tulip', tx: 640, ty: 405, r: 70 },
          { type: 'rose', tx: 430, ty: 520, r: 68 },
          { type: 'daisy', tx: 590, ty: 535, r: 56 },
        ],
      }),
      // 5. Mid-Right Sunlit Sunflower & Daisy Bouquet
      buildCompanionBouquet({
        seed: 89, nx: 0.74, ny: 1.07, scale: 0.62, alpha: 0.78, delay: 0.9,
        swayPhase: 3.2, swayAmp: 0.95, hasRibbon: true, ribbonGold: true, mobileNx: 0.79, mobileScale: 0.39,
        flowers: [
          { type: 'sunflower', tx: 360, ty: 425, r: 82 },
          { type: 'sunflower', tx: 510, ty: 315, r: 92 },
          { type: 'daisy', tx: 660, ty: 415, r: 62 },
          { type: 'rose', tx: 440, ty: 535, r: 68 },
          { type: 'sunflower', tx: 605, ty: 530, r: 74 },
        ],
      }),
      // 6. Far-Right Romantic Rose, Tulip & Sunflower Bouquet (foreground-mid anchor)
      buildCompanionBouquet({
        seed: 103, nx: 0.90, ny: 1.03, scale: 0.74, alpha: 0.90, delay: 0.35,
        swayPhase: 4.5, swayAmp: 1.05, hasRibbon: true, ribbonGold: false, mobileNx: 0.92, mobileScale: 0.46,
        flowers: [
          { type: 'tulip', tx: 345, ty: 380, r: 70 },
          { type: 'rose', tx: 515, ty: 315, r: 86 },
          { type: 'rose', tx: 675, ty: 435, r: 76 },
          { type: 'sunflower', tx: 425, ty: 495, r: 78 },
          { type: 'rose', tx: 595, ty: 525, r: 72 },
          { type: 'daisy', tx: 335, ty: 580, r: 56 },
        ],
      }),
    ];
  }

  /**
   * Builds smaller individual meadow flowers, delicate leaves, floating ASCII petals,
   * and ambient glowing sparkles to fill empty spaces organically.
   */
  function buildGardenAccents() {
    const r = rng(31415);

    // Individual smaller flowers & leafy sprigs along the lower garden edge and sides
    const singles = [];
    const xs = [0.04, 0.16, 0.34, 0.41, 0.59, 0.66, 0.84, 0.96, 0.21, 0.79, 0.37, 0.63];
    const types = ['daisy', 'rose', 'tulip', 'daisy', 'sunflower', 'rose', 'tulip', 'daisy', 'rose', 'daisy', 'tulip', 'rose'];
    for (let i = 0; i < xs.length; i++) {
      singles.push({
        nx: xs[i] + (r() - 0.5) * 0.025,
        heightRatio: 0.16 + r() * 0.18,
        bend: (r() - 0.5) * 0.06,
        type: types[i],
        r: 14 + r() * 14,
        alpha: 0.45 + r() * 0.32,
        delay: 1.4 + r() * 2.6,
        phase: r() * Math.PI * 2,
        tone: i + 7,
        interact: createInteractState(),
      });
    }

    // Floating ASCII petals drifting gracefully across the garden
    const petals = [];
    const petalGlyphs = ['*', '~', ',', "'", '.', '+', '`', 'o'];
    const petalColors = ['#f9c3d2', '#f39ab2', '#ffdbe6', '#e87a9e', '#f5d478', '#c8e090'];
    for (let i = 0; i < 36; i++) {
      petals.push({
        x: r(),
        y: r(),
        vy: 0.018 + r() * 0.028,
        vx: (r() - 0.35) * 0.016,
        swayAmp: 0.012 + r() * 0.024,
        swaySpeed: 0.7 + r() * 1.3,
        phase: r() * Math.PI * 2,
        glyph: petalGlyphs[i % petalGlyphs.length],
        color: petalColors[i % petalColors.length],
        alpha: 0.42 + r() * 0.48,
      });
    }

    // Soft glowing ambient ASCII sparkles (avoiding central text box)
    const sparkles = [];
    const sparkGlyphs = ['*', '+', '.', ':', "'"];
    for (let i = 0; i < 32; i++) {
      let nx = r();
      let ny = 0.05 + r() * 0.88;
      // Keep the direct center text area uncluttered
      if (nx > 0.28 && nx < 0.72 && ny > 0.34 && ny < 0.62) {
        ny = ny < 0.48 ? 0.08 + r() * 0.22 : 0.66 + r() * 0.25;
      }
      sparkles.push({
        nx,
        ny,
        glyph: sparkGlyphs[i % sparkGlyphs.length],
        phase: r() * Math.PI * 2,
        speed: 0.9 + r() * 1.8,
        warm: r() < 0.45,
      });
    }

    return { singles, petals, sparkles };
  }

  /**
   * Draws individual small filler flowers & leaves into the offscreen ASCII buffer.
   */
  function drawIndividualFlowers(g, singles, pal) {
    const isMobile = cols < 95;
    const count = isMobile ? 8 : singles.length;

    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);

    for (let i = 0; i < count; i++) {
      const s = singles[i];
      const st = s.interact;
      const grow = easeOut(prog(T, s.delay, 1.8));
      if (grow <= 0.02) {
        st.active = false;
        continue;
      }
      const open = clamp(easeInOut(prog(T, s.delay + 1.0, 2.2)) + st.bloomPulse * 0.28, 0, 1.2);

      const baseX = s.nx * cols;
      const baseY = rows + 2;
      const stemH = rows * s.heightRatio * grow;
      const wind = Math.sin(T * 1.05 + s.phase) * 1.4 + st.swayOffset * 0.12;
      const tipX = baseX + s.bend * cols * grow + wind;
      const tipY = baseY - stemH;

      st.active = true;
      st.screenX = tipX * cellW;
      st.screenY = tipY * cellH;
      st.screenRx = Math.max(36, s.r * 2.4);
      st.screenRy = Math.max(44, stemH * cellH * 0.65);

      g.globalAlpha = clamp(s.alpha + st.bloomPulse * 0.22, 0, 1);
      g.strokeStyle = '#4c8c30';
      g.lineWidth = Math.max(1.2, cols * 0.005);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(baseX, baseY);
      g.quadraticCurveTo((baseX + tipX) * 0.5, baseY - stemH * 0.55, tipX, tipY);
      g.stroke();

      // Tiny companion leaf on stem (rustles when brushed)
      const lx = lerp(baseX, tipX, 0.48);
      const ly = lerp(baseY, tipY, 0.48);
      const lSide = i % 2 ? 1 : -1;
      const lRustle = st.leafFlutter * 0.45 * Math.sin(T * 9 + s.phase);
      g.fillStyle = '#468a2e';
      g.beginPath();
      g.ellipse(lx + lSide * 2.4, ly, 2.8 * grow, 1.1 * grow, lSide * -0.45 + lRustle, 0, Math.PI * 2);
      g.fill();

      // Scale flower head into aspect-corrected cell units
      const aspect = cellH / cellW;
      const headScale = (cols / 180) * (isMobile ? 0.72 : 1.0) * (1 + st.bloomPulse * 0.2);
      const rCell = (s.r * 0.16) * headScale;

      g.save();
      g.translate(tipX, tipY);
      g.scale(1, 1 / aspect);
      if (s.type === 'rose') {
        drawRoseHead(g, 0, 0, rCell * 2.2, open, s.phase + st.swayOffset * 0.01, s.tone, pal);
      } else if (s.type === 'tulip') {
        drawTulipHead(g, 0, 0, rCell * 2.0, open, -Math.PI / 2 + s.bend * 2 + st.swayOffset * 0.006, s.tone, pal);
      } else if (s.type === 'sunflower') {
        drawSunflowerHead(g, 0, 0, rCell * 2.4, open, s.phase + st.swayOffset * 0.01, 0.85);
      } else {
        drawDaisyHead(g, 0, 0, rCell * 2.1, open, s.phase + st.swayOffset * 0.01, 0.85, i % 2 === 0);
      }
      g.restore();
    }

    g.restore();
  }

  /**
   * Draws floating ASCII petals and softly glowing ASCII sparkles directly on screen
   * so they drift smoothly with crisp character-level detail.
   */
  function drawFloatingAsciiEffects(ctx, accents, w, h) {
    const fadeIn = smooth(1.5, 4.5, T);
    if (fadeIn <= 0.01) return;

    ctx.save();
    ctx.font = `bold ${Math.max(8, fontSize + 1)}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 1. Gently floating ASCII petals (pure glowing characters, no circle bubbles)
    const petalCount = w <= 680 ? 18 : accents.petals.length;
    ctx.shadowBlur = Math.max(4, fontSize * 0.65);
    for (let i = 0; i < petalCount; i++) {
      const pt = accents.petals[i];
      const ny = (pt.y + T * pt.vy) % 1.08 - 0.04;
      const nx =
        ((pt.x + T * pt.vx + Math.sin(T * pt.swaySpeed + pt.phase) * pt.swayAmp) % 1 + 1) % 1;
      const px = nx * w;
      const py = ny * h;
      const pulse = 0.7 + 0.3 * Math.sin(T * 2.2 + pt.phase);
      const a = pt.alpha * pulse * fadeIn;

      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.fillText(pt.glyph, px, py);
    }

    // 2. Soft twinkling ASCII starlight & dew sparkles (pure glowing characters)
    const sparkCount = w <= 680 ? 16 : accents.sparkles.length;
    for (let i = 0; i < sparkCount; i++) {
      const sp = accents.sparkles[i];
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(T * sp.speed + sp.phase));
      const a = tw * 0.62 * fadeIn;
      const px = sp.nx * w;
      const py = sp.ny * h;
      const col = sp.warm ? '#f8dd94' : '#ffd8e6';

      ctx.globalAlpha = a;
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.fillText(sp.glyph, px, py);
    }

    // 3. Subtle detached ASCII petals drifting smoothly on hover/brush (no bubbles)
    for (let i = 0; i < burstPetals.length; i++) {
      const bp = burstPetals[i];
      const lifeRatio = clamp(bp.age / bp.life, 0, 1);
      const alpha = Math.sin(Math.PI * Math.pow(lifeRatio, 0.65)) * 0.85;
      if (alpha <= 0.02) continue;

      ctx.font = `bold ${Math.max(8, fontSize + bp.sizeBoost)}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = bp.color;
      ctx.shadowColor = bp.color;
      ctx.fillText(bp.glyph, bp.x, bp.y);
    }

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  // ---------- ascii renderer ----------
  const screen = document.getElementById('screen');
  if (!screen) return;
  const sctx = screen.getContext('2d');
  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  let cols = 0, rows = 0, cellW = 0, cellH = 0, fontSize = 0, dpr = 1;
  let viewW = window.innerWidth, viewH = window.innerHeight;
  const styleCache = new Map();
  function style(r, g, b) {
    const key = (r << 16) | (g << 8) | b;
    let s = styleCache.get(key);
    if (!s) { s = `rgb(${r},${g},${b})`; styleCache.set(key, s); }
    return s;
  }

  function resize() {
    const rect = screen.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || document.documentElement.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    dpr = Math.min(window.devicePixelRatio || 1, w <= 680 ? 1.5 : 2);
    viewW = w;
    viewH = h;
    fontSize = clamp(Math.floor(Math.min(w / 100, h / 85)), 5, 11);
    sctx.font = `bold ${fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    cellW = sctx.measureText('M').width || fontSize * 0.6;
    cellH = fontSize;
    screen.width = Math.floor(w * dpr);
    screen.height = Math.floor(h * dpr);
    cols = Math.ceil(w / cellW);
    rows = Math.ceil(h / cellH);
    off.width = cols;
    off.height = rows;
  }

  function render(S, gardenBouquets, accents, pal) {
    const aspect = cellH / cellW;
    const isMobile = viewW <= 680 || viewH <= 500;
    const isPortrait = viewH > viewW * 1.1;
    const isTablet = !isMobile && viewW <= 1024;

    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.fillStyle = '#000';
    octx.fillRect(0, 0, cols, rows);

    // Mark all companion bouquets inactive until rendered for current viewport
    for (let i = 0; i < gardenBouquets.length; i++) {
      gardenBouquets[i].interact.active = false;
    }

    // 1. Background distant bouquets first (depth layer 0)
    for (let i = 0; i < gardenBouquets.length; i++) {
      const bq = gardenBouquets[i];
      if (!bq.spec.desktopOnly) continue;
      if (isMobile || isTablet) continue;
      drawCompanionBouquet(octx, bq, pal, viewW, viewH, cellW, cellH);
    }

    // 2. Midground & side asymmetric companion bouquets (roses, tulips, sunflowers, daisies)
    for (let i = 0; i < gardenBouquets.length; i++) {
      const bq = gardenBouquets[i];
      if (bq.spec.desktopOnly) continue;

      const savedNx = bq.spec.nx;
      const savedScale = bq.spec.scale;
      if (isMobile) {
        bq.spec.nx = bq.spec.mobileNx !== undefined ? bq.spec.mobileNx : savedNx;
        bq.spec.scale = (bq.spec.mobileScale !== undefined ? bq.spec.mobileScale : savedScale * 0.65) * (isPortrait ? 1.15 : 0.92);
      } else if (isTablet) {
        bq.spec.scale = savedScale * (isPortrait ? 0.92 : 0.85);
      }
      drawCompanionBouquet(octx, bq, pal, viewW, viewH, cellW, cellH);
      bq.spec.nx = savedNx;
      bq.spec.scale = savedScale;
    }

    // 3. Smaller individual flowers & leaves filling lower/side spaces
    drawIndividualFlowers(octx, accents.singles, pal);

    // 4. Preserved Central Focal Bouquet (grounded cleanly at bottom on all aspect ratios)
    const widthFit = isPortrait ? cols / (WORLD_W * 0.86) : cols / WORLD_W;
    const sx = Math.min(widthFit, (rows * aspect) / WORLD_H) * (isMobile ? 0.94 : 0.96);
    const sy = sx / aspect;
    const tx = (cols - WORLD_W * sx) / 2;
    const ty = Math.max((rows - WORLD_H * sy) * 0.5, rows - WORLD_H * sy * 0.99);

    centralInteract.active = true;
    centralInteract.sx = sx;
    centralInteract.sy = sy;
    centralInteract.tx = tx;
    centralInteract.ty = ty;
    centralInteract.screenX = (tx + 500 * sx) * cellW;
    centralInteract.screenY = (ty + 520 * sy) * cellH;
    centralInteract.screenRx = Math.max(96, 320 * sx * cellW);
    centralInteract.screenRy = Math.max(120, 390 * sy * cellH);

    octx.setTransform(sx, 0, 0, sy, tx, ty);
    octx.globalAlpha = 1;
    drawScene(octx, S, pal, centralInteract);

    // 5. Convert entire garden buffer to crisp coloured ASCII glyphs + CRT glow
    const data = octx.getImageData(0, 0, cols, rows).data;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.fillStyle = '#000';
    sctx.fillRect(0, 0, viewW, viewH);

    // Soft glow of the same image underneath the glyphs, like a CRT bloom
    sctx.save();
    sctx.globalAlpha = 0.42;
    sctx.filter = `blur(${Math.round(cellH * 0.4)}px)`;
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(off, 0, 0, cols * cellW, rows * cellH);
    sctx.restore();

    sctx.font = `bold ${fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    sctx.textAlign = 'left';
    sctx.textBaseline = 'top';
    const n = RAMP.length - 1;
    const flick = Math.floor(T * 8);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const m = Math.max(r, g, b);
        if (m < 14) continue;
        const v = m / 255;
        const h = ((x * 73856093) ^ (y * 19349663) ^ (flick * 83492791)) >>> 0;
        const j = h % 7 === 0 ? (h & 8 ? 1 : -1) : 0;
        const idx = clamp(Math.round(Math.pow(v, 0.7) * n) + j, 1, n);
        const k = Math.min(1.25, (40 + 215 * v) / m);
        sctx.fillStyle = style(
          Math.min(255, (r * k) | 0) & 0xf8,
          Math.min(255, (g * k) | 0) & 0xf8,
          Math.min(255, (b * k) | 0) & 0xf8
        );
        sctx.fillText(RAMP[idx], x * cellW, y * cellH);
      }
    }

    // 6. Floating ASCII petals & soft glowing ASCII sparkles
    drawFloatingAsciiEffects(sctx, accents, viewW, viewH);
  }

  // ---------- loop & independent flower interactivity ----------
  const S = buildScene();
  const centralInteract = createInteractState();
  const gardenBouquets = buildGardenBouquets();
  const accents = buildGardenAccents();
  const hostSection = screen.closest('section') || screen;
  let palette = 0;
  let initialOffsetSec = 0;
  let started = false;
  let isVisible = false;
  let rafId = null;
  let t0 = performance.now();
  let pausedAtT = 0;
  let last = 0;

  // Pointer tracking for smooth mouse hover & mobile touch interactions
  const pointer = {
    x: -9999,
    y: -9999,
    vx: 0,
    vy: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    active: false,
  };

  const q = new URLSearchParams(location.search);
  if (q.has('p')) palette = clamp(+q.get('p') | 0, 0, PALETTES.length - 1);
  if (q.has('t')) initialOffsetSec = Math.max(0, +q.get('t') || 0);

  function getCentralBurstColors() {
    const pal = PALETTES[palette];
    if (Array.isArray(pal.petal)) return pal.petal.concat(['#fff4e0']);
    return [pal.petal, pal.edge || '#ffffff', '#ffdce8', '#e6f0a8'];
  }

  function getSingleBurstColors(type) {
    if (type === 'sunflower') return ['#f7d25c', '#eab326', '#ffea98'];
    if (type === 'daisy') return ['#ffffff', '#ffdbe6', '#f7d25c'];
    return ['#f9c3d2', '#f39ab2', '#ffdbe6', '#e87a9e'];
  }

  /**
   * Applies an organic interactive brush or tap impulse to whichever specific
   * bouquet(s) or individual flower(s) lie beneath (px, py) in canvas coordinates.
   */
  function interactAtPoint(px, py, vx, isTap) {
    const nowSec = T;
    const speedMag = Math.hypot(vx, pointer.vy);
    const pushBase = Math.abs(vx) > 1.5 ? clamp(vx * 3.4, -140, 140) : (Math.random() < 0.5 ? 1 : -1) * (isTap ? 78 : 34);

    // 1. Check each of the 6 companion bouquets independently
    for (let i = 0; i < gardenBouquets.length; i++) {
      const bq = gardenBouquets[i];
      const st = bq.interact;
      if (!st.active) continue;

      const dx = (px - st.screenX) / st.screenRx;
      const dy = (py - st.screenY) / st.screenRy;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.05) {
        const influence = Math.pow(1 - dist / 1.05, 1.15);
        const dirPush = isTap
          ? (dx >= 0 ? -1 : 1) * 76 * influence + pushBase * 0.4
          : pushBase * influence + (dx >= 0 ? -1 : 1) * 20 * influence;

        nudgeInteractState(st, dirPush, (isTap ? 4.4 : 1.7) * influence, (isTap ? 0.95 : 0.45) * influence);

        if (!isTap && nowSec - st.lastBurstAt >= 0.36 && speedMag > 2.4) {
          st.lastBurstAt = nowSec;
          spawnBurstPetals(px, py, bq.burstColors, 1, vx * 3.5);
        }
      }
    }

    // 2. Check individual smaller meadow flowers independently
    for (let i = 0; i < accents.singles.length; i++) {
      const s = accents.singles[i];
      const st = s.interact;
      if (!st.active) continue;

      const dx = (px - st.screenX) / st.screenRx;
      const dy = (py - st.screenY) / st.screenRy;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.15) {
        const influence = 1 - dist / 1.15;
        nudgeInteractState(st, pushBase * 0.8 * influence, (isTap ? 4.0 : 1.8) * influence, (isTap ? 0.9 : 0.5) * influence);
        if (!isTap && nowSec - st.lastBurstAt >= 0.5 && speedMag > 2.4) {
          st.lastBurstAt = nowSec;
          spawnBurstPetals(st.screenX, st.screenY, getSingleBurstColors(s.type), 1, vx * 3);
        }
      }
    }

    // 3. Check Central Focal Bouquet (whole-bouquet gentle sway + localized per-stem & per-bud reaction)
    if (centralInteract.active) {
      const cdx = (px - centralInteract.screenX) / centralInteract.screenRx;
      const cdy = (py - centralInteract.screenY) / centralInteract.screenRy;
      const cdist = Math.hypot(cdx, cdy);
      if (cdist < 1.05) {
        const influence = Math.pow(1 - cdist / 1.05, 1.1);
        const dirPush = isTap
          ? (cdx >= 0 ? -1 : 1) * 62 * influence + pushBase * 0.35
          : pushBase * 0.72 * influence;
        nudgeInteractState(centralInteract, dirPush, (isTap ? 3.2 : 1.15) * influence, (isTap ? 0.85 : 0.38) * influence);

        // Local per-stem & per-bud bloom boost near exact pointer location
        const sx = centralInteract.sx || 0.1;
        const sy = centralInteract.sy || 0.1;
        const worldX = (px / Math.max(1, cellW) - centralInteract.tx) / sx;
        const worldY = (py / Math.max(1, cellH) - centralInteract.ty) / sy;

        for (let i = 0; i < S.stems.length; i++) {
          const tip = S.stems[i].pts[3];
          const d = Math.hypot(worldX - tip[0], worldY - tip[1]);
          if (d < 220) {
            const k = 1 - d / 220;
            S.stems[i].localSwayVel = clamp((S.stems[i].localSwayVel || 0) + pushBase * 0.85 * k, -160, 160);
          }
        }
        for (let i = 0; i < S.buds.length; i++) {
          const b = S.buds[i];
          const base = b.ped ? b.ped[3] : bez(b.stem, 1);
          const d = Math.hypot(worldX - base[0], worldY - base[1]);
          if (d < 170) {
            const k = 1 - d / 170;
            b.localBloom = clamp((b.localBloom || 0) + (isTap ? 0.72 : 0.28) * k, 0, 1.0);
          }
        }

        if (!isTap && nowSec - centralInteract.lastBurstAt >= 0.34 && speedMag > 2.4) {
          centralInteract.lastBurstAt = nowSec;
          spawnBurstPetals(px, py, getCentralBurstColors(), 1, vx * 3.8);
        }
      }
    }
  }

  /**
   * Advances spring-damper physics for all independent bouquets, local stems/buds,
   * and detached interactive floating ASCII petals.
   */
  function updateInteractivePhysics(dt) {
    pointer.vx *= Math.pow(0.06, dt);
    pointer.vy *= Math.pow(0.06, dt);

    stepInteractState(centralInteract, dt, 13, 4.0);

    for (let i = 0; i < S.stems.length; i++) {
      const st = S.stems[i];
      const off = st.localSway || 0;
      let vel = st.localSwayVel || 0;
      const force = -16 * off - 4.6 * vel;
      vel += force * dt;
      st.localSwayVel = vel;
      st.localSway = clamp(off + vel * dt, -42, 42);
    }
    for (let i = 0; i < S.buds.length; i++) {
      if (S.buds[i].localBloom) {
        S.buds[i].localBloom *= Math.pow(0.28, dt);
        if (S.buds[i].localBloom < 0.005) S.buds[i].localBloom = 0;
      }
    }

    for (let i = 0; i < gardenBouquets.length; i++) {
      stepInteractState(gardenBouquets[i].interact, dt, 14, 4.1);
    }

    for (let i = 0; i < accents.singles.length; i++) {
      stepInteractState(accents.singles[i].interact, dt, 18, 4.5);
    }

    // Update detached floating ASCII petals
    for (let i = burstPetals.length - 1; i >= 0; i--) {
      const bp = burstPetals[i];
      bp.age += dt;
      if (bp.age >= bp.life) {
        burstPetals.splice(i, 1);
        continue;
      }
      bp.vx *= Math.pow(0.42, dt);
      // Gentle buoyancy then delicate floating descent
      bp.vy += 26 * dt;
      bp.vy = clamp(bp.vy, -85, 36);
      bp.x += (bp.vx + Math.sin(bp.age * bp.swaySpeed + bp.phase) * bp.swayAmp) * dt;
      bp.y += bp.vy * dt;
    }
  }

  function frame(now) {
    if (!isVisible || document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(frame);
    if (now - last < 1000 / FPS) return;
    const dt = last > 0 ? clamp((now - last) / 1000, 0.001, 0.06) : 1 / FPS;
    last = now;
    T = (now - t0) / 1000;
    updateInteractivePhysics(dt);
    render(S, gardenBouquets, accents, PALETTES[palette]);
  }

  function startLoop() {
    if (rafId !== null || !isVisible || document.hidden) return;
    if (!started) {
      started = true;
      t0 = performance.now() - initialOffsetSec * 1000;
    } else {
      t0 = performance.now() - pausedAtT * 1000;
    }
    last = 0;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (started) {
      pausedAtT = T;
    }
  }

  const replay = () => {
    started = true;
    pausedAtT = 0;
    T = 0;
    t0 = performance.now();
    last = 0;
    if (!isVisible) return;
    if (rafId === null && !document.hidden) {
      rafId = requestAnimationFrame(frame);
    }
  };

  function toCanvasCoords(clientX, clientY) {
    const rect = screen.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  function handlePointerBrush(clientX, clientY, isTap) {
    if (!isVisible) return;
    const { x, y } = toCanvasCoords(clientX, clientY);
    const now = performance.now();
    if (pointer.active && pointer.lastTime > 0 && !isTap) {
      const dt = Math.max(8, now - pointer.lastTime);
      const rawVx = ((x - pointer.lastX) / dt) * 16;
      const rawVy = ((y - pointer.lastY) / dt) * 16;
      pointer.vx = lerp(pointer.vx, clamp(rawVx, -34, 34), 0.45);
      pointer.vy = lerp(pointer.vy, clamp(rawVy, -34, 34), 0.45);
    }
    pointer.x = x;
    pointer.y = y;
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.lastTime = now;
    pointer.active = true;

    interactAtPoint(x, y, pointer.vx, isTap);
  }

  let resizeTimer = null;
  const handleResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const rect = screen.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width || document.documentElement.clientWidth || window.innerWidth));
      const nextH = Math.max(1, Math.round(rect.height || window.innerHeight));
      if (nextW === viewW && Math.abs(nextH - viewH) < 110) return;

      resize();
      if (started) render(S, gardenBouquets, accents, PALETTES[palette]);
    }, 150);
  };

  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('orientationchange', handleResize, { passive: true });

  // Mouse hover & gentle brush interaction (never restarts the garden)
  hostSection.addEventListener(
    'mousemove',
    (e) => {
      handlePointerBrush(e.clientX, e.clientY, false);
    },
    { passive: true }
  );

  hostSection.addEventListener(
    'mouseleave',
    () => {
      pointer.active = false;
    },
    { passive: true }
  );

  // Clicking a flower/bouquet gently blooms & releases petals instead of restarting
  hostSection.addEventListener('click', (e) => {
    if (e.target.closest('button, a')) return;
    handlePointerBrush(e.clientX, e.clientY, true);
  });

  // Mobile touch interactions (passive so scrolling remains completely smooth)
  hostSection.addEventListener(
    'touchstart',
    (e) => {
      if (e.target.closest('button, a') || !e.touches || !e.touches.length) return;
      const touch = e.touches[0];
      handlePointerBrush(touch.clientX, touch.clientY, true);
    },
    { passive: true }
  );

  hostSection.addEventListener(
    'touchmove',
    (e) => {
      if (!e.touches || !e.touches.length) return;
      const touch = e.touches[0];
      handlePointerBrush(touch.clientX, touch.clientY, false);
    },
    { passive: true }
  );

  hostSection.addEventListener(
    'touchend',
    () => {
      pointer.active = false;
    },
    { passive: true }
  );

  window.addEventListener('keydown', (e) => {
    if (!isVisible) return;
    if (e.key === 'r' || e.key === 'R') replay();
    if (e.key === 'p' || e.key === 'P' || e.key === 'c' || e.key === 'C') {
      palette = (palette + 1) % PALETTES.length;
      if (started) render(S, gardenBouquets, accents, PALETTES[palette]);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else if (isVisible) {
      startLoop();
    }
  });

  resize();

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isVisible = entry.isIntersecting;
          if (isVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(hostSection);
  } else {
    isVisible = true;
    startLoop();
  }
})();
