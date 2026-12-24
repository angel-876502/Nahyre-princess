'use strict';
/*
 * Nahyre-princess: the animated bouquet.
 *
 * Sections
 *   1. Setup and helpers
 *   2. A tiny 3D engine, the three flowers, leaves and stems
 *   3. Paper and ribbon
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

  function heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.5, y - s, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.3, x, y + s * 0.35);
    ctx.fill();
  }

  /* ------------------------------------------------------------------ 2. A tiny 3D engine */
  // Every flower is built from curved surfaces ("sheets"): a grid of points with a colour,
  // a surface direction and a little ambient shading. Each frame the points are lit, projected
  // and the small quads are painted from far to near, like a real 3D renderer.
  const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // sheet(nu, nv, fn, material): fn(u in -1..1, v in 0..1, P) fills P.x/y/z, P.r/g/b, P.ao
  function sheet(nu, nv, fn, mat) {
    const n = nu * nv, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), ao = new Float32Array(n);
    const P = { x: 0, y: 0, z: 0, r: 200, g: 200, b: 200, ao: 1, nx: NaN, ny: 0, nz: 0 };
    const own = new Uint8Array(n);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = j * nu + i; P.ao = 1; P.nx = NaN;
      fn(i / (nu - 1) * 2 - 1, j / (nv - 1), P);
      pos[k * 3] = P.x; pos[k * 3 + 1] = P.y; pos[k * 3 + 2] = P.z;
      col[k * 3] = P.r; col[k * 3 + 1] = P.g; col[k * 3 + 2] = P.b; ao[k] = P.ao;
      if (!isNaN(P.nx)) { nrm[k * 3] = P.nx; nrm[k * 3 + 1] = P.ny; nrm[k * 3 + 2] = P.nz; own[k] = 1; }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = j * nu + i; if (own[k]) continue;
      const a = (j * nu + Math.min(i + 1, nu - 1)) * 3, b = (j * nu + Math.max(i - 1, 0)) * 3;
      const c = (Math.min(j + 1, nv - 1) * nu + i) * 3, d = (Math.max(j - 1, 0) * nu + i) * 3;
      const nn = cross([pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]], [pos[c] - pos[d], pos[c + 1] - pos[d + 1], pos[c + 2] - pos[d + 2]]);
      const u3 = unit(nn[0], nn[1], nn[2]); nrm[k * 3] = u3[0]; nrm[k * 3 + 1] = u3[1]; nrm[k * 3 + 2] = u3[2];
    }
    return { nu, nv, pos, nrm, col, ao, spec: mat.spec, trans: mat.trans, vx: new Float32Array(n), vy: new Float32Array(n), vz: new Float32Array(n), sr: new Float32Array(n * 3) };
  }

  function blob(cx, cy, cz, rad, color, mat) {      // a small glossy ball (anthers, dew drops)
    return sheet(9, 7, (u, v, P) => {
      const a = (u + 1) / 2 * TAU, b = v * Math.PI, nx = Math.sin(b) * Math.cos(a), ny = Math.cos(b), nz = Math.sin(b) * Math.sin(a);
      P.x = cx + rad * nx; P.y = cy + rad * ny; P.z = cz + rad * nz; P.nx = nx; P.ny = ny; P.nz = nz;
      P.r = color[0]; P.g = color[1]; P.b = color[2];
    }, mat);
  }

  function tube(path, radius, c0, c1, mat) {        // a round stem or filament along a list of points
    const n = path.length;
    return sheet(9, n, (u, v, P) => {
      const f = v * (n - 1), i0 = Math.min(Math.floor(f), n - 2), t = f - i0, A = path[i0], B = path[i0 + 1];
      const cx = lerp(A[0], B[0], t), cy = lerp(A[1], B[1], t), cz = lerp(A[2], B[2], t);
      const tg = unit(B[0] - A[0], B[1] - A[1], B[2] - A[2]), side = unit(...cross(tg, [0.31, 0.22, 0.92])), up = cross(side, tg);
      const a = (u + 1) / 2 * TAU, nx = side[0] * Math.cos(a) + up[0] * Math.sin(a), ny = side[1] * Math.cos(a) + up[1] * Math.sin(a), nz = side[2] * Math.cos(a) + up[2] * Math.sin(a);
      const r = radius * (1 - 0.25 * v);
      P.x = cx + nx * r; P.y = cy + ny * r; P.z = cz + nz * r; P.nx = nx; P.ny = ny; P.nz = nz;
      const m = mixc(c0, c1, v); P.r = m[0] * (0.8 + 0.2 * Math.cos(a - 0.8)); P.g = m[1] * (0.8 + 0.2 * Math.cos(a - 0.8)); P.b = m[2] * (0.8 + 0.2 * Math.cos(a - 0.8));
    }, mat);
  }

  function bezier3(p, n) {
    const o = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), q = 1 - t;
      o.push([0, 1, 2].map(k => q * q * q * p[0][k] + 3 * q * q * t * p[1][k] + 3 * q * t * t * p[2][k] + t * t * t * p[3][k]));
    }
    return o;
  }

  /* ---- rose: six rings of cupped, curled petals (same petal count as before) ---- */
  function buildRose(o) {
    const R = seeded(41), meshes = [], layers = [3, 3, 4, 5, 5, 6, 6, 7, 7], phi0 = R() * TAU, loose = 0.45, SC = 0.66;
    const mat = { spec: 0.22, trans: 0.5 };
    layers.forEach((n, l) => {
      const t = l / 8;
      for (let p = 0; p < n; p++) {
        const phi = phi0 + TAU * p / n + l * 2.4 + (R() - 0.5) * 0.25, span = TAU / n * (1.32 + 0.15 * (1 - t));
        const bl = 0.03 + 0.10 * t, Rc = 0.04 + 0.19 * t + 0.02 * R(), Ro = 0.07 + 0.30 * t * (0.6 + 0.4 * loose) + 0.03 * R();
        const Hc = 0.44 - 0.12 * t, Ho = 0.42 - 0.20 * t, drop = 0.11 * t, ph2 = R() * TAU, tone = 0.90 + 0.2 * R();
        meshes.push(sheet(21, 18, (u, s, P) => {
          const wd = Math.pow(Math.sin(Math.PI * (0.18 + 0.72 * s)), 0.55), ang = phi + u * span * 0.5 * wd, edge = 1 - 0.22 * u * u * s * s;
          const rhoC = bl + Rc * Math.pow(s, 0.9) + 0.02 * u * u * s, yC = Hc * s * edge;
          const rhoO = bl + Ro * Math.pow(s, 1.15) + 0.10 * t * Math.pow(s, 4) + 0.015 * u * u * s + 0.007 * Math.sin(5 * u + ph2) * Math.pow(s, 3) * t;
          const yO = Ho * s * edge - drop * Math.pow(s, 3);
          const rho = lerp(rhoC, rhoO, o) * SC, y = lerp(yC, yO, o) * SC;
          P.x = rho * Math.cos(ang); P.y = y; P.z = rho * Math.sin(ang);
          let c = mixc([150, 14, 44], [208, 32, 64], sstep(0, 0.5, s));
          c = mixc(c, [232, 66, 96], 0.55 * sstep(0.55, 1, s) * (0.4 + 0.6 * t));
          c = mixc(c, [250, 128, 150], 0.5 * sstep(0.84, 1, s) * (0.4 + 0.6 * t));       // thin, pale petal rim
          c = mixc(c, [240, 96, 124], 0.25 * sstep(0.7, 1, Math.abs(u)) * s);
          const vein = 1 - 0.14 * Math.pow(0.5 + 0.5 * Math.cos(u * 10 + ph2), 4);
          const k = tone * vein * (0.80 + 0.20 * t);
          P.r = c[0] * k; P.g = c[1] * k; P.b = c[2] * k;
          P.ao = (0.50 + 0.50 * sstep(0, 0.8, s)) * (0.62 + 0.38 * t);
        }, mat));
      }
    });
    for (let q = 0; q < 5; q++) {                                       // green sepals under the bloom
      const ia = phi0 + TAU * q / 5;
      meshes.push(sheet(4, 9, (u, s, P) => {
        const w = 0.07 * Math.sin(Math.PI * Math.min(1, s * 1.05 + 0.05)), rho = (0.05 + 0.28 * s) * SC, a = ia + u * w * 4;
        P.x = rho * Math.cos(a); P.y = (-0.02 - 0.02 * s - 0.12 * s * s) * SC; P.z = rho * Math.sin(a);
        const c = mixc([40, 96, 40], [90, 150, 70], s); P.r = c[0]; P.g = c[1]; P.b = c[2]; P.ao = 0.8;
      }, { spec: 0.1, trans: 0.2 }));
    }
    return meshes;
  }

  /* ---- tulip: six petals forming a cup, with pigment flames ---- */
  function buildTulip(o) {
    const R = seeded(77), meshes = [], loose = 0.85, deep = 0.35, TS = 0.44, TH = 1.24, TW = 1.16;
    const closedK = [0.04, 0.25, 0.35, 0.27, 0.08], openK = [0.04, 0.29, 0.43, 0.41, 0.35].map((v, i) => closedK[i] + loose * (v - closedK[i]));
    const vals = closedK.map((v, i) => lerp(v, openK[i], o)), flare = o * loose;
    const KN = [0, 0.14, 0.42, 0.75, 1];
    const prof = s => { let i = 0; while (i < 3 && s > KN[i + 1]) i++; const t = clamp((s - KN[i]) / (KN[i + 1] - KN[i]), 0, 1); return lerp(vals[i], vals[i + 1], 0.5 - 0.5 * Math.cos(Math.PI * t)); };
    for (let p = 0; p < 6; p++) {
      const outer = p % 2 === 0, turn = (R() - 0.5) * 0.2, tall = 0.93 + 0.13 * R(), lean = -0.03 + 0.08 * R(), wave = R() * TAU;
      meshes.push(sheet(19, 18, (u, s, P) => {
        const outline = Math.pow(Math.sin(Math.PI * (0.15 + 0.62 * s)), 0.65) * Math.pow(1 - Math.pow(s, 6), 0.55);
        const ang = TAU * p / 6 + turn + 62 * Math.PI / 180 * outline * u;
        let r = prof(s) * TW * ((outer ? 1.07 : 0.90) + 0.06 * u - 0.07 * u * u);
        r += lean * flare * s * s + 0.02 * Math.exp(-Math.pow(u / 0.1, 2)) * Math.sin(Math.PI * s) + 0.01 * Math.cos(u * 11) * Math.sin(Math.PI * s);
        r += (0.012 * Math.sin(5 * u + wave) * Math.abs(u) + 0.05 * flare * (1 - u * u)) * Math.pow(s, 5);
        const hgt = TH * tall * s * (outer ? 1 : 1.04) - 0.035 * flare * Math.pow(s, 6);
        P.x = r * Math.cos(ang) * TS; P.y = hgt * TS; P.z = r * Math.sin(ang) * TS;
        const border = 0.70 + 0.07 * Math.sin(17 * s + wave) + 0.05 * Math.sin(31 * s + 2 * wave * Math.sign(u)) - 0.30 * sstep(0.55, 1, s);
        const flame = sstep(border + 0.20, border - 0.22, Math.abs(u));
        let c = mixc([252, 214, 222], [236, 92, 140], flame * (0.55 + 0.45 * sstep(1, 0.6, s)));
        const heart = Math.exp(-Math.pow(u / (0.48 - 0.22 * s), 2)) * sstep(0.98, 0.40, s);
        c = mixc(c, [190, 28, 84], clamp(0.72 * heart + deep * 0.45 * flame, 0, 1));
        c = mixc(c, [190, 28, 84], 0.30 * Math.pow(0.5 + 0.5 * Math.cos(u * 14 * (1 - 0.2 * s) + 0.5 * Math.sin(5 * s + wave)), 3) * flame);
        c = mixc(c, [244, 226, 170], 0.85 * sstep(0.22, 0.02, s));
        const k = outer ? 1 : 0.86;
        P.r = c[0] * k; P.g = c[1] * k; P.b = c[2] * k;
        P.ao = (0.35 + 0.65 * sstep(0, 0.45, s)) * (outer ? 1 : 0.85);
      }, { spec: 0.34, trans: 0.5 }));
    }
    for (let j = 0; j < 6; j++) {                                         // stamens inside the cup
      const a = TAU * j / 6, ox = Math.cos(a) * 0.05, oz = Math.sin(a) * 0.05;
      meshes.push(tube([[ox * 0.4, 0.02, oz * 0.4], [ox, 0.14, oz], [ox * 1.4, 0.26, oz * 1.4]], 0.007, [232, 222, 150], [232, 222, 150], { spec: 0.1, trans: 0.1 }));
      meshes.push(blob(ox * 1.4, 0.27, oz * 1.4, 0.014, [62, 30, 56], { spec: 0.2, trans: 0 }));
    }
    meshes.push(tube([[0, 0.02, 0], [0, 0.14, 0], [0, 0.28, 0]], 0.014, [190, 210, 120], [210, 226, 140], { spec: 0.1, trans: 0.1 }));
    return meshes;
  }

  /* ---- hibiscus: five broad silky petals, dark eye, long stamen column ---- */
  function buildHibiscus(o) {
    const meshes = [], L = 0.46, W = 0.26, mat = { spec: 0.38, trans: 0.45 };
    for (let p = 0; p < 5; p++) {
      const phi = TAU * p / 5 + 0.2, cph = Math.cos(phi), sph = Math.sin(phi), ph = p * 1.7;
      meshes.push(sheet(23, 20, (u, v, P) => {
        const wd = Math.pow(Math.sin(Math.PI * (0.10 + 0.82 * v)), 0.55) * (v < 0.1 ? v / 0.1 * 0.5 + 0.5 : 1);
        const rim = 1 + 0.07 * Math.sin(9 * u + ph) * sstep(0.65, 1, v);
        const rho = v * L * rim * lerp(0.55, 1, o), lat = u * W * wd;
        let y = 0.05 + 0.16 * v * v - 0.07 * u * u * v + 0.028 * Math.sin(u * 8 + v * 6 + ph) * v * v + 0.10 * lat * (p % 2 ? 1 : -1) * 0.6;
        y += (1 - o) * 0.5 * v;
        P.x = rho * cph - lat * sph; P.y = y; P.z = rho * sph + lat * cph;
        let c = mixc([70, 0, 22], [196, 14, 52], sstep(0.02, 0.32, v));
        c = mixc(c, [244, 56, 78], sstep(0.3, 0.75, v));
        c = mixc(c, [255, 128, 130], 0.55 * sstep(0.78, 1, v));
        c = mixc(c, [255, 120, 150], 0.30 * sstep(0.85, 1, Math.abs(u)) * v);
        const star = 1 - 0.55 * Math.exp(-Math.pow(u / 0.3, 2)) * sstep(0.34, 0.04, v);               // dark star at the center
        const vein = 1 - 0.16 * Math.pow(0.5 + 0.5 * Math.cos(u * 16 / (wd + 0.25)), 6) - 0.07 * Math.pow(0.5 + 0.5 * Math.cos(u * 34), 8);
        const k = star * vein;
        P.r = c[0] * k; P.g = c[1] * k; P.b = c[2] * k;
        P.ao = 0.5 + 0.5 * sstep(0, 0.4, v);
      }, mat));
    }
    const path = bezier3([[0, 0.04, 0], [0.03, 0.2, 0.0], [0.11, 0.34, 0.02], [0.18, 0.46, 0.04]], 14).map(q => [q[0] * lerp(0.4, 1, o), q[1] * lerp(0.7, 1, o), q[2]]);
    meshes.push(tube(path, 0.016, [244, 226, 170], [252, 230, 160], { spec: 0.25, trans: 0.2 }));
    for (let i = 0; i < 16; i++) {                                         // pollen-covered anthers
      const f = 0.55 + 0.4 * i / 15, q = path[Math.round(f * 13)], a = i * 2.4;
      meshes.push(blob(q[0] + Math.cos(a) * 0.024, q[1] + Math.sin(a * 1.3) * 0.014, q[2] + Math.sin(a) * 0.024, 0.018, i % 3 ? [255, 206, 60] : [232, 150, 30], { spec: 0.3, trans: 0 }));
    }
    const tip = path[13];
    for (let i = 0; i < 5; i++) { const a = TAU * i / 5; meshes.push(blob(tip[0] + Math.cos(a) * 0.028, tip[1] + 0.014, tip[2] + Math.sin(a) * 0.028, 0.021, [226, 30, 60], { spec: 0.5, trans: 0 })); }
    return meshes;
  }

  /* ---- leaves and stems ---- */
  function buildLeaf(len, wid, seed) {
    const R = seeded(seed), ph = R() * TAU;
    return [sheet(11, 22, (u, v, P) => {
      const wd = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.8)), 0.8) * (1 + 0.05 * Math.sin(v * 44));      // toothed edge
      P.x = u * wid * wd; P.z = v * len;
      P.y = 0.16 * len * Math.sin(v * Math.PI * 0.9) - 0.45 * wid * wd * u * u - 0.05 * Math.sin(u * 5 + ph) * v;
      const c = mixc([34, 86, 38], [120, 178, 80], 0.35 + 0.45 * (1 - Math.abs(u)));
      const vein = 1 - 0.18 * Math.pow(0.5 + 0.5 * Math.cos(v * 26 - Math.abs(u) * 4), 6) - 0.25 * Math.exp(-Math.pow(u / 0.07, 2));
      P.r = c[0] * vein; P.g = c[1] * vein; P.b = c[2] * vein; P.ao = 0.6 + 0.4 * v;
    }, { spec: 0.28, trans: 0.35 })];
  }

  /* ---- the scene: groups of meshes placed in the bouquet ---- */
  function basis(axis, spin) {                         // local x,y,z -> world, with y pointing along `axis`
    const a = unit(...axis), ref = Math.abs(a[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    const s = unit(...cross(ref, a)), oth = cross(s, a), c = Math.cos(spin), sn = Math.sin(spin);
    const e1 = [c * s[0] + sn * oth[0], c * s[1] + sn * oth[1], c * s[2] + sn * oth[2]];
    const e2 = [c * oth[0] - sn * s[0], c * oth[1] - sn * s[1], c * oth[2] - sn * s[2]];
    return [e1[0], a[0], e2[0], e1[1], a[1], e2[1], e1[2], a[2], e2[2]];     // row-major: columns are e1, axis, e2
  }
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const scene = { groups: [], built: false };
  function addGroup(O, B, meshes, extra) { const g = Object.assign({ O, B, meshes, sw: 0, k: 0 }, extra); scene.groups.push(g); return g; }

  function buildScene() {
    const heads = [
      { name: 'tulip', O: [0.80, 1.30, 0.0], axis: [0.24, 0.9, 0.34], spin: 0.4, build: buildTulip, delay: 0.5, k: 1 },
      { name: 'hib', O: [-0.78, 1.12, 0.05], axis: [-0.30, 0.50, 0.82], spin: 0.1, build: buildHibiscus, delay: 0.3, k: 2 },
      { name: 'rose', O: [0.0, 1.34, 0.22], axis: [0.02, 0.66, 0.75], spin: 0.5, build: buildRose, delay: 0.0, k: 3 }
    ];
    // stems
    heads.forEach(h => {
      const base = [h.O[0], h.O[1] - 0.02, h.O[2]];
      const path = bezier3([[0, 0, 0], [base[0] * 0.15, base[1] * 0.35, base[2] * 0.1], [base[0] * 0.8, base[1] * 0.7, base[2] * 0.8], base], 18);
      addGroup([0, 0, 0], I3, [tube(path, 0.03, [30, 74, 32], [88, 148, 66], { spec: 0.15, trans: 0.1 })], { k: h.k, sw: 0 });
    });
    // leaves fanning out around the tie point
    [[-2.55, 0.62, 1.0], [-2.1, 0.9, 1.1], [-0.55, 0.9, 1.1], [-1.0, 0.7, 1.0], [-1.85, 0.5, 1.0], [-1.25, 0.5, 1.0], [-2.85, 0.35, 0.9], [-0.3, 0.35, 0.9]]
      .forEach(([az, pitch, len], i) => {
        const d = unit(Math.cos(az) * Math.cos(pitch * 0.7), Math.sin(pitch * 0.9) + 0.25, Math.sin(az) * 0.4 + 0.45), up0 = [0, 1, 0];
        const side = unit(...cross(up0, d)), up = cross(d, side);
        const B = [side[0], up[0], d[0], side[1], up[1], d[1], side[2], up[2], d[2]];
        addGroup([0, 0.02, 0.02], B, buildLeaf(0.95 * len, 0.17, 200 + i), { k: i, sw: 0.5 });
      });
    // flower heads (rebuilt while they bloom)
    heads.forEach(h => {
      addGroup(h.O, basis(h.axis, h.spin), [], { head: h, o: -1, k: h.k, sw: 1 });
    });
    scene.built = true;
  }

  // 3x3 helpers (row-major)
  const mul3 = (a, b) => [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
  const rotX = a => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
  const rotY = a => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
  const rotZ = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];

  // lighting (view space, camera looks down -z)
  const KEY = unit(-0.45, 0.65, 0.62), FILL = unit(0.75, 0.15, 0.45), DIST = 6;
  function shadeVertex(m, k, nx, ny, nz, px, py, pz, out, o3) {
    let vx = -px, vy = -py, vz = DIST - pz; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
    if (nx * vx + ny * vy + nz * vz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const ao = m.ao[k], ndk = nx * KEY[0] + ny * KEY[1] + nz * KEY[2], ndf = nx * FILL[0] + ny * FILL[1] + nz * FILL[2];
    const diff = Math.max((ndk + 0.35) / 1.35, 0), back = Math.max(-ndk, 0) * m.trans, fill = Math.max(ndf, 0) * 0.28;
    const hemi = 0.26 + 0.18 * (ny * 0.5 + 0.5);
    const hx = KEY[0] + vx, hy = KEY[1] + vy, hz = KEY[2] + vz, hl = Math.hypot(hx, hy, hz);
    const spec = Math.pow(Math.max((nx * hx + ny * hy + nz * hz) / hl, 0), 32) * m.spec * 255 * (0.4 + 0.6 * ao);
    const rim = Math.pow(1 - Math.abs(nx * vx + ny * vy + nz * vz), 3) * 0.16;
    const lit = hemi * ao + diff * (0.55 + 0.45 * ao) * 0.78 + fill * ao * 0.8;
    const r = m.col[k * 3] / 255, g = m.col[k * 3 + 1] / 255, b = m.col[k * 3 + 2] / 255;
    out[o3] = clamp((r * (lit + back * 0.9) + rim * 0.9) * 255 * 0.98 + spec, 0, 255);
    out[o3 + 1] = clamp((g * (lit + back * 0.5) + rim * 0.55) * 255 * 0.98 + spec * 0.95, 0, 255);
    out[o3 + 2] = clamp((b * (lit + back * 0.5) + rim * 0.65) * 255 * 0.98 + spec * 0.95, 0, 255);
  }

  let qBuf = { n: 0, key: new Float32Array(0), mesh: new Int32Array(0), idx: new Int32Array(0) };
  function render3D(ctx, w, h, t) {
    if (!scene.built) buildScene();
    const sway = reduce ? 0 : 1, yaw = sway * Math.sin(t * 0.55) * 0.07;
    const cam = rotY(yaw), F = w * 0.31 * DIST, cx = w * 0.5, cy = h * 0.72;
    const all = [];
    scene.groups.forEach(g => {
      if (g.head) {                                         // (re)build a flower head while it opens
        const o = reduce ? 1 : ease(clamp((t - g.head.delay) / 2.8, 0, 1));
        if (Math.abs(o - g.o) > 0.004 || (o >= 1 && g.o < 1)) { g.o = o; g.meshes = g.head.build(o); }
      }
      const a = sway * Math.sin(t * 0.9 + g.k) * 0.035 * g.sw, b = sway * Math.sin(t * 0.7 + g.k * 2) * 0.03 * g.sw;
      const M = mul3(cam, mul3(mul3(rotZ(a), rotX(b)), g.B));
      const R3 = mul3(cam, mul3(rotZ(a), rotX(b)));
      const Ov = [cam[0] * g.O[0] + cam[1] * g.O[1] + cam[2] * g.O[2], cam[3] * g.O[0] + cam[4] * g.O[1] + cam[5] * g.O[2], cam[6] * g.O[0] + cam[7] * g.O[1] + cam[8] * g.O[2]];
      g.meshes.forEach(m => {
        const nverts = m.nu * m.nv;
        for (let k = 0; k < nverts; k++) {
          const lx = m.pos[k * 3], ly = m.pos[k * 3 + 1], lz = m.pos[k * 3 + 2];
          const px = Ov[0] + M[0] * lx + M[1] * ly + M[2] * lz, py = Ov[1] + M[3] * lx + M[4] * ly + M[5] * lz, pz = Ov[2] + M[6] * lx + M[7] * ly + M[8] * lz;
          const nlx = m.nrm[k * 3], nly = m.nrm[k * 3 + 1], nlz = m.nrm[k * 3 + 2];
          const nx = M[0] * nlx + M[1] * nly + M[2] * nlz, ny = M[3] * nlx + M[4] * nly + M[5] * nlz, nz = M[6] * nlx + M[7] * nly + M[8] * nlz;
          const d = DIST - pz, sc = F / d;
          m.vx[k] = cx + sc * px; m.vy[k] = cy - sc * py; m.vz[k] = d;
          shadeVertex(m, k, nx, ny, nz, px, py, pz, m.sr, k * 3);
        }
        all.push(m);
      });
    });
    let total = 0; all.forEach(m => { total += (m.nu - 1) * (m.nv - 1); });
    if (qBuf.key.length < total) qBuf = { n: 0, key: new Float32Array(total), mesh: new Int32Array(total), idx: new Int32Array(total) };
    let q = 0;
    all.forEach((m, mi) => {
      for (let j = 0; j < m.nv - 1; j++) for (let i = 0; i < m.nu - 1; i++) {
        const a = j * m.nu + i, b = a + 1, c = a + m.nu + 1, d = a + m.nu;
        qBuf.key[q] = m.vz[a] + m.vz[b] + m.vz[c] + m.vz[d]; qBuf.mesh[q] = mi; qBuf.idx[q] = a; q++;
      }
    });
    const order = new Int32Array(total); for (let i = 0; i < total; i++) order[i] = i;
    order.sort((a, b) => qBuf.key[b] - qBuf.key[a]);                 // far to near
    ctx.lineJoin = 'round'; ctx.lineWidth = 0.9;
    for (let n = 0; n < total; n++) {
      const qi = order[n], m = all[qBuf.mesh[qi]], a = qBuf.idx[qi], b = a + 1, c = a + m.nu + 1, d = a + m.nu;
      const r = (m.sr[a * 3] + m.sr[b * 3] + m.sr[c * 3] + m.sr[d * 3]) * 0.25, g = (m.sr[a * 3 + 1] + m.sr[b * 3 + 1] + m.sr[c * 3 + 1] + m.sr[d * 3 + 1]) * 0.25, bl = (m.sr[a * 3 + 2] + m.sr[b * 3 + 2] + m.sr[c * 3 + 2] + m.sr[d * 3 + 2]) * 0.25;
      const style = `rgb(${r | 0},${g | 0},${bl | 0})`;
      ctx.fillStyle = style; ctx.strokeStyle = style;
      ctx.beginPath(); ctx.moveTo(m.vx[a], m.vy[a]); ctx.lineTo(m.vx[b], m.vy[b]); ctx.lineTo(m.vx[c], m.vy[c]); ctx.lineTo(m.vx[d], m.vy[d]); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }

  /* ------------------------------------------------------------------ 3. Paper and ribbon (drawn flat, in front) */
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

    // baby's breath, drawn flat behind the 3D flowers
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

    render3D(ctx, w, h, t);          // stems, leaves, tulip, rose and hibiscus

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
