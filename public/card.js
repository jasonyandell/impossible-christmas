// CC0 1.0, public domain. How it works: llms.txt
(() => {
  const E = Escher, S3 = E.S3, L = 5;
  const $ = id => document.getElementById(id), card = $('card'), cv = $('stage'), ctx = cv.getContext('2d');
  const query = new URLSearchParams(location.search);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEP = reduce ? .5 : .25;           // seconds per roll: one eighth note of the carol
  const FIRST = 3, PRESENTS = 17;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const out = x => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

  // ?to=Mom&from=Jason makes a single link out to someone
  const named = k => (query.get(k) || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (named('to')) { $('to').textContent = `For ${named('to')}`; $('to').hidden = false; }
  if (named('from')) $('sign').textContent = named('from');

  let seed = +query.get('seed') || FIRST, V = null, T = null, clock = 0, last = 0, acc = 0;
  let born = 0;                               // when this tree began to grow
  const cam = { x: 0, y: 0, z: 1, to: 1, who: null, since: 0 };
  const glows = ['255,206,120', '255,92,78', '120,190,255', '255,236,196', '126,236,150'].map(c => Paint.glowSprite(c, .16));
  const BULB = ['#ffd98a', '#ff6a5a', '#8cc8ff', '#fff1cf', '#8df0a4'];
  const halo = Paint.glowSprite('255,206,112', .12);
  const flake = (() => { const c = Paint.canvas(32, 32), g = c.getContext('2d'), l = g.createRadialGradient(16, 16, 0, 16, 16, 16); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(.45, 'rgba(255,255,255,.85)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 32, 32); return c; })();

  // ---------- the tree's world, independent of the screen ----------
  function grow(s) {
    let t, w, walk;
    for (let n = 0; ; n++, s = (Math.imul(s, 1103515245) + 12345) >>> 1) { // every face must be reachable by rolling
      t = E.genTree(s, L); w = E.worldFromGraph(L, t.nodes, t.edges); walk = E.buildWalk(w);
      if ((t.score === 1 && walk.compSize.length === 1) || n > 20) break;
    }
    const rand = E.rng(s ^ 0x9e3779b9);
    // baubles hang from undersides, in air cells nothing stands in front of
    const taken = new Set(), baubles = [];
    const spots = E.shuffle(walk.nodes.filter(n => n.sup.length === 2 && n.sup[1] === 5 && n.a + n.b < 74), rand);
    for (const n of spots) {
      if (baubles.length >= 11) break;
      const b = { s: n.sup[0], f: 5, lastD: 0, plan: null, bauble: baubles.length % 4, node: n.id };
      if (baubles.some(o => Math.hypot((w.a[o.s] - w.b[o.s] - w.a[b.s] + w.b[b.s]) * S3, (w.a[o.s] + w.b[o.s] - w.a[b.s] - w.b[b.s]) / 2) < 5.5)) continue;
      const hid = E.cellsInFront(w, E.boxPose(b, 0)).some(c => { const da = w.a[c] - n.a, db = w.b[c] - n.b; return Math.max(Math.abs(da), Math.abs(db), Math.abs(da - db)) < 2 && da + db > -.9; });
      if (hid) continue;
      taken.add(n.id);
      if (roomy(walk, taken)) baubles.push(b); else taken.delete(n.id);
    }
    E.hang(walk, taken);
    const boxes = E.spawnBoxes(w, walk, PRESENTS, rand);
    boxes.forEach((b, i) => { b.wrap = Paint.WRAPS[i % Paint.WRAPS.length]; b.drop = 1.2 + rand() * 1.6; b.skin = [0, 1, 2, 3, 4, 5, 6, 7]; });
    // one present goes first, along an open ledge, so you see how they move before the crowd arrives
    let run = 0; const lead = boxes[0], held = new Set(boxes.map(b => b.node));
    for (const n of walk.nodes) for (const e of n.edges) {
      if (e.f !== 4 || held.has(n.id) || w.a[e.s] + w.b[e.s] > 70) continue;
      let k = 0, s = e.s; while (k < 9 && s >= 0 && w.nb[s * 6 + 4] < 0 && !E.cellsInFront(w, E.boxPose({ s, f: 4, lastD: e.d }, 0)).some(c => { const da = w.a[c] - w.a[s] + 1, db = w.b[c] - w.b[s] + 1; return Math.max(Math.abs(da), Math.abs(db), Math.abs(da - db)) < 2; })) { k++; s = w.nb[s * 6 + e.d]; }
      if (k > run) { run = k; lead.node = n.id; lead.s = e.s; lead.f = 4; lead.lastD = e.d; }
    }
    lead.drop = 0;
    E.planTick(w, walk, boxes, rand);
    // order in which the beams appear: outward from the foot of the trunk
    let foot = 0; for (let c = 0; c < w.n; c++) if (w.a[c] + w.b[c] > w.a[foot] + w.b[foot]) foot = c;
    const order = [foot], seen = new Set(order), dist = [0];
    for (let i = 0; i < order.length; i++) for (let k = 0; k < 6; k++) { const m = w.nb[order[i] * 6 + k]; if (m >= 0 && !seen.has(m)) { seen.add(m); order.push(m); dist.push(dist[i] + 1); } }
    return { w, walk, nodes: t.nodes, boxes, baubles, rand, order, dist, far: dist.at(-1) };
  }
  function roomy(walk, taken) { // can a present still get nearly everywhere with these cells taken?
    const start = walk.nodes.find(n => !taken.has(n.id) && n.sup[1] === 4).id, seen = new Set([start]), st = [start];
    while (st.length) for (const e of walk.nodes[st.pop()].edges) if (!taken.has(e.to) && !seen.has(e.to)) { seen.add(e.to); st.push(e.to); }
    return seen.size > walk.nodes.length * .62;
  }

  // ---------- fitting it to the screen ----------
  function layout() {
    const W = card.clientWidth, H = card.clientHeight, wide = W >= H, dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    let u, tx, base;
    if (wide) { u = Math.min(H * .95 / 62, W * .5 / 38); tx = W * .7; base = H * .5 + 29.5 * u; }
    else {
      const head = $('greeting').getBoundingClientRect().height + 16;
      u = Math.min((W - 14) / 37.4, (H - head - 80) / 61); tx = W / 2;
      base = Math.min(H - 74, head + 61 * u + (H - 74 - head - 61 * u) * .7);
    }
    const apex = base - 51 * u, star = [tx, apex - 4.3 * u], far = 2.7;
    V = { W, H, wide, dpr, u, tx, base, apex, star, zoom: far };
    const bg = Paint.canvas(W * dpr, H * dpr), g = bg.getContext('2d'), horizon = base - u * (wide ? 9 : 12);
    g.scale(dpr, dpr);
    Paint.sky(g, W, H, horizon + 30, star); Paint.land(g, W, H, horizon, tx, base, u);
    V.bg = bg;
    const starK = Math.min(dpr * far, 1500 / (10.6 * u));
    V.starArt = Paint.star(5.3 * u, starK);
    V.vignette = Paint.canvas(256, 256);
    const v = V.vignette.getContext('2d'), l = v.createRadialGradient(128, 120, 70, 128, 128, 182); l.addColorStop(0, 'rgba(4,8,30,0)'); l.addColorStop(1, 'rgba(4,8,30,.62)'); v.fillStyle = l; v.fillRect(0, 0, 256, 256);
    const r = E.rng(5); V.snow = Array.from({ length: Math.round(clamp(W * H / 2600, 120, 340) * (reduce ? .5 : 1)) }, () => ({ x: r(), y: r(), z: r() ** 2, p: r() * 7, near: r() < .4 }));
    dress();
  }
  // paint the current tree at the current size
  function dress() {
    const { u, tx, apex, dpr, star } = V, P = Paint.place(T.w, u, tx, apex);
    const [x0, y0, x1, y1] = P.box, m = 1.5 * u, bw = x1 - x0 + 2 * m, bh = y1 - y0 + 2 * m;
    const K = Math.min(dpr * V.zoom, Math.sqrt(8.5e6 / (bw * bh)));
    const art = Paint.canvas(bw * K, bh * K), g = art.getContext('2d');
    g.scale(K, K); g.translate(m - x0, m - y0);
    const back = Paint.canvas(bw * dpr * 1.4, bh * dpr * 1.4), bg = back.getContext('2d'); bg.scale(dpr * 1.4, dpr * 1.4); bg.translate(m - x0, m - y0); Paint.boughs(bg, T, L, P);
    Paint.tree(g, P, c => T.w.a[c] + T.w.b[c] > 77, star);
    // fairy lights: small bulbs on faces you can see whole
    const bulbs = [], seen = new Map(), r = E.rng(31);
    for (const t of P.vis.tris) if (t.face && !t.wood) { const k = t.cell * 4 + t.face; seen.set(k, (seen.get(k) || 0) + 1); }
    for (const k of E.shuffle([...seen].filter(x => x[1] === 2).map(x => x[0]), r)) {
      const c = k >> 2, f = k & 3, x = P.PX(T.w.a[c] + (f === 1 ? .5 : 0), T.w.b[c] + (f === 2 ? .5 : 0)), y = P.PY(T.w.a[c] + (f === 1 ? .5 : 0), T.w.b[c] + (f === 2 ? .5 : 0)) + .16 * u;
      if (bulbs.some(b => Math.hypot(b.x - x, b.y - y) < 3.7 * u)) continue;
      const i = bulbs.length % 5; bulbs.push({ x, y, i, p: r() * 7, cell: c });
      g.fillStyle = '#0a2a2a'; g.fillRect(x - .1 * u, y - .34 * u, .2 * u, .2 * u);
      g.beginPath(); g.ellipse(x, y, .17 * u, .23 * u, 0, 0, 7); g.fillStyle = BULB[i]; g.fill();
      g.beginPath(); g.arc(x - .04 * u, y - .06 * u, .07 * u, 0, 7); g.fillStyle = '#fffdf2'; g.fill();
    }
    const thin = Paint.canvas(bw * dpr, bh * dpr), q = thin.getContext('2d'); q.imageSmoothingQuality = 'high';
    let src = art; // halve until close, so fine lines stay clean at rest
    while (src.width > thin.width * 2) { const h = Paint.canvas(src.width / 2, src.height / 2), hg = h.getContext('2d'); hg.imageSmoothingQuality = 'high'; hg.drawImage(src, 0, 0, h.width, h.height); src = h; }
    q.drawImage(src, 0, 0, thin.width, thin.height);
    T.art = { P, back, art, thin, x: x0 - m, y: y0 - m, w: bw, h: bh, bulbs, grown: null, count: 0 };
  }

  // ---------- drawing ----------
  // Which corner of the wrapped parcel sits at which corner of the cell. Carried from one
  // roll to the next, so the paper turns with the box and never resets.
  const CORNER = E.CORNERS;
  function turn(b) {
    const p = b.plan; if (!p || p.kind === 'wait') return;
    const f = p.e.f >> 1, d = p.e.d >> 1, sf = p.e.f & 1 ? -1 : 1, sd = p.e.d & 1 ? -1 : 1;
    for (let n = 0; n < p.cells; n++) b.skin = b.skin.map(k => {
      const v = CORNER[k].slice(), vf = v[f] * sf, vd = v[d] * sd; v[f] = -vd * sf; v[d] = vf * sd;
      return (v[0] > 0 ? 1 : 0) + (v[1] > 0 ? 2 : 0) + (v[2] > 0 ? 4 : 0);
    });
  }
  const roll = t => .45 * t + .55 * t * t * (3 - 2 * t); // each tumble gathers, tips and lands
  const spare = Paint.canvas(8, 8), sg = spare.getContext('2d');
  // the parcel's own faces, corners in order; the band on each side runs from end to end
  const FACE = [[1, 3, 7, 5], [0, 2, 6, 4], [2, 3, 7, 6], [0, 1, 5, 4], [4, 5, 7, 6], [0, 1, 3, 2]], KIND = ['side', 'side', 'side', 'side', 'bow', 'end'];
  const centre = (pose, P) => { const a = T.w.a[pose.s] + pose.cen[0] - pose.cen[2], b = T.w.b[pose.s] + pose.cen[1] - pose.cen[2]; return [P.PX(a, b), P.PY(a, b)]; };

  function drawTree(t, z) {
    const A = T.art, whole = t > GROW;
    // the boughs fill in just below the climbing beams
    if (whole) ctx.drawImage(A.back, A.x, A.y, A.w, A.h);
    else for (let i = 0, n = 48, h = A.h / n, front = V.base - (V.base - A.y + 9 * V.u) * ease(t / GROW) + 7 * V.u; i < n; i++) {
      ctx.globalAlpha = clamp((A.y + i * h - front) / (6 * V.u) + .5); if (ctx.globalAlpha > .01) ctx.drawImage(A.back, 0, i * A.back.height / n, A.back.width, A.back.height / n, A.x, A.y + i * h, A.w, h);
    }
    ctx.globalAlpha = 1;
    Fun.gifts();
    if (!whole) {
      if (!A.grown) { A.grown = Paint.canvas(A.thin.width, A.thin.height); A.count = 0; }
      const g = A.grown.getContext('2d'), reach = ease(t / GROW) * (T.far + 1), k = V.dpr;
      g.setTransform(k, 0, 0, k, -A.x * k, -A.y * k);
      for (; A.count < T.order.length && T.dist[A.count] <= reach; A.count++) {
        const polys = A.P.patch[T.order[A.count]]; if (!polys.length) continue;
        let a = 1e9, b = 1e9, c = -1e9, d = -1e9; g.save(); g.beginPath();
        for (const p of polys) { Paint.trace(g, p); for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } }
        g.clip(); a = Math.max(A.x, a - 1); b = Math.max(A.y, b - 1); c = Math.min(A.x + A.w, c + 1); d = Math.min(A.y + A.h, d + 1);
        g.drawImage(A.thin, (a - A.x) * k, (b - A.y) * k, (c - a) * k, (d - b) * k, a, b, c - a, d - b); g.restore();
      }
      ctx.drawImage(A.grown, A.x, A.y, A.w, A.h);
      // a spark at each growing tip
      ctx.globalCompositeOperation = 'lighter';
      for (let i = A.count - 1; i >= 0 && T.dist[i] > reach - 1.2; i--) { const c = T.order[i], r = V.u * 3.2; ctx.drawImage(glows[0], A.P.PX(T.w.a[c], T.w.b[c]) - r, A.P.PY(T.w.a[c], T.w.b[c]) - r, 2 * r, 2 * r); }
      ctx.globalCompositeOperation = 'source-over';
    } else { A.grown = null; ctx.drawImage(z > 1.04 ? A.art : A.thin, A.x, A.y, A.w, A.h); }
  }

  function drawBulbs(t) {
    const { u } = V, A = T.art;
    ctx.globalCompositeOperation = 'lighter';
    for (const b of A.bulbs) {
      const lit = clamp((t - GROW + .3 - (V.base - b.y) / (V.base - V.apex) * 1.1) * 3); if (!lit) continue;
      const tw = reduce ? .75 : .62 + .38 * Math.sin(clock * 1.7 + b.p) * Math.sin(clock * .9 + b.p * 3), r = u * (1.9 + .7 * tw);
      ctx.globalAlpha = lit * (.45 + .5 * tw); ctx.drawImage(glows[b.i], b.x - r, b.y - r, 2 * r, 2 * r);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function shadow(b, pose, P, pop) {
    const p = b.plan, f = p.e.f; if (f & 1) return; // that face is turned away
    const s = p.e.s, next = p.kind === 'wait' ? s : T.w.nb[s * 6 + p.e.d], ax = f >> 1, face = [1, 2, 0][ax];
    const lift = Math.max(0, pose.mn[ax] - 1), al = pop * clamp(1 - lift / 1.9); if (al < .02) return;
    const [i, j] = [0, 1, 2].filter(k => k !== ax), beyond = p.cells === 2 ? T.w.nb[next * 6 + p.e.d] : next;
    // only the face it rolls on receives it, never the faces round the edge
    ctx.save(); ctx.beginPath(); for (const c of new Set([s, next, beyond])) if (c >= 0) for (const t of P.vis.patch[c].tris) if (t.face === face) Paint.trace(ctx, t.poly); ctx.clip();
    const quad = (i0, i1, j0, j1) => {
      ctx.beginPath(); [[i0, j0], [i1, j0], [i1, j1], [i0, j1]].forEach(([m, n], k) => { const v = []; v[ax] = 1; v[i] = m; v[j] = n; const a = T.w.a[s] + v[0] - v[2], c = T.w.b[s] + v[1] - v[2]; k ? ctx.lineTo(P.PX(a, c), P.PY(a, c)) : ctx.moveTo(P.PX(a, c), P.PY(a, c)); }); ctx.closePath(); ctx.fill();
    };
    ctx.fillStyle = `rgba(10,16,54,${al * .1})`;
    for (const h of [-.02, .05, .12, .19, .26]) quad(pose.mn[i] - h, pose.mx[i] + h, pose.mn[j] - h, pose.mx[j] + h);
    if (p.kind === 'roll') { // darkest along the edge it is tipping over
      const d = p.e.d >> 1, h = .5 + (p.e.d & 1 ? -.5 : .5); ctx.fillStyle = `rgba(8,12,44,${al * .3})`;
      for (const r of [.05, .12]) d === i ? quad(h - r, h + r, -.05, 1.05) : quad(-.05, 1.05, h - r, h + r);
    }
    ctx.restore();
  }

  const BALL = [['#ff8d80', '#d3222f', '#6d0c1f'], ['#fff3bd', '#edae35', '#8a4d12'], ['#b9dcff', '#3f7fd0', '#173470'], ['#ffffff', '#c6d3ea', '#66779f']];
  function paintActor(g, b, pose, P, pop, fine) {
    const { u } = V, a0 = T.w.a[pose.s], b0 = T.w.b[pose.s];
    if (b.car !== undefined) return Fun.paintCar(g, b);
    if (b.bauble !== undefined) {
      const [x, y0] = centre(pose, P), r = u * .66, y = y0 + .5 * u, c = BALL[b.bauble];
      g.fillStyle = '#d9a640'; g.fillRect(x - .16 * u, y - r - .2 * u, .32 * u, .26 * u);
      const l = g.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r); l.addColorStop(0, c[0]); l.addColorStop(.45, c[1]); l.addColorStop(1, c[2]);
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = l; g.fill(); g.strokeStyle = 'rgba(10,8,30,.6)'; g.lineWidth = u * .05; g.stroke();
      g.beginPath(); g.ellipse(x - r * .36, y - r * .44, r * .24, r * .14, -.6, 0, 7); g.fillStyle = 'rgba(255,255,255,.88)'; g.fill();
      g.beginPath(); g.arc(x, y, r * .8, .5, 1.5); g.strokeStyle = 'rgba(255,220,170,.35)'; g.lineWidth = r * .1; g.stroke();
      return;
    }
    const pts = pose.verts.map(v => { const q = v.map((x, k) => pose.cen[k] + (x - pose.cen[k]) * pop); return [P.PX(a0 + q[0] - q[2], b0 + q[1] - q[2]), P.PY(a0 + q[0] - q[2], b0 + q[1] - q[2])]; });
    for (let i = 0; i < 6; i++) {
      const at = FACE[i].map(k => b.skin[k]), n = [0, 1, 2].map(k => at.reduce((s, c) => s + pose.verts[c][k], 0) / 2 - 2 * pose.cen[k]); // outward, unit length
      if (n[0] + n[1] + n[2] < 1e-4) continue;
      let light = 0; for (let k = 0; k < 3; k++) light += n[k] * n[k] * (n[k] > 0 ? [.82, .62, 1.1][k] : .5);
      Paint.wrapFace(g, at.map(k => pts[k]), b.wrap, light, u, fine, KIND[i]);
    }
  }
  function drawActors(t, z, cx, cy) {
    const { u, dpr } = V, P = T.art.P, step = roll(clamp(acc, 0, 1));
    const all = T.boxes.filter(b => !b.away).concat(T.baubles, Fun.riders()), poses = all.map(b => b.pose || E.boxPose(b, b.plan ? step : 0));
    const scale = dpr * z, R = 1.75 * u, px = Math.ceil(2 * R * scale);
    if (spare.width < px) spare.width = spare.height = px;
    for (const i of E.orderBoxes(T.w, all, poses)) {
      const b = all[i], pose = poses[i], since = t - GROW - .9 - (b.bauble === undefined ? b.drop : -.6 + b.bauble * .15);
      if (since <= 0) continue;
      const pop = out(since / .5), [x, y] = centre(pose, P);
      b.x = x; b.y = y;
      const sx = (x - cx) * z + V.W / 2, sy = (y - cy) * z + V.H / 2, pad = 3 * u * z;
      if (sx < -pad || sy < -pad || sx > V.W + pad || sy > V.H + pad) continue;
      if (b.plan) shadow(b, pose, P, clamp(pop));
      // Painted on its own sheet, then whatever stands in front is cut away.
      sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(0, 0, px, px); sg.setTransform(scale, 0, 0, scale, (R - x) * scale, (R - y) * scale);
      if (b === cam.who && !b.car && b.car !== 0) { sg.globalAlpha = .55; sg.drawImage(halo, x - R, y - R, 2 * R, 2 * R); sg.globalAlpha = 1; } // on the same sheet, so beams hide the glow too
      paintActor(sg, b, pose, P, pop, u * scale > 16);
      const put = () => ctx.drawImage(spare, 0, 0, px, px, x - R, y - R, px / scale, px / scale);
      const front = E.cellsInFront(T.w, pose);
      if (front.length) {
        sg.globalCompositeOperation = 'destination-out'; sg.fillStyle = '#000'; sg.beginPath(); for (const c of front) for (const p of P.patch[c]) Paint.trace(sg, p); sg.fill(); // opaque, or the cut only fades
        sg.globalCompositeOperation = 'source-over';
      }
      if (window.__cut) window.__cut(b, pose, front, sg, px, R, scale, x, y);
      put();
    }
  }

  function drawStar(t, behind) {
    const on = clamp((t - GROW + .2) / .7), [x, y] = V.star, { u } = V; if (!on) return;
    const pulse = reduce ? 1 : 1 + .06 * Math.sin(clock * 1.3), flash = Math.max(0, 1 - Math.abs(t - GROW - .45) * 1.6);
    if (behind) {
      ctx.globalCompositeOperation = 'lighter';
      const r = u * (17 + 16 * flash) * on * pulse; ctx.globalAlpha = .5 + .4 * flash; ctx.drawImage(halo, x - r, y - r, 2 * r, 2 * r);
      ctx.save(); ctx.translate(x, y); ctx.rotate(reduce ? 0 : clock * .035);
      for (let i = 0; i < 12; i++) { // slow rays
        ctx.rotate(Math.PI / 6); const len = u * (i % 2 ? 10 : 15) * on * (1 + .12 * Math.sin(clock * .8 + i * 2)) * (1 + flash), l = ctx.createLinearGradient(0, 0, 0, -len);
        l.addColorStop(0, 'rgba(255,220,140,.3)'); l.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = l; ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(-u * .3, 0); ctx.lineTo(-u * .62, -len); ctx.lineTo(u * .62, -len); ctx.lineTo(u * .3, 0); ctx.fill();
      }
      ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; return;
    }
    const s = 5.3 * u * out(on); ctx.save(); ctx.translate(x, y); ctx.rotate((1 - ease(on)) * 1.4); ctx.drawImage(V.starArt, -s, -s, 2 * s, 2 * s); ctx.restore();
    if (flash) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = flash * .8; const r = 12 * u; ctx.drawImage(halo, x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  }

  let gust = 0;
  function drawSnow(near) { // in screen space
    const { W, H } = V, deep = 1 + (cam.z - 1) * .5;
    for (const s of V.snow) {
      if (s.near !== near) continue;
      const v = (near ? .05 : .03) + s.z * .05, r = (near ? 1 + s.z * 2.6 : .7 + s.z * 1.1) * deep;
      const x = ((s.x + (clock * .008 + Math.sin(clock * .5 + s.p) * .012) + s.g * 0 + 9) % 1) * (W + 40) - 20, y = ((s.y + clock * v * (reduce ? .3 : 1) + gust * (s.z - .35) * .35 + 9) % 1) * (H + 40) - 20;
      ctx.globalAlpha = near ? .5 + s.z * .3 : .55; ctx.drawImage(flake, x - r, y - r, 2 * r, 2 * r);
    }
    ctx.globalAlpha = 1;
  }

  const GROW = reduce ? 0 : 3.4;
  let inner = false, snap = null;
  function render() {
    const { W, H, dpr } = V, d = Fun.dive(), a = Fun.tumble();
    if (d) { // draw the card as it is, keep it, then draw it again inside the box
      inner = true; scene(1, W / 2, H / 2); inner = false;
      if (!snap || snap.width !== cv.width || snap.height !== cv.height) snap = Paint.canvas(cv.width, cv.height);
      snap.getContext('2d').drawImage(cv, 0, 0);
      scene(d.z, d.x, d.y);
      const w = d.w0 * d.z, h = d.h0 * d.z, x = (d.m[0] - d.x) * d.z + W / 2, y = (d.m[1] - d.y) * d.z + H / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = d.fade; ctx.drawImage(snap, x - w / 2, y - h / 2, w, h); ctx.globalAlpha = 1; return;
    }
    scene(cam.z, cam.x, cam.y, a);
  }
  function scene(z, cx, cy, a = 0) {
    const { W, H, dpr } = V, t = clock - born;
    // turning over, the view grows just enough that no corner of the night runs out
    const k = a ? Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) * Math.max(W / H, H / W) : 1, c = Math.cos(a) * k * dpr, s = Math.sin(a) * k * dpr;
    const page = () => ctx.setTransform(c, s, -s, c, W / 2 * dpr - c * W / 2 + s * H / 2, H / 2 * dpr - s * W / 2 - c * H / 2);
    page(); ctx.drawImage(V.bg, W / 2 - cx * z, H / 2 - cy * z, W * z, H * z);
    if (z > 1.02) { ctx.fillStyle = `rgba(9,18,52,${clamp((z - 1) * .12, 0, .2)})`; ctx.fillRect(0, 0, W, H); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawSnow(false);
    ctx.drawImage(V.vignette, 0, 0, W, H);
    page(); ctx.translate(W / 2 - cx * z, H / 2 - cy * z); ctx.scale(z, z);
    drawStar(t, true); drawTree(t, z); if (z < 9) { drawBulbs(t); if (z < 5) drawActors(t, z, cx, cy); } drawStar(t, false); Fun.front();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawSnow(true); ctx.globalAlpha = clamp((z - 1) / 1.7) * .6; ctx.drawImage(V.vignette, 0, 0, W, H); ctx.globalAlpha = 1;
  }

  // ---------- time ----------
  function advance(dt) {
    clock += dt; gust *= Math.exp(-dt * 1.1);
    const beat = Music.beat;
    acc += dt / STEP;
    if (beat !== null) { let err = beat % 1 - acc % 1; if (err > .5) err--; if (err < -.5) err++; acc = Math.max(0, acc + err * .15); } // ease onto the music
    if (clock - born < GROW + 1.25) acc = 0; // nobody sets off until the first present has landed
    while (acc >= 1) { acc -= 1; const on = T.boxes.filter(b => !b.away); on.forEach(turn); E.finishTick(T.w, on); E.planTick(T.w, T.walk, on, T.rand); }
    Fun.update(dt);
    const b = cam.who, k = 1 - Math.exp(-dt * (b ? 2.6 : 3.4));
    cam.z += (cam.to - cam.z) * k; if (!b && Math.abs(cam.z - 1) < .003) cam.z = 1;
    const gx = b ? b.x : V.W / 2, gy = b ? b.y : V.H / 2;
    cam.x += (gx - cam.x) * k; cam.y += (gy - cam.y) * k;
    if (cam.z === 1 && !b) { cam.x = V.W / 2; cam.y = V.H / 2; }
    const hx = V.W / 2 / cam.z, hy = V.H / 2 / cam.z; cam.x = clamp(cam.x, hx, V.W - hx); cam.y = clamp(cam.y, hy, V.H - hy);
    captions();
  }
  const LINES = ['Every corner here is perfectly ordinary.', 'But follow a triangle of beams all the way round\u2026', '\u2026and you end up in front of where you began.', 'This tree could never be built.', 'Merry Christmas anyway.'];
  let shown = '', said = null;
  const say = (text, secs) => { said = { text, until: clock + secs }; };
  function captions() {
    const age = cam.who && !Fun.busy ? clock - cam.since - 1.2 : -1, n = Math.floor(age / 5.4);
    const text = said && clock < said.until ? said.text : age > 0 && age % 5.4 < 4.6 && n < LINES.length ? LINES[n] : '';
    if (text === shown) return; shown = text;
    if (text) $('caption').textContent = text;
    $('caption').classList.toggle('on', !!text);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!V || window.__hold) { last = now; return; }
    advance(Math.min(.1, last ? (now - last) / 1000 : 0)); last = now; render();
  }

  // ---------- hands ----------
  const close = on => card.classList.toggle('close', on);
  function follow(b) { said = null; cam.who = b; cam.to = V.zoom; cam.since = clock; close(true); }
  function stepBack() { cam.who = null; cam.to = 1; if (!Fun.busy) close(false); }
  const Fun = Surprises({ ctx, cam, clamp, ease, out, reduce, say, close, tally(s) { $('line').textContent = s; }, get T() { return T; }, get V() { return V; }, get clock() { return clock; }, get age() { return clock - born - GROW - .9; }, get inner() { return inner; } });
  const ready = () => clock - born >= GROW + 2.4;
  cv.addEventListener('click', e => {
    if (!ready()) { if (clock - born > .4) born = clock - GROW - 2.6; return; } // a tap hurries the opening along
    if (Fun.busy) { if (Fun.busy === 'train') stepBack(); return; }
    const x = (e.clientX - V.W / 2) / cam.z + cam.x, y = (e.clientY - V.H / 2) / cam.z + cam.y;
    let best = null, bd = 1e9; for (const b of T.boxes) { if (b.away) continue; const d = Math.hypot(b.x - x, b.y - y) * cam.z; if (d < bd) { bd = d; best = b; } }
    if (cam.who) { if (best !== cam.who && bd < 34) follow(best); else stepBack(); return; }
    const big = Fun.hit(x, y); if (big >= 0 && bd > 9) return Fun.open(big);
    if (Math.hypot(x - V.star[0], y - V.star[1]) < 5 * V.u) return Fun.wish();
    const A = T.art, inside = x > A.x && x < A.x + A.w && y > A.y && y < A.y + A.h;
    if (bd < 34 || (inside && bd < 90)) follow(best); else gust += 1.2; // the sky answers with a flurry
  });
  addEventListener('keydown', e => {
    if (e.target.closest?.('button')) return;
    if (e.key === 'Escape') stepBack();
    if (/^[1-5]$/.test(e.key) && ready() && !Fun.busy) { stepBack(); Fun.open(e.key - 1); }
    if (Fun.busy) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { follow(T.boxes[(T.boxes.indexOf(cam.who) + 1) % T.boxes.length]); e.preventDefault(); }
  });
  $('music').addEventListener('click', () => { Music.on ? Music.stop() : Music.start(STEP); $('music').setAttribute('aria-pressed', Music.on); $('music').setAttribute('aria-label', Music.on ? 'Stop the music box' : 'Play the music box'); });
  $('again').addEventListener('click', () => { if (Fun.busy) return; stepBack(); seed = Math.random() * 1e9 | 0; T = grow(seed); dress(); born = clock; });
  document.addEventListener('visibilitychange', () => Music.hush(document.hidden));

  T = grow(seed);
  let timer = 0, size = '';
  const resize = () => { const s = card.clientWidth + 'x' + card.clientHeight; if (s === size || card.clientWidth < 50) return; size = s; const c = cam.who; layout(); cam.x = V.W / 2; cam.y = V.H / 2; if (c) cam.to = V.zoom; };
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(resize, V ? 160 : 0); }).observe(card);
  document.fonts?.ready.then(() => { if (V && !V.wide && clock < 1) { size = ''; resize(); } });
  requestAnimationFrame(frame);
  window.__card = { get T() { return T; }, get V() { return V; }, cam, Fun, follow, stepBack, turn, roll, run(s, dt = 1 / 30) { for (let i = 0; i < s / dt; i++) advance(dt); render(); }, render, get clock() { return clock; } };
})();
