'use strict';
/*
 * Nahyre-princess: the animated bouquet.
 *
 * Sections
 *   1. Setup and helpers
 *   2. Flower heads: tulip, rose, hibiscus
 *   3. Leaves, stems, paper and ribbon
 *   4. The bouquet scene
 *   5. Animation loop and tap sparkles
 */
(function () {

  /* ------------------------------------------------------------------ 1. Setup and helpers */
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // small seeded random generator so the dew drops and speckles always land in the same place
  function seeded(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  function grad(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([o, c]) => g.addColorStop(o, rgb(c)));
    return g;
  }

  // twinkling stars behind the page
  const starLayer = document.getElementById('stars');
  for (let i = 0; i < 46; i++) {
    const e = document.createElement('i');
    e.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;--s:${4 + Math.random() * 10}px;--d:${3 + Math.random() * 4}s;--l:${-Math.random() * 6}s`;
    starLayer.appendChild(e);
  }

  // generic petal outline: base at (0,0), tip at (0,-L)
  function petalPath(ctx, L, W, tip) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-W * 0.9, -L * 0.1, -W * 1.15, -L * 0.75, -W * 0.5, -L * 0.98);
    ctx.quadraticCurveTo(0, -L * (1 + (tip || 0.07)), W * 0.5, -L * 0.98);
    ctx.bezierCurveTo(W * 1.15, -L * 0.75, W * 0.9, -L * 0.1, 0, 0);
    ctx.closePath();
  }

  // petal outline with a softly rippled rim (used by the rose)
  function ruffledPetal(ctx, L, W, seed) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-W * 0.9, -L * 0.1, -W * 1.15, -L * 0.75, -W * 0.62, -L * 0.96);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x0 = -W * 0.62 + i * (1.24 * W / n), x1 = x0 + 1.24 * W / n;
      const lift = Math.sin(Math.PI * (i + 0.5) / n), wob = Math.sin(seed * 3 + i * 1.9) * L * 0.012;
      ctx.quadraticCurveTo((x0 + x1) / 2, -L * (0.99 + 0.07 * lift) + wob, x1, -L * (0.96 + 0.01 * Math.sin(i + seed)));
    }
    ctx.bezierCurveTo(W * 1.15, -L * 0.75, W * 0.9, -L * 0.1, 0, 0);
    ctx.closePath();
  }

  function heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.5, y - s, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.3, x, y + s * 0.35);
    ctx.fill();
  }

  /* ------------------------------------------------------------------ 2. Flower heads */

  // TULIP: six petals (two hidden at the back), each with soft flame streaks
  function tulipHead(ctx, cx, cy, L, t) {
    const open = ease(clamp(t / 2.4, 0, 1));
    const spread = lerp(0.10, 0.34, open) + (reduce ? 0 : 0.025 * Math.sin(t * 1.4));
    const palette = [
      [[170, 36, 92], [236, 110, 158], [250, 190, 214]],   // back
      [[200, 50, 100], [255, 150, 180], [255, 226, 236]],  // sides
      [[236, 86, 134], [255, 176, 200], [255, 236, 244]]   // front
    ];
    const petals = [
      { a: -spread * 1.9, k: 0, s: 0.92, w: 0.52 }, { a: spread * 1.9, k: 0, s: 0.92, w: 0.52 },
      { a: -spread, k: 1, s: 0.96, w: 0.56 }, { a: spread, k: 1, s: 0.96, w: 0.56 },
      { a: 0, k: 2, s: 1.0, w: 0.62 }
    ];
    ctx.save();
    ctx.translate(cx, cy + L * 0.5);
    // tiny green cup where the petals meet the stem
    ctx.fillStyle = 'rgb(86,140,66)';
    ctx.beginPath(); ctx.ellipse(0, L * 0.02, L * 0.18, L * 0.08, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) {            // stamens peeking out between the petals
      const a = (i - 2.5) * 0.14 * (0.6 + open), len = L * (0.50 + 0.04 * (i % 2));
      ctx.strokeStyle = 'rgb(232,222,150)'; ctx.lineWidth = L * 0.025; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len); ctx.stroke();
      ctx.fillStyle = 'rgb(72,34,66)'; ctx.beginPath();
      ctx.ellipse(Math.sin(a) * len, -Math.cos(a) * len, L * 0.03, L * 0.06, a, 0, TAU); ctx.fill();
    }
    petals.forEach(p => {
      ctx.save();
      ctx.rotate(p.a);
      const c = palette[p.k], Ls = L * p.s, Wd = L * p.w;
      petalPath(ctx, Ls, Wd, 0.12);
      ctx.fillStyle = grad(ctx, 0, 0, 0, -Ls, [[0, c[0]], [0.55, c[1]], [1, c[2]]]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (let k = -3; k <= 3; k++) {          // flame streaks
        ctx.strokeStyle = `rgba(196,40,104,${0.20 - Math.abs(k) * 0.02})`;
        ctx.lineWidth = Wd * 0.05;
        ctx.beginPath();
        ctx.moveTo(k * Wd * 0.18, -Ls * 0.04);
        ctx.quadraticCurveTo(k * Wd * 0.34, -Ls * 0.5, k * Wd * 0.14, -Ls * 0.97);
        ctx.stroke();
      }
      for (let k = -10; k <= 10; k++) {         // fine fibrous veins
        ctx.strokeStyle = `rgba(150,30,90,${0.07 + 0.05 * ((k + 10) % 3)})`; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(k * Wd * 0.05, -Ls * 0.02);
        ctx.quadraticCurveTo(k * Wd * 0.13, -Ls * 0.5, k * Wd * 0.055, -Ls * 0.98); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(150,20,80,.20)'; ctx.lineWidth = Wd * 0.16;   // soft inner glow along the rim
      petalPath(ctx, Ls, Wd, 0.12); ctx.stroke();
      const tipGlow = ctx.createLinearGradient(0, -Ls, 0, -Ls * 0.62);        // translucent tip
      tipGlow.addColorStop(0, 'rgba(255,255,255,.38)'); tipGlow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = tipGlow; ctx.fillRect(-Wd * 1.3, -Ls * 1.1, Wd * 2.6, Ls * 0.5);
      const baseShade = ctx.createLinearGradient(0, 0, 0, -Ls * 0.3);          // shadow where petals meet
      baseShade.addColorStop(0, 'rgba(90,10,50,.35)'); baseShade.addColorStop(1, 'rgba(90,10,50,0)');
      ctx.fillStyle = baseShade; ctx.fillRect(-Wd * 1.3, -Ls * 0.32, Wd * 2.6, Ls * 0.34);
      const shade = ctx.createLinearGradient(-Wd, 0, Wd, 0);   // soft shading on the sides
      shade.addColorStop(0, 'rgba(120,10,60,.22)');
      shade.addColorStop(0.35, 'rgba(120,10,60,0)');
      shade.addColorStop(0.7, 'rgba(255,255,255,.10)');
      shade.addColorStop(1, 'rgba(120,10,60,.18)');
      ctx.fillStyle = shade; ctx.fillRect(-Wd * 1.3, -Ls * 1.1, Wd * 2.6, Ls * 1.2);
      ctx.restore();
      const grain = seeded(p.k * 7 + Math.round(p.a * 50) + 3);                  // pigment speckle
      ctx.save(); petalPath(ctx, Ls, Wd, 0.12); ctx.clip();
      for (let g = 0; g < 46; g++) { ctx.fillStyle = `rgba(170,30,90,${0.05 + 0.06 * grain()})`; ctx.beginPath(); ctx.arc((grain() - 0.5) * Wd * 1.5, -Ls * (0.1 + 0.85 * grain()), Wd * 0.012 + grain() * Wd * 0.012, 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.save(); ctx.scale(0.955, 0.97); ctx.strokeStyle = 'rgba(255,255,255,.30)'; ctx.lineWidth = 1.1;   // lit inner rim
      petalPath(ctx, Ls, Wd, 0.12); ctx.stroke(); ctx.restore();
      if (p.k === 2) {                                                            // dew on the front petal
        [[-0.18, 0.62, 0.05], [0.14, 0.44, 0.04], [0.02, 0.78, 0.035]].forEach(([dx, dy, ds]) => {
          const rx = dx * Wd, ry = -dy * Ls, rr = ds * Wd * 1.6, g2 = ctx.createRadialGradient(rx - rr * 0.3, ry - rr * 0.35, 0, rx, ry, rr);
          g2.addColorStop(0, 'rgba(255,255,255,.95)'); g2.addColorStop(0.6, 'rgba(255,225,236,.35)'); g2.addColorStop(1, 'rgba(140,20,80,.30)');
          ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, TAU); ctx.fill();
        });
      }
      ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(120,20,60,.38)';
      petalPath(ctx, Ls, Wd, 0.12); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;   // glossy highlight
      ctx.beginPath(); ctx.moveTo(-Wd * 0.1, -Ls * 0.2);
      ctx.quadraticCurveTo(-Wd * 0.35, -Ls * 0.55, -Wd * 0.12, -Ls * 0.9); ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  // ROSE: six rings of overlapping petals, a spiral heart and morning dew
  function roseHead(ctx, cx, cy, R, t) {
    const rings = [
      { n: 9, r: 1.00, w: 0.60 }, { n: 8, r: 0.86, w: 0.57 }, { n: 7, r: 0.72, w: 0.53 },
      { n: 6, r: 0.58, w: 0.50 }, { n: 5, r: 0.44, w: 0.47 }, { n: 4, r: 0.30, w: 0.44 }
    ];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.94);
    ctx.shadowColor = 'rgba(60,0,20,.35)'; ctx.shadowBlur = R * 0.12; ctx.shadowOffsetY = R * 0.05;
    rings.forEach((rg, k) => {
      const o = ease(clamp((t - 0.2 - k * 0.28) / 2.2, 0, 1));
      const L = R * rg.r * lerp(0.45, 1, o), Wd = L * lerp(0.8, rg.w + 0.08, o), m = k / 5;
      const base = [lerp(220, 140, m), lerp(40, 10, m), lerp(76, 44, m)];
      for (let i = 0; i < rg.n; i++) {
        ctx.save();
        ctx.rotate(TAU * i / rg.n + k * 0.62);
        ctx.translate(0, -R * rg.r * 0.12 * o);
        ctx.rotate(Math.sin(i * 2.3 + k) * 0.05);
        const tone = 0.92 + 0.16 * seeded(k * 31 + i)();                       // every petal a little different
        const pc = base.map(v => v * tone);
        ruffledPetal(ctx, L, Wd, i + k);
        ctx.fillStyle = grad(ctx, 0, 0, 0, -L, [[0, pc.map(v => v * 0.35)], [0.5, pc], [1, pc.map((v, q) => Math.min(255, v + [34, 60, 62][q]))]]);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(60,0,24,.13)'; ctx.lineWidth = 0.8;               // fine veins
        for (let v = -5; v <= 5; v++) { ctx.beginPath(); ctx.moveTo(0, -L * 0.05); ctx.quadraticCurveTo(v * Wd * 0.14, -L * 0.5, v * Wd * 0.2, -L * 0.95); ctx.stroke(); }
        const tipT = ctx.createLinearGradient(0, -L, 0, -L * 0.8);                 // thin, translucent rim
        tipT.addColorStop(0, 'rgba(255,200,215,.34)'); tipT.addColorStop(1, 'rgba(255,200,215,0)');
        ctx.fillStyle = tipT; ctx.fillRect(-Wd * 1.3, -L * 1.2, Wd * 2.6, L * 0.4);
        ctx.strokeStyle = 'rgba(40,0,16,.30)'; ctx.lineWidth = 1.6;                // crease where the petal folds
        ctx.beginPath(); ctx.moveTo(-Wd * 0.55, -L * 0.2); ctx.quadraticCurveTo(0, -L * 0.28, Wd * 0.55, -L * 0.2); ctx.stroke();
        const sheen = ctx.createRadialGradient(-Wd * 0.15, -L * 0.8, 0, -Wd * 0.15, -L * 0.8, L * 0.35);   // satin sheen
        sheen.addColorStop(0, 'rgba(255,225,232,.30)'); sheen.addColorStop(1, 'rgba(255,225,232,0)');
        ctx.fillStyle = sheen; ctx.fillRect(-Wd * 1.3, -L * 1.2, Wd * 2.6, L * 1.3);
        const under = ctx.createLinearGradient(0, -L * 0.7, 0, -L * 0.3);          // shadow cast by the ring above
        under.addColorStop(0, 'rgba(40,0,16,0)'); under.addColorStop(1, 'rgba(40,0,16,.20)');
        ctx.fillStyle = under; ctx.fillRect(-Wd * 1.3, -L * 0.72, Wd * 2.6, L * 0.5);
        ctx.restore();
        ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(40,0,14,.45)'; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,190,205,.45)'; ctx.lineWidth = 2;        // curled lip of the petal
        ctx.beginPath(); ctx.moveTo(-Wd * 0.5, -L * 0.98); ctx.quadraticCurveTo(0, -L * 1.07, Wd * 0.5, -L * 0.98); ctx.stroke();
        ctx.strokeStyle = 'rgba(40,0,14,.16)'; ctx.lineWidth = 1;            // center vein
        ctx.beginPath(); ctx.moveTo(0, -L * 0.12); ctx.quadraticCurveTo(Wd * 0.12, -L * 0.55, 0, -L * 0.85); ctx.stroke();
        ctx.restore();
      }
    });
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(50,0,16,.5)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';   // spiral heart
    for (let a = 0; a < 3; a++) {
      ctx.beginPath();
      for (let q = 0; q <= 50; q++) {
        const th = q / 50 * TAU * 1.4, r = th * R * 0.028;
        const x = Math.cos(th + a * 2.1) * r, y = Math.sin(th + a * 2.1) * r;
        q ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    const rnd = seeded(11);                                                     // dew drops
    for (let i = 0; i < 13; i++) {
      const a = rnd() * TAU, d = R * (0.35 + 0.58 * rnd()), x = Math.cos(a) * d, y = Math.sin(a) * d, s = R * (0.035 + 0.03 * rnd());
      const g = ctx.createRadialGradient(x - s * 0.3, y - s * 0.35, 0, x, y, s);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(255,215,228,.35)'); g.addColorStop(1, 'rgba(120,10,50,.28)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // HIBISCUS: five ruffled petals, dark star-shaped eye, long stamen column with pollen
  function hibPetal(ctx, L, W, wave) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-W * 0.5, -L * 0.15, -W * 1.25, -L * 0.55, -W * 1.0, -L * 0.88);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x0 = -W + i * (2 * W / n), x1 = x0 + 2 * W / n;
      const rise = Math.sin(Math.PI * (i + 0.5) / n);
      const top = -L * (0.90 + 0.14 * rise) + Math.sin(wave + i * 1.7) * L * 0.015;
      ctx.quadraticCurveTo((x0 + x1) / 2, top - L * 0.06, x1, -L * (0.88 + 0.04 * Math.sin(Math.PI * (i + 1) / n)));
    }
    ctx.bezierCurveTo(W * 1.25, -L * 0.55, W * 0.5, -L * 0.15, 0, 0);
    ctx.closePath();
  }

  function hibHead(ctx, cx, cy, R, t) {
    const open = ease(clamp(t / 2.4, 0, 1)), rnd = seeded(23);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.1 + (reduce ? 0 : Math.sin(t * 0.6) * 0.03));
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate(TAU * i / 5);
      const L = R * lerp(0.5, 1.12, open), W = L * 0.42 * lerp(0.8, 1, open);
      hibPetal(ctx, L, W, t * 1.4 + i);
      ctx.fillStyle = grad(ctx, 0, 0, 0, -L, [[0, [120, 8, 36]], [0.22, [196, 22, 60]], [0.62, [255, 70, 98]], [1, [255, 150, 150]]]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,205,205,.45)'; ctx.lineWidth = R * 0.05;   // light on the ruffled rim
      hibPetal(ctx, L, W, t * 1.4 + i); ctx.stroke();
      for (let v = -8; v <= 8; v++) {                                          // many fine veins
        ctx.strokeStyle = `rgba(130,8,40,${v % 2 ? 0.20 : 0.36})`; ctx.lineWidth = v % 2 ? 0.8 : 1.4;
        ctx.beginPath(); ctx.moveTo(0, -L * 0.08);
        ctx.quadraticCurveTo(v * W * 0.11, -L * 0.5, v * W * 0.2, -L * 0.88); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(120,6,36,.16)'; ctx.lineWidth = 1;                // crinkled, silky ripples
      for (const hh of [0.38, 0.52, 0.66, 0.78]) {
        ctx.beginPath();
        for (let q = -10; q <= 10; q++) { const x = q * W * 0.09, y = -L * hh + Math.sin(q * 1.3 + i) * L * 0.012; q === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      }
      const silk = ctx.createLinearGradient(-W, 0, W, 0);                       // silky sheen across the petal
      silk.addColorStop(0, 'rgba(255,255,255,0)'); silk.addColorStop(0.35, 'rgba(255,230,230,.20)'); silk.addColorStop(0.55, 'rgba(255,255,255,0)'); silk.addColorStop(1, 'rgba(90,0,30,.14)');
      ctx.fillStyle = silk; ctx.fillRect(-W * 1.3, -L * 1.2, W * 2.6, L * 1.3);
      ctx.strokeStyle = 'rgba(90,0,30,.26)'; ctx.lineWidth = 1.1;                 // dark streaks radiating from the eye
      for (let v = -6; v <= 6; v++) { ctx.beginPath(); ctx.moveTo(v * W * 0.012, -L * 0.04); ctx.lineTo(v * W * 0.07, -L * (0.3 + 0.12 * Math.abs(Math.sin(v * 2.1)))); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,212,74,.75)';                                    // pollen dust that fell on the petals
      for (let s = 0; s < 10; s++) { ctx.beginPath(); ctx.arc((rnd() - 0.5) * W * 0.9, -L * (0.15 + 0.35 * rnd()), R * 0.01, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(100,4,34,.45)';                                    // speckles near the center
      for (let s = 0; s < 8; s++) { ctx.beginPath(); ctx.arc((rnd() - 0.5) * W * 0.7, -L * (0.12 + 0.2 * rnd()), R * 0.012, 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(120,10,40,.45)';
      hibPetal(ctx, L, W, t * 1.4 + i); ctx.stroke();
      for (let d = 0; d < 2; d++) {                                              // dew drops
        const rx = (rnd() - 0.5) * W * 1.1, ry = -L * (0.45 + 0.35 * rnd()), rr = R * (0.026 + 0.014 * rnd());
        const g2 = ctx.createRadialGradient(rx - rr * 0.3, ry - rr * 0.35, 0, rx, ry, rr);
        g2.addColorStop(0, 'rgba(255,255,255,.95)'); g2.addColorStop(0.6, 'rgba(255,215,220,.35)'); g2.addColorStop(1, 'rgba(120,0,30,.32)');
        ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(100,4,34,.55)';                                      // star-shaped eye
    for (let i = 0; i < 5; i++) {
      ctx.save(); ctx.rotate(TAU * i / 5);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-R * 0.07, -R * 0.5); ctx.lineTo(R * 0.07, -R * 0.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    const eye = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.38);
    eye.addColorStop(0, 'rgba(80,0,24,.95)'); eye.addColorStop(0.7, 'rgba(130,8,40,.6)'); eye.addColorStop(1, 'rgba(130,8,40,0)');
    ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(0, 0, R * 0.4, 0, TAU); ctx.fill();
    const ex = R * 0.42 * open, ey = -R * 0.62 * open;                         // stamen column
    ctx.strokeStyle = '#f6d9a0'; ctx.lineWidth = R * 0.05; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ex * 0.2, ey * 0.5, ex, ey); ctx.stroke();
    for (let i = 0; i < 16; i++) {                                              // anthers with pollen
      const f = 0.42 + 0.5 * (i / 16), px = ex * f + Math.sin(i * 5.1) * R * 0.055, py = ey * f + Math.cos(i * 3.7) * R * 0.055;
      ctx.fillStyle = '#e8a21e'; ctx.beginPath(); ctx.ellipse(px, py, R * 0.036, R * 0.024, i, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(px, py, R * 0.022, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#e8284a';                                                  // five-lobed stigma
    for (let i = 0; i < 5; i++) { const a = TAU * i / 5; ctx.beginPath(); ctx.arc(ex + Math.cos(a) * R * 0.05, ey + Math.sin(a) * R * 0.05, R * 0.032, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ 3. Leaves, stems, paper, ribbon */
  function leaf(ctx, x, y, ang, len, wid) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = grad(ctx, 0, 0, len, 0, [[0, [40, 100, 44]], [1, [124, 178, 84]]]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid, len * 0.7, -wid * 0.9, len, 0);
    ctx.bezierCurveTo(len * 0.7, wid * 0.75, len * 0.25, wid * 0.9, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,24,.4)'; ctx.lineWidth = 1;                  // side veins
    for (let f = 0.14; f < 0.85; f += 0.12) {
      const e = wid * 0.75 * Math.sin(Math.PI * Math.min(f + 0.1, 1));
      ctx.beginPath(); ctx.moveTo(len * f, 0); ctx.lineTo(len * (f + 0.14), -e); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(len * f, 0); ctx.lineTo(len * (f + 0.14), e * 0.85); ctx.stroke();
    }
    ctx.save(); ctx.setLineDash([2.2, 2.6]); ctx.strokeStyle = 'rgba(20,60,24,.55)'; ctx.lineWidth = 1.8;   // serrated edge
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid, len * 0.7, -wid * 0.9, len, 0);
    ctx.bezierCurveTo(len * 0.7, wid * 0.75, len * 0.25, wid * 0.9, 0, 0); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = 'rgba(30,70,30,.6)'; ctx.lineWidth = 1.6;                // mid rib
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.94, 0); ctx.stroke();
    ctx.restore();
  }

  function stemTo(ctx, x0, y0, x1, y1, wd, thorns) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = grad(ctx, 0, y1, 0, y0, [[0, [88, 150, 66]], [1, [32, 78, 34]]]);
    ctx.lineWidth = wd;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + (x1 - x0) * 0.1, y0 - (y0 - y1) * 0.4, x1, y1 + (y0 - y1) * 0.35, x1, y1);
    ctx.stroke();
    if (thorns) {                                                              // little thorns on the rose stem
      const cx1 = x0 + (x1 - x0) * 0.1, cy1 = y0 - (y0 - y1) * 0.4, cx2 = x1, cy2 = y1 + (y0 - y1) * 0.35;
      [0.25, 0.42, 0.6].forEach((u, i) => {
        const m = 1 - u, bx = m * m * m * x0 + 3 * m * m * u * cx1 + 3 * m * u * u * cx2 + u * u * u * x1;
        const by = m * m * m * y0 + 3 * m * m * u * cy1 + 3 * m * u * u * cy2 + u * u * u * y1, sd = i % 2 ? 1 : -1;
        ctx.fillStyle = 'rgb(120,60,50)'; ctx.beginPath();
        ctx.moveTo(bx, by - 4); ctx.lineTo(bx + sd * 9, by - 9); ctx.lineTo(bx, by + 2); ctx.closePath(); ctx.fill();
      });
    }
  }

  function wrappingPaper(ctx, w, h) {
    const piece = (pts, c0, c1) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        p.length === 4 ? ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]) : ctx.lineTo(p[0], p[1]);
      }
      ctx.closePath();
      ctx.fillStyle = grad(ctx, 0, h * 0.5, 0, h, [[0, c0], [1, c1]]);
      ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,151,63,.9)'; ctx.stroke();
    };
    piece([[w * 0.5, h * 0.985], [w * 0.10, h * 0.58], [w * 0.30, h * 0.54, w * 0.5, h * 0.62], [w * 0.70, h * 0.54, w * 0.90, h * 0.58]], [255, 226, 238], [240, 184, 214]);
    ctx.fillStyle = 'rgba(176,80,140,.10)';                                     // fold shadow
    ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.985); ctx.lineTo(w * 0.5, h * 0.64); ctx.lineTo(w * 0.88, h * 0.585); ctx.closePath(); ctx.fill();
    piece([[w * 0.5, h * 0.985], [w * 0.26, h * 0.60], [w * 0.40, h * 0.575, w * 0.58, h * 0.66], [w * 0.72, h * 0.60, w * 0.74, h * 0.60]], [255, 246, 250], [250, 208, 228]);
    ctx.fillStyle = 'rgba(201,151,63,.55)';                                     // tiny gold hearts on the paper
    const rnd = seeded(5);
    for (let i = 0; i < 26; i++) {
      const x = w * (0.16 + 0.68 * rnd()), y = h * (0.62 + 0.34 * rnd());
      if (Math.abs(x - w * 0.5) < (y - h * 0.6) * 0.62) heart(ctx, x, y, w * 0.012);
    }
  }

  function ribbonBow(ctx, w, h) {
    const bx = w * 0.5, by = h * 0.74, pink = [[255, 150, 190], [216, 70, 128]];
    const gold = 'rgba(201,151,63,.95)';
    const tail = (s, a) => {
      ctx.save(); ctx.translate(bx, by); ctx.scale(s, 1); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.07, h * 0.16); ctx.lineTo(w * 0.035, h * 0.145); ctx.lineTo(w * 0.02, h * 0.175); ctx.lineTo(-w * 0.02, h * 0.02); ctx.closePath();
      ctx.fillStyle = grad(ctx, 0, 0, 0, h * 0.17, [[0, pink[0]], [1, pink[1]]]); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = gold; ctx.stroke(); ctx.restore();
    };
    const loop = s => {
      ctx.save(); ctx.translate(bx, by); ctx.scale(s, 1);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(w * 0.12, -h * 0.10, w * 0.20, -h * 0.01, w * 0.16, h * 0.045);
      ctx.bezierCurveTo(w * 0.12, h * 0.07, w * 0.05, h * 0.03, 0, 0);
      ctx.fillStyle = grad(ctx, 0, -h * 0.08, 0, h * 0.06, [[0, pink[0]], [1, pink[1]]]); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = gold; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.2;           // satin highlight
      ctx.beginPath(); ctx.moveTo(w * 0.03, -h * 0.015); ctx.bezierCurveTo(w * 0.10, -h * 0.07, w * 0.15, -h * 0.02, w * 0.13, h * 0.012); ctx.stroke();
      ctx.restore();
    };
    tail(1, 0.05); tail(-1, 0.05); loop(1); loop(-1);
    ctx.fillStyle = grad(ctx, bx - 12, by - 12, bx + 12, by + 12, [[0, [255, 241, 194]], [1, [201, 151, 63]]]);   // gold knot
    ctx.beginPath(); ctx.arc(bx, by, w * 0.032, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(168,120,32,.9)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(bx - w * 0.01, by - w * 0.012, w * 0.008, 0, TAU); ctx.fill();
  }

  /* ------------------------------------------------------------------ 4. The bouquet scene */
  const drifters = (() => {
    const r = seeded(99);
    return Array.from({ length: 16 }, () => ({ x: r(), y: r(), sp: 0.03 + 0.04 * r(), ph: r() * TAU, s: 6 + 8 * r(), rot: r() * TAU, rs: 0.5 + r() }));
  })();

  function bouquet(ctx, w, h, t) {
    const tie = [w * 0.5, h * 0.72];
    const sway = (k, a) => reduce ? 0 : Math.sin(t * 0.9 + k) * a;

    const glow = ctx.createRadialGradient(w * 0.5, h * 0.36, w * 0.05, w * 0.5, h * 0.36, w * 0.62);
    glow.addColorStop(0, 'rgba(255,120,160,.28)'); glow.addColorStop(1, 'rgba(255,120,160,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

    // leaves fanning out from the tie point
    [[-2.55, 0.34], [-2.15, 0.38], [-0.60, 0.38], [-0.95, 0.34], [-1.9, 0.30], [-1.25, 0.30], [-2.8, 0.26], [-0.34, 0.26]]
      .forEach(([a, l], i) => leaf(ctx, tie[0], tie[1], a + sway(i, 0.02), h * l, h * 0.05));

    // baby's breath
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI / 2 + (i - 8.5) * 0.14, len = h * (0.42 + 0.07 * Math.sin(i * 2.1));
      const x = tie[0] + Math.cos(a) * len + sway(i, 3), y = tie[1] + Math.sin(a) * len;
      ctx.strokeStyle = 'rgba(80,130,70,.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(tie[0], tie[1]); ctx.quadraticCurveTo((tie[0] + x) / 2, (tie[1] + y) / 2 + 6, x, y); ctx.stroke();
      for (let j = 0; j < 6; j++) {
        const px = x + Math.cos(j * 1.1) * 6, py = y + Math.sin(j * 1.1) * 6;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 2.7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe49a'; ctx.beginPath(); ctx.arc(px, py, 0.9, 0, TAU); ctx.fill();
      }
    }

    // the three flowers: drawn tulip, hibiscus, then the rose on top
    const heads = [
      { kind: 'tulip', x: w * 0.775, y: h * 0.30, s: w * 0.19, rot: 0.32, k: 1 },
      { kind: 'hib', x: w * 0.225, y: h * 0.33, s: w * 0.175, rot: -0.30, k: 2 },
      { kind: 'rose', x: w * 0.50, y: h * 0.355, s: w * 0.165, rot: 0, k: 3 }
    ];
    heads.forEach(hd => stemTo(ctx, tie[0], tie[1], hd.x, hd.y + (hd.kind === 'tulip' ? hd.s * 0.5 : hd.s * 0.45), w * 0.014, hd.kind === 'rose'));
    heads.forEach(hd => {
      ctx.save();
      ctx.translate(hd.x, hd.y); ctx.rotate(hd.rot + sway(hd.k, 0.025)); ctx.translate(-hd.x, -hd.y);
      if (hd.kind === 'tulip') tulipHead(ctx, hd.x, hd.y, hd.s, t);
      else if (hd.kind === 'rose') roseHead(ctx, hd.x, hd.y, hd.s, t);
      else hibHead(ctx, hd.x, hd.y, hd.s, t);
      ctx.restore();
    });

    wrappingPaper(ctx, w, h);
    ribbonBow(ctx, w, h);

    // petals drifting down in front
    drifters.forEach(d => {
      const y = ((d.y + (reduce ? 0 : t * d.sp)) % 1) * h * 1.1 - h * 0.05;
      const x = (d.x + 0.03 * Math.sin(t * 0.7 + d.ph)) * w;
      ctx.save(); ctx.translate(x, y); ctx.rotate(d.rot + (reduce ? 0 : t * d.rs));
      ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.cos((reduce ? 0 : t) * 1.2 + d.ph)));
      ctx.globalAlpha = 0.85; ctx.fillStyle = d.ph < 3 ? '#ff9ec0' : '#ffc2d8';
      petalPath(ctx, d.s * 1.5, d.s * 0.85, 0.1); ctx.fill();
      ctx.restore();
    });
  }

  /* ------------------------------------------------------------------ 5. Animation loop and tap sparkles */
  const canvases = [...document.querySelectorAll('canvas[data-flower]')].map(cv => ({
    cv, ctx: cv.getContext('2d'), fn: bouquet, sparks: [], t0: performance.now(), vis: true
  }));

  function fit(c) {
    const r = c.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 3);
    c.w = Math.max(120, Math.round(r.width)); c.h = Math.max(120, Math.round(r.height));
    c.cv.width = c.w * d; c.cv.height = c.h * d;
    c.ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  canvases.forEach(c => {
    fit(c);
    c.cv.addEventListener('click', e => {
      const r = c.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * c.w, y = (e.clientY - r.top) / r.height * c.h;
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * TAU, s = 40 + Math.random() * 130;
        c.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, l: 0, life: 0.8 + Math.random() * 0.7, r: 2 + Math.random() * 3.5, h: Math.random() });
      }
    });
    new IntersectionObserver(es => { c.vis = es[0].isIntersecting; }).observe(c.cv);
  });
  addEventListener('resize', () => canvases.forEach(fit));

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    canvases.forEach(c => {
      if (!c.vis && !reduce) return;
      const t = reduce ? 9 : (now - c.t0) / 1000, ctx = c.ctx;
      ctx.clearRect(0, 0, c.w, c.h);
      c.fn(ctx, c.w, c.h, t);
      c.sparks = c.sparks.filter(s => (s.l += dt) < s.life);
      c.sparks.forEach(s => {
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 120 * dt;
        const a = 1 - s.l / s.life;
        ctx.globalAlpha = a; ctx.fillStyle = s.h < 0.5 ? '#ffd76a' : '#ff8ab4';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * a + 0.5, 0, TAU); ctx.fill();
      });
      ctx.globalAlpha = 1;
    });
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
