// CC0 1.0, public domain. How it works: llms.txt
// The five big presents under the tree. Each opens on something that cannot be.
function Surprises(card) {
  const E = Escher, S3 = E.S3, { ctx, cam, clamp, ease, out, reduce } = card;
  const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mix = (a, b, k) => a + (b - a) * k;
  const KINDS = ['inside', 'train', 'word', 'over', 'bigger'];
  // where they stand: across and down from the foot of the tree, size, height, wrapping
  const SPOTS = [[-12.2, -1.5, 3.1, .95, 3], [12.6, -1.7, 3, 1.2, 1], [-8.2, .9, 2.7, .75, 1], [8.4, 1, 3, .8, 0], [-15.4, .7, 2.1, .95, 2]];
  const SAY = {
    inside: ['Going in\u2026', 'You went inside, and here you are.', 'Two cards deep. Or none. Hard to say.', 'The way out is also the way in.'],
    train: ['All aboard for everywhere!', 'And it all fits back in the box.'],
    over: ['Everything just turned over.', 'Nobody on the tree noticed.'],
    bigger: ['There\u2019s a bigger one inside\u2026', '\u2026and somehow it all goes back.'],
  };
  let show = null, depth = 0, bits = [], nudge = { i: 0, at: 9 }, shot = null;
  const found = new Set();
  const spot = i => { const { u, tx, base } = card.V, [dx, dy, s, h, w] = SPOTS[i]; return { x: tx + dx * u, y: base + dy * u, s: s * u, h, wrap: Paint.WRAPS[w] }; };
  const mouth = g => [g.x, g.y - g.s / 2 - g.h * g.s];

  // ---------- opening and closing ----------
  function open(i) {
    if (show) return;
    const kind = KINDS[i];
    if (kind === 'word') { wink(i); setTimeout(() => Word.open(() => done('word')), reduce ? 0 : 650); return; }
    show = { kind, i, t: 0 };
    if (kind === 'train' && !(show.train = layTrack(i))) { burst(mouth(spot(i)), 60, 1); return done('train'); } // no way round this tree
    if (kind === 'train') { cam.who = show.train.engine; cam.to = card.V.W < 700 ? 2.5 : 2; card.close(true); }
    if (kind === 'inside') { show.len = reduce ? .8 : 4.4; card.close(true); }
    if (kind === 'over') { show.turn = reduce ? .01 : 2; show.len = 2 * show.turn + 5.5; card.close(true); }
    if (kind === 'bigger') show.len = 9.6;
    card.say(SAY[kind][0], kind === 'inside' ? 2.4 : 3.6);
  }
  const wink = i => { nudge = { i, at: card.clock, big: true }; };
  function done(kind) {
    found.add(kind); show = null;
    const n = found.size; card.tally(n === KINDS.length ? 'All five opened. The tree still can\u2019t exist.' : `${n} of ${KINDS.length} surprises found.`);
    if (n === KINDS.length) burst(card.V.star, 90, 1.4);
  }
  function update(dt) {
    if (card.clock > nudge.at + 5.5) { const left = KINDS.map((_, i) => i).filter(i => !found.has(KINDS[i])); nudge = { i: left.length ? left[Math.random() * left.length | 0] : -1, at: card.clock }; }
    for (const b of bits) { b.t += dt; b.vy += 26 * dt; b.x += b.vx * dt * card.V.u; b.y += b.vy * dt * card.V.u; b.r += b.w * dt; }
    bits = bits.filter(b => b.t < b.life);
    if (shot && (shot.t += dt) > 1.4) shot = null;
    if (!show) return;
    show.t += dt;
    if (show.kind === 'train') return runTrain();
    if (show.kind === 'over' && !show.said && show.t > show.turn + .9) { show.said = true; card.say(SAY.over[1], 4); }
    if (show.kind === 'bigger') { if (!show.said && show.t > 4.7) { show.said = true; const b = nest(4); burst([b.x, b.y - b.s * 1.5], 70, 1.2); card.say(SAY.bigger[1], 4); } }
    if (show.t >= show.len) {
      const kind = show.kind; done(kind); card.close(false);
      if (kind === 'inside') { depth++; card.say(SAY.inside[1 + (depth - 1) % 3], 4.4); }
    }
  }
  function burst([x, y], n, force) {
    for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = (9 + Math.random() * 15) * force; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 7, w: (Math.random() - .5) * 14, t: 0, life: 1.8 + Math.random(), c: ['#ffd76a', '#e0353f', '#f7efdc', '#3f7fd0', '#2f9a72'][k % 5], s: .28 + Math.random() * .4 }); }
  }

  // ---------- the presents themselves ----------
  const isOpen = i => {
    if (!show || show.i !== i || card.inner) return 0;
    const t = show.t, end = show.kind === 'train' ? show.train.time : show.len;
    if (show.kind === 'inside') return ease(t / .9);
    return Math.min(ease(t / .6), ease((end - t) / .6));
  };
  function gifts(only, part) {
    for (const i of only === undefined ? [0, 1, 2, 3, 4] : [only]) {
      const g = spot(i), o = isOpen(i), k = card.clock - nudge.at;
      const wob = nudge.i === i && k < 1.1 && !reduce ? Math.sin(k * 21) * (1 - k / 1.1) : 0;
      Paint.gift(ctx, g.x, g.y, g.s, g.h, g.wrap, { open: nudge.big && nudge.i === i ? Math.max(o, Math.sin(clamp(k / 1.1) * Math.PI) * .55) : o, tilt: wob * .06, hop: Math.abs(wob) * .1, part });
    }
  }
  function hit(x, y) {
    let best = -1, bd = 1e9;
    for (let i = 0; i < 5; i++) { const g = spot(i), cy = g.y - g.s * (.5 + g.h / 2), dx = Math.abs(x - g.x) / (g.s * .87 + 5), dy = Math.abs(y - cy) / (g.s * (.62 + g.h / 2) + 5), d = Math.max(dx, dy); if (d < 1 && d < bd) { bd = d; best = i; } }
    return best;
  }

  // ---------- 1. going inside ----------
  // The view that ends exactly where it began: the little picture in the box is this
  // very card, live, and by the time it fills the screen it simply is the card.
  function dive() {
    if (!show || show.kind !== 'inside') return null;
    const { W, H } = card.V, g = spot(show.i), m = mouth(g), h0 = .9 * g.s / (W / H / 1.732 + 1), z1 = H / h0;
    const p = clamp((show.t - (reduce ? 0 : .7)) / (show.len - (reduce ? 0 : .7))), q = p * p * (3 - 2 * p), z = Math.pow(z1, q), k = (1 / z - 1 / z1) / (1 - 1 / z1);
    return { z, x: m[0] + (W / 2 - m[0]) * k, y: m[1] + (H / 2 - m[1]) * k, m, w0: h0 * W / H, h0, fade: ease((show.t - .35) / .7) };
  }

  // ---------- 2. the train ----------
  // A tour of the tree along the same faces the presents use, never reversing.
  // Which (place, heading) pairs never lead to a dead end? Strike out the stuck ones until none are left.
  function throughLines(walk) {
    const live = new Uint8Array(walk.nodes.length * 7).fill(1);
    for (let changed = true; changed;) { changed = false; for (const n of walk.nodes) for (let d = -1; d < 6; d++) { const k = n.id * 7 + d + 1; if (live[k] && !n.edges.some(e => (d < 0 || e.d !== (d ^ 1)) && live[e.to * 7 + e.d + 1])) { live[k] = 0; changed = true; } } }
    return live;
  }
  function route(walk, live, from, goals) {
    const path = []; let node = from, last = -1;
    for (const [g, goal] of goals.entries()) {
      const homeward = g === goals.length - 1; // the last leg may end up a dead end: the box is there
      const N = walk.nodes.length * 7, dist = new Int32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), via = new Array(N), key = (n, d) => n * 7 + d + 1;
      const buckets = [[key(node, last)]]; dist[key(node, last)] = 0; let end = -1;
      for (let c = 0; c < buckets.length && end < 0; c++) for (const k of buckets[c] || []) {
        if (dist[k] !== c) continue;
        const n = k / 7 | 0, d = k % 7 - 1;
        if (n === goal && c) { end = k; break; }
        for (const e of walk.nodes[n].edges) {
          if (d >= 0 && e.d === (d ^ 1)) continue;
          const nc = c + (e.f & 1 ? 9 : e.f === 4 ? 4 : 5), nk = key(e.to, e.d);
          if ((live[nk] || homeward) && nc < dist[nk]) { dist[nk] = nc; prev[nk] = k; via[nk] = e; (buckets[nc] ||= []).push(nk); }
        }
      }
      if (end < 0) continue;
      const leg = []; for (let k = end; prev[k] >= 0; k = prev[k]) leg.push(via[k]);
      path.push(...leg.reverse()); node = goal; last = path.at(-1).d;
    }
    return path;
  }
  function layTrack(i) {
    const { T, V } = card, { w, walk } = T, big = Math.max(...walk.compSize);
    const pick = (score, f) => { let b = null, bs = -1e9; for (const n of walk.nodes) { if (walk.compSize[walk.comp[n.id]] < big || !n.edges.some(e => e.f === f)) continue; const s = score(n.a - n.b, n.a + n.b); if (s > bs) { bs = s; b = n.id; } } return b; };
    const gx = spot(i).x, foot = pick((x, y) => y * 2 + x, 0);
    // it hops onto the lowest branch right above its box
    const reach = n => { const X = T.art.P.PX(n.a, n.b) - gx, Y = T.art.P.PY(n.a, n.b) - mouth(spot(i))[1]; return Y > -3 * V.u ? -1e6 : Y - Math.abs(X) * 1.6; };
    const live = throughLines(walk), goals = [foot, pick((x, y) => x - y * .02, 4), pick((x, y) => -y - Math.abs(x) * .3, 4), pick((x, y) => -x - Math.abs(y - 45) * 2, 4), pick((x, y) => -x + y * .02, 4)];
    const starts = walk.nodes.filter(n => walk.compSize[walk.comp[n.id]] >= big && n.edges.some(e => e.f === 0) && live[n.id * 7]).map(n => [reach(n), n.id]).sort((p, q) => q[0] - p[0]);
    // of the ways round from the nearest landing places, take the one that is a good length to watch
    let path = [], best = 1e9; const began = performance.now();
    for (const [rank, [, s]] of starts.entries()) {
      if (rank >= 10 && (path.length >= 100 || (path.length && rank >= 30))) break;
      for (let set = 1; set < 56; set++) { // the sights, in every combination, then some detours
        if (path.length > 60 && performance.now() - began > 80) break; // a slow phone should not wait
        const p = route(walk, live, s, [...(set < 32 ? goals.filter((_, k) => set >> k & 1) : Array.from({ length: 2 + set % 4 }, () => starts[Math.random() * starts.length | 0][1])), s]); if (!p.length || p.at(-1).to !== s) continue;
        const cost = Math.abs(p.length - 150) + rank * 4; if (cost < best) { best = cost; path = p; }
      }
    }
    if (!path.length) return null;
    const e = path[0], F = DIR[e.f], arcEnd = [T.art.P.PX(w.a[e.s] + F[0] - F[2], w.b[e.s] + F[1] - F[2]), T.art.P.PY(w.a[e.s] + F[0] - F[2], w.b[e.s] + F[1] - F[2])];
    const from = mouth(spot(i)), arc = Math.hypot(arcEnd[0] - from[0], arcEnd[1] - from[1]) / V.u * 1.5 + 4;
    const cars = Array.from({ length: 5 }, (_, n) => ({ car: n, drop: -99 })), total = arc * 2 + path.length + 5 * GAP, speed = Math.max(8, total / 21);
    return { i, path, arc, from, arcEnd, cars, engine: cars[0], total, speed, time: total / speed + .7, puffs: [], load: [], next: 0 };
  }
  const GAP = 1.16;
  function carAt(R, D) { // where on the line is a car that has gone D cells?
    const { path, arc } = R, L = path.length;
    if (D < 0 || D > arc * 2 + L) return null;
    if (D < arc || D > arc + L) {
      const home = D >= arc, q = home ? 1 - (D - arc - L) / arc : D / arc, P = R.arcEnd, M = R.from, u = card.V.u, top = Math.min(M[1], P[1]) - 4 * u;
      const bx = t => (1 - t) ** 3 * M[0] + 3 * (1 - t) ** 2 * t * M[0] + 3 * (1 - t) * t * t * mix(M[0], P[0], .75) + t ** 3 * P[0], by = t => (1 - t) ** 3 * M[1] + 3 * (1 - t) ** 2 * t * top + 3 * (1 - t) * t * t * top + t ** 3 * P[1];
      const e = home ? path[L - 1] : path[0], k = ease((q - .55) / .45), f0 = home ? [1, -.6, .1] : [-.7, .7, .25];
      return { arc: true, q, x: bx(q), y: by(q), fwd: unit(add(unit(f0).map(v => v * (1 - k)), DIR[e.d], k)), up: unit(add([0, 0, 1 - k], DIR[e.f], k)) };
    }
    const at = Math.min(L - 1, Math.floor(D - arc)), t = D - arc - at, e = path[at], p = path[at - 1], n = path[at + 1];
    let fwd = DIR[e.d], up = DIR[e.f];
    const o = t > .6 && n ? [n, (t - .6) / .8] : t < .4 && p ? [p, (.4 - t) / .8] : null;
    if (o) { fwd = unit(add(fwd.map(v => v * (1 - o[1])), DIR[o[0].d], o[1])); up = unit(add(up.map(v => v * (1 - o[1])), DIR[o[0].f], o[1])); }
    return { s: e.s, cen: [0, 1, 2].map(k => .5 + DIR[e.f][k] + DIR[e.d][k] * t), fwd, up };
  }
  function runTrain() {
    const R = show.train, { T, V } = card, D = Math.max(0, show.t - .7) * R.speed;
    R.cars.forEach((c, n) => {
      const a = c.at = carAt(R, D - n * GAP); if (!a) return;
      a.side = unit(cross(a.up, a.fwd)); a.up = cross(a.fwd, a.side);
      if (a.arc) { c.x = a.x; c.y = a.y; return; }
      const A = T.w.a[a.s] + a.cen[0] - a.cen[2], B = T.w.b[a.s] + a.cen[1] - a.cen[2]; c.x = T.art.P.PX(A, B); c.y = T.art.P.PY(A, B);
      const verts = E.CORNERS.map(v => add(add(add(a.cen, a.fwd, v[0] * 1), a.side, v[1] * .8), a.up, v[2]));
      const mn = [0, 1, 2].map(k => Math.min(...verts.map(v => v[k])) + .001), mx = [0, 1, 2].map(k => Math.max(...verts.map(v => v[k])) - .001), neg = v => v.map(x => -x);
      c.pose = { s: a.s, verts, normals: [a.fwd, neg(a.fwd), a.side, neg(a.side), a.up, neg(a.up)], mn, mx, cen: a.cen };
      // anything on the line gets a lift
      if (n) return; const ch = E.chart(T.w, a.s);
      for (const b of T.boxes) { const ix = ch.idx.get(b.s); if (b.away || ix === undefined) continue; const F = DIR[b.f]; if (Math.hypot(ch.ox[ix] + F[0] + .5 - a.cen[0], ch.oy[ix] + F[1] + .5 - a.cen[1], ch.oz[ix] + F[2] + .5 - a.cen[2]) < 1.3) { b.away = true; R.load.push(b.wrap); burst([b.x, b.y], 7, .45); } }
    });
    if (!R.engine.at && D > R.arc) { // the engine is home; watch the rest arrive
      R.engine.x = R.from[0]; R.engine.y = R.from[1]; if (cam.who === R.engine) { cam.who = null; cam.to = 1; }
    }
    const a = R.engine.at;
    if (a && show.t > R.next) { R.next = show.t + .1; const s = stack(a); R.puffs.push({ x: R.engine.x + s[0] * V.u, y: R.engine.y + s[1] * V.u, t: 0, v: Math.random() - .5, hid: !a.arc && a.up[0] + a.up[1] + a.up[2] < 0 }); }
    for (const p of R.puffs) p.t += 1 / 60; R.puffs = R.puffs.filter(p => p.t < 1.3);
    if (show.t > R.time) {
      const busy = new Set(T.boxes.filter(b => !b.away).flatMap(b => [b.node, b.plan ? b.plan.to : b.node])), big = Math.max(...T.walk.compSize);
      for (const b of T.boxes) if (b.away) { let n; do n = T.walk.nodes[Math.random() * T.walk.nodes.length | 0]; while (busy.has(n.id) || !n.edges.length || T.walk.compSize[T.walk.comp[n.id]] < big); busy.add(n.id); const e = n.edges[0]; Object.assign(b, { node: n.id, s: e.s, f: e.f, lastD: e.d, plan: null, away: false }); b.drop = card.age - .1 + Math.random() * .8; }
      const n = R.load.length; done('train'); card.close(false); cam.who = null; cam.to = 1;
      card.say(n ? `${n} extra present${n > 1 ? 's' : ''}, and it all still fits.` : SAY.train[1], 4.5);
    }
  }
  const flat = v => [(v[0] - v[1]) * S3, (v[0] + v[1]) / 2 - v[2]];
  const stack = a => flat(add(a.fwd.map(v => v * .28), a.up, .62));
  // cars are little stacks of blocks: [along, across, up] from and to, then a colour
  const wheels = [[-.36, -.36, -.5, -.12, .36, -.27], [.12, -.36, -.5, .36, .36, -.27]].map(b => [...b, [34, 26, 40]]);
  const ENGINE = [...wheels, [-.47, -.27, -.3, .47, .27, -.2, [206, 160, 62]], [-.08, -.21, -.2, .44, .21, .2, [34, 116, 84]], [.4, -.22, -.21, .48, .22, .21, [226, 180, 74]], [-.46, -.3, -.2, -.08, .3, .4, [196, 34, 44]], [-.5, -.35, .4, -.04, .35, .49, [236, 238, 250]], [.2, -.09, .2, .36, .09, .52, [40, 32, 48]], [.17, -.12, .5, .39, .12, .6, [226, 180, 74]], [-.02, -.08, .2, .1, .08, .32, [226, 180, 74]]];
  const wagon = (c, load) => [...wheels, [-.47, -.31, -.27, .47, .31, -.02, c], [-.5, -.33, -.05, .5, .33, .02, [236, 206, 128]], ...(load ? [[-.3, -.24, .02, .22, .24, .46, load.paper], [-.09, -.25, .02, .01, .25, .475, load.ribbon]] : [[-.36, -.22, .02, .3, .22, .16, [52, 42, 56]]])];
  const CABOOSE = [...wheels, [-.46, -.29, -.27, .46, .29, .22, [196, 34, 44]], [-.5, -.34, .22, .5, .34, .32, [236, 238, 250]], [-.16, -.18, .32, .16, .18, .48, [196, 34, 44]], [-.2, -.21, .48, .2, .21, .55, [236, 238, 250]], [-.28, .28, -.05, -.06, .3, .13, [255, 222, 140]], [.08, .28, -.05, .3, .3, .13, [255, 222, 140]], [-.28, -.3, -.05, -.06, -.28, .13, [255, 222, 140]], [.08, -.3, -.05, .3, -.28, .13, [255, 222, 140]]];
  function paintCar(g, c) {
    const a = c.at, u = card.V.u, R = show.train; if (!a) return;
    const blocks = c.car === 0 ? ENGINE : c.car === 4 ? CABOOSE : wagon([[44, 96, 170], [38, 128, 92], [150, 60, 140]][c.car - 1], R.load[c.car - 1]), faces = [];
    const axes = [a.fwd, a.side, a.up];
    blocks.forEach((b, order) => {
      for (let k = 0; k < 3; k++) for (const d of [0, 3]) {
        const n = axes[k].map(v => d ? v : -v); if (n[0] + n[1] + n[2] < 1e-3) continue;
        const i = (k + 1) % 3, j = (k + 2) % 3, pt = (p, q) => { const v = []; v[k] = b[k + d]; v[i] = p; v[j] = q; return add(add(a.fwd.map(x => x * v[0]), a.side, v[1]), a.up, v[2]); };
        const q = [pt(b[i], b[j]), pt(b[i + 3], b[j]), pt(b[i + 3], b[j + 3]), pt(b[i], b[j + 3])];
        let light = 0; for (let m = 0; m < 3; m++) light += n[m] * n[m] * (n[m] > 0 ? [.84, .64, 1.1][m] : .5);
        faces.push({ q, light, c: b[6], z: q.reduce((s, v) => s + v[0] + v[1] + v[2], 0) / 4 + order * 1e-4 });
      }
    });
    faces.sort((p, q) => p.z - q.z); g.lineJoin = 'round';
    for (const f of faces) { g.beginPath(); f.q.forEach((v, n) => { const p = flat(v), X = c.x + p[0] * u, Y = c.y + p[1] * u; n ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fillStyle = `rgb(${f.c.map(v => Math.min(255, v * f.light) | 0)})`; g.fill(); g.strokeStyle = 'rgba(16,8,24,.62)'; g.lineWidth = u * .03; g.stroke(); }
  }
  const riders = () => show && show.kind === 'train' && !card.inner ? show.train.cars.filter(c => c.at && !c.at.arc) : [];

  // ---------- 5. a bigger one inside ----------
  function nest(n) { // the nth present out of the little gold one
    const { V } = card, g = spot(4), k = n / 4, s = g.s * Math.pow(1.52, n);
    return { x: mix(g.x, V.tx, k), y: Math.min(g.y + n * .75 * V.u, V.H - 8), s, h: [.95, .8, 1, .85, .95][n], wrap: Paint.WRAPS[[2, 5, 4, 3, 0][n]] };
  }
  function nesting() {
    const t = show.t, u = card.V.u, k = t < 5.2 ? (t - .5) / 1.02 : (9.1 - t) / .9, now = clamp(k, 0, 4);
    for (let n = 1; n <= 4; n++) {
      const p = clamp(now - n + 1); if (p <= 0) continue;
      const b = nest(n), a = nest(n - 1), m = mouth(a), q = ease(p), grow = .16 + .84 * out(p * p) * (p < 1 ? 1 : 1);
      const x = mix(m[0], b.x, q), y = mix(m[1] + b.s * .1, b.y, q) - Math.sin(Math.PI * p) * (3 + 1.4 * n) * u;
      const lid = n === 4 ? clamp(Math.min((t - 4.5) / .35, (5.9 - t) / .4)) : clamp(Math.min(now - n, 1) * 4);
      Paint.gift(ctx, x, y, b.s * grow, b.h, b.wrap, { open: ease(lid), shade: clamp(q * 1.4 - .4) });
      if (p < .3) Paint.gift(ctx, a.x, a.y, a.s, a.h, a.wrap, { open: n === 1 ? isOpen(4) : 1, part: 'front' });
    }
  }

  // ---------- drawn over everything on the tree ----------
  function front() {
    const u = card.V.u; if (card.inner) return;
    if (show && show.kind === 'train') {
      const R = show.train, arcs = R.cars.filter(c => c.at && c.at.arc).sort((p, q) => q.at.q - p.at.q);
      for (const c of arcs) paintCar(ctx, c);
      if (arcs.some(c => c.at.q < .14)) gifts(R.i, 'front');
      for (const p of R.puffs) { if (p.hid) continue; const k = p.t / 1.3, r = u * (.22 + k * .95); ctx.globalAlpha = .62 * (1 - k); ctx.fillStyle = '#eef3ff'; ctx.beginPath(); ctx.arc(p.x + p.v * k * u, p.y - k * 2.4 * u, r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (show && show.kind === 'bigger') nesting();
    for (const b of bits) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.globalAlpha = clamp((b.life - b.t) * 2); ctx.fillStyle = b.c; ctx.fillRect(-b.s * u / 2, -b.s * u * .3, b.s * u, b.s * u * .6 * Math.abs(Math.cos(b.r * 1.7)) + .5); ctx.restore(); }
    if (shot) { const k = shot.t / 1.4, { W, star } = card.V, x = star[0] + (shot.d * k * 1.1) * W, y = star[1] - 2 * u + k * k * 10 * u, l = ctx.createLinearGradient(x, y, x - shot.d * 12 * u, y - k * 5 * u); l.addColorStop(0, `rgba(255,244,206,${1 - k})`); l.addColorStop(1, 'rgba(255,220,140,0)'); ctx.strokeStyle = l; ctx.lineWidth = u * .28; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - shot.d * 12 * u, y - k * 5 * u); ctx.stroke(); }
  }
  // how far the world has turned over, 0 to pi
  const tumble = () => { if (!show || show.kind !== 'over') return 0; const e = x => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); }; return Math.PI * (e((show.t - .5) / show.turn) + e((show.t - show.turn - 3.6) / show.turn)); };

  return { open, update, gifts, hit, dive, front, riders, paintCar, tumble, wish() { shot = { t: 0, d: Math.random() < .5 ? -1 : 1 }; burst(card.V.star, 16, .5); }, get busy() { return show ? show.kind : null; }, get show() { return show; }, get found() { return found.size; } };
}

