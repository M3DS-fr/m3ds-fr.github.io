// Géométrie de la boule prénom M3DS – même logique que le script Fusion 360 v1.0.6
// (mm ; décors dessinés pour Ø 80 puis mis à l'échelle k = D / 80)
(function (g) {
  const BAR_Y = -6, SINK = 0.8, CAP_H = 13, TOP_Y = BAR_Y + 16.5, LOW_Y = BAR_Y - 9;
  const T = 3, RELIEF = 1.5;

  // contours d'un chemin opentype (y vers le bas) -> polygones (y vers le haut)
  function pathToPolys(cmds) {
    const polys = []; let cur = null, px = 0, py = 0;
    const add = (x, y) => { cur.push([x, -y]); px = x; py = y; };
    for (const c of cmds) {
      if (c.type === "M") { if (cur && cur.length > 2) polys.push(cur); cur = []; add(c.x, c.y); }
      else if (c.type === "L") add(c.x, c.y);
      else if (c.type === "Q") {
        const x0 = px, y0 = py;
        for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; add(u * u * x0 + 2 * u * t * c.x1 + t * t * c.x, u * u * y0 + 2 * u * t * c.y1 + t * t * c.y); }
      } else if (c.type === "C") {
        const x0 = px, y0 = py;
        for (let i = 1; i <= 10; i++) {
          const t = i / 10, u = 1 - t;
          add(u * u * u * x0 + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x,
              u * u * u * y0 + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y);
        }
      } else if (c.type === "Z") { if (cur && cur.length > 2) polys.push(cur); cur = null; }
    }
    if (cur && cur.length > 2) polys.push(cur);
    return polys;
  }

  function textBox(font, name, size) {
    const bb = font.getPath(name, 0, 0, size).getBoundingBox();
    return { x1: bb.x1, x2: bb.x2, w: bb.x2 - bb.x1, a: Math.max(-bb.y1, 1e-6), d: Math.max(bb.y2, 0) };
  }
  function fillWidth(fill, top) { for (const [t, w] of fill) if (t >= top) return w; return null; }

  // taille du prénom (même règles que place_name du script)
  function layout(font, name, th, mode, pct) {
    const hb = font.charToGlyph("H").getBoundingBox();
    const capPer = (hb.y2 - hb.y1) / font.unitsPerEm;        // hauteur capitale pour une taille 1
    const yb = BAR_Y - SINK;
    let size = CAP_H / capPer, asked = size, b = textBox(font, name, size);
    if (mode === 0) {
      if (b.w > th.maxw) size *= th.maxw / b.w * 0.995;
    } else {
      const fill = th.fill || [[TOP_Y, th.maxw]];
      const want = mode === 1 ? 3 : pct / 100;
      asked = size * want;
      let f = want;
      while (f > 0.2) {
        const W = fillWidth(fill, yb + b.a * f);
        if (W !== null && b.w * f <= W && b.d * f <= yb - LOW_Y) break;
        f *= 0.99;
      }
      size *= f;
    }
    b = textBox(font, name, size);
    return { size, yb, x0: -(b.x1 + b.x2) / 2, cap: size * capPer, reduced: size < asked * 0.99 };
  }

  function missingChars(font, name) {
    return [...new Set([...name].filter(ch => ch !== " " && font.charToGlyph(ch).index === 0))];
  }

  // -> { manifold, cap (mm), reduced, pieces }
  function build(W, opt) {
    const { CrossSection, Manifold } = W;
    const k = opt.D / 80, th = opt.data, trash = [];
    const keep = o => (trash.push(o), o);
    try {
      const base = keep(new CrossSection(th.loops.map(fl => {
        const p = []; for (let i = 0; i < fl.length; i += 2) p.push([fl[i], fl[i + 1]]); return p;
      }), "EvenOdd"));

      const L = layout(opt.font, opt.name, th, opt.mode, opt.pct);
      const glyphs = opt.font.getPaths(opt.name, L.x0, -L.yb, L.size);
      const parts = glyphs.map(p => pathToPolys(p.commands)).filter(p => p.length)
        .map(p => keep(new CrossSection(p, "NonZero")));
      let txt = keep(CrossSection.union(parts));

      // petits ponts sous les accents / points isolés (comme bridges_for),
      // allongés pas à pas jusqu'à toucher la lettre
      const half = Math.max(0.7, 0.7 * k) / k, bridges = [];
      // pièces qui ne touchent pas la barre, avec le x de leur point le plus bas
      const floating = cs => cs.decompose().map(keep).filter(pc => pc.bounds().min[1] > BAR_Y - 0.1).map(pc => {
        const r = pc.bounds(); let lx = (r.min[0] + r.max[0]) / 2, ly = Infinity;
        for (const poly of pc.toPolygons()) for (const q of poly) { const x = q.x ?? q[0], y = q.y ?? q[1]; if (y < ly) { ly = y; lx = x; } }
        r.lx = Math.min(Math.max(lx, r.min[0] + half * 0.8), r.max[0] - half * 0.8);
        return r;
      });
      const bot = b => Math.max(b.y0 - b.d, BAR_Y - 2.5);   // jamais sous la barre
      const rect = b => keep(new CrossSection([[[b.cx - half, bot(b)], [b.cx + half, bot(b)], [b.cx + half, b.y0 + 0.6], [b.cx - half, b.y0 + 0.6]]]));
      for (const r of floating(txt)) bridges.push({ cx: r.lx, x1: r.min[0], x2: r.max[0], y0: r.min[1], d: 2.5 });
      let joined = txt;
      for (let it = 0; it < 40 && bridges.length; it++) {
        joined = keep(CrossSection.union([txt, ...bridges.map(rect)]));
        const fl = floating(joined);
        if (!fl.length) break;
        for (const r of fl) for (const b of bridges) if (b.cx >= r.min[0] && b.cx <= r.max[0]) b.d += 1.5;
      }
      // marge pour une soudure franche ; les ponts restent à la hauteur de la boule (3 mm), comme dans Fusion
      bridges.forEach(b => b.d += 1.2);
      const parts3d = [keep(keep(base.scale(k)).extrude(T)), keep(keep(txt.scale(k)).extrude(T + RELIEF))];
      if (bridges.length) parts3d.push(keep(keep(keep(CrossSection.union(bridges.map(rect))).scale(k)).extrude(T)));
      const m = Manifold.union(parts3d);
      const dec = m.decompose(); const pieces = dec.length; dec.forEach(x => x.delete());
      return { manifold: m, cap: L.cap * k, reduced: L.reduced, pieces };
    } finally { trash.forEach(o => { try { o.delete(); } catch (e) {} }); }
  }

  // STL binaire
  function toSTL(mesh) {
    const v = mesh.vertProperties, t = mesh.triVerts, np = mesh.numProp, n = t.length / 3;
    const buf = new ArrayBuffer(84 + 50 * n), dv = new DataView(buf);
    const head = "Boule prenom M3DS"; for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
    dv.setUint32(80, n, true);
    let o = 84;
    for (let i = 0; i < n; i++) {
      const P = [0, 1, 2].map(j => { const q = t[3 * i + j] * np; return [v[q], v[q + 1], v[q + 2]]; });
      const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2];
      const wx = P[2][0] - P[0][0], wy = P[2][1] - P[0][1], wz = P[2][2] - P[0][2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz) || 1;
      for (const c of [nx / l, ny / l, nz / l]) { dv.setFloat32(o, c, true); o += 4; }
      for (const p of P) for (const c of p) { dv.setFloat32(o, c, true); o += 4; }
      o += 2;
    }
    return buf;
  }

  g.BouleGeo = { build, toSTL, layout, missingChars, T, RELIEF };
})(typeof window !== "undefined" ? window : globalThis);
