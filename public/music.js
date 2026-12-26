// CC0 1.0, public domain. How it works: llms.txt
// A music box playing Leontovych's Shchedryk (1916, public domain), the tune behind
// "Carol of the Bells", in a small arrangement of our own. One eighth note lasts exactly
// one roll of a present, so while it plays the presents roll in time.
const Music = (() => {
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => 12 * (+s.at(-1) + 1) + N[s[0]] + (s[1] === 'b' ? -1 : s[1] === '#' ? 1 : 0);
  // the four-note figure: quarter, eighth, eighth, quarter
  const fig = (a, b, c) => [[0, a], [2, b], [3, a], [4, c]];
  const low = fig('Bb4', 'A4', 'Bb4', 'G4'), mid = fig('D5', 'C5', 'D5', 'Bb4'), top = fig('Bb5', 'A5', 'Bb5', 'G5');
  const bass = ['G3', 'F3', 'Eb3', 'D3'];
  const bars = [];
  const add = (parts, b, extra = []) => bars.push([...parts.flatMap(p => p.map(([t, n]) => [t, n, .5])), ...(b ? [[0, b, .55]] : []), ...extra]);
  for (let i = 0; i < 4; i++) add([low]);
  for (const b of bass) add([low], b);
  for (const b of bass) add([low, mid], b);
  for (const b of bass) add([mid, top], b, [[3, b.replace('3', '4'), .3]]);
  for (const [b, f] of [['C4', fig('Eb5', 'D5', 'Eb5', 'C5')], ['G3', mid], ['C4', fig('Eb5', 'D5', 'Eb5', 'C5')], ['D3', fig('D5', 'C5', 'D5', 'A4')]]) add([f], b, [[2, b.replace(/\d/, n => +n + 1), .3], [4, b.replace(/\d/, n => +n + 1), .25]]);
  for (const b of bass) add([top, low], b, [[0, 'D6', .22]]);
  for (const b of bass) add([low], b, [[0, 'G5', .3]]);
  for (let i = 0; i < 4; i++) add([low], i === 3 ? 'G3' : null);
  const LEN = bars.length * 6;

  let ctx = null, out = null, t0 = 0, next = 0, on = false, step = .25, timer = 0;
  function hall(ac) { // a small bright room
    const n = ac.sampleRate * 2.2 | 0, buf = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    return buf;
  }
  function chain(ac) {
    const bus = ac.createGain(), wet = ac.createGain(), rev = ac.createConvolver(), lim = ac.createDynamicsCompressor(), master = ac.createGain();
    rev.buffer = hall(ac); wet.gain.value = .3; bus.gain.value = .3; master.gain.value = .8;
    bus.connect(lim); bus.connect(rev); rev.connect(wet); wet.connect(lim); lim.connect(master); master.connect(ac.destination);
    return { bus, master };
  }
  function pluck(ac, bus, name, vel, at) {
    const f = 440 * 2 ** ((midi(name) - 69) / 12);
    for (const [mul, amp, dec] of [[1, 1, 1.5], [2.001, .22, .8], [3.93, .2, .28], [6.8, .07, .09]]) {
      const o = ac.createOscillator(), g = ac.createGain(), life = dec * Math.min(1.6, 520 / f + .55);
      o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel * amp, at + .003);
      g.gain.exponentialRampToValueAtTime(1e-4, at + life);
      o.connect(g); g.connect(bus); o.start(at); o.stop(at + life + .02);
    }
  }
  const notesAt = n => bars[(n % LEN) / 6 | 0].filter(x => x[0] === n % 6);
  function pump() {
    if (!on) return;
    // after a sleep, skip the missed notes instead of playing them all at once
    const behind = Math.floor((ctx.currentTime - t0) / step); if (next < behind) next = behind + 1;
    while (t0 + next * step < ctx.currentTime + .35) { for (const [, n, v] of notesAt(next)) pluck(ctx, out.bus, n, v, t0 + next * step); next++; }
  }
  return {
    get on() { return on; },
    // position in steps, for the presents to follow; null when silent
    get beat() { return on && ctx.state === 'running' && ctx.currentTime >= t0 ? (ctx.currentTime - t0) / step : null; },
    start(seconds) {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = chain(ctx); }
      ctx.resume(); step = seconds; on = true; next = 0; t0 = ctx.currentTime + .12;
      out.master.gain.cancelScheduledValues(ctx.currentTime); out.master.gain.setTargetAtTime(.8, ctx.currentTime, .02);
      clearInterval(timer); timer = setInterval(pump, 100); pump();
    },
    stop() { on = false; clearInterval(timer); if (out) out.master.gain.setTargetAtTime(0, ctx.currentTime, .12); },
    hush(h) { if (ctx && on) h ? ctx.suspend() : ctx.resume(); },
    async render(seconds) { // the whole tune as samples, for checking levels
      const ac = new OfflineAudioContext(2, 44100 * seconds, 44100), o = chain(ac);
      for (let n = 0; n * .25 < seconds; n++) for (const [, m, v] of notesAt(n)) pluck(ac, o.bus, m, v, n * .25);
      return ac.startRendering();
    },
  };
})();