// ---------- 3. five letters ----------
// Whatever you type, the tiles turn over and it was the right word all along.
const Word = (() => {
  const ANSWERS = ['MERRY', 'SANTA', 'HOLLY', 'JOLLY', 'CAROL', 'ANGEL'], $ = id => document.getElementById(id);
  let guess = '', round = 0, state = 'off', then = null;
  const tiles = () => [...$('tiles').children];
  function draw() { tiles().forEach((t, i) => { t.textContent = guess[i] || ''; t.className = guess[i] ? 'full' : ''; }); $('go').disabled = guess.length < 5; }
  function press(k) {
    if (state !== 'typing') return;
    if (k === 'Enter') return guess.length === 5 ? reveal() : note('Five letters, please.');
    if (k === 'Backspace') guess = guess.slice(0, -1); else if (/^[a-z]$/i.test(k) && guess.length < 5) guess += k.toUpperCase(); else return;
    note('Any five letters. You have one try.'); draw();
  }
  const note = s => { $('note').textContent = s; };
  function reveal() {
    state = 'turning'; const answer = ANSWERS[round++ % ANSWERS.length], fair = guess === answer, mine = round;
    tiles().forEach((t, i) => { t.style.animationDelay = i * .28 + 's'; t.classList.add('turn'); setTimeout(() => { if (mine === round) { t.textContent = answer[i]; t.classList.add('right'); } }, i * 280 + 260); });
    setTimeout(() => { if (state !== 'turning') return; state = 'won'; note(fair ? 'You really guessed it. Now that is impossible.' : 'Got it in one! Impossible.'); $('keys').hidden = true; $('won').hidden = false; $('copy').focus(); }, 1900);
  }
  function start() { guess = ''; state = 'typing'; $('keys').hidden = false; $('won').hidden = true; $('copy').textContent = 'Copy my score'; note('Any five letters. You have one try.'); tiles().forEach(t => { t.style.animationDelay = ''; }); draw(); }
  const score = () => `Merry Christmas! 1/6\n\u{1F7E9}\u{1F7E9}\u{1F7E9}\u{1F7E9}\u{1F7E9}\n${location.origin}${location.pathname}`;
  function close() { if (state === 'off') return; const won = state === 'won'; state = 'off'; $('word').hidden = true; if (won && then) then(); }
  addEventListener('DOMContentLoaded', () => {
    $('keys').innerHTML = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r, n) => `<div>${n === 2 ? '<button type="button" id="go" data-k="Enter">Enter</button>' : ''}${[...r].map(c => `<button type="button" data-k="${c}">${c}</button>`).join('')}${n === 2 ? '<button type="button" data-k="Backspace" aria-label="Delete">\u232b</button>' : ''}</div>`).join('');
    $('keys').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.k; if (k) press(k); });
    $('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(score()); $('copy').textContent = 'Copied. Go and brag.'; } catch { note(score()); } });
    $('more').addEventListener('click', start); $('shut').addEventListener('click', close);
    $('word').addEventListener('click', e => { if (e.target === $('word')) close(); });
    addEventListener('keydown', e => { if (state === 'off') return; e.stopImmediatePropagation(); if (e.key === 'Escape') return close(); if (state === 'typing' && !e.metaKey && !e.ctrlKey && (e.key === 'Enter' || e.key === 'Backspace' || e.key.length === 1)) { e.preventDefault(); press(e.key); } }, true);
  });
  return { open(cb) { then = cb; $('word').hidden = false; start(); }, get state() { return state; } };
})();
