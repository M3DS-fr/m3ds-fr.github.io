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

      // Ponts des points et accents (et des lettres qui ne touchent pas la barre) :
      // chaque pièce « flottante » est reliée à ce qui est juste en dessous (lettre ou barre),
      // à l'endroit où l'écart est le plus court, avec un pont caché dans les deux formes.
      const half = Math.max(0.7, 0.7 * k) / k, OV = 0.5, bridges = [];
      const hullOf = pts => {                // enveloppe convexe (chaîne monotone)
        const p = [...pts].sort((u, v) => u[0] - v[0] || u[1] - v[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const lo = [], hi = [];
        for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
        for (const q of p.reverse()) { while (hi.length > 1 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
        return lo.slice(0, -1).concat(hi.slice(0, -1));
      };
      const ptsOf = cs => cs.toPolygons().map(poly => poly.map(q => [q.x ?? q[0], q.y ?? q[1]]));
      const colYs = (polys, x) => {          // ordonnées où la verticale x coupe les contours
        const ys = [];
        for (const pl of polys) for (let i = 0, n = pl.length; i < n; i++) {
          const [ax, ay] = pl[i], [bx, by] = pl[(i + 1) % n];
          if ((ax <= x) !== (bx <= x)) ys.push(ay + (by - ay) * (x - ax) / (bx - ax));
        }
        return ys;
      };
      const pieces = txt.decompose().map(keep);
      const info = pieces.map(pc => ({ pc, r: pc.bounds(), polys: ptsOf(pc) }));
      // relie chaque pièce flottante à une pièce déjà accrochée (ou à la barre), la plus proche d'abord
      const anchored = info.map(o => o.r.min[1] <= BAR_Y - 0.1);
      const connect = P => {
        const others = info.filter((o, k) => anchored[k] && o !== P).flatMap(o => o.polys);
        const col = x => {                                           // écart vertical sous P en x
          const py = colYs(P.polys, x).sort((u, v) => u - v); if (!py.length) return null;
          const pBot = py[0], pTh = py.length > 1 ? py[1] - py[0] : 1;          // épaisseur de P à cet endroit
          const bs = colYs(others, x).filter(y => y < pBot - 1e-6).sort((u, v) => v - u);
          let below = bs.length ? bs[0] : -Infinity, bTh = bs.length > 1 ? bs[0] - bs[1] : 1;
          if (Math.abs(x) < 40 && BAR_Y < pBot && BAR_Y >= below) { below = BAR_Y; bTh = 2; }   // la barre
          return below === -Infinity ? null : { pBot, below, pTh, bTh };
        };
        // 1) meilleure colonne verticale, pont entièrement dans la pièce et dans la lettre
        let best = null;
        for (const f of [0.8, 0.55]) {                               // pont normal, sinon plus fin (lettres étroites)
          let bf = null;
          for (let x = P.r.min[0] + half * f; x <= P.r.max[0] - half * f + 1e-9; x += 0.05) {
            const c = [col(x - half * f), col(x), col(x + half * f)];
            if (c.some(v => !v)) continue;
            const gap = Math.max(...c.map(v => v.pBot - v.below));
            if (!bf || gap < bf.gap - 1e-6) bf = { gap, x, f };
          }
          if (bf && (!best || bf.gap < best.gap - 0.5)) best = bf;
        }
        if (best) {          // pont qui épouse les deux formes : il mord dans chacune sans en ressortir
          const up = [], dn = [];
          const c0 = col(best.x);
          for (let i = 0; i <= 8; i++) {
            const xx = best.x - half * best.f + 2 * best.f * half * i / 8, v = col(xx);
            if (!v || Math.abs(v.below - c0.below) > 1 || Math.abs(v.pBot - c0.pBot) > 1) continue;   // même lettre que le centre
            up.push([xx, v.pBot + Math.min(OV, 0.45 * v.pTh)]);
            dn.push([xx, v.below - Math.min(OV, 0.45 * v.bTh)]);
          }
          best.poly = [...dn, ...up.reverse()];
        }
        // 2) secours : liaison la plus courte (même en biais) vers une lettre déjà accrochée
        let near = null;
        for (const pl of P.polys) for (const [ax, ay] of pl) for (const ol of others) for (const [bx, by] of ol) {
          const d = Math.hypot(bx - ax, by - ay);
          if (!near || d < near.d) near = { d, ax, ay, bx, by };
        }
        if (near && (!best || best.gap > 2 * near.d + 1)) {
          // « col » entre les deux contours : enveloppe des points de chaque forme proches du contact
          const pick = (polys, cx, cy) => polys.flat().filter(([x, y]) => Math.hypot(x - cx, y - cy) <= half * 1.1);
          const ux = (near.bx - near.ax) / (near.d || 1), uy = (near.by - near.ay) / (near.d || 1);
          const inA = [near.ax - ux * OV, near.ay - uy * OV], inB = [near.bx + ux * OV, near.by + uy * OV];   // morsure dans chaque forme
          const w = half * 0.7, nx = -uy * w, ny = ux * w;                                           // tige minimale garantie
          const hull = hullOf([...pick(P.polys, near.ax, near.ay), ...pick(others, near.bx, near.by),
            [inA[0] + nx, inA[1] + ny], [inA[0] - nx, inA[1] - ny], [inB[0] + nx, inB[1] + ny], [inB[0] - nx, inB[1] - ny]]);
          if (hull.length >= 3) best = { gap: near.d, poly: hull };
        }
        return best;
      };
      for (let guard = 0; guard < info.length && anchored.includes(false); guard++) {
        let pick = null;
        info.forEach((P, k) => { if (!anchored[k]) { const b = connect(P); if (b && (!pick || b.gap < pick.b.gap)) pick = { k, b }; } });
        if (!pick) break;
        bridges.push(pick.b); anchored[pick.k] = true;
      }
      // les ponts restent à la hauteur de la boule (3 mm), comme dans Fusion
      let brCS = bridges.length ? keep(CrossSection.union(bridges.map(b => keep(new CrossSection([b.poly], "NonZero"))))) : null;
      if (brCS) {                                                     // enlève les miettes (éclats de calcul)
        const ok = brCS.decompose().map(keep).filter(x => x.area() > 0.05);
        brCS = ok.length ? keep(CrossSection.union(ok)) : null;
      }
      const bridgeInfo = bridges.map(b => ({ gap: b.gap }));
      if (brCS && opt.debug) {                                       // surface de pont visible (hors lettres)
        const vis = keep(CrossSection.difference([brCS, txt, base]));
        bridgeInfo.visible = vis.area(); bridgeInfo.ideal = bridges.reduce((s, b) => s + 2 * half * b.gap, 0);
      }
      const parts3d = [keep(keep(base.scale(k)).extrude(T)), keep(keep(txt.scale(k)).extrude(T + RELIEF))];
      if (brCS) parts3d.push(keep(keep(brCS.scale(k)).extrude(T)));
      let m = Manifold.union(parts3d);
      {                                                               // et les éclats de volume négligeable
        const ps = m.decompose(), big = ps.filter(x => x.getProperties().volume > 0.2);
        if (big.length < ps.length && big.length) { m.delete(); m = Manifold.union(big); }
        ps.forEach(x => x.delete());
      }
      const dec = m.decompose(); const nPieces = dec.length; dec.forEach(x => x.delete());
      return { manifold: m, cap: L.cap * k, reduced: L.reduced, pieces: nPieces, bridges: bridgeInfo };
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
