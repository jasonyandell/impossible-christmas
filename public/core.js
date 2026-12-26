// CC0 1.0, public domain. How it works: llms.txt
'use strict';
// Escher: an impossible world made of unit cells on the screen's triangular lattice.
//
// Every cell knows its six neighbours and its screen tile, nothing else. There are
// no global 3D coordinates: a cell's position only exists relative to cells a few
// steps away (a "chart"). Each chart is an ordinary 3D scene; walking around a
// triangle of beams returns you to the same screen tile one beam-length nearer the
// eye, so the charts cannot be glued into one space. Everything below (visibility,
// edge lines, box motion, occlusion) is computed inside a chart.
const Escher = (() => {
  const S3 = Math.sqrt(3) / 2;
  // Directions: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z.  dir ^ 1 is the opposite.
  const DX = [1, -1, 0, 0, 0, 0], DY = [0, 0, 1, -1, 0, 0], DZ = [0, 0, 0, 0, 1, -1];
  // Screen tile (a, b) = (x - z, y - z): +x runs down-right, +y down-left, +z straight up.
  const TA = [1, -1, 0, 0, -1, 1], TB = [0, 0, 1, -1, -1, 1];
  const PERP = [[2, 3, 4, 5], [2, 3, 4, 5], [0, 1, 4, 5], [0, 1, 4, 5], [0, 1, 2, 3], [0, 1, 2, 3]];
  const FACE_TOP = 0, FACE_RIGHT = 1, FACE_LEFT = 2; // +z, +x, +y: the faces the eye can see

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rand) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---------- world ----------
  function makeWorld(L) {
    return { L, R: L + 2, n: 0, a: [], b: [], nb: [], charts: new Map() };
  }
  function addCell(w, a, b) {
    const id = w.n++;
    w.a.push(a); w.b.push(b);
    for (let k = 0; k < 6; k++) w.nb.push(-1);
    return id;
  }
  function link(w, c1, dir, c2) { w.nb[c1 * 6 + dir] = c2; w.nb[c2 * 6 + (dir ^ 1)] = c1; }
  const pkey = (x, y, z) => ((x + 32) * 64 + (y + 32)) * 64 + (z + 32);

  // Chart of cell c: every cell within R steps, with its 3D offset from c.
  // R is kept below half the shortest loop, so offsets are unambiguous.
  function chart(w, c) {
    let ch = w.charts.get(c);
    if (ch) return ch;
    const ids = [c], ox = [0], oy = [0], oz = [0], dist = [0];
    const idx = new Map([[c, 0]]), at = new Map([[pkey(0, 0, 0), c]]);
    for (let h = 0; h < ids.length; h++) {
      if (dist[h] >= w.R) continue;
      const id = ids[h];
      for (let k = 0; k < 6; k++) {
        const m = w.nb[id * 6 + k];
        if (m < 0 || idx.has(m)) continue;
        const x = ox[h] + DX[k], y = oy[h] + DY[k], z = oz[h] + DZ[k];
        idx.set(m, ids.length);
        ids.push(m); ox.push(x); oy.push(y); oz.push(z); dist.push(dist[h] + 1);
        at.set(pkey(x, y, z), m);
      }
    }
    ch = { ids, ox, oy, oz, idx, at };
    w.charts.set(c, ch);
    return ch;
  }

  // Build a world from a graph on the triangular node lattice.
  // nodes: [{i, j}] at tile (L*i, L*j).  edges: [{from, dir (0|2|4), to}].
  function worldFromGraph(L, nodes, edges) {
    const w = makeWorld(L);
    const nodeCell = nodes.map(nd => addCell(w, L * nd.i, L * nd.j));
    for (const e of edges) {
      let prev = nodeCell[e.from];
      for (let k = 1; k < L; k++) {
        const c = addCell(w, w.a[prev] + TA[e.dir], w.b[prev] + TB[e.dir]);
        link(w, prev, e.dir, c);
        prev = c;
      }
      link(w, prev, e.dir, nodeCell[e.to]);
    }
    w.nodeCell = nodeCell;
    return w;
  }

  // ---------- one surface ----------
  // A beam has four long faces ("strips"), named by (beam, outward direction g).
  // A box changes strip only at a node, in two ways:
  //   - no beam leaves the node in direction g: the node's own g-face is flat with
  //     the g-strips of every beam there that is not parallel to g, joining them;
  //   - a beam does leave in direction g: the g-strip of a beam e ends against it, in
  //     the inside corner it shares with the e-strip of that g-beam.
  // A node face with nothing flat beside it (the cap of a free end) can never be
  // reached. Returns how many separate pieces the surface falls into, plus caps.
  function surfacePieces(nNodes, edges, ws) {
    const arms = ws.arms, par = ws.par, live = ws.live;
    arms.fill(-1); live.fill(0);
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i]; if (!e.used) continue;
      arms[e.from * 6 + e.dir] = i; arms[e.to * 6 + (e.dir ^ 1)] = i;
      for (let g = 0; g < 6; g++) if ((g >> 1) !== (e.dir >> 1)) { par[i * 6 + g] = i * 6 + g; live[i * 6 + g] = 1; }
    }
    const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    let caps = 0;
    for (let n = 0; n < nNodes; n++) {
      const o = n * 6;
      if (arms[o] < 0 && arms[o + 1] < 0 && arms[o + 2] < 0 && arms[o + 3] < 0 && arms[o + 4] < 0 && arms[o + 5] < 0) continue;
      for (let g = 0; g < 6; g++) {
        let first = -1;
        for (let e = 0; e < 6; e++) {
          if (arms[o + e] < 0 || (e >> 1) === (g >> 1)) continue;
          const strip = arms[o + e] * 6 + g;
          if (arms[o + g] >= 0) par[find(strip)] = find(arms[o + g] * 6 + e);
          else if (first < 0) first = strip;
          else par[find(strip)] = find(first);
        }
        if (arms[o + g] < 0 && first < 0) caps++;
      }
    }
    let pieces = 0;
    for (let s = 0; s < live.length; s++) if (live[s] && par[s] === s) pieces++;
    return { pieces, caps };
  }
  // Toggle beams until the surface is a single piece with no caps: every face of
  // every beam can then be reached from every other by rolling.
  function joinSurface(nNodes, edges, rand, maxIter) {
    const ws = { arms: new Int32Array(nNodes * 6), par: new Int32Array(edges.length * 6), live: new Uint8Array(edges.length * 6) };
    const free = edges.filter(e => !e.lock);
    const cost = r => r.caps * 3 + r.pieces;
    let cur = surfacePieces(nNodes, edges, ws), best = cost(cur), iter = 0;
    for (; iter < maxIter && !(cur.pieces === 1 && cur.caps === 0); iter++) {
      const e = free[Math.floor(rand() * free.length)];
      e.used = !e.used;
      const next = surfacePieces(nNodes, edges, ws), c = cost(next);
      if (c < best || (c === best && rand() < 0.35) || rand() < 0.002) { best = c; cur = next; }
      else e.used = !e.used;
      if (iter % 2500 === 2499 && iter + 1500 < maxIter) { // stuck: shake a tenth of the beams and carry on
        for (const k of free) if (rand() < 0.1) k.used = !k.used;
        cur = surfacePieces(nNodes, edges, ws); best = cost(cur);
      }
    }
    return { pieces: cur.pieces, caps: cur.caps, iter };
  }

  // ---------- the tree ----------
  // Nodes of the triangular lattice that fall inside a pine: k counts columns from the
  // trunk, q counts half rows downward. Lattice beams slope at 30 degrees, which is what
  // gives the tiers their droop. The outline is locked; the inside is a random maze,
  // adjusted until the whole surface is one piece.
  const TIERS = [[0, 1], [2, 2], [6, 3], [10, 4]]; // [apex row, half width]
  const FOOT = 19;                                 // last row of the trunk
  function inTree(k, q) {
    const c = Math.abs(k);
    for (const [a, w] of TIERS) if (c <= w && q >= a + c && q <= Math.min(a + 2 * w - c, a + w + 1)) return true;
    return c <= 1 && q >= 14 && q <= FOOT + (c ? 0 : 1);
  }
  function genTree(seed, L) {
    const rand = rng(seed);
    let best = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      const t = layTree(rand, L);
      if (!best || t.score < best.score) best = t;
      if (best.score === 1) break;
    }
    return best;
  }
  function layTree(rand, L) {
    const nodes = [], id = new Map(), key = (i, j) => i + ',' + j;
    for (let q = 0; q <= FOOT + 1; q++) for (let k = -6; k <= 6; k++) {
      if ((q + k) & 1 || !inTree(k, q)) continue;
      const i = (q + k) / 2, j = (q - k) / 2;
      id.set(key(i, j), nodes.length); nodes.push({ i, j, k, q });
    }
    const all = [], has = (i, j) => id.has(key(i, j));
    nodes.forEach((n, from) => {
      for (const [dir, di, dj] of [[0, 1, 0], [2, 0, 1], [4, -1, -1]]) {
        const to = id.get(key(n.i + di, n.j + dj));
        if (to === undefined) continue;
        // a beam with a missing triangle on one side is part of the outline
        const sides = dir === 0 ? [[1, 1], [0, -1]] : dir === 2 ? [[1, 1], [-1, 0]] : [[-1, 0], [0, -1]];
        const lock = sides.some(([a, b]) => !has(n.i + a, n.j + b));
        all.push({ from, dir, to, lock, used: lock || rand() < 0.62 });
      }
    });
    const joined = joinSurface(nodes.length, all, rand, 9000);
    return { L, nodes, edges: all.filter(e => e.used), joined, score: joined.caps * 3 + joined.pieces };
  }

  // ---------- visible surface ----------
  // The screen is tiled by lattice triangles. Each rhombus with top corner (a, b)
  // splits into U(a,b) = {(a,b),(a+1,b),(a+1,b+1)} and V(a,b) = {(a,b),(a,b+1),(a+1,b+1)}.
  const TOFF = 2048, TSPAN = 4096;
  const tkey = (a, b, t) => ((a + TOFF) * TSPAN + (b + TOFF)) * 2 + t;
  const tdecode = k => { const t = k & 1, r = (k - t) / 2, b = (r % TSPAN) - TOFF, a = Math.floor(r / TSPAN) - TOFF; return [a, b, t]; };
  // the six triangles a cell at tile (a, b) projects onto, with the face that covers each
  const cellTris = (a, b) => [
    [tkey(a - 1, b - 1, 0), FACE_TOP], [tkey(a - 1, b - 1, 1), FACE_TOP],
    [tkey(a, b - 1, 1), FACE_RIGHT], [tkey(a, b, 0), FACE_RIGHT],
    [tkey(a - 1, b, 0), FACE_LEFT], [tkey(a, b, 1), FACE_LEFT],
  ];
  function triVerts(a, b, t) {
    return t === 0 ? [[a, b], [a + 1, b], [a + 1, b + 1]] : [[a, b], [a, b + 1], [a + 1, b + 1]];
  }
  // edges of a triangle: [p, q, neighbour key]
  function triEdges(a, b, t) {
    return t === 0
      ? [[[a, b], [a + 1, b], tkey(a, b - 1, 1)], [[a + 1, b], [a + 1, b + 1], tkey(a + 1, b, 1)], [[a, b], [a + 1, b + 1], tkey(a, b, 1)]]
      : [[[a, b], [a, b + 1], tkey(a - 1, b, 0)], [[a, b + 1], [a + 1, b + 1], tkey(a, b + 1, 0)], [[a, b], [a + 1, b + 1], tkey(a, b, 0)]];
  }
  // depth (x+y+z) of the point of a face's plane seen at tile coords (al, be),
  // for a cell at offset (x, y, z) from a reference cell sitting at tile (0, 0)
  function faceDepth(face, x, y, z, al, be) {
    if (face === FACE_TOP) return al + be + 3 * (z + 1);
    if (face === FACE_RIGHT) return 3 * (x + 1) - 2 * al + be;
    return 3 * (y + 1) - 2 * be + al;
  }

  function resolve(w) {
    const cand = new Map();
    for (let c = 0; c < w.n; c++) for (const [k, f] of cellTris(w.a[c], w.b[c])) {
      let l = cand.get(k); if (!l) cand.set(k, l = []);
      l.push(c, f);
    }
    // nearest cell wins each triangle; "nearest" is measured in the chart of the first candidate
    const owner = new Map();
    let unresolved = 0;
    for (const [k, l] of cand) {
      let bc = l[0], bf = l[1];
      if (l.length > 2) {
        const ch = chart(w, l[0]); let bd = 0;
        for (let i = 2; i < l.length; i += 2) {
          const ix = ch.idx.get(l[i]);
          if (ix === undefined) { unresolved++; continue; }
          const d = ch.ox[ix] + ch.oy[ix] + ch.oz[ix];
          if (d > bd) { bd = d; bc = l[i]; bf = l[i + 1]; }
        }
      }
      owner.set(k, bc * 4 + bf);
    }
    // edge lines: none inside a flat face, white where two faces fold, black where one hides another
    const tris = [], lines = [];
    const patch = Array.from({ length: w.n }, () => ({ tris: [], lines: [] }));
    const classify = (ka, kb, p, q) => {
      const oa = owner.get(ka), ob = owner.get(kb);
      if (oa === undefined || ob === undefined) return { style: 2 };
      const ca = oa >> 2, fa = oa & 3, cb = ob >> 2, fb = ob & 3;
      if (ca === cb && fa === fb) return null;
      const ch = chart(w, ca), ix = ch.idx.get(cb);
      if (ix === undefined) return { style: 2 };
      const al = (p[0] + q[0]) / 2 - w.a[ca], be = (p[1] + q[1]) / 2 - w.b[ca];
      const da = faceDepth(fa, 0, 0, 0, al, be), db = faceDepth(fb, ch.ox[ix], ch.oy[ix], ch.oz[ix], al, be);
      if (Math.abs(da - db) > 1e-6) return { style: 2, behind: da > db ? kb : ka };
      if (fa === fb) return null;
      const out = fa === FACE_TOP ? ch.oz[ix] : fa === FACE_RIGHT ? ch.ox[ix] : ch.oy[ix];
      return { style: 1, inside: out > 0 };
    };
    const seenEdge = new Set();
    for (const [k, o] of owner) {
      const [a, b, t] = tdecode(k), c = o >> 2, f = o & 3;
      const tri = { k, v: triVerts(a, b, t), face: f, cell: c };
      tris.push(tri); patch[c].tris.push(tri);
      for (const [p, q, nk] of triEdges(a, b, t)) {
        const ek = Math.min(k, nk) + ':' + Math.max(k, nk);
        if (seenEdge.has(ek)) continue;
        seenEdge.add(ek);
        const style = classify(k, nk, p, q);
        if (!style) continue;
        const ln = { p, q, ...style, ka: k, kb: nk };
        lines.push(ln); patch[c].lines.push(ln);
        const on = owner.get(nk);
        if (on !== undefined && (on >> 2) !== c) patch[on >> 2].lines.push(ln);
      }
    }
    return { tris, lines, patch, unresolved };
  }

  // ---------- where a box can be ----------
  // A box sits in an empty cell touching a face of the structure: (support s, side f).
  // The same empty cell can touch two faces at an inside corner; those are merged.
  // A roll moves one cell along direction d (perpendicular to f) and is only allowed
  // when the supporting face simply continues: the box never turns a corner by itself.
  function buildWalk(w) {
    const N = w.n * 6, parent = new Int32Array(N);
    for (let i = 0; i < N; i++) parent[i] = i;
    const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    for (let s = 0; s < w.n; s++) for (let f = 0; f < 6; f++) {
      if (w.nb[s * 6 + f] >= 0) continue;
      for (const g of PERP[f]) {
        const m = w.nb[s * 6 + (g ^ 1)]; if (m < 0) continue;
        const s2 = w.nb[m * 6 + f]; if (s2 < 0) continue;
        parent[find(s * 6 + f)] = find(s2 * 6 + g);
      }
    }
    const nodeOf = new Int32Array(N).fill(-1), nodes = [];
    for (let s = 0; s < w.n; s++) for (let f = 0; f < 6; f++) {
      if (w.nb[s * 6 + f] >= 0) continue;
      const r = find(s * 6 + f);
      if (nodeOf[r] < 0) { nodeOf[r] = nodes.length; nodes.push({ id: nodes.length, sup: [], edges: [], a: w.a[s] + TA[f], b: w.b[s] + TB[f] }); }
      nodeOf[s * 6 + f] = nodeOf[r];
      nodes[nodeOf[r]].sup.push(s, f);
    }
    for (const nd of nodes) {
      for (let i = 0; i < nd.sup.length; i += 2) {
        const s = nd.sup[i], f = nd.sup[i + 1];
        for (const d of PERP[f]) {
          const t = w.nb[s * 6 + d];
          if (t < 0 || w.nb[t * 6 + f] >= 0) continue;
          if (nd.edges.some(e => e.d === d)) continue;
          nd.edges.push({ to: nodeOf[t * 6 + f], s, f, d });
        }
      }
    }
    // connected pieces, so boxes can be dropped where there is room to roam
    const comp = new Int32Array(nodes.length).fill(-1), compSize = [];
    for (let i = 0; i < nodes.length; i++) {
      if (comp[i] >= 0) continue;
      const c = compSize.length; let size = 0; const st = [i]; comp[i] = c;
      while (st.length) { const n = st.pop(); size++; for (const e of nodes[n].edges) if (comp[e.to] < 0) { comp[e.to] = c; st.push(e.to); } }
      compSize.push(size);
    }
    return { nodes, nodeOf, comp, compSize };
  }

  // Take some air cells out of the walk (something hangs there) and re-measure the pieces.
  function hang(walk, taken) {
    for (const nd of walk.nodes) nd.edges = taken.has(nd.id) ? [] : nd.edges.filter(e => !taken.has(e.to));
    walk.comp.fill(-1); walk.compSize.length = 0;
    for (const nd of walk.nodes) {
      if (walk.comp[nd.id] >= 0) continue;
      const c = walk.compSize.length, st = [nd.id]; let size = 0; walk.comp[nd.id] = c;
      while (st.length) { size++; for (const e of walk.nodes[st.pop()].edges) if (walk.comp[e.to] < 0) { walk.comp[e.to] = c; st.push(e.to); } }
      walk.compSize.push(size);
    }
  }

  // ---------- boxes ----------
  const JUMP_H = 1.85, WAIT_H = 0.12;

  function spawnBoxes(w, walk, count, rand) {
    const pool = [];
    const big = Math.max(...walk.compSize), need = Math.min(big, 100);
    for (const nd of walk.nodes) if (nd.edges.length && walk.compSize[walk.comp[nd.id]] >= need) pool.push(nd.id);
    shuffle(pool, rand);
    const boxes = [];
    for (const n of pool) {
      if (boxes.length >= count) break;
      const nd = walk.nodes[n], e = nd.edges[Math.floor(rand() * nd.edges.length)];
      boxes.push({ id: boxes.length, node: n, s: e.s, f: e.f, lastD: e.d, plan: null });
    }
    return boxes;
  }

  // is the space a jump needs free of structure? (cells 1 and 2 above the surface)
  function clearAbove(w, e, cells) {
    const ch = chart(w, e.s);
    for (let j = 0; j <= cells; j++) for (let h = 2; h <= 3; h++) {
      const x = DX[e.f] * h + DX[e.d] * j, y = DY[e.f] * h + DY[e.d] * j, z = DZ[e.f] * h + DZ[e.d] * j;
      if (ch.at.has(pkey(x, y, z))) return false;
    }
    return true;
  }

  // One step for every box at once. Head-on meetings and contested cells are
  // settled by one box jumping over the other.
  function planTick(w, walk, boxes, rand) {
    const occ = new Map(), res = new Map();
    for (const b of boxes) { occ.set(b.node, b); b.plan = null; b.busy = false; }
    const options = b => {
      const nd = walk.nodes[b.node], fwd = [], back = [];
      for (const e of nd.edges) (e.d === (b.lastD ^ 1) ? back : fwd).push(e);
      const key = new Map(fwd.map(e => [e, rand() + (e.f === 4 ? -0.45 : e.f & 1 ? 0.3 : 0)]));
      fwd.sort((p, q) => key.get(p) - key.get(q));
      const si = fwd.findIndex(e => e.d === b.lastD);
      if (si > 0 && rand() < 0.72) { const t = fwd[si]; fwd.splice(si, 1); fwd.unshift(t); }
      return fwd.concat(back);
    };
    const beyond = e => {
      const t = w.nb[e.s * 6 + e.d], v = w.nb[t * 6 + e.d];
      if (v < 0 || w.nb[v * 6 + e.f] >= 0) return -1;
      const n = walk.nodeOf[v * 6 + e.f];
      return walk.nodes[n].edges.length ? n : -1; // nowhere to go from there: an ornament hangs in it
    };
    const settle = b => {
      if (b.plan || b.busy) return;
      b.busy = true;
      for (const e of options(b)) {
        const q = e.to, c = occ.get(q);
        if (c && c !== b) settle(c);
        const headOn = c && c !== b && c.plan && c.plan.to === b.node;
        const leaving = c && c.plan && c.plan.kind === 'roll' && c.plan.e.d === e.d && c.plan.e.f === e.f;
        const taken = res.has(q) || (c && c !== b && !headOn && !leaving);
        if (taken) {
          const q2 = beyond(e);
          if (q2 < 0 || res.has(q2) || !clearAbove(w, e, 2)) continue;
          const c2 = occ.get(q2);
          if (c2 && c2 !== b) { settle(c2); if (!c2.plan || c2.plan.to === q2) continue; }
          if (res.has(q2)) continue;
          b.plan = { kind: 'jump', e, to: q2, cells: 2 }; res.set(q2, b); break;
        }
        if (c && c !== b && c.plan && c.plan.to === b.node) {
          if (!clearAbove(w, e, 1)) continue;
          b.plan = { kind: 'jump', e, to: q, cells: 1 }; res.set(q, b); break;
        }
        b.plan = { kind: 'roll', e, to: q, cells: 1 }; res.set(q, b); break;
      }
      if (!b.plan) b.plan = { kind: 'wait', e: { s: b.s, f: b.f, d: b.lastD }, to: b.node, cells: 0 };
      b.busy = false;
    };
    for (const b of shuffle(boxes.slice(), rand)) settle(b);
    // a box whose move would touch another tries its other ways out before it stops
    const tried = new Map(boxes.map(b => [b, new Set()]));
    const wayOut = b => {
      const no = tried.get(b); no.add(b.plan.e.f * 6 + b.plan.e.d);
      for (const e of shuffle(walk.nodes[b.node].edges.slice(), rand)) {
        if (no.has(e.f * 6 + e.d)) continue;
        if (boxes.some(o => o !== b && (o.plan.to === e.to || (o.node === e.to && !(o.plan.kind === 'roll' && o.plan.e.d === e.d && o.plan.e.f === e.f))))) continue;
        b.plan = { kind: 'roll', e, to: e.to, cells: 1 }; return true;
      }
      return false;
    };
    // anything still colliding stays put for this step
    for (let guard = 0; guard < boxes.length * 8 + 2; guard++) {
      const end = new Map(); let changed = false;
      for (const b of boxes) { let l = end.get(b.plan.to); if (!l) end.set(b.plan.to, l = []); l.push(b); }
      const hold = b => { b.plan = { kind: 'wait', e: { s: b.s, f: b.f, d: b.lastD }, to: b.node, cells: 0 }; changed = true; };
      const dodge = b => { if (wayOut(b)) changed = true; else hold(b); };
      for (const l of end.values()) {
        if (l.length < 2) continue;
        const stay = l.find(b => b.plan.kind === 'wait') || l[0];
        for (const b of l) if (b !== stay) hold(b);
      }
      for (const b of boxes) {
        const c = occ.get(b.plan.to);
        if (c && c !== b && c.plan.to === b.node && b.plan.kind === 'roll' && c.plan.kind === 'roll') { hold(b); hold(c); }
      }
      // no two boxes may touch at any moment of the step
      if (!changed) for (let i = 0; i < boxes.length && !changed; i++) for (let j = i + 1; j < boxes.length && !changed; j++) {
        const p = boxes[i], q = boxes[j], ch = chart(w, p.s), ix = ch.idx.get(q.s);
        if (ix === undefined || Math.abs(ch.ox[ix]) + Math.abs(ch.oy[ix]) + Math.abs(ch.oz[ix]) > 7) continue;
        if (p.plan.kind === 'wait' && q.plan.kind === 'wait') continue;
        const hop = p.plan.kind === 'jump' || q.plan.kind === 'jump'; // a jumper brushes past at take-off and landing
        for (const t of hop ? [0.35, 0.5, 0.65] : [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) if (!gap(boxPose(p, t), boxPose(q, t), [ch.ox[ix], ch.oy[ix], ch.oz[ix]])) { dodge(p.plan.kind === 'wait' || (q.plan.kind !== 'wait' && rand() < 0.5) ? q : p); break; }
      }
      if (!changed) break;
    }
  }
  function finishTick(w, boxes) {
    for (const b of boxes) {
      const p = b.plan; if (!p) continue;
      if (p.kind !== 'wait') {
        let s = p.e.s;
        for (let i = 0; i < p.cells; i++) s = w.nb[s * 6 + p.e.d];
        b.s = s; b.f = p.e.f; b.lastD = p.e.d;
      }
      else b.lastD ^= 1; // stopped: go back the way it came
      b.node = p.to; b.plan = null;
    }
  }

  // Corner positions and face normals of a box at time t (0..1) of its step, in the
  // chart of its supporting cell (which occupies [0,1]^3).
  const CORNERS = [];
  for (let i = 0; i < 8; i++) CORNERS.push([(i & 1) - 0.5, ((i >> 1) & 1) - 0.5, ((i >> 2) & 1) - 0.5]);
  const FACES = [ // corner indices, outward normal
    [[1, 3, 7, 5], [1, 0, 0]], [[0, 4, 6, 2], [-1, 0, 0]],
    [[2, 6, 7, 3], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]],
    [[4, 5, 7, 6], [0, 0, 1]], [[0, 2, 3, 1], [0, 0, -1]],
  ];
  function boxPose(b, t) {
    const p = b.plan, e = p ? p.e : { s: b.s, f: b.f, d: b.lastD }, kind = p ? p.kind : 'rest';
    const F = [DX[e.f], DY[e.f], DZ[e.f]], D = [DX[e.d], DY[e.d], DZ[e.d]];
    const c0 = [F[0] + 0.5, F[1] + 0.5, F[2] + 0.5];
    let ang = 0, ctr = c0, pivot = c0;
    if (kind === 'roll') {
      ang = t * Math.PI / 2;
      pivot = [c0[0] + 0.5 * D[0] - 0.5 * F[0], c0[1] + 0.5 * D[1] - 0.5 * F[1], c0[2] + 0.5 * D[2] - 0.5 * F[2]];
    } else if (kind === 'jump') {
      const h = JUMP_H * 4 * t * (1 - t), m = p.cells * t * t * (3 - 2 * t); // up first, then across
      ctr = pivot = [c0[0] + m * D[0] + h * F[0], c0[1] + m * D[1] + h * F[1], c0[2] + m * D[2] + h * F[2]];
      ang = t * p.cells * Math.PI / 2;
    } else if (kind === 'wait') {
      const h = WAIT_H * 4 * t * (1 - t);
      ctr = pivot = [c0[0] + h * F[0], c0[1] + h * F[1], c0[2] + h * F[2]];
    }
    const cs = Math.cos(ang), sn = Math.sin(ang);
    // rotation that tips the box forward: f -> d, d -> -f
    const rot = v => {
      const vf = v[0] * F[0] + v[1] * F[1] + v[2] * F[2], vd = v[0] * D[0] + v[1] * D[1] + v[2] * D[2];
      const nf = vf * cs - vd * sn, ndd = vf * sn + vd * cs;
      return [v[0] + (nf - vf) * F[0] + (ndd - vd) * D[0], v[1] + (nf - vf) * F[1] + (ndd - vd) * D[1], v[2] + (nf - vf) * F[2] + (ndd - vd) * D[2]];
    };
    const base = kind === 'roll' ? c0 : ctr;
    const verts = CORNERS.map(c => {
      const r = rot([base[0] + c[0] - pivot[0], base[1] + c[1] - pivot[1], base[2] + c[2] - pivot[2]]);
      return [pivot[0] + r[0], pivot[1] + r[1], pivot[2] + r[2]];
    });
    const normals = FACES.map(fc => rot(fc[1]));
    const mn = [9, 9, 9], mx = [-9, -9, -9], cen = [0, 0, 0];
    for (const v of verts) for (let k = 0; k < 3; k++) { if (v[k] < mn[k]) mn[k] = v[k]; if (v[k] > mx[k]) mx[k] = v[k]; cen[k] += v[k] / 8; }
    return { s: e.s, verts, normals, mn, mx, cen };
  }
  // A plane between two boxes: the side the second box lies on, or null if they overlap.
  // off is where the second box's chart origin sits in the first box's chart.
  function gap(A, B, off, towardEye) {
    const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const na = [A.normals[0], A.normals[2], A.normals[4]], nb = [B.normals[0], B.normals[2], B.normals[4]], axes = na.concat(nb);
    for (const p of na) for (const q of nb) { const c = cr(p, q), l = Math.hypot(c[0], c[1], c[2]); if (l > 1e-3) axes.push([c[0] / l, c[1] / l, c[2] / l]); }
    let best = null;
    for (const n of axes) {
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; const s = dot(n, off);
      for (const v of A.verts) { const d = dot(n, v); if (d < a0) a0 = d; if (d > a1) a1 = d; }
      for (const v of B.verts) { const d = dot(n, v) + s; if (d < b0) b0 = d; if (d > b1) b1 = d; }
      const side = b0 >= a1 - 0.02 ? 1 : a0 >= b1 - 0.02 ? -1 : 0; if (!side) continue;
      if (!towardEye) return [n, side];
      const eye = side * (n[0] + n[1] + n[2]); if (best === null || Math.abs(eye) > Math.abs(best)) best = eye;
    }
    return best;
  }
  // Cells of the structure that stand between this box and the eye.
  function cellsInFront(w, pose) {
    const ch = chart(w, pose.s), out = [], E = 1e-6;
    const ca = pose.cen[0] - pose.cen[2], cb = pose.cen[1] - pose.cen[2];
    for (let i = 0; i < ch.ids.length; i++) {
      const x = ch.ox[i], y = ch.oy[i], z = ch.oz[i];
      // screen distance first: only cells whose hexagon can reach the box
      const da = (x + 0.5) - (z + 0.5) - ca, db = (y + 0.5) - (z + 0.5) - cb;
      if (Math.abs(da) > 2.6 || Math.abs(db) > 2.6 || Math.abs(da - db) > 2.6) continue;
      const lo = [x, y, z];
      let front = false, behind = false;
      for (let k = 0; k < 3; k++) {
        if (pose.mn[k] >= lo[k] + 1 - E) front = true;
        if (pose.mx[k] <= lo[k] + E) behind = true;
      }
      if (front === behind) behind = (x + y + z + 1.5) > (pose.cen[0] + pose.cen[1] + pose.cen[2]);
      if (behind) out.push(ch.ids[i]);
    }
    return out;
  }
  // Back-to-front order for the boxes; depth only compared between boxes sharing a chart.
  function orderBoxes(w, boxes, poses) {
    const n = boxes.length, after = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++) {
      const ch = chart(w, poses[i].s), si = poses[i].s;
      const ai = w.a[si] + poses[i].cen[0] - poses[i].cen[2], bi = w.b[si] + poses[i].cen[1] - poses[i].cen[2];
      for (let j = i + 1; j < n; j++) {
        const sj = poses[j].s;
        const da = w.a[sj] + poses[j].cen[0] - poses[j].cen[2] - ai, db = w.b[sj] + poses[j].cen[1] - poses[j].cen[2] - bi;
        if (Math.abs(da) > 2.9 || Math.abs(db) > 2.9 || Math.abs(da - db) > 2.9) continue;
        const ix = ch.idx.get(sj); if (ix === undefined) continue;
        const nearer = gap(poses[i], poses[j], [ch.ox[ix], ch.oy[ix], ch.oz[ix]], true); // is j on the eye's side of a plane between them?
        if (nearer !== null && Math.abs(nearer) > 1e-6) { if (nearer > 0) after[i].push(j); else after[j].push(i); continue; }
        const dj = ch.ox[ix] + ch.oy[ix] + ch.oz[ix] + poses[j].cen[0] + poses[j].cen[1] + poses[j].cen[2];
        const di = poses[i].cen[0] + poses[i].cen[1] + poses[i].cen[2];
        if (dj > di) after[i].push(j); else after[j].push(i);
      }
    }
    const state = new Uint8Array(n), order = [];
    const visit = i => { if (state[i]) return; state[i] = 1; for (const j of after[i]) visit(j); order.push(i); };
    for (let i = 0; i < n; i++) visit(i);
    return order.reverse();
  }

  return { S3, DX, DY, DZ, TA, TB, rng, shuffle, chart, worldFromGraph, genTree, hang, surfacePieces, joinSurface, resolve, buildWalk, spawnBoxes, planTick, finishTick, boxPose, cellsInFront, orderBoxes, gap, CORNERS, pkey };
})();
