/* PhygitalTerror · de mond: een kleine stemmaker die roept, hijgt en gromt. Geen woorden, alleen klank.
   Geen opnames en geen voorbeelden: een zaagtand (de stembanden) en ruis (de adem) gaan door vijf
   meebewegende filters (de mondholte). Per halve maat wordt één stukje uitgerekend.

   Een lettergreep: [tel, lengte, 'begin|klinkers|eind', hoogtes]
   tel en lengte in zestienden, hoogte in halve tonen boven de grondtoon; meer hoogtes = een loopje op één klank.
   Elke klinker begint precies op de tel; de medeklinkers komen er vlak voor, zoals bij echte zang. */
'use strict';
const STEM = (() => {
  // klinkers en klinkende medeklinkers: de eerste drie resonanties van de mond
  const V = { a: [760, 1300, 2550], e: [470, 1950, 2600], E: [580, 1800, 2550], i: [290, 2270, 3000], I: [400, 1980, 2600], o: [460, 850, 2500], O: [600, 930, 2500], u: [310, 800, 2300], '@': [500, 1450, 2500], A: [660, 1230, 2500], Y: [390, 1600, 2300] };
  // waar de mond dichtgaat; daar buigen de klinkers naartoe en dat maakt een p een p en een k een k
  const LIP = f => [230, f[1] * .35 + 560, f[2] * .4 + 1300], TIP = f => [240, f[1] * .35 + 1170, f[2] * .3 + 1900], BACK = f => [240, Math.min(2350, f[1] * .75 + 620), Math.min(2700, f[1] * .75 + 1000)];
  // dur = seconden, f = resonanties, av = stem, ah = adem, fric = [luidheid, midden, breedte], clo = eerst zo lang dicht (deel)
  const P = {
    p: { dur: .105, clo: .42, ah: .6, loc: LIP, fric: [.45, 1100, 1500] }, t: { dur: .1, clo: .42, ah: .3, loc: TIP, fric: [.8, 4600, 3000] }, k: { dur: .115, clo: .42, ah: .5, loc: BACK, fric: [.75, 2100, 1300] },
    b: { dur: .055, clo: .8, av: .25, loc: LIP, fric: [.2, 900, 1200] }, d: { dur: .05, clo: .75, av: .22, loc: TIP, fric: [.35, 3800, 2600] }, g: { dur: .06, clo: .72, av: .22, loc: BACK, fric: [.35, 1900, 1200] },
    m: { dur: .075, f: [260, 1050, 2200], av: .4, nas: 1 }, n: { dur: .065, f: [270, 1600, 2600], av: .4, nas: 1 },
    J: { dur: .08, f: [260, 2050, 2850], av: .42, nas: 1 },                                                        // de ñ
    l: { dur: .06, f: [360, 1200, 2800], av: .55 }, L: { dur: .085, f: [470, 820, 2650], av: .65 }, r: { dur: .032, f: [420, 1450, 2350], av: .25 }, R: { dur: .065, f: [340, 1120, 1550], av: .6 },
    w: { dur: .07, f: [300, 620, 2200], av: .5 }, j: { dur: .06, f: [270, 2250, 3050], av: .6 },
    X: { dur: .34, f: [430, 1400, 2300], av: .75, ah: .25, trill: 1 },                                       // prrrr: een rollende tong
    s: { dur: .095, loc: TIP, fric: [.95, 6600, 3200] }, z: { dur: .075, av: .35, loc: TIP, fric: [.55, 6400, 3200] }, c: { dur: .11, clo: .35, loc: TIP, fric: [.95, 3300, 1800] },
    h: { dur: .06, ah: .9 }, T: { dur: .075, loc: TIP, fric: [.35, 5600, 5000] }, v: { dur: .065, av: .45, loc: LIP, fric: [.15, 5000, 6000] }, f: { dur: .08, loc: LIP, fric: [.4, 5000, 6000] },
  };
  const CODA = 1.35, PRE = .3, STEP = .002;                                       // ruimte voor de medeklinkers vóór de eerste tel
  const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741824 - 1;

  /* o: sd = duur van een zestiende, sr, size = grootte van de mond (1 = gewoon), breath, drive,
        tone(hoogte, sterk) → midinoot, fall = hoeveel halve tonen elke lettergreep zakt, glide = seconden */
  function render(syl, o) {
    const sr = o.sr, sd = o.sd, total = PRE + 8 * sd + .12, N = Math.ceil(total / STEP), n = Math.ceil(total * sr);
    const tr = {}; for (const k of ['tril', 'f1', 'f2', 'f3', 'av', 'ah', 'fa', 'ff', 'fb', 'nas', 'hz', 'size']) tr[k] = new Float32Array(N);
    const tight = Math.min(1, Math.max(.62, sd / .13)), onsets = [];
    const parsed = syl.map(s => { const [a, b, c] = s[2].split('|'), sp = x => x ? x.split(' ') : []; return { t: PRE + s[0] * sd, len: s[1] * sd, on: sp(a), vow: sp(b), co: sp(c), h: [].concat(s[3] ?? 0), strong: s[1] >= 2, size: s[4] || 1 }; });
    const durs = l => l.reduce((x, p) => x + P[p].dur * tight, 0);
    const put = (t0, t1, f, set) => { for (let i = Math.max(0, Math.round(t0 / STEP)); i < Math.min(N, Math.round(t1 / STEP)); i++) { if (f) { tr.f1[i] = f[0]; tr.f2[i] = f[1]; tr.f3[i] = f[2]; } for (const k in set) tr[k][i] = set[k]; } };
    const cons = (p, t, near, slow = 1) => {                                    // één medeklinker; zonder eigen stand staat de mond al naar de klinker
      const c = P[p], d = c.dur * tight * slow, f = c.f || (c.loc ? c.loc(near) : near), q = t + d * (c.clo || 0);
      if (c.clo) put(t, q, f, { av: c.av || 0 });
      put(q, t + d, f, { av: c.clo ? (c.av || 0) : c.av || 0, ah: c.ah || 0, fa: c.fric ? c.fric[0] : 0, ff: c.loc === BACK ? Math.max(1300, near[1] * 1.25) : c.fric ? c.fric[1] : 3000, fb: c.fric ? c.fric[2] : 2000, nas: c.nas || 0, tril: c.trill || 0 });
      if (c.clo && c.ah) put(q + .022, t + d, null, { fa: .06 });
      return t + d;
    };
    parsed.forEach((s, i) => {
      const nx = parsed[i + 1], first = V[s.vow[0]], last = V[s.vow[s.vow.length - 1]];
      let t = s.t - durs(s.on); const t0 = t; for (const p of s.on) t = cons(p, t, first);
      const end = Math.min(s.t + s.len, nx ? nx.t - durs(nx.on) : total - .08), ve = Math.max(s.t + (end - s.t) * .42, end - durs(s.co) * CODA), press = Math.min(CODA, (end - ve) / (durs(s.co) || 1));
      for (let q = s.t; q < ve; q += STEP) {                           // tweeklanken glijden, en een klinker zakt aan het eind iets weg
        const u = (q - s.t) / (ve - s.t), m = s.vow.length > 1 ? Math.max(0, Math.min(1, (u - .3) / .55)) : 0; put(q, q + STEP, first.map((x, k) => x + (last[k] - x) * m), { av: 1 - .35 * u * u, ah: .05 });
      }
      t = ve; for (const p of s.co) t = cons(p, t, last, press);
      // toonhoogte: harde stappen; meer hoogtes worden gelijk over de klinker verdeeld
      const hs = s.h, seg = (ve - s.t) / hs.length;
      for (let j = Math.max(0, Math.round(t0 / STEP)); j < Math.min(N, Math.round((t + .03) / STEP)); j++) {
        const x = j * STEP - s.t, k = Math.max(0, Math.min(hs.length - 1, Math.floor(x / seg))), u = Math.max(0, Math.min(1, x / Math.max(.05, ve - s.t)));
        tr.hz[j] = mtof(o.tone(hs[k], s.strong || k === 0 && hs.length > 1) - (o.fall || 0) * u); tr.size[j] = s.size;
      }
      onsets.push(s.t - PRE);
    });
    // stiltes: de mond staat alvast klaar voor wat er komt
    const fill = k => { let last = 0; for (let i = N - 1; i >= 0; i--) { if (tr[k][i]) last = tr[k][i]; else tr[k][i] = last; } last = 0; for (let i = 0; i < N; i++) { if (tr[k][i]) last = tr[k][i]; else tr[k][i] = last || 500; } };
    ['f1', 'f2', 'f3', 'hz', 'size', 'ff', 'fb'].forEach(fill);
    const smooth = (k, sec) => { const w = Math.max(1, Math.round(sec / STEP / 2)), a = tr[k], b = a.slice(); let s = 0; const g = i => b[Math.max(0, Math.min(N - 1, i))]; for (let j = -w; j <= w; j++) s += g(j); for (let i = 0; i < N; i++) { a[i] = s / (2 * w + 1); s += g(i + w + 1) - g(i - w); } };
    ['f1', 'f2', 'f3'].forEach(k => smooth(k, .034)); ['av', 'ah', 'nas'].forEach(k => smooth(k, .014)); smooth('fa', .006); smooth('hz', o.glide || .008); smooth('size', .02);

    const voc = new Float32Array(n), fr = new Float32Array(n), size = o.size || 1, w = STEP * sr, pi = Math.PI;
    let ph = 0, tilt = 0, b1 = 0, b2 = 0, x1 = 0, x2 = 0; const R = [0, 1, 2, 3, 4].map(() => ({ a: 0, b: 0, c: 0, y1: 0, y2: 0 })); let fa0 = 0, fb0 = 0, fb1 = 0, hz = 100, av = 0, ah = 0, fa = 0;
    for (let i = 0, j = -1; i < n; i++) {
      const jj = Math.min(N - 1, (i / w) | 0);
      if (jj !== j) {
        j = jj; const z = size * tr.size[j], nas = tr.nas[j], F = [Math.max(tr.f1[j] * z, tr.hz[j] * 1.02), tr.f2[j] * z, tr.f3[j] * z, 3550 * z, 4500 * z], B = [75 + nas * 60, 95 + nas * 160, 140 + nas * 160, 230, 300];
        for (let k = 0; k < 5; k++) { const r = Math.exp(-pi * B[k] / sr), q = R[k]; q.c = -r * r; q.b = 2 * r * Math.cos(2 * pi * F[k] / sr); q.a = 1 - q.b - q.c; }
        const w0 = 2 * pi * Math.min(tr.ff[j], sr * .42) / sr, al = Math.sin(w0) * tr.fb[j] / tr.ff[j] / 2, a0 = 1 + al; fa0 = al / a0; fb0 = -2 * Math.cos(w0) / a0; fb1 = (1 - al) / a0;
        hz = tr.hz[j];
      }
      av += (tr.av[j] * (tr.tril[j] ? .3 + .7 * Math.max(0, Math.sin(i / sr * 163)) : 1) - av) * .01; ah += (tr.ah[j] - ah) * .01; fa += (tr.fa[j] - fa) * .02;
      const dp = hz / sr; ph += dp; if (ph >= 1) ph -= 1;
      let saw = 1 - 2 * ph; if (ph < dp) { const t = ph / dp; saw += t + t - t * t - 1; } else if (ph > 1 - dp) { const t = (ph - 1) / dp; saw += t * t + t + t + 1; }   // afgeronde hoek: geen bijgeluiden
      const ns = rnd(); tilt += (saw - tilt) * (o.tilt || .7);
      let y = tilt * av + ns * (ah * (o.puff || .5) + av * (o.breath || .02));
      for (let k = 0; k < 5; k++) { const q = R[k], v = q.a * y + q.b * q.y1 + q.c * q.y2; q.y2 = q.y1; q.y1 = v; y = v; }
      voc[i] = y;
      const f = fa0 * (ns - x2) - fb0 * b1 - fb1 * b2; x2 = x1; x1 = ns; b2 = b1; b1 = f; fr[i] = f * fa;
    }
    // gelijkmatig hard, zoals een stem in een mix; daarna de sisklanken erbij en eventueel de beuk erin
    const out = new Float32Array(n); let env = 0, pk = 0, pre = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(voc[i])); const at = 1 - Math.exp(-1 / (sr * .004)), re = 1 - Math.exp(-1 / (sr * .07)); pk = pk || 1;
    const dr = o.drive || 0; let top = 0;
    for (let i = 0; i < n; i++) {
      const x = voc[i] / pk, e = Math.abs(x); env += (e - env) * (e > env ? at : re);
      let y = x * Math.pow(Math.max(env, .06), -(o.comp ?? .25)) * .6; const hi = y - pre; pre = y; y = y * .75 + hi * (o.air ?? 1) + fr[i] * (o.hiss || .25) * .9;
      if (dr) y = Math.tanh(y * (1 + dr * 4)) / (1 + dr * .35);
      const edge = Math.min(1, i / (sr * .004), (n - 1 - i) / (sr * .03)); out[i] = y * edge; top = Math.max(top, Math.abs(out[i]));
    }
    for (let i = 0; i < n; i++) out[i] *= .9 / (top || 1);
    return { data: out, pre: PRE, onsets };
  }

  /* ---- geen teksten: alleen kreten, hijgen en geroep. Elk stukje is een halve maat: [voorganger, de meute] ---- */
  const LINES = {
    hardstyle: [                     // de hele zaal tegelijk: lange uithalen met een springend antwoord
      [ [[[0, 6, 'h|e i|', [7, 12]]]], [[], [[0, 1.6, 'h|o|', 0], [4, 1.6, 'h|o|', 3]]], [[[0, 1.6, 'h|e i|', 12], [3, 1.6, 'h|e i|', 10], [6, 1.7, 'h|e i|', 7]]], [[], [[0, 1.6, '|o|', 0], [2, 1.6, '|o|', 3], [4, 3.4, '|o|', 7]]] ],
      [ [[[0, 3, '|o|', [7, 10]], [4, 3.4, '|o a|', [12, 15]]]], [[], [[0, 1.6, 'h|e i|', 3], [4, 1.6, 'h|e i|', 7]]], [[[0, 7, 'w|o a|', [12, 10, 12, 15]]]], [[], [[0, 1.2, 'h|e i|', 0], [2, 1.2, 'h|e i|', 0], [4, 1.2, 'h|e i|', 3], [6, 1.6, 'h|e i|', 7]]] ] ],
    breakcore: [                     // een stem in de versnipperaar: steeds dezelfde hap, telkens op een andere hoogte
      [ [[[0, .8, 't|a|', 12], [1, .8, 't|a|', 12], [2, .8, 't|a|', 7], [3, .8, 'k|i|', 19], [5, .8, 't|a|', 3], [6, .8, 'k|i|', 15], [7, .8, 'k|i|', 12]]], [[[1, 2.6, 'r|a u|', [15, 3]], [5, .8, 'p|a|', 0], [6, .8, 'p|a|', 0], [7, .8, 'p|a|', 12]]], [[[0, .5, 'd|a|', 7], [.5, .5, 'd|a|', 7], [1, .5, 'd|a|', 8], [1.5, .5, 'd|a|', 10], [2, 1.6, 'd|i|', 19], [5, 2.6, 'w|a u|', [7, -5]]]], [[[0, 1.6, '|a i|', [0, 19]], [3, .8, 't|o|', 7], [4, .8, 't|o|', 7], [6, 1.7, 't|e|', 12]]] ],
      [ [[[0, .7, 'k|a|', 0], [.75, .7, 'k|a|', 3], [1.5, .7, 'k|a|', 7], [2.25, .7, 'k|a|', 10], [3, 4, 'k|a i|', [15, 12, 19]]]], [[], [[2, 1, 'h|a|', 0], [3, 1, 'h|a|', 12], [6, 1, 'h|a|', 3]]], [[[0, 1.2, 'z|i|', 19], [2, 1.2, 'z|u|', 0], [4, .6, 'z|i|', 19], [5, .6, 'z|i|', 19], [6, 1.7, 'z|u|', -5]]], [[[0, .8, 'b|a|', 7], [1, .8, 'b|a|', 7], [3, .8, 'b|a|', 12], [4, 3.6, 'X|a|', [12, 0]]]] ] ],
    terror: [                        // een oerschreeuw, en een kelder vol die terugbrult
      [ [[[0, 7, 'X|a|', [12, 13, 12, 6]]]], [[], [[0, 3, 'h|a|', 0], [4, 3, 'h|a|', 1]]], [[[0, 2, 'r|a|', 12], [2, 2, 'r|a|', 12], [4, 3.6, 'r|a o|', [15, 3]]]], [[], [[0, 1.6, '|o|', 0], [2, 1.6, '|o|', 0], [4, 3.4, '|u|', -6]]] ],
      [ [[[0, 3.6, 'w|a|', [6, 12]], [4, 3.6, 'w|a|', [12, 18]]]], [[], [[0, 7, '|o a|', [0, 6]]]], [[[0, 7.4, 'h|a|', [18, 17, 15, 12, 6, 0]]]], [[], [[0, 1.2, 'h|u|', 0], [2, 1.2, 'h|u|', 0], [4, 1.2, 'h|u|', 1], [6, 1.6, 'h|u|', 0]]] ] ],
  };
  const VOICE = {
    hardstyle: { base: 19, grid: 4, size: 1.04, breath: .05, glide: .03, fall: 1, drive: .12, hiss: .26, rev: .4, dly: .3, gain: .9 },
    breakcore: { base: 19, grid: 4, size: .84, breath: .03, glide: .003, fall: 0, drive: .22, hiss: .3, rev: .06, dly: .2, gain: .85 },
    terror: { base: 14, grid: 4, size: 1.3, breath: .14, glide: .05, fall: 4, drive: .75, hiss: .34, rev: .2, dly: .06, gain: .95 },
  };
  // zet een gewenste hoogte op de dichtstbijzijnde toon die past bij het akkoord van nu
  const fit = (want, root, set) => { want = Math.round(want); let best = want, d = 99; for (let n = want - 7; n <= want + 7; n++) if (set.includes(((n - root) % 12 + 12) % 12) && Math.abs(n - want) < d) { d = Math.abs(n - want); best = n; } return best; };
  const CHORD = [0, 3, 7], WALK = [0, 3, 5, 7, 10];
  const cache = new Map(), name = a => [a[0], a[1], a[2], a[3].toFixed(5), ...a.slice(4)].join();
  /* geeft de lagen van één stukje: [{ data, pan, gain }], alles al in de toon van het akkoord (tonic = grondtoon nummer, root = grondtoon akkoord) */
  function chunk(g, line, part, sd, sr, tonic, root, pitch = 0, rough = 0) {
    const key = name([g, line, part, sd, sr, tonic, root, pitch, rough]); if (cache.has(key)) return cache.get(key);
    const S = VOICE[g], [L, K] = LINES[g][line][part], base = tonic + S.base + pitch, o = { sr, sd, ...S, drive: (S.drive || 0) + rough * .8 }, out = { pre: PRE, onsets: [...L, ...(K || [])].map(s => s[0] * sd), layers: [] };
    const lead = (h, strong) => fit(base + h, root, strong ? CHORD : WALK);
    const up = (n, k) => { while (k--) do n++; while (!CHORD.includes(((n - root) % 12 + 12) % 12)); return n; };   // de volgende akkoordtoon erboven
    const add = (syl, opt, pan, gain, late = 0) => { out.layers.push({ data: render(syl, { ...o, ...opt }).data, pan, gain, late }); };
    if (L.length) add(L, { tone: lead }, 0, 1);
    if (L.length && g === 'terror') add(L, { size: .9, hiss: .1, tone: (h, st) => lead(h, st) - 12 }, 0, .4);                                        // een dikke schaduw eronder
    if (L.length && g === 'hardstyle') add(L, { size: .9, tone: (h, st) => up(lead(h, st), 1) }, .5, .3, .01);                                         // een tweede stem erboven
    if (K) [[-.85, 0, .92], [.85, 7, 1.2], [-.4, 3, 1.1], [.4, 12, 1.28], [0, 0, 1]].forEach(([pan, k, size], i) => add(K, { size, breath: .1, drive: (g === 'terror' ? .5 : .18) + rough * .8, hiss: .22, fall: 3 + i * .4, tone: h => root + 12 + pitch + k + h + [.15, -.2, .25, -.1, 0][i] }, pan, .4, [0, .014, .022, .009, .004][i]));   // de meute, net niet gelijk
    if (cache.size > 14) cache.delete(cache.keys().next().value); cache.set(key, out); return out;
  }
  // in een eigen draad alvast uitrekenen wat straks nodig is; lukt dat niet, dan gebeurt het ter plekke
  const busy = new Set(); let wk = null;
  if (typeof document !== 'undefined') try { wk = new Worker('stem.js?v=2'); wk.onmessage = e => { busy.delete(e.data.k); if (!cache.has(e.data.k)) cache.set(e.data.k, e.data.r); if (cache.size > 14) cache.delete(cache.keys().next().value); }; wk.onerror = () => { wk = null; }; } catch (e) { wk = null; }
  else onmessage = e => { const r = chunk(...e.data); postMessage({ k: name(e.data), r }); };
  const warm = (...a) => { const k = name(a); if (wk && !cache.has(k) && !busy.has(k)) { busy.add(k); wk.postMessage(a); } };
  return { render, chunk, warm, fit, LINES, VOICE, CHORD };
})();
