// Géométrie du flocon prénom M3DS – même logique que le script Fusion 360 « Flocon prénom M3DS » v1.0.0
// (mm ; même hasard que Python : une variante donne le même flocon dans Fusion et sur le site)
(function (g) {
  const STYLES = ["Cristal", "Fougère", "Pétales"];
  const HOLE_R = 1.75, T = 3, RELIEF = 1.5;
  const rad = d => d * Math.PI / 180;

  // ---- hasard identique à random.Random(seed) de Python (Mersenne Twister)
  function PyRandom(seed) {
    const mt = new Uint32Array(624); let mti = 625;
    const init = s => { mt[0] = s >>> 0; for (mti = 1; mti < 624; mti++) { const p = mt[mti - 1] ^ (mt[mti - 1] >>> 30); mt[mti] = (Math.imul(1812433253, p) + mti) >>> 0; } };
    // init_by_array([seed]) (graine < 2^32)
    init(19650218); let i = 1, j = 0;
    const key = [Math.abs(seed) >>> 0];
    for (let k = Math.max(624, key.length); k; k--) {
      const p = mt[i - 1] ^ (mt[i - 1] >>> 30);
      mt[i] = ((mt[i] ^ Math.imul(p, 1664525)) + key[j] + j) >>> 0;
      i++; j++; if (i >= 624) { mt[0] = mt[623]; i = 1; } if (j >= key.length) j = 0;
    }
    for (let k = 623; k; k--) {
      const p = mt[i - 1] ^ (mt[i - 1] >>> 30);
      mt[i] = ((mt[i] ^ Math.imul(p, 1566083941)) - i) >>> 0;
      i++; if (i >= 624) { mt[0] = mt[623]; i = 1; }
    }
    mt[0] = 0x80000000; mti = 624;
    const next = () => {
      if (mti >= 624) {
        for (let k = 0; k < 624; k++) {
          const y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff);
          mt[k] = mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
        }
        mti = 0;
      }
      let y = mt[mti++];
      y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18;
      return y >>> 0;
    };
    const random = () => ((next() >>> 5) * 67108864 + (next() >>> 6)) / 9007199254740992;
    const below = n => { const k = 32 - Math.clz32(n); let r; do r = next() >>> (32 - k); while (r >= n); return r; };
    return {
      random, uniform: (a, b) => a + (b - a) * random(),
      choice: a => a[below(a.length)], randint: (a, b) => a + below(b - a + 1),
    };
  }

  // ---- primitives (mêmes tuples que le script Python)
  const rot = (p, a) => {
    const c = Math.cos(a), s = Math.sin(a), R = (x, y) => [c * x - s * y, s * x + c * y];
    if (p[0] === "cap" || p[0] === "lens" || p[0] === "lenso")
      return [p[0], ...R(p[1], p[2]), ...R(p[3], p[4]), ...p.slice(5)];
    return [p[0], ...R(p[1], p[2]), ...p.slice(3)];
  };
  const mirror = p => (p[0] === "cap" || p[0] === "lens" || p[0] === "lenso")
    ? [p[0], -p[1], p[2], -p[3], p[4], ...p.slice(5)] : [p[0], -p[1], p[2], ...p.slice(3)];
  const scalePos = (p, f) => (p[0] === "cap" || p[0] === "lens" || p[0] === "lenso")
    ? [p[0], p[1] * f, p[2] * f, p[3] * f, p[4] * f, ...p.slice(5)] : [p[0], p[1] * f, p[2] * f, ...p.slice(3)];
  function extent(p) {
    if (p[0] === "cap") return Math.max(Math.hypot(p[1], p[2]), Math.hypot(p[3], p[4])) + p[5] / 2;
    if (p[0] === "lens" || p[0] === "lenso") {
      const mx = (p[1] + p[3]) / 2, my = (p[2] + p[4]) / 2;
      return Math.max(Math.hypot(p[1], p[2]), Math.hypot(p[3], p[4]), Math.hypot(mx, my) + p[5]);
    }
    return Math.hypot(p[1], p[2]) + p[3];
  }
  function innerLens(x1, y1, x2, y2, hw, t) {
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    const k = t * L / (2 * hw) * 0.9 + t;
    return [x1 + ux * k, y1 + uy * k, x2 - ux * k, y2 - uy * k, hw - t];
  }
  function lensCircles(x1, y1, x2, y2, hw) {
    const L = Math.hypot(x2 - x1, y2 - y1), Rr = (L * L / 4 + hw * hw) / (2 * hw), d = Rr - hw;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
    return [[mx + nx * d, my + ny * d, Rr], [mx - nx * d, my - ny * d, Rr]];
  }
  const side = (t, ang, ln) => [[0, t], [Math.sin(ang) * ln, t + Math.cos(ang) * ln]];

  function arm(style, R, s, rng) {
    const W = Math.max(2.4, 2.8 * s), w = Math.max(1.5, 1.8 * s), tw = Math.max(1.1, 1.05 * s), L = R;
    const stem = [], right = [];
    const tipRo = HOLE_R + Math.max(1.6, 1.4 * s);
    if (style === "Cristal") {
      stem.push(["cap", 0, 0, 0, L - tipRo, W], ["ring", 0, L, tipRo, HOLE_R]);
      const n = rng.choice([2, 3, 3, 4]);
      const ang = rad(rng.choice([60, 60, 55, 50]));
      for (let i = 0; i < n; i++) rng.uniform(0.30, 0.82);          // (tirage conservé, comme dans le script)
      const ts = []; for (let i = 0; i < n; i++) ts.push(0.30 + i * (0.52 / Math.max(1, n - 1)) + rng.uniform(-0.04, 0.04));
      const end = rng.choice(["disk", "lens", "none", "lens"]);
      const twig = rng.random() < 0.65;
      for (const tt of ts) {
        const t = tt * L, ln = L * (0.42 - 0.26 * tt) * rng.uniform(0.85, 1.15);
        const [a, b] = side(t, ang, ln);
        right.push(["cap", a[0], a[1], b[0], b[1], w]);
        if (twig && ln > 0.16 * L) for (const f of [0.45, 0.75]) {
          const px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f, l2 = ln * 0.30 * (1.1 - f);
          for (const sg of [1, -1]) { const aa = ang + sg * rad(60); right.push(["cap", px, py, px + Math.sin(aa) * l2, py + Math.cos(aa) * l2, Math.max(1.2, w * 0.85)]); }
        }
        if (end === "disk") right.push(["disk", b[0], b[1], w * 1.1]);
        else if (end === "lens") {
          const ux = (b[0] - a[0]) / ln, uy = (b[1] - a[1]) / ln;
          right.push(["lens", b[0] - ux * w, b[1] - uy * w, b[0] + ux * w * 2.6, b[1] + uy * w * 2.6, w * 1.05]);
        }
      }
    } else if (style === "Fougère") {
      stem.push(["cap", 0, 0, 0, L - tipRo, W], ["ring", 0, L, tipRo, HOLE_R]);
      let n = rng.randint(6, 9);
      const ang = rad(rng.uniform(50, 62));
      const t0 = rng.uniform(0.18, 0.26), t1 = rng.uniform(0.80, 0.86), peak = rng.uniform(0.25, 0.45);
      const wf = Math.max(1.4, w * 0.9);
      const nmax = Math.trunc((t1 - t0) * L * Math.sin(ang) / (wf + 1.2)) + 1;
      n = Math.max(4, Math.min(n, nmax));
      for (let i = 0; i < n; i++) {
        const tt = t0 + (t1 - t0) * i / (n - 1), t = tt * L;
        const prof = 1.0 - Math.abs(tt - peak) / (1.05 - peak) * 0.75, ln = L * 0.30 * prof;
        const [a, b] = side(t, ang, ln);
        right.push(["cap", a[0], a[1], b[0], b[1], wf]);
      }
    } else {
      stem.push(["cap", 0, 0, 0, L * 0.80, W]);
      const tipHw = Math.max(HOLE_R + tw + 0.6, 0.11 * L);
      stem.push(["lenso", 0, L * 0.70, 0, L, tipHw, tw]);
      const n = rng.choice([1, 2, 2]);
      const ang = rad(rng.uniform(42, 58));
      for (let i = 0; i < n; i++) {
        const tt = (0.30 + 0.25 * i) + rng.uniform(-0.03, 0.03), t = tt * L;
        const ln = L * (0.36 - 0.10 * i) * rng.uniform(0.9, 1.1);
        const [a, b] = side(t, ang, ln);
        const hw = ln * rng.uniform(0.22, 0.28);
        right.push(["lenso", a[0], a[1], b[0], b[1], hw, tw]);
      }
    }
    return [stem, right];
  }
  function between(style, R, s, rng) {
    const w = Math.max(1.5, 1.8 * s), tw = Math.max(1.1, 1.05 * s), out = [];
    if (style === "Pétales") {
      const L = R * rng.uniform(0.34, 0.40);
      out.push(["lenso", 0, R * 0.10, 0, L, L * 0.24, tw]);
    } else if (rng.random() < 0.6) {
      const L = R * rng.uniform(0.32, 0.45);
      out.push(["cap", 0, 0, 0, L, w]);
      if (rng.random() < 0.5) out.push(["lens", 0, L - w, 0, L + w * 2.4, w * 1.1]);
      else out.push(["disk", 0, L, w * 1.15]);
    }
    return out;
  }
  // -> [branche vers +Y, intercalaire, cœur]
  function flakeParts(style, seed, D, mode, medR, bar) {
    const rng = PyRandom(seed * 7919 + STYLES.indexOf(style) * 104729 + 17);
    const R = D / 2, s = D / 100;
    const [stem, right] = arm(style, R, s, rng);
    let bet = between(style, R, s, rng);
    let a = stem.concat(right, right.map(mirror));
    for (let k = 0; k < 8; k++) {
      const f = R / Math.max(...a.concat(bet).map(extent));
      a = a.map(p => scalePos(p, f)); bet = bet.map(p => scalePos(p, f));
      if (Math.abs(f - 1) < 1e-6) break;
    }
    bet = bet.map(p => rot(p, rad(30)));
    const W = Math.max(2.4, 2.8 * s), core = [];
    if (mode === 0) {
      core.push(["disk", 0, 0, medR]);
      const gap = Math.max(0.9, 0.8 * s), rw = Math.max(1.4, 1.3 * s);
      core.push(["ring", 0, 0, medR + gap + rw, medR + gap]);
    } else {
      core.push(["disk", 0, 0, Math.max(W * 1.6, 0.12 * R)]);
      const [L, H] = bar;
      core.push(["cap", -L / 2 + H / 2, 0, L / 2 - H / 2, 0, H]);
    }
    return [a, bet, core];
  }
  function flake(style, seed, D, mode, medR, bar) {
    const [a, bet, core] = flakeParts(style, seed, D, mode, medR, bar);
    let out = core.slice();
    for (let i = 0; i < 6; i++) out = out.concat(a.concat(bet).map(p => rot(p, rad(60 * i))));
    return out;
  }

  // ---- primitives -> polygones
  function circlePts(x, y, r, n) {
    n = n || Math.max(24, Math.min(72, Math.ceil(r * 6)));
    const p = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; p.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
    return p;
  }
  function capPts(x1, y1, x2, y2, w) {
    const L = Math.hypot(x2 - x1, y2 - y1), r = w / 2;
    if (L < 1e-3) return circlePts(x1, y1, r);
    const th = Math.atan2(y2 - y1, x2 - x1), n = 12, p = [];
    for (let i = 0; i <= n; i++) { const a = th - Math.PI / 2 + Math.PI * i / n; p.push([x2 + r * Math.cos(a), y2 + r * Math.sin(a)]); }
    for (let i = 0; i <= n; i++) { const a = th + Math.PI / 2 + Math.PI * i / n; p.push([x1 + r * Math.cos(a), y1 + r * Math.sin(a)]); }
    return p;
  }
  function arcThrough(cx, cy, r, A, B, M, n) {      // arc de A à B passant par M
    const ang = q => Math.atan2(q[1] - cy, q[0] - cx), norm = v => ((v % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const aA = ang(A), s = norm(ang(B) - aA), m = norm(ang(M) - aA);
    const span = m < s ? s : s - 2 * Math.PI, p = [];
    for (let i = 0; i < n; i++) { const a = aA + span * i / n; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return p;
  }
  function lensPts(x1, y1, x2, y2, hw) {
    const [[ax, ay, ar], [bx, by, br]] = lensCircles(x1, y1, x2, y2, hw);
    const L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L, ny = (x2 - x1) / L, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return arcThrough(ax, ay, ar, [x1, y1], [x2, y2], [mx - nx * hw, my - ny * hw], 20)
      .concat(arcThrough(bx, by, br, [x2, y2], [x1, y1], [mx + nx * hw, my + ny * hw], 20));
  }
  // -> liste de [polygone plein, polygone à retirer ou null]
  function primPolys(p) {
    switch (p[0]) {
      case "cap": return [capPts(p[1], p[2], p[3], p[4], p[5]), null];
      case "disk": return [circlePts(p[1], p[2], p[3]), null];
      case "ring": return [circlePts(p[1], p[2], p[3]), circlePts(p[1], p[2], p[4])];
      case "lens": return [lensPts(p[1], p[2], p[3], p[4], p[5]), null];
      case "lenso": return [lensPts(p[1], p[2], p[3], p[4], p[5]), lensPts(...innerLens(p[1], p[2], p[3], p[4], p[5], p[6]))];
    }
  }

  // ---- prénom (même règle de taille que size_name du script)
  function pathToPolys(cmds) {
    const polys = []; let cur = null, px = 0, py = 0;
    const add = (x, y) => { cur.push([x, -y]); px = x; py = y; };
    for (const c of cmds) {
      if (c.type === "M") { if (cur && cur.length > 2) polys.push(cur); cur = []; add(c.x, c.y); }
      else if (c.type === "L") add(c.x, c.y);
      else if (c.type === "Q") { const x0 = px, y0 = py; for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; add(u * u * x0 + 2 * u * t * c.x1 + t * t * c.x, u * u * y0 + 2 * u * t * c.y1 + t * t * c.y); } }
      else if (c.type === "C") {
        const x0 = px, y0 = py;
        for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; add(u * u * u * x0 + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x, u * u * u * y0 + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y); }
      } else if (c.type === "Z") { if (cur && cur.length > 2) polys.push(cur); cur = null; }
    }
    if (cur && cur.length > 2) polys.push(cur);
    return polys;
  }
  function sizeName(w1, h1, c1, D, mode) {          // w1, h1, c1 : mm pour une hauteur de texte de 10 mm
    const m = Math.max(1.5, 0.02 * D), capMax = 0.13 * D, capMin = Math.max(5.0, 0.06 * D);
    if (mode === 0) {
      let r0 = 0.17 * D, t = (r0 - m) / Math.hypot(w1 / 2, h1 / 2);
      if (t * c1 < capMin) { r0 = Math.min(0.23 * D, capMin / c1 * Math.hypot(w1 / 2, h1 / 2) + m); t = (r0 - m) / Math.hypot(w1 / 2, h1 / 2); }
      t = Math.min(t, capMax / c1);
      return { t, medR: r0, bar: null, cap: t * c1 };
    }
    let t = 0.10 * D / c1, Hb = t * h1 + 2 * m;
    const Lmax = 0.84 * D;
    if (t * w1 + 2 * m + 0.5 * Hb > Lmax) { t = (Lmax - 2 * m - m) / (w1 + 0.5 * h1); Hb = t * h1 + 2 * m; }
    return { t, medR: null, bar: [Math.max(0.5 * D, t * w1 + 2 * m + 0.5 * Hb), Hb], cap: t * c1 };
  }

  // opt : { D, name, font, style, mode (0 médaillon, 1 barre), seed } -> { manifold, cap, pieces, where }
  function build(Wm, opt) {
    const { CrossSection, Manifold } = Wm, trash = [], keep = o => (trash.push(o), o);
    try {
      const font = opt.font, name = opt.name;
      const hb = font.charToGlyph("H").getBoundingBox();
      const c1 = (hb.y2 - hb.y1) / font.unitsPerEm * 10;
      const bb0 = font.getPath(name, 0, 0, 10).getBoundingBox();
      const S = sizeName(bb0.x2 - bb0.x1, bb0.y2 - bb0.y1, c1, opt.D, opt.mode);
      const size = 10 * S.t, bb = font.getPath(name, 0, 0, size).getBoundingBox();
      const glyphs = font.getPaths(name, -(bb.x1 + bb.x2) / 2, -(bb.y1 + bb.y2) / 2, size);
      const tparts = glyphs.map(p => pathToPolys(p.commands)).filter(p => p.length).map(p => keep(new CrossSection(p, "NonZero")));
      const txt = tparts.length ? keep(CrossSection.union(tparts)) : null;

      const [a, bet, core] = flakeParts(opt.style, opt.seed, opt.D, opt.mode, S.medR, S.bar);
      const toCS = list => list.map(p => {
        const [full, hole] = primPolys(p);
        const f = keep(new CrossSection([full], "NonZero"));
        return hole ? keep(f.subtract(keep(new CrossSection([hole], "NonZero")))) : f;
      });
      const unit = keep(CrossSection.union(toCS(a.concat(bet))));
      const parts = toCS(core);
      for (let i = 0; i < 6; i++) parts.push(keep(unit.rotate(60 * i)));
      const base = keep(CrossSection.union(parts));
      const p3 = [keep(base.extrude(T))];
      if (txt) p3.push(keep(txt.extrude(T + RELIEF)));
      let m = Manifold.union(p3);
      {                                         // éclats de calcul de volume négligeable (comme pour la boule)
        const ps = m.decompose(), big = ps.filter(x => x.getProperties().volume > 0.2);
        if (big.length < ps.length && big.length) { m.delete(); m = Manifold.union(big); }
        ps.forEach(x => x.delete());
      }
      const dec = m.decompose(), pieces = dec.length; dec.forEach(x => x.delete());
      return { manifold: m, cap: S.cap, pieces, medR: S.medR, bar: S.bar };
    } finally { trash.forEach(o => { try { o.delete(); } catch (e) {} }); }
  }

  // contour 2D (aperçus des styles, sans prénom)
  function outline(style, seed, D, mode) {
    return flake(style, seed, D, mode, 0.17 * D, [0.5 * D, 0.12 * D]).map(primPolys);
  }

  g.FloconGeo = { build, outline, flake, flakeParts, PyRandom, sizeName, STYLES, T, RELIEF };
})(typeof window !== "undefined" ? window : globalThis);
