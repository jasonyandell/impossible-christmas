// CC0 1.0, public domain. How it works: llms.txt
// Everything that is painted once and then reused: the night, the tree, the star,
// and the faces of the presents.
const Paint = (() => {
  const E = Escher, S3 = E.S3;
  const hash = (a, b = 0, c = 0) => { let t = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647)) >>> 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const trace = (g, p) => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
  // all polygons wind one way, so overlapping ones add up in a single path
  function wound(p) {
    let area = 0;
    for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; area += p[i] * p[j + 1] - p[j] * p[i + 1]; }
    if (area >= 0) return p;
    const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]);
    return r;
  }
  function lineQuad(x1, y1, x2, y2, hw) {
    let dx = x2 - x1, dy = y2 - y1; const len = Math.hypot(dx, dy) || 1; dx *= hw / len; dy *= hw / len;
    return wound([x1 - dx + dy, y1 - dy - dx, x2 + dx + dy, y2 + dy - dx, x2 + dx - dy, y2 + dy + dx, x1 - dx - dy, y1 - dy + dx]);
  }

  // A world of cells placed on the page: PX, PY turn a tile into page coordinates.
  function place(w, u, ox, oy) {
    const vis = E.resolve(w), ink = Math.max(.7, u * .07);
    const PX = (a, b) => ox + (a - b) * u * S3, PY = (a, b) => oy + (a + b) * u / 2;
    const poly = new Map();
    for (const t of vis.tris) { t.poly = wound(t.v.flatMap(([a, b]) => [PX(a, b), PY(a, b)])); poly.set(t.k, t); }
    for (const l of vis.lines) l.at = [PX(...l.p), PY(...l.p), PX(...l.q), PY(...l.q)];
    // for each cell, the outline of all it shows: used to hide a present that goes behind it
    const patch = vis.patch.map(p => p.tris.map(t => t.poly).concat(p.lines.map(l => lineQuad(...l.at, ink * .5))));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const t of vis.tris) for (let i = 0; i < 6; i += 2) { x0 = Math.min(x0, t.poly[i]); x1 = Math.max(x1, t.poly[i]); y0 = Math.min(y0, t.poly[i + 1]); y1 = Math.max(y1, t.poly[i + 1]); }
    return { w, u, vis, ink, PX, PY, byKey: poly, patch, box: [x0, y0, x1, y1] };
  }

  const GREEN = ['#4f8a63', '#27694c', '#12463a'], WOOD = ['#a9764a', '#84532f', '#5b3621'], GOLD = ['#fff0ae', '#f3b93f', '#b9761d'];

  function shadeAndLines(g, P, colors, edge) {
    const { vis, u, ink } = P, groups = new Map();
    for (const t of vis.tris) { const c = colors(t); if (!groups.has(c)) groups.set(c, []); groups.get(c).push(t.poly); }
    for (const [c, polys] of groups) { g.beginPath(); for (const p of polys) trace(g, p); g.fillStyle = g.strokeStyle = c; g.lineWidth = .06 * u; g.lineJoin = 'round'; g.fill(); g.stroke(); }
    return () => {
      // soft shade where one beam passes behind another, and in inside corners
      g.lineCap = 'butt';
      for (const l of vis.lines) {
        const sides = l.behind !== undefined ? [l.behind] : l.inside ? [l.ka, l.kb] : [];
        for (const k of sides) {
          const t = P.byKey.get(k); if (!t) continue;
          g.save(); g.beginPath(); trace(g, t.poly); g.clip();
          const deep = l.behind !== undefined, [ax, ay, bx, by] = l.at, len = Math.hypot(bx - ax, by - ay), nx = (by - ay) / len, ny = (ax - bx) / len;
          const mx = (t.poly[0] + t.poly[2] + t.poly[4]) / 3 - ax, my = (t.poly[1] + t.poly[3] + t.poly[5]) / 3 - ay, d = (mx * nx + my * ny > 0 ? 1 : -1) * u * (deep ? .8 : .6);
          const f = g.createLinearGradient(ax, ay, ax + nx * d, ay + ny * d); f.addColorStop(0, `rgba(3,14,34,${deep ? .5 : .22})`); f.addColorStop(.45, `rgba(3,14,34,${deep ? .17 : .07})`); f.addColorStop(1, 'rgba(3,14,34,0)');
          g.fillStyle = f; g.beginPath(); trace(g, t.poly); g.fill();
          g.restore();
        }
      }
      return () => {
        g.lineCap = 'round';
        for (const style of [1, 2]) {
          g.beginPath();
          for (const l of vis.lines) if (l.style === style && !(style === 1 && l.inside)) { g.moveTo(l.at[0], l.at[1]); g.lineTo(l.at[2], l.at[3]); }
          g.lineWidth = style === 1 ? ink * .6 : ink; g.strokeStyle = style === 1 ? edge[0] : edge[1]; g.stroke();
        }
      };
    };
  }

  // The tree, with needles, bark, snow on every ledge, and light from the star.
  function tree(g, P, isWood, starAt) {
    const { vis, u } = P;
    const wood = vis.tris.map(t => isWood(t.cell));
    vis.tris.forEach((t, i) => { t.wood = wood[i]; });
    const shade = shadeAndLines(g, P, t => (t.wood ? WOOD : GREEN)[t.face], ['rgba(214,240,222,.34)', '#071c24']);
    const rand = E.rng(77);
    // needles on the green, grain on the trunk
    for (const face of [0, 1, 2]) for (const w of [false, true]) {
      const set = vis.tris.filter(t => t.face === face && t.wood === w); if (!set.length || (w && !face)) continue;
      g.save(); g.beginPath(); for (const t of set) trace(g, t.poly); g.clip();
      for (const tone of [0, 1]) {
        g.beginPath();
        for (const t of set) for (let n = 0; n < (w ? 3 : 7); n++) {
          let a = rand(), b = rand(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
          const p = t.poly, x = p[0] + a * (p[2] - p[0]) + b * (p[4] - p[0]), y = p[1] + a * (p[3] - p[1]) + b * (p[5] - p[1]);
          const len = u * (w ? .5 + rand() * .5 : .2 + rand() * .28);
          const lean = w ? 0 : (face === 2 ? -1 : 1) * (.25 + rand() * .75) * (rand() < .25 ? -1 : 1);
          g.moveTo(x, y); g.quadraticCurveTo(x + lean * len * .35, y + len * .35, x + lean * len * .8, y + len);
        }
        g.lineWidth = u * (w ? .05 : .055); g.lineCap = 'round';
        g.strokeStyle = w ? (tone ? 'rgba(255,214,160,.16)' : 'rgba(30,12,4,.34)') : (tone ? 'rgba(168,226,170,.27)' : 'rgba(2,28,28,.36)');
        g.stroke();
      }
      g.restore();
    }
    const ink = shade();
    // snow: a blanket on each upward face that hangs over the edge in scallops
    const tops = vis.tris.filter(t => t.face === 0);
    const [sx, sy] = starAt, H = P.box[3] - P.box[1];
    const snow = g.createRadialGradient(sx, sy, u, sx, sy, H);
    snow.addColorStop(0, '#fffaf0'); snow.addColorStop(.3, '#f0f6ff'); snow.addColorStop(1, '#bdd2ef');
    const drapes = vis.lines.filter(l => {
      if (l.style !== 1 || l.inside) return false;
      const a = P.byKey.get(l.ka), b = P.byKey.get(l.kb); return (a.face === 0) !== (b.face === 0);
    }).map(l => {
      const a = P.byKey.get(l.ka), b = P.byKey.get(l.kb), side = a.face === 0 ? b : a;
      const drop = (p, s) => u * (.1 + .16 * hash(p[0], p[1], side.face * 7 + s));
      return { side, at: l.at, d0: drop(l.p, 1), d1: drop(l.q, 1), m: u * (.3 + .34 * hash(l.p[0] * 3 + l.q[0], l.p[1] * 3 + l.q[1], side.face)) };
    });
    const hangPath = (d, extra) => {
      const [x0, y0, x1, y1] = d.at, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, e = extra;
      g.moveTo(x0, y0 - .02 * u); g.lineTo(x1, y1 - .02 * u); g.lineTo(x1, y1 + d.d1 + e);
      g.bezierCurveTo(x1 + (mx - x1) * .3, y1 + d.d1 + d.m * .9 + e, mx + (x1 - mx) * .35, my + d.m * 1.1 + e, mx, my + d.m * .85 + e);
      g.bezierCurveTo(mx + (x0 - mx) * .3, my + d.m * .55 + e, x0 + (mx - x0) * .35, y0 + d.d0 + d.m * .5 + e, x0, y0 + d.d0 + e); g.closePath();
    };
    g.save(); g.beginPath(); for (const d of drapes) trace(g, d.side.poly);
    for (const t of vis.tris) if (t.face !== 0) trace(g, t.poly);
    g.clip();
    g.beginPath(); for (const d of drapes) hangPath(d, u * .13); g.fillStyle = 'rgba(2,16,30,.34)'; g.fill('nonzero');
    for (const face of [1, 2]) { g.beginPath(); for (const d of drapes) if (d.side.face === face) hangPath(d, 0); g.fillStyle = face === 1 ? '#cfdff5' : '#a9c1e4'; g.fill('nonzero'); }
    g.restore();
    g.beginPath(); for (const t of tops) trace(g, t.poly); g.fillStyle = g.strokeStyle = snow; g.lineWidth = .06 * u; g.fill(); g.stroke();
    // sparkle and small hollows in the snow
    g.save(); g.beginPath(); for (const t of tops) trace(g, t.poly); g.clip();
    for (const t of tops) for (let n = 0; n < 3; n++) {
      const a = rand(), b = rand() * (1 - a), p = t.poly, x = p[0] + a * (p[2] - p[0]) + b * (p[4] - p[0]), y = p[1] + a * (p[3] - p[1]) + b * (p[5] - p[1]);
      g.beginPath(); if (n) { g.arc(x, y, u * .035, 0, 7); g.fillStyle = 'rgba(255,255,255,.95)'; } else { g.ellipse(x, y, u * .26, u * .09, 0, 0, 7); g.fillStyle = 'rgba(120,155,210,.17)'; } g.fill();
    }
    g.restore();
    shade(); // the snow takes the shade of passing beams as well
    ink();
    // light: warm near the star, cooler and darker toward the skirts
    g.save(); g.globalCompositeOperation = 'source-atop';
    const [x0, y0, x1, y1] = P.box, all = [x0 - u, y0 - u, x1 - x0 + 2 * u, y1 - y0 + 2 * u];
    let l = g.createRadialGradient(sx, sy, 0, sx, sy, H * .5); l.addColorStop(0, 'rgba(255,206,110,.42)'); l.addColorStop(.35, 'rgba(255,196,110,.14)'); l.addColorStop(1, 'rgba(255,196,110,0)'); g.fillStyle = l; g.fillRect(...all);
    l = g.createLinearGradient(0, y0, 0, y1); l.addColorStop(.35, 'rgba(8,20,60,0)'); l.addColorStop(1, 'rgba(8,20,60,.26)'); g.fillStyle = l; g.fillRect(...all);
    g.restore();
  }

  // The star: five points, ten beams. Each beam's outer face turns the corner and becomes
  // the next beam's inner face, all the way round, which no solid star can do.
  function star(size, K) {
    const c = canvas(size * 2 * K, size * 2 * K), g = c.getContext('2d'), R = size * .97, r = R * .5, band = R * .125;
    g.scale(K, K); g.translate(size, size * 1.06);
    const v = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, m = i % 2 ? r : R; return [Math.cos(a) * m, Math.sin(a) * m]; });
    const at = i => (i + 20) % 10;
    const line = (k, off) => { const p = v[at(k)], q = v[at(k + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [p[0] - dy / l * off, p[1] + dx / l * off, dx / l, dy / l]; };
    const cross = (m, n) => { const d = m[2] * n[3] - m[3] * n[2], t = ((n[0] - m[0]) * n[3] - (n[1] - m[1]) * n[2]) / d; return [m[0] + m[2] * t, m[1] + m[3] * t]; };
    const A = k => line(k, 0), B = k => line(k, band), C = k => line(k, band * 2);
    // the middle: a faceted heart of light
    const inner = v.map((_, k) => cross(C(k - 1), C(k)));
    for (let k = 0; k < 10; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(...inner[k]); g.lineTo(...inner[at(k + 1)]); g.closePath(); g.fillStyle = g.strokeStyle = k % 2 ? '#ffe9a6' : '#f2b542'; g.lineWidth = .4; g.fill(); g.stroke(); }
    const shapes = v.map((_, k) => [cross(A(k), A(k - 1)), cross(A(k), B(k + 1)), cross(B(k + 1), C(k + 2)), cross(C(k + 1), C(k + 2)), cross(C(k + 1), B(k)), cross(B(k), A(k - 1))]);
    const tones = ['#fff3bd', '#c9821f', '#f7cc5c', '#a9651a', '#ffe28a', '#d99a30', '#fff0b0', '#b87420', '#f9d469', '#c07a1e'];
    shapes.forEach((p, k) => { g.beginPath(); p.forEach((q, n) => n ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fillStyle = tones[k]; g.fill(); g.strokeStyle = '#5f330b'; g.lineWidth = size * .018; g.lineJoin = 'round'; g.stroke(); });
    g.globalCompositeOperation = 'source-atop';
    const l = g.createRadialGradient(0, 0, 0, 0, 0, size); l.addColorStop(0, 'rgba(255,252,230,.75)'); l.addColorStop(.42, 'rgba(255,240,180,.12)'); l.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = l; g.fillRect(-size, -size * 1.1, size * 2, size * 2.2);
    return c;
  }

  // Dark boughs behind the beams, so that from across the room it is simply a tree.
  function boughs(g, T, L, P) {
    const { u, PX, PY } = P, id = new Map(T.nodes.map(n => [n.i + ',' + n.j, n])), tris = [];
    for (const n of T.nodes) for (const [a, b] of [[[1, 0], [1, 1]], [[0, 1], [1, 1]]]) {
      const p = id.get((n.i + a[0]) + ',' + (n.j + a[1])), q = id.get((n.i + b[0]) + ',' + (n.j + b[1]));
      if (p && q && Math.min(n.q, p.q, q.q) < 14) tris.push([n, p, q].flatMap(m => [PX(m.i * L, m.j * L), PY(m.i * L, m.j * L)]));
    }
    const path = () => { g.beginPath(); for (const t of tris) trace(g, t); };
    const [x0, y0, x1, y1] = P.box, l = g.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, '#1c5a4b'); l.addColorStop(.45, '#0f3f3d'); l.addColorStop(1, '#0a2c36');
    path(); g.fillStyle = g.strokeStyle = l; g.lineWidth = .3 * u; g.fill(); g.stroke();
    g.save(); path(); g.clip();
    const r = E.rng(3), cx = (x0 + x1) / 2;
    // fir sprigs, laid like shingles from the bottom up, drooping away from the trunk
    const rows = Math.ceil((y1 - y0) / (1.25 * u));
    for (let n = rows; n >= 0; n--) for (let x = x0 + (n % 2) * u * .9; x < x1; x += 1.8 * u) {
      const px = x + (r() - .5) * u, py = y0 + n * 1.25 * u + (r() - .5) * .6 * u, d = clampDir((px - cx) / (7 * u)) * .8 + (r() - .5) * .5, len = u * (2 + r() * .9), k = r();
      const ex = d * len, ey = len * (1 - Math.abs(d) * .45);
      for (const [col, w, off] of [['rgba(2,20,28,.62)', .15, .14], [k < .3 ? 'rgba(74,146,108,.5)' : 'rgba(42,112,86,.55)', .085, 0]]) {
        g.beginPath(); g.moveTo(px, py + off * u); g.quadraticCurveTo(px + ex * .55, py + ey * .3 + off * u, px + ex, py + ey + off * u);
        for (let i = 1; i < 8; i++) {
          const t = i / 8, sx = px + ex * (1.1 * t * (1 - t) + t * t), sy = py + ey * (.6 * t * (1 - t) + t * t) + off * u, nl = u * .55 * (1.15 - t * .75);
          for (const side of [-1, 1]) { g.moveTo(sx, sy); g.lineTo(sx + side * nl * .8 + d * nl * .5, sy + nl * .75); }
        }
        g.strokeStyle = col; g.lineWidth = w * u; g.lineCap = 'round'; g.stroke();
      }
    }
    g.restore();
  }
  const clampDir = x => Math.max(-1, Math.min(1, x));

  // ---------- presents ----------
  const WRAPS = [
    { paper: [206, 38, 46], ribbon: [255, 226, 160], deco: 'dots', ink: [240, 96, 92] },
    { paper: [246, 239, 222], ribbon: [200, 30, 44], deco: 'stripes', ink: [214, 70, 76] },
    { paper: [238, 178, 62], ribbon: [160, 24, 40], deco: 'plain', ink: [255, 216, 128] },
    { paper: [44, 104, 178], ribbon: [240, 246, 255], deco: 'dots', ink: [150, 200, 246] },
    { paper: [122, 48, 128], ribbon: [250, 208, 110], deco: 'stripes', ink: [168, 92, 172] },
    { paper: [30, 148, 148], ribbon: [255, 240, 214], deco: 'plain', ink: [120, 214, 206] },
  ];
  const tone = (c, k) => `rgb(${c.map(v => Math.max(0, Math.min(255, v * k)) | 0).join()})`;
  // one face of a box, from its four corners in order
  // kind: 'side' has one band of ribbon, 'end' a cross, 'bow' a cross with a bow. A real
  // parcel is not the same on every face, and that is what lets the eye see it tumble.
  function wrapFace(g, q, wrap, light, u, fine, kind = 'end') {
    const pt = (s, t) => { // position on the face, both 0..1
      const x = q[0][0] + (q[1][0] - q[0][0]) * s + (q[3][0] - q[0][0]) * t, y = q[0][1] + (q[1][1] - q[0][1]) * s + (q[3][1] - q[0][1]) * t; return [x, y];
    };
    const quad = (a, b, c, d) => { const p = [pt(a, b), pt(c, b), pt(c, d), pt(a, d)]; g.moveTo(...p[0]); g.lineTo(...p[1]); g.lineTo(...p[2]); g.lineTo(...p[3]); g.closePath(); };
    g.beginPath(); quad(0, 0, 1, 1); g.fillStyle = tone(wrap.paper, light); g.fill();
    if (fine && wrap.deco !== 'plain') {
      g.beginPath();
      if (wrap.deco === 'dots') for (const a of [.17, .83]) for (const b of [.17, .83]) quad(a - .055, b - .055, a + .055, b + .055);
      else for (const a of [.07, .23, .7, .86]) quad(a, 0, a + .07, 1);
      g.fillStyle = tone(wrap.ink, light); g.fill();
    }
    g.beginPath(); quad(.39, 0, .61, 1); g.fillStyle = tone(wrap.ribbon, light); g.fill();
    if (kind !== 'side') { g.beginPath(); quad(0, .39, 1, .61); g.fill(); }
    if (fine && kind !== 'side') { g.beginPath(); quad(.39, .39, .61, .43); quad(.39, .57, .61, .61); g.fillStyle = 'rgba(40,10,10,.2)'; g.fill(); }
    g.beginPath(); quad(0, 0, 1, 1); g.strokeStyle = 'rgba(18,8,26,.72)'; g.lineWidth = u * .055; g.lineJoin = 'round'; g.stroke();
    if (kind === 'bow') { // tied flat on the paper, so it turns with the face
      for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) {
        const p = [pt(.5, .5), pt(.5 + a * .06, .5 + b * .36), pt(.5 + a * .36, .5 + b * .36), pt(.5 + a * .36, .5 + b * .06)];
        g.beginPath(); g.moveTo(...p[0]); g.bezierCurveTo(...p[1], ...p[1], ...p[2]); g.bezierCurveTo(...p[3], ...p[3], ...p[0]); g.closePath();
        g.fillStyle = tone(wrap.ribbon, light * 1.12); g.fill(); g.strokeStyle = 'rgba(40,10,16,.6)'; g.lineWidth = u * .04; g.stroke();
      }
      g.beginPath(); quad(.42, .42, .58, .58); g.fillStyle = tone(wrap.ribbon, light * .8); g.fill(); g.stroke();
    }
  }
  // A big present standing on the snow; (x, y) is its lowest corner. It has a real lid:
  // open runs 0 to 1. part 'front' draws only the near walls, to hide what is still inside.
  function gift(g, x, y, s, h, wrap, { open = 0, part = 'all', tilt = 0, hop = 0, shade = 1 } = {}) {
    const at = (a, b, z) => [(a - b) * s * S3, (a + b - 2) * s / 2 - z * s], poly = (...p) => { g.beginPath(); p.forEach((q, n) => n ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); };
    g.save(); g.translate(x, y);
    if (part === 'all') {
      g.save(); g.translate(0, -s * .42); g.scale(1, .36);
      const sh = g.createRadialGradient(0, 0, s * .3, 0, 0, s * 1.35); sh.addColorStop(0, `rgba(12,20,60,${.6 * shade})`); sh.addColorStop(1, 'rgba(12,20,60,0)'); g.fillStyle = sh; g.beginPath(); g.arc(0, 0, s * 1.35, 0, 7); g.fill(); g.restore();
    }
    g.rotate(tilt); g.translate(0, -hop * s);
    if (part === 'all' && open > 0) { // looking down inside
      const rim = [at(0, 0, h), at(1, 0, h), at(1, 1, h), at(0, 1, h)];
      g.save(); poly(...rim); g.fillStyle = '#1b0f26'; g.fill(); g.clip();
      poly(at(0, 0, h), at(1, 0, h), at(1, 0, 0), at(0, 0, 0)); g.fillStyle = tone(wrap.paper, .36); g.fill();
      poly(at(0, 0, h), at(0, 1, h), at(0, 1, 0), at(0, 0, 0)); g.fillStyle = tone(wrap.paper, .26); g.fill();
      const [cx, cy] = at(.5, .5, h), l = g.createRadialGradient(cx, cy + s * .2, 0, cx, cy + s * .2, s); l.addColorStop(0, `rgba(255,226,150,${.85 * open})`); l.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = l; g.fillRect(cx - s, cy - s, 2 * s, 2 * s); g.restore();
    }
    wrapFace(g, [at(1, 0, h), at(1, 1, h), at(1, 1, 0), at(1, 0, 0)], wrap, .78, s * .45, true, 'side');
    wrapFace(g, [at(0, 1, h), at(1, 1, h), at(1, 1, 0), at(0, 1, 0)], wrap, .56, s * .45, true, 'side');
    if (part === 'all') {
      const [cx, cy] = at(.5, .5, h);
      g.translate(cx + open * s * .95, cy - Math.sin(open * Math.PI * .62) * s * 1.25); g.rotate(open * .62); g.translate(-cx, -cy);
      const a = -.045, b = 1.045, lo = h - .15, hi = h + .02;
      wrapFace(g, [at(b, a, hi), at(b, b, hi), at(b, b, lo), at(b, a, lo)], wrap, .86, s * .45, false, 'side');
      wrapFace(g, [at(a, b, hi), at(b, b, hi), at(b, b, lo), at(a, b, lo)], wrap, .63, s * .45, false, 'side');
      wrapFace(g, [at(a, a, hi), at(b, a, hi), at(b, b, hi), at(a, b, hi)], wrap, 1.06, s * .45, true);
      const [bx, by] = at(.5, .5, hi);
      for (const [d, k] of [[-1, .82], [1, 1]]) {
        g.beginPath(); g.moveTo(bx, by); g.bezierCurveTo(bx + d * s * .12, by - s * .5, bx + d * s * .66, by - s * .46, bx + d * s * .5, by - s * .1); g.bezierCurveTo(bx + d * s * .42, by + s * .04, bx + d * s * .16, by + s * .03, bx, by); g.closePath();
        g.fillStyle = tone(wrap.ribbon, k); g.fill(); g.strokeStyle = 'rgba(18,8,26,.55)'; g.lineWidth = s * .022; g.stroke();
        g.beginPath(); g.ellipse(bx + d * s * .31, by - s * .2, s * .13, s * .075, -d * .5, 0, 7); g.fillStyle = tone(wrap.ribbon, k * .62); g.fill();
      }
      g.beginPath(); g.ellipse(bx, by - s * .05, s * .1, s * .085, 0, 0, 7); g.fillStyle = tone(wrap.ribbon, .92); g.fill(); g.stroke();
    }
    g.restore();
  }

  // ---------- the night ----------
  function sky(g, W, H, horizon, glow) {
    let l = g.createLinearGradient(0, 0, 0, horizon);
    l.addColorStop(0, '#070d28'); l.addColorStop(.5, '#122453'); l.addColorStop(1, '#34558c');
    g.fillStyle = l; g.fillRect(0, 0, W, H);
    l = g.createRadialGradient(glow[0], glow[1], 0, glow[0], glow[1], Math.max(W, H) * .62);
    l.addColorStop(0, 'rgba(255,206,130,.3)'); l.addColorStop(.25, 'rgba(214,160,150,.13)'); l.addColorStop(1, 'rgba(90,110,190,0)'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    const r = E.rng(9);
    for (let i = 0; i < W * horizon / 2300; i++) {
      const x = r() * W, y = r() ** 1.35 * horizon, s = .35 + r() ** 5 * 1.4;
      g.globalAlpha = .25 + r() * .65; g.fillStyle = r() < .2 ? '#ffe6bd' : '#dfeaff'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  function pine(g, x, y, h, dark, frost) {
    const tiers = 4;
    for (let t = tiers - 1; t >= 0; t--) {
      const top = y - h + t * h * .2, w = h * (.13 + t * .062), b = top + h * .36;
      g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + w * .35, top + h * .2, x + w, b); g.quadraticCurveTo(x, b + h * .06, x - w, b); g.quadraticCurveTo(x - w * .35, top + h * .2, x, top); g.fillStyle = dark; g.fill();
      g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + w * .35, top + h * .2, x + w, b); g.quadraticCurveTo(x + w * .3, top + h * .25, x, top + h * .1); g.quadraticCurveTo(x - w * .3, top + h * .25, x - w, b); g.quadraticCurveTo(x - w * .35, top + h * .2, x, top); g.fillStyle = frost; g.fill();
    }
  }
  function cabin(g, x, y, s) {
    const glow = g.createRadialGradient(x, y - s * .3, 0, x, y - s * .3, s * 2.4); glow.addColorStop(0, 'rgba(255,190,96,.5)'); glow.addColorStop(1, 'rgba(255,190,96,0)'); g.fillStyle = glow; g.fillRect(x - s * 3, y - s * 3, s * 6, s * 4);
    g.fillStyle = '#5a3426'; g.fillRect(x + s * .32, y - s * 1.32, s * .2, s * .5); g.fillStyle = '#e8f0ff'; g.fillRect(x + s * .29, y - s * 1.37, s * .26, s * .09);
    g.fillStyle = '#3c2430'; g.fillRect(x - s * .72, y - s * .62, s * 1.44, s * .68);
    g.strokeStyle = 'rgba(255,200,150,.1)'; g.lineWidth = s * .03; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x - s * .72, y - s * .62 + i * s * .13); g.lineTo(x + s * .72, y - s * .62 + i * s * .13); g.stroke(); }
    g.beginPath(); g.moveTo(x - s * .92, y - s * .56); g.lineTo(x, y - s * 1.18); g.lineTo(x + s * .92, y - s * .56); g.lineTo(x + s * .84, y - s * .5); g.quadraticCurveTo(x, y - s * 1.0, x - s * .84, y - s * .5); g.closePath(); g.fillStyle = '#e6efff'; g.fill();
    g.fillStyle = '#ffd98a'; for (const d of [-.5, .24]) g.fillRect(x + d * s, y - s * .42, s * .27, s * .26);
    g.strokeStyle = '#3c2430'; g.lineWidth = s * .035; for (const d of [-.5, .24]) { g.beginPath(); g.moveTo(x + (d + .135) * s, y - s * .42); g.lineTo(x + (d + .135) * s, y - s * .16); g.moveTo(x + d * s, y - s * .29); g.lineTo(x + (d + .27) * s, y - s * .29); g.stroke(); }
    g.fillStyle = '#8d2f2f'; g.fillRect(x - s * .12, y - s * .4, s * .24, s * .46);
  }
  function land(g, W, H, horizon, tx, base, u) {
    const r = E.rng(21), tall = Math.min(H * .13, 120);
    const hill = (y, amp, ph, freq) => x => y - amp * (Math.sin(x / W * freq + ph) * .6 + Math.sin(x / W * freq * 2.3 + ph * 2) * .4);
    const fill = (f, c0, c1) => { g.beginPath(); g.moveTo(-2, H + 2); for (let x = -2; x <= W + 6; x += 6) g.lineTo(x, f(x)); g.lineTo(W + 6, H + 2); g.closePath(); const l = g.createLinearGradient(0, horizon - tall * .3, 0, H); l.addColorStop(0, c0); l.addColorStop(1, c1); g.fillStyle = l; g.fill(); };
    const far = hill(horizon - tall * .12, tall * .22, 1.1, 7), near = hill(horizon + tall * .12, tall * .13, 4.1, 5);
    for (let x = -10; x < W + 20; x += tall * .11) pine(g, x + r() * 8, far(x) + 5, tall * (.22 + r() * .2), '#24406f', '#5474a8');
    fill(far, '#6f90c4', '#5272ad');
    const cx = tx < W * .55 ? W * .12 : W * .4, cs = Math.max(17, tall * .27);
    for (let x = -10; x < W + 20; x += tall * .24) { if (Math.abs(x - cx) < cs * 1.5 || r() < .3) continue; pine(g, x + r() * 14, near(x) + 6, tall * (.42 + r() * .42), '#14305a', '#87a3d0'); }
    cabin(g, cx, near(cx) + 3, cs);
    fill(near, '#a9c3e8', '#7894c8');
    // the clearing the tree stands in, warm in the middle
    fill(x => base - u * 2.6 - u * 1.5 * Math.exp(-(((x - tx) / (u * 17)) ** 2)) + Math.sin(x / 90) * 2, '#e3ecfb', '#8ea9d8');
    const l = g.createRadialGradient(0, 0, 0, 0, 0, u * 26); l.addColorStop(0, 'rgba(255,214,150,.6)'); l.addColorStop(.5, 'rgba(255,206,160,.2)'); l.addColorStop(1, 'rgba(255,206,160,0)');
    g.save(); g.translate(tx, base); g.scale(1, .26); g.fillStyle = l; g.beginPath(); g.arc(0, 0, u * 26, 0, 7); g.fill(); g.restore();
    const s = g.createRadialGradient(0, 0, u * 2, 0, 0, u * 12); s.addColorStop(0, 'rgba(26,34,92,.62)'); s.addColorStop(.6, 'rgba(36,50,116,.22)'); s.addColorStop(1, 'rgba(36,50,116,0)');
    g.save(); g.translate(tx, base - u * 1.6); g.scale(1, .3); g.fillStyle = s; g.beginPath(); g.arc(0, 0, u * 12, 0, 7); g.fill(); g.restore();
    for (let i = 0; i < W / 7; i++) { g.globalAlpha = .3 + r() * .6; g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * W, base + r() * (H - base), .4 + r() * .7, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  function glowSprite(rgb, hard) {
    const c = canvas(96, 96), g = c.getContext('2d'), l = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    l.addColorStop(0, `rgba(${rgb},1)`); l.addColorStop(hard, `rgba(${rgb},.38)`); l.addColorStop(hard * 2.4, `rgba(${rgb},.1)`); l.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = l; g.fillRect(0, 0, 96, 96); return c;
  }
  return { hash, canvas, trace, place, tree, boughs, star, WRAPS, wrapFace, gift, sky, land, glowSprite };
})();
