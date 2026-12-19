/* =====================================================================
   Beats & Patronen — NUMMER-BOUWER
   Een nummer is een ketting van cellen (secties) die aan elkaar plakken;
   links → rechts is de tijd. In elke cel kleven elementen (lagen):
     grootte  = intensiteit (dichter patroon, luider)
     vorm     = karakter (rond = zacht, stekelig = hard/vervormd)
     breedte van de cel = lengte in maten
   Richting (stijl) en tempo gelden voor het hele nummer; alleen gangbare bpm's.
   Alles is gesynthetiseerd (Web Audio): er wordt geen audio van een origineel gebruikt.

   Opbouw van dit bestand
   1. hulpjes          5. sequencer (afspelen)
   2. richtingen       6. ketting: model, opslag, ongedaan maken
   3. elementen        7. beeld (canvas) — ook gebruikt voor de video-export
   4. klanken          8. bediening (muis/touch), export, koppeling met de database
   ===================================================================== */
(() => {
'use strict';

/* ================= 1. hulpjes ================= */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
let uidN = 0;
const nid = p => p + Date.now().toString(36) + (uidN++).toString(36);
function rngFrom(str) {
  let h = 2166136261 >>> 0;
  for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  let s = h >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };

/* ================= 2. richtingen =================
   Per richting: tempo's (alleen gangbare), toonsoort, akkoordgang per maat,
   en per element drie patronen (16 zestienden) voor klein / middel / groot.
   Tekens: x = slag, X = accent, o = spookslag, O = open hat,
   bas: n = toon erboven, b = toon eronder · perc: r rim, m metaal, c/h conga laag/hoog, k shaker
   akkoord: p = vlak (hele maat), s = stab · textuur: loopt de hele cel door            */
const DIRS = {
  downtempo: {     // organische Andes-elektronica (in de geest van Nicola Cruz): handtrom, schudders, fluit, tokkels — alles gesynthetiseerd
    name: 'Downtempo', from: 'organisch en rollend: handtrom, schudders, ademende fluit, getokkelde akkoorden, warme ronde bas',
    bpms: [95, 100, 105], bpm: 100, root: 33, prog: [0, 0, -2, -4], swing: .22, hue: 280,
    kick: { f0: 150, f1: 52, sw: .05, dec: .5, drive: 0, skin: 1 }, bass: 'round', snare: 'wood', hatF: 6500, hatG: 1, hatKind: 'shaker', perc: 'b', pad: 'warm', stab: 'strum', tex: 'rain',
    pat: {
      kick: ['x.........x.....', 'x.....x...x.....', 'x..x..x...x..x..'],
      klap: ['........x.......', '....x.......x...', '....x..o....x.o.'],
      tik: ['x.x.x.x.x.x.x.x.', 'x.xxx.xxx.xxx.xx', 'xoxxxoxxxoxxxoxO'],
      bas: ['x.......x.......', 'x..x......x..x..', 'x..x..n...x..b..'],
      perc: ['......c.......h.', 'b..h..c...b.h.c.', 'b.khc.k.b.khc.kh'],
      akkoord: ['p...............', 's.....s.....s...', 's..s..s...s..s..'],
    },
  },
  reggaeton: {
    name: 'Reggaeton', from: 'dembow: vier-op-de-vloer met de boem-tsjik-klap, rubberen 808',
    bpms: [90, 95, 100], bpm: 90, root: 33, prog: [0, -4, -7, -5],   // Am – F – Dm – E (harmonisch mineur, zoals Bubbelbeat)
    swing: 0, hue: 30,
    kick: { f0: 120, f1: 48, sw: .06, dec: .45, drive: .2 }, bass: '808', snare: 'dembow', hatF: 8800, hatG: 1, hatKind: 'tight', perc: 'r', pad: 'stab', stab: 'keys', tex: 'air',
    pat: {
      kick: ['x.......x.......', 'x...x...x...x...', 'x...x...x...x...'],
      klap: ['...x..x....x..x.', '...x..x....x..x.', '...x..x.x..x..xx'],
      tik: ['x.x.x.x.x.x.x.x.', 'x.xxx.xxx.xxx.xx', 'xxxxxxxxxxxxxxxO'],
      bas: ['x.......x.......', 'x..x....x..x....', 'x..x..n.x..x..b.'],
      perc: ['......w.......w.', '..g.t..g..g.t..g', 'g.gtg.wgg.gtg.wt'],
      akkoord: ['p...............', '...s..s....s..s.', 's..s..s.s..s..s.'],
    },
  },
  schranz: {
    name: 'Schranz', from: 'snoeiharde treintechno: beukende vervormde kick, ratelende metalen loops, geen genade',
    bpms: [145, 150, 155], bpm: 150, root: 29, prog: [0, 0, 0, 0], swing: 0, hue: 120,
    kick: { f0: 210, f1: 44, sw: .035, dec: .36, drive: 1 }, bass: 'rumble', snare: 'clap', hatF: 9400, hatG: 1.15, hatKind: 'metal', perc: 'm', pad: 'stab', tex: 'noise',
    pat: {
      kick: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x.xx'],
      klap: ['....x.......x...', '....x.......x...', '..x.x..x..x.x..x'],
      tik: ['..x...x...x...x.', 'xxxXxxxXxxxXxxxX', 'XxXxXxXxXxXxXxXx'],
      bas: ['..x...x...x...x.', '.xxx.xxx.xxx.xxx', 'xxxXxxxXxxxXxxxX'],
      perc: ['..m...m...m...m.', 'm.mm.mm.m.mm.mm.', 'mmmmmmmmmmmmmmmm'],
      akkoord: ['p...............', '..s...s...s...s.', 's.s.s.s.s.s.s.s.'],
    },
  },
  drill: {
    name: 'Drill', from: 'duister en hoekig: glijdende 808, halftime-snare, stotterende hats',
    bpms: [140, 142, 144], bpm: 142, root: 31, prog: [0, -4, 5, -5],   // Gm – Eb – Cm – D
    swing: 0, hue: 200,
    kick: { f0: 200, f1: 55, sw: .03, dec: .16, drive: .1 }, bass: '808', glide: .14,   // korte droge kick: de 808 draagt de onderkant
    snare: 'snare', hatF: 8000, hatG: 1, hatKind: 'metal', rolls: 1, perc: 'r', pad: 'dark', tex: 'rumble',
    pat: {
      kick: ['x.........x.....', 'x......x..x.....', 'x..x...x.....x..'],
      klap: ['........x.......', '........x.....x.', '....o...x...o.x.'],
      tik: ['x.x.x.x.x.x.x.x.', 'x.x.xxx.x.x.xxxx', 'x.xXxxx.x.xXxxxX'],
      bas: ['x.........x.....', 'x......u..x..n..', 'x..x...ub.x..n.u'],
      perc: ['......r.......r.', '..r.....r.....r.', 'r..r..r.r..r.rr.'],
      akkoord: ['p...............', 'p.......s.......', 'p...s.....s.....'],
    },
  },
};
const DIR_ORDER = ['downtempo', 'reggaeton', 'schranz', 'drill'];
// fills aan het eind van elke 4e maat: per genre een eigen gereedschapskist
const FILLS = { downtempo: ['tom', 'gap', 'chop', 'tom'], reggaeton: ['roll', 'chop', 'gap', 'hatroll'], schranz: ['roll', 'gap', 'tom', 'hatroll'], drill: ['hatroll', 'gap', 'chop', 'hatroll'] };
const PERC_KINDS = ['r', 'm', 'k', 'h', 'c', 'b', 'g', 't', 'w'];
const TIK_KINDS = [null, 'crack', 'tight', 'metal', 'shaker', 'ride', 'trash', 'crack'];   // 0 = die van het genre
// zoet = mooie volle akkoorden · rauw = clusters en halve tonen
const SWEET = { downtempo: [0, 3, 7, 10, 14], reggaeton: [0, 3, 7, 12, 15], schranz: [0, 3, 7, 12], drill: [0, 7, 8, 15] };   // reggaeton: warme volle mineur · drill: kale kwint met de duistere kleine sext
const rawOf = () => (T && T.raw !== undefined ? T.raw : .5);
const chordOf = D => rawOf() < .7 ? (D.sweet || SWEET[T.dir] || SWEET.downtempo) : D.chord;
// variant: per tik een ander instrument binnen dezelfde soort (andere kick, andere snare, andere bas …)
const cyc = (list, cur, n) => list[((list.indexOf(cur) < 0 ? 0 : list.indexOf(cur)) + n) % list.length];
const vdCache = new Map();
function vD(D, L) {
  const n = L.vr || 0; if (!n) return D;
  const key = T.dir + L.type + n; let o = vdCache.get(key); if (o) return o;
  o = Object.create(D);
  const K = [1, 1.8, .55, 1.35, .75, 2.2, .65, 1.5][n], F = [1, .75, 1.45, 1.1, .65, 1.25, 1.7, .85][n];
  if (L.type === 'kick') o.kick = { ...D.kick, dec: D.kick.dec * K, f0: D.kick.f0 * F, sw: D.kick.sw * (n % 2 ? 1.8 : .7), drive: (D.kick.drive || 0) + [0, .5, 0, 1, .2, 0, .8, .3][n] };
  if (L.type === 'klap') o.snare = cyc(['snare', 'clap', 'dembow', 'wood'], D.snare, n);
  if (L.type === 'bas') o.bass = cyc(['808', 'roll', 'rumble', 'pluck', 'round'], D.bass, n);
  if (L.type === 'tik') { o.hatKind = TIK_KINDS[n] || D.hatKind; o.hatF = D.hatF * [1, 1.1, 1.2, .9, 1.1, .75, 1, 1.3][n]; }
  if (L.type === 'perc') o.perc = cyc(PERC_KINDS, D.perc, n);
  if (L.type === 'akkoord') { o.pad = cyc(['warm', 'dark', 'stab'], D.pad, n); o.stab = cyc(['stab', 'strum', 'keys'], D.stab || 'stab', n); o.sweet = [[0, 3, 7, 10, 14], [0, 4, 7, 11], [0, 5, 7, 12], [0, 3, 7, 12, 15], [0, 2, 7, 10], [0, 4, 9, 14], [0, 3, 10, 17], [0, 7, 14, 19]][n]; }
  if (L.type === 'textuur') o.tex = cyc(['rumble', 'vinyl', 'noise', 'air'], D.tex, n);
  if (L.type === 'stem') o.voice = cyc(['zing', 'grom', 'roep', 'fluister'], D.voice, n);
  if (L.type === 'melodie') o.lead = cyc(['bell', 'pluck', 'acid', 'glide', 'flute', 'tune'], D.lead, n);
  vdCache.set(key, o); return o;
}
DIRS.downtempo.mel = ['0.......2.......', '0...2.3.4.......', '4.3.2...0.2.3...']; DIRS.downtempo.scale = [0, 3, 5, 7, 10]; DIRS.downtempo.lead = 'flute';
DIRS.downtempo.chord = [0, 5, 10, 14]; DIRS.reggaeton.mel = ['4..3..2.1..2....', '2..1..0.....0.1.', '4..3..2.1..2.3.4'];   /* de zanglijn uit Bubbelbeat */ DIRS.reggaeton.scale = [0, 2, 3, 5, 7, 8, 11]; DIRS.reggaeton.lead = 'tune';
DIRS.reggaeton.chord = [0, 3, 7, 10]; DIRS.schranz.mel = ['0...0...0...0...', '0.0.1.0.0.0.3.0.', '0010300201030020']; DIRS.schranz.scale = [0, 1, 3, 7]; DIRS.schranz.lead = 'acid';
DIRS.schranz.chord = [0, 1, 7]; DIRS.drill.mel = ['0.......4.......', '0.....2.4.......', '0..1..2.4..2..1.'];   /* de bel uit Bubbelbeat */ DIRS.drill.scale = [0, 2, 3, 5, 7, 8, 11]; DIRS.drill.lead = 'bell';
DIRS.drill.chord = [0, 3, 6, 13];
// stem 'smegmet': per genre een eigen voordracht · zing = autotune met sprongetje · grom = laag en vies · roep = robot-kreet met stotter · fluister = ademend in de galm
DIRS.downtempo.voice = 'fluister'; DIRS.reggaeton.voice = 'zing'; DIRS.schranz.voice = 'roep'; DIRS.drill.voice = 'grom';
DIRS.downtempo.pat.stem = ['........w.......', '........w.......', '....w.......w...'];
DIRS.reggaeton.pat.stem = ['............w...', '............w...', '....w.......w...'];
DIRS.schranz.pat.stem = ['w...............', 'w.......w.......', 'w...w...w...w...'];
DIRS.drill.pat.stem = ['........w.......', '..w.......w.....', '..w...w...w...w.'];

/* ================= 3. elementen ================= */
const TYPES = {
  kick:    { name: 'Hart · kick',       hue: 6,   sat: 78, lit: 44, k: 1.15, gain: 1 },
  bas:     { name: 'Bas',               hue: 282, sat: 62, lit: 36, k: 1.1,  gain: .78 },
  tik:     { name: 'Tikken · hats',     hue: 52,  sat: 85, lit: 62, k: .72,  gain: .58 },
  klap:    { name: 'Klap · snare',      hue: 330, sat: 80, lit: 56, k: .9,   gain: .62 },
  perc:    { name: 'Percussie',         hue: 165, sat: 66, lit: 50, k: .85,  gain: .5 },
  akkoord: { name: 'Akkoorden · sfeer', hue: 205, sat: 70, lit: 58, k: 1.2,  gain: .24 },
  textuur: { name: 'Textuur · ruis',    hue: 34,  sat: 30, lit: 52, k: 1.05, gain: .3 },
  spanning: { name: 'Spanning · climax', hue: 50, sat: 90, lit: 60, k: 1.05, gain: .7 },
  melodie: { name: 'Melodie · hoog en kort', hue: 55, sat: 90, lit: 62, k: .8, gain: .3 },
  diepte:  { name: 'Diepte · sub en warmte', hue: 260, sat: 60, lit: 40, k: 1.15, gain: .42 },
  stem:    { name: 'Stem · smegmet',    hue: 320, sat: 85, lit: 60, k: .85, gain: .62 },
};
const TYPE_ORDER = ['kick', 'bas', 'tik', 'klap', 'perc', 'akkoord', 'textuur', 'spanning', 'diepte', 'melodie', 'stem'];
const level = size => size < .38 ? 0 : size < .7 ? 1 : 2;

/* Ritme-zaden uit de verzameling: een patroon (fases 0..1 + bpm) wordt een
   tweemaats ritme op het 16e-raster van het nummer. Het origineel blijft
   losgekoppeld: alleen de structuur gaat mee, niet het tempo of de klank.
   Dezelfde ingang (fases + bpm + soort bron) werkt straks ook voor een mp3-analyse. */
function seedFromPattern(phases, bpm, kind, spanOverride) {
  const ph = (Array.isArray(phases) ? phases : []).map(Number).filter(isFinite).map(x => clamp(x, 0, 1)).sort((a, b) => a - b);
  bpm = Number(bpm) || 120;
  if (ph.length < 2) return { steps: [0, 8, 16, 24], span: 4 };
  let k = 1;
  if (kind !== 'tap') {          // geanalyseerd: kies de onderverdeling waarbij de slagen ~0,25 s uit elkaar liggen
    let err = 1e9;
    for (const c of [1, 2, 3, 4]) { const e = Math.abs(Math.log(60 / bpm / c / .25)); if (e < err) { err = e; k = c; } }
  }
  const gaps = []; for (let i = 1; i < ph.length; i++) { const g = ph[i] - ph[i - 1]; if (g > 1e-4) gaps.push(g); }
  const span = spanOverride || 1 / (k * (median(gaps) || .25));     // lengte in tellen
  const set = new Set();
  for (const p of ph) { const st = Math.round(p * span * 4); if (st < 32) set.add(st); }
  return { steps: [...set].sort((a, b) => a - b), span };
}

/* ================= 4. klanken ================= */
let ac = null, out = null, drumBus, musicBus, duckG, revIn, dlyIn, playBus = null, noiseBuf = null, metalBuf = null, recDest = null;
const curveCache = new Map();
function curve(d) {
  const key = Math.round(d * 10); if (curveCache.has(key)) return curveCache.get(key);
  const n = 1024, c = new Float32Array(n), norm = Math.tanh(d);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * d) / norm; }
  curveCache.set(key, c); return c;
}
function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: window.BUFFER || 'interactive' });
  // eindmix: lijm-compressor → begrenzer → zachte verzadiging
  const glue = ac.createDynamicsCompressor();
  glue.threshold.value = -18; glue.ratio.value = 3; glue.attack.value = .012; glue.release.value = .22;
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -7; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .09;
  glue.knee.value = 8;
  const clip = ac.createWaveShaper(); clip.curve = curve(1.3); clip.oversample = '2x';
  const trim = ac.createGain(); trim.gain.value = .74;
  out = ac.createGain();
  glue.connect(lim); lim.connect(trim); trim.connect(clip); clip.connect(out); out.connect(ac.destination);
  audio.meter = ac.createAnalyser(); audio.meter.fftSize = 2048; out.connect(audio.meter);   // uitgangsniveau (ook handig om te testen)
  const ten = ac.createBiquadFilter(); ten.type = 'highpass'; ten.frequency.value = 10; ten.Q.value = .9; audio.ten = ten;
  // karakter van het geheel: zoet ↔ rauw (verzadiging, korrel, toon)
  const rawSh = ac.createWaveShaper(), tone = ac.createBiquadFilter(), shelf = ac.createBiquadFilter();
  rawSh.oversample = '2x'; tone.type = 'lowpass'; tone.Q.value = .5; shelf.type = 'highshelf'; shelf.frequency.value = 2800;
  const body = ac.createBiquadFilter(), mud = ac.createBiquadFilter(), air = ac.createBiquadFilter();
  body.type = 'lowshelf'; body.frequency.value = 95; body.gain.value = 2.5;
  mud.type = 'peaking'; mud.frequency.value = 330; mud.Q.value = .9; mud.gain.value = -2.5;
  air.type = 'highshelf'; air.frequency.value = 11000; air.gain.value = 2;
  ten.connect(rawSh); rawSh.connect(tone); tone.connect(shelf); shelf.connect(body); body.connect(mud); mud.connect(air); air.connect(glue);
  // parallelle compressie: een plat geknepen kopie eronder maakt alles dikker zonder de klappen te verliezen
  const pc = ac.createDynamicsCompressor(), pcg = ac.createGain();
  pc.threshold.value = -42; pc.ratio.value = 12; pc.attack.value = .004; pc.release.value = .18; pcg.gain.value = .28;
  air.connect(pc); pc.connect(pcg); pcg.connect(glue);
  audio.rawSh = rawSh; audio.tone = tone; audio.shelf = shelf;   // spanningsfilter voor de climax
  drumBus = ac.createGain(); drumBus.connect(ten);
  duckG = ac.createGain(); musicBus = ac.createGain(); musicBus.connect(duckG); duckG.connect(ten);   // muziek pompt mee op de kick
  // galm: zelfgemaakte impulsrespons
  const conv = ac.createConvolver(), len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  conv.buffer = ir; revIn = ac.createGain(); const revOut = ac.createGain(); revOut.gain.value = .32; audio.revOut = revOut;
  const revHp = ac.createBiquadFilter(); revHp.type = 'highpass'; revHp.frequency.value = 220;
  const revLp = ac.createBiquadFilter(); revLp.type = 'lowpass'; revLp.frequency.value = 3000;
  revIn.connect(revHp); revHp.connect(conv); conv.connect(revLp); revLp.connect(revOut); revOut.connect(glue);
  // echo (gestippelde achtste)
  dlyIn = ac.createGain(); const dl = ac.createDelay(2), fb = ac.createGain(), lp = ac.createBiquadFilter(), dOut = ac.createGain();
  fb.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 3200; dOut.gain.value = .3; dl.delayTime.value = .3;
  dlyIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(dOut);
  { const pl = ac.createStereoPanner(), pr = ac.createStereoPanner(), dl2 = ac.createDelay(1), d2 = ac.createGain();   // stereo: pingpong-echo
    pl.pan.value = -.7; pr.pan.value = .7; d2.gain.value = .3; dOut.connect(pl); pl.connect(glue); lp.connect(dl2); dl2.connect(d2); d2.connect(pr); pr.connect(glue); audio.dl2 = dl2; }
  audio.dl = dl;
  {   // metaal: zes vals gestemde blokgolven door elkaar, één keer berekend; hats en bekkens spelen dit af (licht voor telefoons)
    const sr = ac.sampleRate, n = Math.round(sr * .8); metalBuf = ac.createBuffer(1, n, sr); const md = metalBuf.getChannelData(0), fs = [205.3, 304.4, 369.6, 522.7, 540, 800].map(f => f * 2.1);
    for (let i = 0; i < n; i++) { let a = 0; for (const f of fs) a += ((i * f / sr) % 1) < .5 ? 1 : -1; md[i] = a / 6; }
  }
  { const sw = ac.createBiquadFilter(); sw.type = 'lowpass'; sw.frequency.value = 20000; sw.Q.value = .9; audio.sweep = sw; }
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  ten.disconnect(); ten.connect(audio.sweep); audio.sweep.connect(rawSh);
  applyRaw(true);
  setInterval(tick, 25);
  return ac;
}
let rawApplied = -1;
function applyRaw(force) {
  if (!ac || !audio.rawSh) return;
  const r = rawOf(); if (!force && Math.abs(r - rawApplied) < .01) return; rawApplied = r;
  const n = 2048, c = new Float32Array(n), drive = .45 + Math.pow(r, 2.4) * 6, steps = r > .7 ? Math.round(lerp(64, 16, (r - .7) / .3)) : 0, k = Math.tanh(drive);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; let y = Math.tanh(drive * x) / k; if (steps) y = Math.round(y * steps) / steps; c[i] = y * (1 - r * .5); }
  audio.rawSh.curve = c;
  const t = ac.currentTime;
  audio.tone.frequency.setTargetAtTime(r < .5 ? lerp(4200, 17000, r * 2) : 18000, t, .05);
  audio.shelf.gain.setTargetAtTime(r < .5 ? lerp(-5, 0, r * 2) : (r - .5) * 9, t, .05);
  audio.revOut.gain.setTargetAtTime(.32 + (.5 - r) * .36, t, .1);
}
// per afspeelbeurt een eigen poort, zodat stoppen meteen stil is (ook wat al ingepland stond)
function newPlayBus() {
  const parts = [drumBus, musicBus, revIn, dlyIn].map(dest => { const g = ac.createGain(); g.connect(dest); return g; });
  const [drum, music, rev, dly] = parts, side = new Map();
  const at = (kind, x) => {          // een bus die een beetje links of rechts staat
    const k = kind + Math.round(x * 10); let b = side.get(k);
    if (!b) { const g = ac.createGain(), pn = ac.createStereoPanner(); pn.pan.value = x; g.connect(pn); pn.connect(kind === 'drum' ? drum : music); parts.push(g); b = { ...bus, [kind]: g }; side.set(k, b); }
    return b;
  };
  const bus = { drum, music, rev, dly, at, kill(at) {
    const t = Math.max(ac.currentTime, at || 0);
    parts.forEach(p => { p.gain.cancelScheduledValues(t); p.gain.setValueAtTime(1, t); p.gain.setTargetAtTime(0, t, .012); });
    setTimeout(() => parts.forEach(p => { try { p.disconnect(); } catch (x) {} }), 600 + (t - ac.currentTime) * 1000);
  } };
  return bus;
}
function noiseHit(dest, t, v, type, f, dur, q = 1) {
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + .03);
  return g;
}
function tone(dest, t, type, f0, f1, dur, v) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .02);
}
function duck(t, depth, rel) {
  duckG.gain.setValueAtTime(1 - depth, t);
  duckG.gain.setTargetAtTime(1, t + .012, rel);
}

/* Instrumenten. v = luidheid, c = karakter (0 zacht … 1 hard), p = toonhoogte in halve tonen */
const INST = {
  // de staart: een harde tik die in een vervormde, zingende toon overloopt (hardstyle), of meteen een muur is (terror)
  staart(B, t, v, c, p, D) {
    const k = D.kick, f = Math.pow(2, p / 12), beat = 60 / bpm(), hold = Math.min(k.hold, beat * .74) * (1 - c * .12), end = t + hold, o = ac.createOscillator(), a = ac.createWaveShaper(), bp = ac.createBiquadFilter(), bg = ac.createGain(), dry = ac.createGain(), b = ac.createWaveShaper(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(k.f0 * f, t); o.frequency.exponentialRampToValueAtTime(190 * f, t + .018); o.frequency.exponentialRampToValueAtTime(k.f1 * f, t + .075); o.frequency.setValueAtTime(k.f1 * f, end - .03); o.frequency.exponentialRampToValueAtTime(k.f1 * f * .84, end + .05);
    a.curve = curve(k.drive * (.7 + c)); bp.type = 'bandpass'; bp.Q.value = 1.1; bp.frequency.setValueAtTime(k.mid * 2, t); bp.frequency.exponentialRampToValueAtTime(k.mid * (.45 + c * .3), end); bg.gain.value = 1.5; dry.gain.value = .55; b.curve = curve(2.4 + c * 3);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(9000, t); lp.frequency.exponentialRampToValueAtTime(2200 + c * 3000, end);
    g.gain.setValueAtTime(v * .85, t); g.gain.setValueAtTime(v * .85, t + .03); g.gain.linearRampToValueAtTime(v * .5, t + .06); g.gain.linearRampToValueAtTime(v * .42, end - .02); g.gain.exponentialRampToValueAtTime(.0008, end + .05);
    o.connect(a); a.connect(bp); bp.connect(bg); bg.connect(b); a.connect(dry); dry.connect(b); b.connect(lp); lp.connect(g); g.connect(B.drum); o.start(t); o.stop(end + .07);
    tone(B.drum, t, 'sine', k.f1 * f * 1.5, k.f1 * f * .95, hold * .9, v * .4); noiseHit(B.drum, t, .3 * v, 'highpass', 3600, .012, .7);
    duck(t, .62 * Math.min(1, v + .2), beat * .3);
  },
  kick(B, t, v, c, p, D) {
    if (D.kick.kind) return INST[D.kick.kind](B, t, v, c, p, D);
    const k = D.kick, o = ac.createOscillator(), sh = ac.createWaveShaper(), g = ac.createGain(), f = Math.pow(2, p / 12);
    o.frequency.setValueAtTime(k.f0 * f * (1 + c * .7), t); o.frequency.exponentialRampToValueAtTime(k.f1 * f, t + k.sw);
    sh.curve = curve(1 + c * 7 + (k.drive || 0) * 14);   // schranz: vol in de vervorming
    g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + k.dec * (1 - c * .3));
    o.connect(sh); sh.connect(g); g.connect(B.drum); o.start(t); o.stop(t + k.dec + .05);
    const sb = ac.createOscillator(), sbg = ac.createGain(); sb.type = 'sine';   // sub-staart: gewicht onder de klap
    sb.frequency.setValueAtTime(k.f1 * f * 1.6, t); sb.frequency.exponentialRampToValueAtTime(k.f1 * f * .92, t + .09);
    sbg.gain.setValueAtTime(.0001, t); sbg.gain.exponentialRampToValueAtTime(v * .55, t + .01); sbg.gain.exponentialRampToValueAtTime(.0008, t + k.dec * 1.25);
    sb.connect(sbg); sbg.connect(B.drum); sb.start(t); sb.stop(t + k.dec * 1.3 + .05);
    noiseHit(B.drum, t, (.12 + c * .3) * v, 'highpass', 2600 + c * 2500, .012, .7);
    if (k.skin) { tone(B.drum, t, 'sine', k.f1 * f * 2.6, k.f1 * f * 2.1, .16, v * .22); noiseHit(B.drum, t, v * .16, 'lowpass', 650, .05, .8); }   // handtrom: vel en hout
    duck(t, .55 * Math.min(1, v + .2), 60 / bpm() * .28);
  },
  snare(B, t, v, c) {
    noiseHit(B.drum, t, .55 * v, 'bandpass', 1700 + c * 900, .16 + c * .06, .9);
    tone(B.drum, t, 'triangle', 200, 150, .1, .38 * v);
    noiseHit(B.rev, t, .3 * v, 'bandpass', 1800, .2, .8);
  },
  clap(B, t, v, c) {
    for (let i = 0; i < 3; i++) noiseHit(B.drum, t + i * .011, .42 * v, 'bandpass', 1150 + c * 600, .08 + (i === 2 ? .1 : 0), 1.3);
    noiseHit(B.rev, t, .35 * v, 'bandpass', 1300, .25, .9);
  },
  dembow(B, t, v, c) {
    noiseHit(B.drum, t, .45 * v, 'bandpass', 2300 + c * 800, .09, 1.1);
    tone(B.drum, t, 'triangle', 330, 240, .06, .3 * v);
    noiseHit(B.rev, t, .2 * v, 'bandpass', 2000, .15, .9);
  },
  snip(B, t, v, c, f = 1, kind = 'S', dur = .14) {       // één snipper uit een uitgerekend drumstel, kapotgeknepen
    const sh = ac.createWaveShaper(), g = ac.createGain(); sh.curve = curve(3.5 + c * 8); g.gain.value = .5; sh.connect(g); g.connect(B.drum);
    if (kind === 'K') { tone(sh, t, 'sine', 170 * f, 58 * f, .12, .75 * v); noiseHit(sh, t, .16 * v, 'lowpass', 1800, .04, .8); }
    else if (kind === 'H') { noiseHit(sh, t, .3 * v, 'bandpass', 7600 * f, .045, 1.4); noiseHit(sh, t, .07 * v, 'lowpass', 700, .05, .8); }
    else { noiseHit(sh, t, .5 * v, 'bandpass', 2100 * f, dur, .8); tone(sh, t, 'triangle', 265 * f, 178 * f, dur * .7, .48 * v); tone(sh, t, 'sine', 420 * f, 330 * f, .035, .2 * v); }
  },
  amen(B, t, v, c) { INST.snip(B, t, v * 1.15, c, .94 + Math.random() * .12, 'S', .17); noiseHit(B.rev, t, .22 * v, 'bandpass', 1900, .14, .8); },
  ratel(B, t, v, c, f, len, n) { const up = Math.random() < .5 ? 1 : -1; for (let i = 0; i < n; i++) INST.snip(B, t + len * i / n, v * (.55 + .45 * i / n), c, f * Math.pow(2, up * i / n * .9), 'S', Math.min(.1, len / n * .95)); },      // een snipper die vastloopt
  blik(B, t, v, c) {             // een klap op een olievat
    const sh = ac.createWaveShaper(), g = ac.createGain(); sh.curve = curve(7 + c * 14); g.gain.value = .42; sh.connect(g); g.connect(B.drum);
    noiseHit(sh, t, .5 * v, 'bandpass', 1500 + c * 900, .13, .8); for (const [hz, a] of [[311, .3], [467, .22], [742, .14]]) tone(sh, t, 'square', hz, hz * .94, .11, a * v); noiseHit(B.rev, t, .3 * v, 'bandpass', 1400, .2, 1);
  },
  rim(B, t, v) { noiseHit(B.drum, t, .3 * v, 'bandpass', 1900, .035, 7); tone(B.drum, t, 'triangle', 820, 600, .03, .14 * v); },
  // metaal afspelen: rate = stemming, door een filter, met een staart
  metal(dest, t, v, rate, type, f, q, dur, att = .0015) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = metalBuf; s.playbackRate.value = rate; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * .2); s.stop(t + dur + .03); return g;
  },
  hat(B, t, v, c, open, D) {     // gesloten hats kappen een open hat af (het tss-tk-spel)
    const kind = D.hatKind || 'metal', rate = (D.hatF / 8000) * (1 + c * .12), vv = v * (D.hatG || 1);
    if (B.oh && !open) { try { B.oh.gain.cancelScheduledValues(t); B.oh.gain.setTargetAtTime(0, t, .006); } catch (x) {} B.oh = null; }
    let g = null;
    if (kind === 'shaker') {         // schudder: zachte aanzet, korrelig
      const d = open ? .16 : .05 + (1 - c) * .03;
      g = noiseHit(B.drum, t + .004, vv * .55, 'bandpass', 5200 * rate, d, 1.3); noiseHit(B.drum, t, vv * .25, 'highpass', 8000, .012, .7);
    } else if (kind === 'crack') {   // knal-hat: harde aanzet, helder en droog — snijdt overal doorheen
      const d = open ? .26 : .045 + (1 - c) * .02;
      g = INST.metal(B.drum, t, vv * .85, rate * 1.15, 'highpass', 6800, .8, d, .0005);
      noiseHit(B.drum, t, vv * .7, 'highpass', 7200, d * .9, .9); noiseHit(B.drum, t, vv * .45, 'bandpass', 3600, .012, 2.5);   // de tik voorop
    } else if (kind === 'tight') {   // strak tikje
      const d = open ? .2 : .016 + (1 - c) * .01;
      g = INST.metal(B.drum, t, vv * .5, rate * 1.1, 'highpass', 8500, .7, d); noiseHit(B.drum, t, vv * .35, 'highpass', 9500, d * .8, .7);
    } else if (kind === 'ride') {    // ride: ping met een lange glans
      g = INST.metal(B.drum, t, vv * .3, rate * .55, 'bandpass', 5200, 1.6, open ? 1.4 : .7);
      tone(B.drum, t, 'sine', 3100 * rate, 3050 * rate, .45, vv * .08); g.connect(B.rev);
    } else if (kind === 'trash') {   // vies en gebroken
      const sh = ac.createWaveShaper(); sh.curve = curve(5); g = INST.metal(sh, t, vv * .5, rate * .9, 'highpass', 3200, .8, open ? .25 : .05); sh.connect(B.drum);
      noiseHit(B.drum, t, vv * .3, 'bandpass', 7000, .03, 2);
    } else {                         // metaal: de klassieke hat
      const d = open ? .3 + c * .15 : .032 + (1 - c) * .025;
      g = INST.metal(B.drum, t, vv * .55, rate, 'bandpass', 10000, .8, d); noiseHit(B.drum, t, vv * .3, 'highpass', 7500 * rate, d * .7, .8);
    }
    if (open) { B.oh = g; noiseHit(B.dly, t, .1 * v, 'highpass', 6000, .1); }
  },
  hatRoll(B, t, sd, v, c, D, n = 3) { for (let i = 0; i < n; i++) INST.hat(B, t + i * sd * 2 / n, v * (.55 + .45 * i / n), c, false, D); },
  crash(B, t, v) {
    INST.metal(B.drum, t, .32 * v, .62, 'highpass', 3600, .7, 1.9, .002); noiseHit(B.drum, t, .22 * v, 'highpass', 5200, 1.5, .5);
    INST.metal(B.rev, t, .25 * v, .6, 'highpass', 3000, .7, 1.4);
  },
  revCym(B, t0, t1, v) {           // omgekeerd bekken: zuigt naar de inzet toe
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true;
    fl.type = 'highpass'; fl.frequency.setValueAtTime(2500, t0); fl.frequency.exponentialRampToValueAtTime(6500, t1);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.3 * v, t1 - .01); g.gain.setValueAtTime(0, t1);
    s.connect(fl); fl.connect(g); g.connect(B.drum); g.connect(B.rev); s.start(t0); s.stop(t1 + .02);
    const m = ac.createBufferSource(), mg = ac.createGain(); m.buffer = metalBuf; m.loop = true; m.playbackRate.value = .6;
    mg.gain.setValueAtTime(.0001, t0); mg.gain.exponentialRampToValueAtTime(.12 * v, t1 - .01); mg.gain.setValueAtTime(0, t1);
    m.connect(fl); m.start(t0); m.stop(t1 + .02);
  },
  sweepDown(B, t, dur, v) {        // ruisveeg omlaag na een klap
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true;
    fl.type = 'bandpass'; fl.Q.value = 2; fl.frequency.setValueAtTime(7000, t); fl.frequency.exponentialRampToValueAtTime(180, t + dur);
    g.gain.setValueAtTime(.22 * v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(fl); fl.connect(g); g.connect(B.music); g.connect(B.rev); s.start(t, Math.random()); s.stop(t + dur + .02);
  },
  tom(B, t, v, hz) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(hz * 1.7, t); o.frequency.exponentialRampToValueAtTime(hz, t + .03);
    g.gain.setValueAtTime(v * .7, t); g.gain.exponentialRampToValueAtTime(.0008, t + .32);
    o.connect(g); g.connect(B.drum); o.start(t); o.stop(t + .35);
    noiseHit(B.drum, t, .12 * v, 'lowpass', 1800, .04, .7); noiseHit(B.rev, t, .08 * v, 'bandpass', hz * 3, .15, 2);
  },
  // stemhapje: een zaagtand door drie klinkerfilters (geen echte stem, geen sample)
  chop(B, t, n, v, vowel = 'e', dur = .22) {
    const F = { a: [730, 1090, 2440], e: [530, 1840, 2480], o: [570, 840, 2410], u: [300, 870, 2240], i: [300, 2200, 2950] }[vowel] || [530, 1840, 2480];
    const hz = mtof(n), o = ac.createOscillator(), o2 = ac.createOscillator(), mix = ac.createGain(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square';
    o.frequency.setValueAtTime(hz * 1.06, t); o.frequency.exponentialRampToValueAtTime(hz, t + .05); o2.frequency.setValueAtTime(hz * 1.06, t); o2.frequency.exponentialRampToValueAtTime(hz, t + .05); o2.detune.value = 8;
    o.connect(mix); o2.connect(mix); mix.gain.value = .5;
    F.forEach((f, i) => { const bp = ac.createBiquadFilter(), bg = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 9 + i * 3; bg.gain.value = [1, .6, .35][i] * 3; mix.connect(bp); bp.connect(bg); bg.connect(g); });
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.setValueAtTime(v, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    g.connect(B.music); const rs = ac.createGain(); rs.gain.value = .5; g.connect(rs); rs.connect(B.rev); g.connect(B.dly);
    noiseHit(B.music, t, v * .25, 'highpass', 3000, .05, .7);   // de h van hey
    [o, o2].forEach(x => { x.start(t); x.stop(t + dur + .03); });
  },
  // het woord 'smegmet', helemaal gesynthetiseerd: een stembron door drie klinkerfilters die per klank verschuiven
  // s (sis) · m (neus) · e · g (plof) · m · e · t (tik)
  word(B, t, n, v, voice = 'zing') {
    const V = { zing: { dur: .46, up: 7, glide: .018, wave: 'sawtooth', breath: .08, dist: 0, rev: .35, dly: .45 },
                grom: { dur: .5, up: -2, glide: .09, wave: 'square', breath: .05, dist: 5, rev: .2, dly: .15 },
                roep: { dur: .3, up: 0, glide: 0, wave: 'square', breath: .12, dist: 9, rev: .3, dly: .35 },
                fluister: { dur: .85, up: 5, glide: .08, wave: 'triangle', breath: .7, dist: 0, rev: .8, dly: .3 } }[voice] || {};
    const T0 = V.dur, at = f => t + f * T0, hz = mtof(n);
    const out = ac.createGain(); out.gain.value = v;
    let dest = out;
    if (V.dist) { const sh = ac.createWaveShaper(); sh.curve = curve(V.dist); sh.connect(out); dest = ac.createGain(); dest.gain.value = .6; dest.connect(sh); }
    // stembron: toon + adem
    const o = ac.createOscillator(), vib = ac.createOscillator(), vg = ac.createGain(), src = ac.createGain(), amp = ac.createGain();
    o.type = V.wave; vib.frequency.value = 5.5; vg.gain.value = voice === 'roep' ? 0 : hz * .012; vib.connect(vg); vg.connect(o.frequency);
    o.frequency.setValueAtTime(hz * (voice === 'grom' ? 1.12 : 1), t); if (voice === 'grom') o.frequency.exponentialRampToValueAtTime(hz, t + .06);
    const h2 = hz * Math.pow(2, V.up / 12), tm = at(.56);
    if (V.glide) { o.frequency.setValueAtTime(hz, tm); o.frequency.exponentialRampToValueAtTime(h2, tm + V.glide); } else o.frequency.setValueAtTime(h2, tm);   // 'met' op een andere toon: de autotune-sprong
    const ns = ac.createBufferSource(), ng = ac.createGain(); ns.buffer = noiseBuf; ns.loop = true; ng.gain.value = V.breath;
    o.connect(src); ns.connect(ng); ng.connect(src); src.connect(amp);
    // voiced-envelop: s is stil, m zacht, e vol, g dicht, m zacht, e vol, dan weg
    const A = amp.gain, seg = [[0, 0], [.15, 0], [.18, .3], [.29, .3], [.32, 1], [.49, 1], [.51, 0], [.55, 0], [.57, .3], [.67, .3], [.7, 1], [.86, .9], [.9, 0]];
    A.setValueAtTime(0, t); for (const [f, a] of seg) A.linearRampToValueAtTime(a, at(f));
    // klinkerfilters: m = neus (laag), e = [530, 1840, 2480]
    const FM = [[280, 1100, 2300], [530, 1840, 2480]], key = [[0, 0], [.3, 1], [.53, 0], [.68, 1]];
    [0, 1, 2].forEach(i => {
      const bp = ac.createBiquadFilter(), bg = ac.createGain(); bp.type = 'bandpass'; bp.Q.value = 7 + i * 3; bg.gain.value = [1, .7, .4][i] * 3.2;
      bp.frequency.setValueAtTime(FM[0][i], t); for (const [f, k] of key) bp.frequency.linearRampToValueAtTime(FM[k][i], at(f) + .02);
      amp.connect(bp); bp.connect(bg); bg.connect(dest);
    });
    noiseHit(dest, t, .55, 'highpass', 5200, T0 * .16, .8);                          // s
    noiseHit(dest, at(.53), .35, 'bandpass', 1900, .03, 3);                          // g
    noiseHit(dest, at(.91), .4, 'highpass', 3600, .025, 1.5);                        // t
    out.connect(B.music); const rs = ac.createGain(), ds = ac.createGain(); rs.gain.value = V.rev; ds.gain.value = V.dly; out.connect(rs); rs.connect(B.rev); out.connect(ds); ds.connect(B.dly);
    const end = t + T0 + .05; [o, vib, ns].forEach(x => { x.start(t); x.stop(end); });
    if (voice === 'roep') { const sd = T0 * .2; INST.chop(B, t - sd * 2, n, v * .5, 'e', sd * .8); INST.chop(B, t - sd, n, v * .55, 'e', sd * .8); }   // sme-sme-smegmet
  },
  shout(B, t, v = 1) {   // per genre een eigen kreet: hey! · uh · ah-ah · oh
    const D = DIR(), r = D.root + D.prog[0];
    if (T.dir === 'reggaeton') { const W = B.at('music', -.35), E = B.at('music', .35);   // een groepje dat 'hey' roept, links en rechts
      INST.chop(W, t, r + 24, .42 * v, 'e', .26); INST.chop(E, t + .012, r + 31, .32 * v, 'e', .24); INST.chop(B, t + .02, r + 36, .22 * v, 'e', .22); }
    else if (T.dir === 'drill') { INST.chop(B, t, r + 12, .55 * v, 'u', .32); INST.chop(B, t + .01, r + 24, .18 * v, 'o', .28); }   // laag gegrom
    else if (T.dir === 'schranz') { const sd = stepDur(); INST.chop(B.at('music', -.4), t, r + 31, .38 * v, 'a', .13); INST.chop(B.at('music', .4), t + sd * 2, r + 31, .38 * v, 'a', .13); }   // ah-ah, links-rechts
    else { const g = B.at('music', 0); INST.chop(g, t, r + 31, .26 * v, 'o', .8); INST.chop(B.at('music', .3), t + .03, r + 38, .12 * v, 'u', .9); }   // downtempo: zacht 'oh' in de galm
  },
  // slot: laatste klap, een akkoord dat lang uitklinkt en het geluid dat langzaam dichtgaat
  ending(B, t) {
    const D = DIR(), r = D.root + D.prog[0], k = D.kick;
    INST.kick(B, t, 1, .4, 0, D);
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(34, t + 1.4);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.7, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + 2.4); o.connect(g); g.connect(B.drum); o.start(t); o.stop(t + 2.5);
    INST.chord(B, t, (SWEET[T.dir] || SWEET.downtempo).map(x => r + 36 + x), 3.6, .42, .35, 'warm');
    INST.crash(B, t, .55); noiseHit(B.rev, t, .45, 'bandpass', 900, 3.2, .7);
    const f = audio.sweep.frequency; f.cancelScheduledValues(t); f.setValueAtTime(20000, t + .05); f.exponentialRampToValueAtTime(260, t + 3.4); f.setValueAtTime(20000, t + 4.3);
  },
  bird(B, t, v) {
    for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) { const s = t + i * (.07 + Math.random() * .05), f = 2600 + Math.random() * 1400; tone(B.rev, s, 'sine', f, f * (1.2 + Math.random() * .3), .06, .05 * v); tone(B.music, s, 'sine', f, f * 1.25, .05, .025 * v); }
  },
  wood(B, t, v, c) {               // houtblok met een doffe ondergrond (downtempo)
    tone(B.drum, t, 'sine', 1150 + c * 300, 1080, .05, .4 * v); noiseHit(B.drum, t, .25 * v, 'bandpass', 1400, .03, 7);
    tone(B.drum, t, 'triangle', 210, 160, .12, .3 * v); noiseHit(B.rev, t, .18 * v, 'bandpass', 1300, .2, 3);
  },
  perc(B, t, v, c, p, ch) {
    const f = Math.pow(2, p / 12);
    if (ch === 'r') INST.rim(B, t, v);
    else if (ch === 'K' || ch === 'S' || ch === 'H') INST.snip(B, t, v * 1.1, c, f * [1, 1, 1, 1.26, .84][Math.random() * 5 | 0], ch);
    else if (ch === 'R') INST.ratel(B, t, v, c, f, 15 / bpm(), 3 + (Math.random() * 3 | 0));
    else if (ch === 'P') {          // een straal die naar beneden schiet
      tone(B.drum, t, 'sawtooth', 3600 * f, 120 * f, .13 + c * .06, .16 * v); tone(B.dly, t, 'sine', 2600 * f, 180 * f, .12, .2 * v); tone(B.drum, t, 'sine', 900 * f, 90 * f, .09, .3 * v);
    } else if (ch === 'Z') {        // ijzer op ijzer, met een slijptol erachteraan
      const sh = ac.createWaveShaper(), g = ac.createGain(); sh.curve = curve(4 + c * 10); g.gain.value = .3; sh.connect(g); g.connect(B.drum); g.connect(B.rev);
      for (const [hz, a, d] of [[523, .4, .2], [837, .3, .16], [1409, .25, .11], [2287, .15, .07]]) tone(sh, t, 'square', hz * f, hz * f * .985, d, a * v); noiseHit(sh, t, .2 * v, 'bandpass', 5200, .09, 3);
    }
    else if (ch === 'm') {
      const o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
      o.type = 'square'; o.frequency.value = 180 * f; m.type = 'square'; m.frequency.value = 620 * f; mg.gain.value = 500 + c * 900;
      m.connect(mg); mg.connect(o.frequency);
      g.gain.setValueAtTime(.16 * v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .14);
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
      o.connect(hp); hp.connect(g); g.connect(B.drum); g.connect(B.dly); o.start(t); m.start(t); o.stop(t + .16); m.stop(t + .16);
    } else if (ch === 'b') {        // bombo: diepe handtrom met vel
      tone(B.drum, t, 'sine', 95 * f, 62 * f, .42, .75 * v); tone(B.drum, t, 'sine', 150 * f, 120 * f, .12, .2 * v); noiseHit(B.drum, t, .14 * v, 'lowpass', 700, .06, .8);
    } else if (ch === 'g') {        // güiro: een korte schraap
      for (let i = 0; i < 4; i++) noiseHit(B.drum, t + i * .012, (.12 + i * .02) * v, 'bandpass', 3800 + i * 300, .014, 4);
    } else if (ch === 't') {        // timbale: hoog vel met metalen ring
      tone(B.drum, t, 'sine', 440 * f, 400 * f, .2, .38 * v); noiseHit(B.drum, t, .18 * v, 'bandpass', 3200, .08, 6); noiseHit(B.rev, t, .1 * v, 'bandpass', 2500, .2, 3);
    } else if (ch === 'w') {        // koebel
      const g = ac.createGain(), bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1000; bp.Q.value = 2;
      for (const hz of [540, 800]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = hz * f; o.connect(bp); o.start(t); o.stop(t + .2); }
      g.gain.setValueAtTime(.2 * v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .18); bp.connect(g); g.connect(B.drum);
    } else if (ch === 'c' || ch === 'h') {
      const hz = (ch === 'c' ? 210 : 330) * f;
      tone(B.drum, t, 'sine', hz * 1.25, hz, ch === 'c' ? .24 : .15, .5 * v);
      noiseHit(B.drum, t, .07 * v, 'bandpass', 2600, .015, 2);
      if (c > .5) noiseHit(B.rev, t, .1 * v, 'bandpass', hz * 3, .1, 3);
    } else { noiseHit(B.drum, t, .16 * v, 'bandpass', 6000, .05 + c * .03, 1.5); }
  },
  bass(B, t, midi, v, c, D, sd, accent, prevHz) {
    const hz = mtof(midi), style = D.bass;
    const g = ac.createGain(), sh = ac.createWaveShaper(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; sh.curve = curve(2.2 + c * 6);
    sh.connect(lp); lp.connect(g); g.connect(B.music);
    let dur, oscs = [];
    if (style === 'roll') {                 // rollende 16e: sub + vierkant, kort en strak
      dur = sd * .92;
      const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.type = 'sine'; o2.type = 'square';
      o1.frequency.value = hz; o2.frequency.value = hz; const g2 = ac.createGain(); g2.gain.value = .25 + c * .3;
      o1.connect(sh); o2.connect(g2); g2.connect(sh); oscs = [o1, o2];
      lp.frequency.setValueAtTime(260 + c * 900 + (accent ? 500 : 0), t); lp.frequency.exponentialRampToValueAtTime(140, t + dur);
    } else if (style === '808') {           // 808 met glijders naar de buurtoon
      dur = sd * 3.2;
      const o = ac.createOscillator(); o.type = 'sine';
      if (prevHz && prevHz !== hz) { o.frequency.setValueAtTime(prevHz, t); o.frequency.exponentialRampToValueAtTime(hz, t + (D.glide || .08)); }
      else { o.frequency.setValueAtTime(hz * 1.8, t); o.frequency.exponentialRampToValueAtTime(hz, t + .04); }
      sh.curve = curve(3.6 + c * 6);   // vetter: meer boventonen, ook hoorbaar op kleine speakers
      o.connect(sh); oscs = [o]; lp.frequency.value = 900 + c * 2500;
    } else if (style === 'rumble') {        // rommelende techno-bas
      dur = sd * 1.6;
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz;
      const s = ac.createOscillator(); s.type = 'sine'; s.frequency.value = hz; const sg = ac.createGain(); sg.gain.value = .7;
      o.connect(sh); s.connect(sg); sg.connect(g); oscs = [o, s]; lp.Q.value = 4;
      lp.frequency.setValueAtTime(220 + c * 900, t); lp.frequency.exponentialRampToValueAtTime(90, t + dur);
    } else if (style === 'round') {         // warme ronde bas die doorrolt
      dur = sd * 2.6;
      const o = ac.createOscillator(), s2 = ac.createOscillator(), sg = ac.createGain(); o.type = 'triangle'; s2.type = 'sine'; sg.gain.value = .8;
      if (prevHz && prevHz !== hz) { o.frequency.setValueAtTime(prevHz, t); o.frequency.exponentialRampToValueAtTime(hz, t + .05); s2.frequency.setValueAtTime(prevHz, t); s2.frequency.exponentialRampToValueAtTime(hz, t + .05); }
      else { o.frequency.value = hz; s2.frequency.value = hz; }
      sh.curve = curve(1.4 + c * 3); o.connect(sh); s2.connect(sg); sg.connect(g); oscs = [o, s2];
      lp.frequency.setValueAtTime(420 + c * 900 + (accent ? 300 : 0), t); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    } else if (style === 'omgekeerd') {     // zwelt aan vanuit het niets en wordt afgekapt door de volgende stamp
      dur = sd * 1.9; const nb = ac.createGain(); nb.gain.value = .5;
      for (const [ty, m, a] of [['sawtooth', 1, .5], ['square', 1, .35], ['sawtooth', 2, .28]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(hz * m * .97, t); o.frequency.linearRampToValueAtTime(hz * m, t + dur * .5); og.gain.value = a; o.connect(og); og.connect(sh); oscs.push(o); }
      sh.curve = curve(5 + c * 9); lp.Q.value = 3; lp.frequency.setValueAtTime(140, t); lp.frequency.exponentialRampToValueAtTime(900 + c * 2600 + (accent ? 900 : 0), t + dur * .9);
      g.gain.setValueAtTime(.02, t); g.gain.exponentialRampToValueAtTime(v * .8, t + dur * .82); g.gain.setValueAtTime(v * .8, t + dur - .015); g.gain.linearRampToValueAtTime(0, t + dur);
      oscs.forEach(o => { o.start(t); o.stop(t + dur + .02); }); return hz;
    } else if (style === 'reese') {         // drie ontstemde zagen die tegen elkaar in malen, door een filter dat kauwt
      dur = sd * (accent ? 5.6 : 2.8); const lfo = ac.createOscillator(), lg = ac.createGain(), nt = ac.createBiquadFilter(); nt.type = 'notch'; nt.Q.value = 1.6; nt.frequency.setValueAtTime(350, t); nt.frequency.exponentialRampToValueAtTime(1500, t + dur);
      for (const [m, d, a] of [[1, -24, .42], [1, 21, .42], [2, 9, .2], [.5, 0, .4]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = m === .5 ? 'sine' : 'sawtooth'; o.detune.value = d; o.frequency.value = hz * m * (m === .5 ? 2 : 1); og.gain.value = a; o.connect(og); og.connect(sh); oscs.push(o); }
      sh.curve = curve(3 + c * 9); lfo.type = 'sine'; lfo.frequency.value = bpm() / 60 * (accent ? 3 : 2); lg.gain.value = 260 + c * 900; lfo.connect(lg); lg.connect(lp.frequency); oscs.push(lfo); lp.Q.value = 5; lp.frequency.setValueAtTime(420 + c * 1300, t);
      sh.disconnect(); sh.connect(nt); nt.connect(lp); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * .8, t + .01); g.gain.setValueAtTime(v * .7, t + dur * .85); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      oscs.forEach(o => { o.start(t); o.stop(t + dur + .02); }); return hz;
    } else if (style === 'muur') {          // terror: een zoemende transformator, kort en plat
      dur = sd * .95; const m = ac.createOscillator(), mg = ac.createGain(); m.type = 'square'; m.frequency.value = hz * 1.5; mg.gain.value = hz * (1 + c * 5); m.connect(mg); oscs.push(m);
      for (const [ty, k2, a] of [['square', 1, .6], ['sawtooth', 2, .4]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = ty; o.frequency.value = hz * k2; mg.connect(o.frequency); og.gain.value = a; o.connect(og); og.connect(sh); oscs.push(o); }
      sh.curve = curve(9 + c * 16); lp.Q.value = 2; lp.frequency.setValueAtTime(700 + c * 2600, t); lp.frequency.exponentialRampToValueAtTime(380, t + dur);
    } else if (style === 'donk') {          // bounce: een holle, houten plop die van boven naar beneden stuitert
      dur = sd * 1.7;
      const o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), u = ac.createOscillator(), ug = ac.createGain(); o.type = 'sine'; m.type = 'sine'; u.type = 'triangle';
      o.frequency.setValueAtTime(hz * 3.2, t); o.frequency.exponentialRampToValueAtTime(hz * 2, t + .045); m.frequency.value = hz * 3; u.frequency.value = hz; ug.gain.value = .55;
      mg.gain.setValueAtTime(hz * (5 + c * 9), t); mg.gain.exponentialRampToValueAtTime(hz * .25, t + dur * .75); m.connect(mg); mg.connect(o.frequency);
      o.connect(sh); u.connect(ug); ug.connect(sh); oscs = [o, m, u]; lp.Q.value = 2; lp.frequency.setValueAtTime(1500 + c * 3200 + (accent ? 900 : 0), t); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    } else {                                // pluck (house)
      dur = sd * 1.8;
      for (const [ty, det] of [['sawtooth', -9], ['square', 9]]) { const o = ac.createOscillator(); o.type = ty; o.frequency.value = hz * 2; o.detune.value = det; o.connect(sh); oscs.push(o); }
      lp.Q.value = 6; lp.frequency.setValueAtTime(600 + c * 2400 + (accent ? 800 : 0), t); lp.frequency.exponentialRampToValueAtTime(160, t + dur * .7);
    }
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    oscs.forEach(o => { o.start(t); o.stop(t + dur + .03); });
    return hz;
  },
  strum(B, t, notes, dur, v, c) {   // getokkeld (charango-achtig): snaren net na elkaar, helder en kort — één filter voor alle snaren
    const lp = ac.createBiquadFilter(), out = ac.createGain(), rs = ac.createGain(); lp.type = 'lowpass'; lp.Q.value = 1.5;
    lp.frequency.setValueAtTime(3800 + c * 3000, t); lp.frequency.exponentialRampToValueAtTime(800, t + .4);
    lp.connect(out); out.connect(B.music); rs.gain.value = .45; out.connect(rs); rs.connect(B.rev);
    const end = t + Math.min(dur, .9);
    notes.slice().sort((a, b) => a - b).forEach((n, i) => {
      const s = t + i * (.016 + Math.random() * .006), o = ac.createOscillator(), g = ac.createGain(); o.type = i % 2 ? 'sawtooth' : 'triangle'; o.frequency.value = mtof(n); o.detune.value = (Math.random() - .5) * 8;
      g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(v * (i % 2 ? .3 : .55), s + .004); g.gain.exponentialRampToValueAtTime(.0008, end);
      o.connect(g); g.connect(lp); o.start(s); o.stop(end + .05);
    });
  },
  keys(B, t, notes, dur, v, c) {    // latin piano: korte heldere aanslag
    for (const n of notes) {
      const hz = mtof(n), g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600 + c * 3000, t); lp.frequency.exponentialRampToValueAtTime(900, t + .5);
      for (const [ty, m, a] of [['sine', 1, 1], ['triangle', 2, .35], ['sine', 3, .12]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = ty; o.frequency.value = hz * m; og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + .3); }
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * .5, t + .003); g.gain.exponentialRampToValueAtTime(v * .2, t + .12); g.gain.exponentialRampToValueAtTime(.0008, t + dur + .25);
      lp.connect(g); g.connect(B.music); const rs = ac.createGain(); rs.gain.value = .3; g.connect(rs); rs.connect(B.rev);
    }
    noiseHit(B.music, t, v * .08, 'bandpass', 2500, .02, 2);
  },
  chord(B, t, notes, dur, v, c, kind) {       // donker, wiebelend (tape), met adem en ruis — niet zoet
    if (kind === 'strum') return INST.strum(B, t, notes, dur, v, c);
    if (kind === 'keys') return INST.keys(B, t, notes, dur, v, c);
    if (kind === 'super') {          // een breed koor van zagen dat wegpompt op de stamp
      const f = ac.createBiquadFilter(), g = ac.createGain(), rs = ac.createGain(); f.type = 'lowpass'; f.Q.value = 1; f.frequency.setValueAtTime(2400 + c * 5000, t); f.frequency.exponentialRampToValueAtTime(900 + c * 1500, t + dur);
      for (const n of notes) for (const d of [-17, -5, 6, 16]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + .12); }
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * .16, t + .008); g.gain.setValueAtTime(v * .15, t + dur * .7); g.gain.exponentialRampToValueAtTime(.0008, t + dur + .1); f.connect(g); g.connect(B.music); rs.gain.value = .5; g.connect(rs); rs.connect(B.rev); g.connect(B.dly); return;
    }
    const f = ac.createBiquadFilter(), g = ac.createGain(), sh = ac.createWaveShaper();
    sh.curve = curve(1.6 + c * 5); f.type = 'lowpass';
    const stab = kind === 'stab';
    if (stab) {
      f.Q.value = 7; f.frequency.setValueAtTime(500 + c * 2600, t); f.frequency.exponentialRampToValueAtTime(140 + c * 300, t + dur * .7);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    } else {
      f.Q.value = 2.5; f.frequency.setValueAtTime(200 + c * 800, t); f.frequency.linearRampToValueAtTime((kind === 'dark' ? 320 : 520) + c * 1500, t + dur * .6); f.frequency.linearRampToValueAtTime(180 + c * 600, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .6); g.gain.setValueAtTime(v, t + Math.max(.7, dur - .1)); g.gain.exponentialRampToValueAtTime(.0008, t + dur + .6);
    }
    const wow = ac.createOscillator(), wg = ac.createGain(); wow.frequency.value = .25 + Math.random() * .5; wg.gain.value = (stab ? 2 : 4) + rawOf() * (stab ? 8 : 18);   // gewiebel alleen als je hem rauw zet wow.connect(wg); wow.start(t); wow.stop(t + dur + .7);
    for (const n of notes) for (const det of [-6 - rawOf() * 14, 0, 5 + rawOf() * 11]) {
      const o = ac.createOscillator(); o.type = det === 0 ? 'square' : 'sawtooth';
      o.frequency.value = mtof(n); o.detune.value = det + (Math.random() - .5) * 8; wg.connect(o.detune); o.connect(f); o.start(t); o.stop(t + dur + .7);
    }
    if (stab) {     // metalen glans (FM)
      const m = ac.createOscillator(), mg = ac.createGain(), o = ac.createOscillator(), og = ac.createGain(), hz = mtof(notes[0] + 24);
      o.frequency.value = hz; m.frequency.value = hz * 1.414; mg.gain.value = 300 + c * 900; m.connect(mg); mg.connect(o.frequency);
      og.gain.setValueAtTime(v * .22, t); og.gain.exponentialRampToValueAtTime(.0008, t + dur * .8);
      o.connect(og); og.connect(B.music); og.connect(B.dly); o.start(t); m.start(t); o.stop(t + dur); m.stop(t + dur);
    } else noiseHit(B.music, t, v * .14, 'bandpass', 700 + c * 1500, dur, 5);   // adem
    if (!stab) {   // vlak: een zachte sub-octaaf eronder voor body
      const so = ac.createOscillator(), sg = ac.createGain(); so.type = 'triangle'; so.frequency.value = mtof(notes[0] - 12);
      sg.gain.setValueAtTime(.0001, t); sg.gain.exponentialRampToValueAtTime(v * .35, t + .6); sg.gain.setValueAtTime(v * .35, t + Math.max(.7, dur - .1)); sg.gain.exponentialRampToValueAtTime(.0008, t + dur + .6);
      so.connect(sg); sg.connect(g); so.start(t); so.stop(t + dur + .7);
    }
    f.connect(sh); sh.connect(g); g.connect(B.music);
    const rs = ac.createGain(); rs.gain.value = stab ? .5 : .9; g.connect(rs); rs.connect(B.rev);
    if (stab) g.connect(B.dly);
  },
  // melodie: korte hoge noten; per genre een eigen kleur (bel, pluck, acid, glijdend)
  lead(B, t, n, dur, v, c, D, prevHz) {
    const hz = mtof(n), kind = D.lead, g = ac.createGain(), f = ac.createBiquadFilter(), end = t + dur;
    f.type = 'lowpass'; g.connect(B.music);
    const ds = ac.createGain(); ds.gain.value = .45; g.connect(ds); ds.connect(B.dly); const rs = ac.createGain(); rs.gain.value = .35; g.connect(rs); rs.connect(B.rev);
    const oscs = [];
    if (kind === 'flute') {          // ademende fluit (quena-achtig): sinus met lucht en vibrato, glijdt soms naar de toon
      const o = ac.createOscillator(), o2 = ac.createOscillator(), og2 = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(); o.type = 'sine'; o2.type = 'triangle'; og2.gain.value = .25;
      if (prevHz && prevHz !== hz && Math.random() < .5) { o.frequency.setValueAtTime(prevHz, t); o.frequency.exponentialRampToValueAtTime(hz, t + .09); o2.frequency.setValueAtTime(prevHz * 2, t); o2.frequency.exponentialRampToValueAtTime(hz * 2, t + .09); }
      else { o.frequency.value = hz; o2.frequency.value = hz * 2; }
      vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz * .012, t + Math.min(.4, dur)); vib.connect(vg); vg.connect(o.frequency);
      o.connect(f); o2.connect(og2); og2.connect(f); oscs.push(o, o2, vib); f.frequency.value = 3500;
      const br = noiseHit(f, t, v * .22, 'bandpass', hz * 2, Math.max(.2, dur), 4);
      dur = Math.max(dur, .35); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .05); g.gain.setValueAtTime(v * .9, t + dur * .7); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      const sh0 = ac.createWaveShaper(); sh0.curve = curve(1.2); f.connect(sh0); sh0.connect(g);
      oscs.forEach(x => { x.start(t); x.stop(t + dur + .05); }); return hz;
    }
    if (kind === 'tune') {           // autotune-achtige lead: harde sprongen tussen de tonen, klinkerkleur — zij-slider: zacht (soepel) ↔ rauw (hard knippend, vuiler)
      const r = rawOf(), snap = lerp(.07, .012, r), F = r > .5 ? [730, 1090, 2440] : [570, 840, 2410];
      const mix = ac.createGain(); mix.gain.value = .45;
      for (const [ty, det] of [['sawtooth', -6], ['square', 6]]) {
        const o = ac.createOscillator(); o.type = ty; o.detune.value = det;
        if (prevHz && prevHz !== hz) { o.frequency.setValueAtTime(prevHz, t); o.frequency.exponentialRampToValueAtTime(hz * (1 + r * .025), t + snap); o.frequency.exponentialRampToValueAtTime(hz, t + snap + .03); }
        else o.frequency.value = hz;
        o.connect(mix); oscs.push(o);
      }
      F.forEach((ff, i) => { const bp = ac.createBiquadFilter(), bg = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = 7 + i * 2; bg.gain.value = [1, .55, .3][i] * 3; mix.connect(bp); bp.connect(bg); bg.connect(f); });
      f.frequency.value = 5000; dur = Math.max(dur, .18);
      const sh0 = ac.createWaveShaper(); sh0.curve = curve(1.3 + r * 4); f.connect(sh0); sh0.connect(g);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * 1.1, t + .01); g.gain.setValueAtTime(v, t + dur * .75); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      oscs.forEach(x => { x.start(t); x.stop(t + dur + .05); }); return hz;
    }
    if (kind === 'gil' || kind === 'hoover') {     // gil: een zaag die door een fluitend filter wordt geperst · hoover: een stofzuiger die in de toon valt
      const gil = kind === 'gil', from = gil ? (prevHz || hz * .75) : hz * 1.7, bp = ac.createBiquadFilter(), s1 = ac.createWaveShaper(), dg = ac.createGain(); s1.curve = curve((gil ? 7 : 4) + c * 12); dur = Math.max(dur, .1);
      for (const [ty, m, d, a] of gil ? [['sawtooth', 1, -5, .5], ['square', 1, 6, .35]] : [['sawtooth', 1, -26, .32], ['sawtooth', 1, 23, .32], ['sawtooth', 2, 8, .2], ['square', .5, 0, .35]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = ty; o.detune.value = d; o.frequency.setValueAtTime(from * m, t); o.frequency.exponentialRampToValueAtTime(hz * m, t + (gil ? .035 : .07)); og.gain.value = a; o.connect(og); og.connect(s1); oscs.push(o); }
      bp.type = 'bandpass'; bp.Q.value = gil ? 5 : 1; bp.frequency.setValueAtTime(gil ? 900 : 1500, t); bp.frequency.exponentialRampToValueAtTime((gil ? 2600 : 1100) + c * 2200, t + Math.min(.12, dur * .5)); bp.frequency.exponentialRampToValueAtTime(gil ? 1300 : 700, end + .02); dg.gain.value = gil ? .28 : .5; s1.connect(bp); s1.connect(dg); dg.connect(f); bp.connect(f); f.frequency.value = 7500;
      f.connect(g); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * .62, t + .006); g.gain.setValueAtTime(v * .55, t + dur * .8); g.gain.exponentialRampToValueAtTime(.0008, t + dur); oscs.forEach(x => { x.start(t); x.stop(t + dur + .03); }); return hz;
    }
    if (kind === 'bell') {           // zachte bel (FM)
      const o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(); o.type = 'sine'; o.frequency.value = hz; m.frequency.value = hz * 3.5;
      mg.gain.setValueAtTime(hz * (1.2 + c * 2), t); mg.gain.exponentialRampToValueAtTime(hz * .05, t + .4); m.connect(mg); mg.connect(o.frequency); o.connect(f); oscs.push(o, m);
      f.frequency.value = 6000; dur = Math.max(dur, .5);
    } else if (kind === 'acid') {    // snerpende acid-lijn
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz; o.connect(f); oscs.push(o);
      f.Q.value = 12 + c * 8; f.frequency.setValueAtTime(400 + c * 5000 + v * 3000, t); f.frequency.exponentialRampToValueAtTime(300, t + dur);
    } else {                         // pluck of glijdend
      for (const [ty, det] of [['square', -7], ['sawtooth', 7]]) {
        const o = ac.createOscillator(); o.type = ty; o.detune.value = det;
        if (kind === 'glide' && prevHz && prevHz !== hz) { o.frequency.setValueAtTime(prevHz, t); o.frequency.exponentialRampToValueAtTime(hz, t + .07); } else o.frequency.value = hz;
        o.connect(f); oscs.push(o);
      }
      f.Q.value = 4; f.frequency.setValueAtTime(1800 + c * 5000, t); f.frequency.exponentialRampToValueAtTime(kind === 'glide' ? 1400 : 500, t + dur);
    }
    const sh = ac.createWaveShaper(); sh.curve = curve(1.3 + c * 3); f.connect(sh); sh.connect(g);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    oscs.forEach(o => { o.start(t); o.stop(t + dur + .05); });
    return hz;
  },
  // de trein: rail-voegen, dieselgerommel en een hoorn (alleen in schranz, als climax)
  clack(B, t, v) {
    noiseHit(B.drum, t, .5 * v, 'bandpass', 2600, .05, 5); noiseHit(B.drum, t + .012, .3 * v, 'bandpass', 4100, .04, 6);
    tone(B.drum, t, 'sine', 110, 55, .09, .7 * v);
    for (const hz of [870, 1290]) tone(B.music, t, 'square', hz, hz * .97, .05, .06 * v);
  },
  rumble(B, t, T1, v) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), sh = ac.createWaveShaper(), am = ac.createOscillator(), amg = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.setValueAtTime(36, t); o.frequency.linearRampToValueAtTime(52, T1); o2.frequency.setValueAtTime(36.7, t); o2.frequency.linearRampToValueAtTime(53, T1);
    f.type = 'lowpass'; f.frequency.setValueAtTime(140, t); f.frequency.exponentialRampToValueAtTime(900, T1); f.Q.value = 2; sh.curve = curve(6);
    am.frequency.setValueAtTime(2, t); am.frequency.exponentialRampToValueAtTime(14, T1); amg.gain.value = .35 * v;   // wielen die steeds sneller gaan
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55 * v, T1 - .05); g.gain.setValueAtTime(0, T1);
    am.connect(amg); amg.connect(g.gain); o.connect(f); o2.connect(f); f.connect(sh); sh.connect(g); g.connect(B.drum);
    const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = noiseBuf; n.loop = true; nf.type = 'lowpass'; nf.frequency.value = 400;
    ng.gain.setValueAtTime(.0001, t); ng.gain.exponentialRampToValueAtTime(.4 * v, T1 - .05); ng.gain.setValueAtTime(0, T1); n.connect(nf); nf.connect(ng); ng.connect(B.drum);
    [o, o2, am, n].forEach(x => { x.start(t); x.stop(T1 + .05); });
  },
  horn(B, t, dur, v) {
    const f = ac.createBiquadFilter(), g = ac.createGain(), sh = ac.createWaveShaper(); f.type = 'lowpass'; f.frequency.value = 2600; f.Q.value = 1.5; sh.curve = curve(3);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.26 * v, t + .06); g.gain.setValueAtTime(.26 * v, t + dur - .08); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    for (const hz of [277, 330, 415]) for (const d of [-8, 8]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz, t); o.frequency.setValueAtTime(hz, t + dur * .7); o.frequency.exponentialRampToValueAtTime(hz * .94, t + dur);
      o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + .02);
    }
    f.connect(sh); sh.connect(g); g.connect(B.music); const rs = ac.createGain(); rs.gain.value = .6; g.connect(rs); rs.connect(B.rev);
  },
  // diepte: een zuivere sub onder alles plus een warm, breed, langzaam ademend bed — maakt het geheel vol
  depth(B, t, n, dur, v, c) {
    const hz = mtof(n), end = t + dur, att = Math.min(.25, dur * .15);
    const sub = ac.createOscillator(), sg = ac.createGain(); sub.type = 'sine'; sub.frequency.value = hz;
    sg.gain.setValueAtTime(.0001, t); sg.gain.exponentialRampToValueAtTime(v * .45, t + att); sg.gain.setValueAtTime(v * .45, end - .05); sg.gain.exponentialRampToValueAtTime(.0008, end + .25);
    sub.connect(sg); sg.connect(B.music); sub.start(t); sub.stop(end + .3);
    const f = ac.createBiquadFilter(), g = ac.createGain(), sh = ac.createWaveShaper(); f.type = 'lowpass'; f.Q.value = .8; sh.curve = curve(1.2 + c * 3);
    f.frequency.setValueAtTime(220 + c * 500, t); f.frequency.linearRampToValueAtTime(420 + c * 1400, t + dur * .55); f.frequency.linearRampToValueAtTime(240 + c * 600, end);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * .38, t + Math.min(1.2, dur * .4)); g.gain.setValueAtTime(v * .38, end - .05); g.gain.exponentialRampToValueAtTime(.0008, end + .6);
    for (const [mul, det] of [[2, -9], [3, 6]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz * mul; o.detune.value = det; o.connect(f); o.start(t); o.stop(end + .7); }
    f.connect(sh); sh.connect(g); g.connect(B.music);
    const rs = ac.createGain(); rs.gain.value = .7; g.connect(rs); rs.connect(B.rev);
  },
  // textuur: een bed dat de hele cel doorloopt, met aan het eind een opbouw naar de volgende cel
  bed(B, t, dur, v, c, D, riser) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true;
    const kind = D.tex;
    if (kind === 'rumble') { fl.type = 'lowpass'; fl.frequency.value = 150 + c * 250; fl.Q.value = 3; v *= 1.6; }
    else if (kind === 'vinyl') { fl.type = 'highpass'; fl.frequency.value = 2500; v *= .35; }
    else if (kind === 'noise') { fl.type = 'bandpass'; fl.frequency.value = 900 + c * 2000; fl.Q.value = 1.5; v *= .55; }
    else if (kind === 'rain') {      // regenstok: zacht ruisend, golft langzaam aan en af
      fl.type = 'bandpass'; fl.frequency.value = 4200 + c * 2000; fl.Q.value = .9; v *= .5;
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .12 + Math.random() * .1; lg.gain.value = v * .6; lfo.connect(lg); lg.connect(g.gain); lfo.start(t); lfo.stop(t + dur + .3);
    }
    else { fl.type = 'highpass'; fl.frequency.value = 5500; v *= .45; }
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .8);
    g.gain.setValueAtTime(v, t + Math.max(.9, dur - .3)); g.gain.exponentialRampToValueAtTime(.0008, t + dur + .2);
    s.connect(fl); fl.connect(g); g.connect(B.music); s.start(t, Math.random()); s.stop(t + dur + .3);
    {   // obscure drone: een resonerende kam op de grondtoon
      const src = ac.createBufferSource(), lp2 = ac.createBiquadFilter(), inG = ac.createGain(), dl = ac.createDelay(.1), fb = ac.createGain(), dg = ac.createGain();
      src.buffer = noiseBuf; src.loop = true; lp2.type = 'lowpass'; lp2.frequency.value = 1400; inG.gain.value = .06;
      dl.delayTime.value = 1 / mtof(D.root + 24); fb.gain.value = .92;
      src.connect(lp2); lp2.connect(inG); inG.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(dg);
      const dv = v * (.35 + c * .5);
      dg.gain.setValueAtTime(.0001, t); dg.gain.exponentialRampToValueAtTime(dv, t + 1.5); dg.gain.setValueAtTime(dv, t + Math.max(1.6, dur - .3)); dg.gain.exponentialRampToValueAtTime(.0008, t + dur + .3);
      dg.connect(B.music); dg.connect(B.rev); src.start(t, Math.random()); src.stop(t + dur + .4);
    }
    if (riser && dur > 3) {
      const rd = Math.min(dur * .5, 60 / bpm() * 8), rt = t + dur - rd;
      const r = ac.createBufferSource(), rf = ac.createBiquadFilter(), rg = ac.createGain();
      r.buffer = noiseBuf; r.loop = true; rf.type = 'bandpass'; rf.Q.value = 2.5;
      rf.frequency.setValueAtTime(300, rt); rf.frequency.exponentialRampToValueAtTime(7000, t + dur);
      rg.gain.setValueAtTime(.0001, rt); rg.gain.exponentialRampToValueAtTime(.22 * (.5 + c), t + dur - .01); rg.gain.setValueAtTime(0, t + dur);
      r.connect(rf); rf.connect(rg); rg.connect(B.music); rg.connect(B.rev); r.start(rt); r.stop(t + dur + .02);
    }
  },
  crackle(B, t, sd, v) { for (let i = 0; i < 2; i++) if (Math.random() < .55) noiseHit(B.music, t + Math.random() * sd, (.02 + Math.random() * .04) * v * 3, 'highpass', 2500 + Math.random() * 4000, .004, .7); },
  drop(B, t, v) {               // de klap na een climax: diepe val + crash
    const o = ac.createOscillator(), g = ac.createGain(), sh = ac.createWaveShaper(); sh.curve = curve(3);
    o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(27, t + 1.3);
    g.gain.setValueAtTime(.8 * (.5 + v * .5), t); g.gain.exponentialRampToValueAtTime(.0008, t + 1.9);
    o.connect(sh); sh.connect(g); g.connect(B.drum); o.start(t); o.stop(t + 2);
    noiseHit(B.drum, t, .38 * (.5 + v * .5), 'highpass', 3200, 1.9, .5); noiseHit(B.rev, t, .5, 'bandpass', 1100, 2.6, .6);
    INST.crash(B, t, .62); INST.sweepDown(B, t + .05, 60 / bpm() * 4, .8);
    duck(t, .9, .5);   // de muziek maakt even plaats voor de boem
  },
  impact(B, t, v) {
    if (metalBuf) INST.crash(B, t, v);
    else { noiseHit(B.drum, t, .4 * v, 'highpass', 2500, 1.3, .6); noiseHit(B.rev, t, .5 * v, 'highpass', 1800, 1.6, .6); }
  },
};

/* ================= 5. sequencer ================= */
let T = null;                 // het nummer
const bpm = () => T.bpm;
const DIR = () => DIRS[T.dir];
const stepDur = () => 60 / T.bpm / 4;
const LOOK = .25;   // ver genoeg vooruit plannen dat een haperend beeld (drop, telefoon) nooit een noot kost
let play = null, flashAt = -9, pausedAt = null;              // { bus, startStep, endStep, step, nextT, t0, prevHz:{} }

function secSteps(s) { return s.bars * 16; }
// cellen mogen over elkaar schuiven (s.ov maten): de volgende begint dan eerder, beide klinken samen
const ovOf = (i) => i > 0 ? Math.min(T.sections[i].ov || 0, Math.floor(Math.min(T.sections[i].bars, T.sections[i - 1].bars) / 2)) : 0;
function secStarts() { const st = []; let acc = 0; T.sections.forEach((s, i) => { acc -= ovOf(i) * 16; st.push(acc); acc += secSteps(s); }); return st; }
function totalSteps() { const st = secStarts(), n = T.sections.length; return n ? st[n - 1] + secSteps(T.sections[n - 1]) : 0; }
function secsAt(abs) { const st = secStarts(), out = [], N = T.sections.length; T.sections.forEach((s, i) => { if (abs >= st[i] && abs < st[i] + secSteps(s)) out.push({ i, local: abs - st[i], start: st[i], nl: i + 1 < N ? st[i + 1] - st[i] : secSteps(s) }); }); return out; }   // nl = waar (lokaal) de volgende cel begint
function stepToSec(abs) { const a = secsAt(abs); return a.length ? a[a.length - 1] : null; }   // de nieuwste cel telt voor de afspeelkop
function startPlay(fromSec = 0, onEnd = null, fromStep = null, atT = null, keepCam = false) {
  audio(); stopPlay(true, keepCam, atT);
  if (audio.sweep) { const f = audio.sweep.frequency; f.cancelScheduledValues(ac.currentTime); f.setValueAtTime(20000, ac.currentTime); }   // na een slot meteen weer open
  if (!T.sections.length) return;
  let start = fromSec > 0 ? (secStarts()[fromSec] || 0) : 0;
  if (fromStep !== null) { start = clamp(fromStep - fromStep % 4, 0, Math.max(0, totalSteps() - 1)); }
  pausedAt = null;
  const t0 = atT !== null && atT > ac.currentTime + .02 ? atT : ac.currentTime + .08;
  play = { bus: newPlayBus(), startStep: start, endStep: totalSteps(), step: start, nextT: t0, t0, prevHz: {}, onEnd, started: new Set() };
  audio.dl.delayTime.setValueAtTime(stepDur() * 3, ac.currentTime); if (audio.dl2) audio.dl2.delayTime.setValueAtTime(stepDur(), ac.currentTime);
  ui.playState(true);
}
function stopPlay(silent, keepCam, at) {
  if (!play) return;
  play.bus.kill(at); const cb = play.onEnd; play = null;
  if (!keepCam && curCam && !curCam.fits && cam.pan === null) { cam.pan = curCam.x; cam.py = curCam.y; }
  if (audio.ten) { audio.ten.frequency.cancelScheduledValues(ac.currentTime); audio.ten.frequency.setTargetAtTime(10, ac.currentTime, .04); }
  if (audio.sweep) { audio.sweep.frequency.cancelScheduledValues(ac.currentTime); audio.sweep.frequency.setTargetAtTime(20000, ac.currentTime, .02); }
  if (!silent) ui.playState(false);
  if (cb && !silent) cb(false);
}
function tick() {
  if (!play) return;
  const sd = stepDur();
  while (play.nextT < ac.currentTime + LOOK) {
    if (play.step >= play.endStep) {           // einde van het nummer
      const p = play, endAt = p.nextT;
      play = null;
      INST.ending(p.bus, endAt); flashAt = endAt;   // een echt slot: laatste klap en uitklinken
      setTimeout(() => { p.bus.kill(); if (!play) ui.playState(false); if (p.onEnd) p.onEnd(true); if (!play && rec.state === 'rec' && rec.finish) rec.finish(); }, Math.max(0, (endAt - ac.currentTime) * 1000) + 4600);
      return;
    }
    scheduleStep(play.step, play.nextT, sd);
    play.step++; play.nextT += sd;
    if (play.loop && play.step >= play.loop.b) play.step = play.loop.a;   // bel op herhaling
  }
}
function scheduleStep(abs, t, sd) {
  const all = secsAt(abs);
  all.forEach((at, k) => {   // bij overlap klinken beide cellen; wat de nieuwe cel ook heeft, laat de oude los
    const newer = all.slice(k + 1).map(a => T.sections[a.i]);
    scheduleSec(at, abs, t, sd, L => newer.some(ns => ns.layers.some(x => x.type === L.type)));
  });
}
function scheduleSec(at, abs, t, sd, handedOver) {
  const DD = DIR(), D = DD, sec = T.sections[at.i], next = T.sections[at.i + 1] || null;
  const s = at.local % 16, bar = (at.local / 16) | 0, lastBar = bar === sec.bars - 1;
  const barAbs = ((abs) / 16) | 0;
  const sw = s % 2 ? sd * D.swing * .45 : 0, tt = t + sw;
  const fx = sec.fx || '', root = D.root + D.prog[barAbs % D.prog.length] + (fx === 'up' ? 2 : 0);   // 'up': de laatste klap een toon hoger
  const B = play.bus;
  // verrassingen (komeet): halftempo, schijn-drop, stilte vlak voor de klap, tape-stop
  const half = fx === 'half', sP = half ? (at.local >> 1) % 16 : s;
  const gapNow = fx === 'gap' && at.local >= at.nl - 4;
  const fakeNow = fx === 'fake' && at.local >= 16;
  if (fx === 'fake' && at.local === Math.max(0, at.nl - 8)) INST.revCym(B, t, t + 8 * sd, .9);
  if (fx === 'gap' && at.local === at.nl - 4) {   // een tel echte stilte: alles dicht, alleen de galm hangt nog
    const T1 = t + 4 * sd;
    for (const p of [B.drum, B.music, B.dly]) { p.gain.setValueAtTime(1, t); p.gain.linearRampToValueAtTime(0, t + .015); p.gain.setValueAtTime(0, T1 - .002); p.gain.linearRampToValueAtTime(1, T1); }
  }
  if (fx === 'tape' && at.local === Math.max(0, at.nl - 8)) { const f = audio.sweep.frequency, T1 = t + 8 * sd; f.cancelScheduledValues(t); f.setValueAtTime(20000, t); f.exponentialRampToValueAtTime(160, T1 - .02); f.setValueAtTime(20000, T1); duck(T1 - sd * 2, .9, .2); }
  // terugkomst na een cel zonder kick: omgekeerd bekken naar de inzet
  if (next && !fx && at.local === at.nl - 8 && at.nl >= 16 && has(next, 'kick') && !has(sec, 'kick') && !has(sec, 'spanning')) INST.revCym(B, t, t + 8 * sd, .7);
  // fills: elke 4e maat (niet de laatste: daar zit de overgang) een eigen afsluiter
  let fill = '';
  if (!lastBar && bar % 4 === 3 && s >= 12 && !half && (has(sec, 'kick') || has(sec, 'klap'))) { const F = FILLS[T.dir] || FILLS.drill; fill = F[(rngFrom(sec.id + ':' + bar)() * F.length) | 0]; }
  if (fill === 'tom' && s >= 12 && has(sec, 'kick')) INST.tom(B, tt, .8, [230, 190, 155, 120][s - 12] * (T.dir === 'downtempo' ? .55 : 1));
  if (fill === 'chop' && s === 14 && (has(sec, 'klap') || has(sec, 'melodie'))) INST.chop(B, tt, D.root + 48 + (T.dir === 'downtempo' ? 7 : 0), .32, T.dir === 'downtempo' ? 'u' : 'e', T.dir === 'downtempo' ? .5 : .2);
  // overgang: klap/inslag aan het begin van een nieuwe cel (niet bij de eerste)
  if (at.local === 0 && at.i > 0 && !has(T.sections[at.i - 1], 'spanning') && (sec.layers.some(l => l.type === 'kick') || has(T.sections[at.i - 1], 'textuur'))) INST.impact(B, t, .8);   // na een climax doet de val dat al
  // kreet: vlak voor de klap ('hey!' … stilte … boem), en bij de inzet van de finale
  if (has(sec, 'spanning') && next && at.local === at.nl - 8 && fx !== 'fake') INST.shout(B, t);
  if (fx === 'up' && at.local === 0) INST.shout(B, t + sd * 2, .8);
  // na een climax: de val
  if (at.local === 0 && at.i > 0 && has(T.sections[at.i - 1], 'spanning')) { INST.drop(B, t, T.sections[at.i - 1].layers.find(l => l.type === 'spanning').size); flashAt = t; }
  // textuur-bed: start aan het begin van de cel, of meteen als je midden in de cel begint te spelen
  for (const L of sec.layers) {
    if (handedOver(L) && L.type !== 'textuur') continue;
    const D = vD(DD, L);
    const c = clamp(L.edge + (rawOf() - .5) * .7, 0, 1), v = (.35 + .65 * L.size) * TYPES[L.type].gain, p = L.pitch || 0, lv = level(L.size);
    const DRUM = L.type === 'kick' || L.type === 'klap' || L.type === 'tik' || L.type === 'perc' || L.type === 'bas';
    if (gapNow && L.type !== 'textuur') continue;                                   // een tel echte stilte
    if (fakeNow && (DRUM || L.type === 'diepte')) continue;                         // schijn-drop: na één maat valt alles weg
    if (half && DRUM && at.local % 2) continue;                                     // halftempo
    if (fill === 'gap' && s >= 14 && DRUM) continue;                                // fill: even weg
    const pat = D.pat[L.type]; let ch = pat ? pat[lv][DRUM ? sP : s] : '.';
    // variatie binnen 4 maten: open hat aan het eind van maat 2, bas springt een octaaf in de 2e helft van even maten
    if (L.type === 'tik' && bar % 4 === 1 && s === 14 && lv > 0) ch = 'O';
    if (L.type === 'tik' && fill === 'hatroll' && s >= 12 && ch === '.') ch = 'x';
    if (L.type === 'perc' && L.vr && ch !== '.') ch = cyc(PERC_KINDS, ch, L.vr);
    const hit = (time, vel) => { pulse(L, time, vel); };
    switch (L.type) {
      case 'kick':
        if (next && at.local >= at.nl - 2 && at.local < at.nl) break;   // de kick valt even weg vlak voor de volgende cel (ook bij overlap)
        if (has(sec, 'spanning') && at.local >= at.nl * .75) break;   // stilte voor de climax
        if (ch !== '.') { INST.kick(B, tt, v * (ch === 'o' ? .55 : 1), c, p, D); hit(tt, 1); }
        break;
      case 'klap':
        if (next && L.size > .45 && at.local >= at.nl - 8 && at.local < at.nl) {     // roffel precies naar het begin van de volgende cel
          const k = at.local - (at.nl - 8);
          if (k % 2 === 0 || k >= 4) { INST[D.snare](B, tt, v * (.35 + k / 8 * .7), c); hit(tt, .7); }
          break;
        }
        if (fill === 'roll' && s >= 12) { INST[D.snare](B, tt, v * (.4 + (s - 12) * .18), c); if (s >= 14) INST[D.snare](B, tt + sd / 2, v * .6, c); hit(tt, .8); break; }
        if (ch === 'x') { INST[D.snare](B, tt, v, c); hit(tt, 1); }
        else if (ch === 'o') { INST[D.snare](B, tt, v * .35, c); hit(tt, .35); }
        break;
      case 'tik':
        if (ch !== '.') {
          const vel = v * (ch === 'o' ? .45 : ch === 'X' ? 1.2 : .8) * (.85 + Math.random() * .25);
          const roll = (fill === 'hatroll' && s >= 12 && s % 2 === 0) || (D.rolls && lv > 0 && bar % 2 === 1 && (s === 6 || s === 14) && rngFrom(sec.id + bar + s)() < .7);   // drill: stotterende rolls
          const HB = B.at('drum', ch === 'O' ? -.2 : roll ? .4 : .28);   // stereo: hats iets rechts
          if (roll) INST.hatRoll(HB, tt, sd, vel, c, D, (bar + s) % 3 ? 3 : 4); else INST.hat(HB, tt, vel, c, ch === 'O', D);
          hit(tt, ch === 'o' ? .3 : .6);
        }
        break;
      case 'bas':
        if (ch !== '.') {
          const n = root + (ch === 'X' && D.bass === 'roll' ? 12 : ch === 'u' ? 12 : ch === 'n' ? 1 : ch === 'b' ? -1 : 0) + (bar % 2 === 1 && s >= 12 && lv > 0 && D.bass !== 'rumble' ? 12 : 0) + p;
          const vel = v * (ch === 'o' ? .5 : ch === 'X' ? 1.05 : .9);
          play.prevHz[L.id] = INST.bass(B, tt, n, vel, c, D, sd, ch === 'X', (D.bass === '808' || D.bass === 'round') && lv > 0 ? play.prevHz[L.id] : 0);
          hit(tt, ch === 'o' ? .4 : .9);
        }
        break;
      case 'perc':
        if (L.seed && L.seed.steps) {                        // ritme uit de verzameling
          const idx = (bar % 2) * 16 + s, keep = .35 + .65 * L.size;
          const i = L.seed.steps.indexOf(idx);
          if (i >= 0 && Math.floor((i + 1) * keep) > Math.floor(i * keep)) {
            const pc = D.perc === 'h' ? (i % 3 ? 'h' : 'c') : D.perc;
            INST.perc(B.at('drum', i % 2 ? .5 : -.5), tt, v * (i === 0 ? 1 : .8), c, p, pc); hit(tt, .8);
          }
        } else if (ch !== '.') { INST.perc(B.at('drum', s % 8 < 4 ? -.45 : .45), tt, v, c, p, ch); hit(tt, .7); }   // stereo: percussie heen en weer
        break;
      case 'akkoord': {
        const notes = chordOf(D).map(x => root + 24 + x + p);
        if (ch === 'p' && s === 0) { INST.chord(B, tt, notes, sd * 16, v * .55, c, D.pad === 'stab' ? 'pad' : D.pad); hit(tt, .5); }
        else if (ch === 's') { const k = D.stab || 'stab'; INST.chord(B, tt, notes.map(x => x + 12), sd * (k === 'stab' ? 1.6 : 3), v * (k === 'stab' ? .5 : .7), c, k); hit(tt, .8); }
        break;
      }
      case 'spanning': {                                     // climax-opbouw over de hele cel
        const n = at.nl, u = at.local / n;   // bij overlap: de climax is eerder klaar, precies op de inzet van de volgende cel
        if (at.local >= n) break;
        if (at.local === 0 || abs === play.startStep) {
          const T1 = t + (n - at.local) * sd, top = 300 + L.size * 1500 + c * 800;
          const f = audio.ten.frequency; f.cancelScheduledValues(t); f.setValueAtTime(Math.max(10, f.value), t); f.exponentialRampToValueAtTime(top, T1 - .02); f.setValueAtTime(10, T1);
          const r = ac.createBufferSource(), rf = ac.createBiquadFilter(), rg = ac.createGain(), sh = ac.createWaveShaper(); sh.curve = curve(2 + c * 6);
          r.buffer = noiseBuf; r.loop = true; rf.type = 'bandpass'; rf.Q.value = 3 + c * 6; rf.frequency.setValueAtTime(200, t); rf.frequency.exponentialRampToValueAtTime(9000, T1);
          rg.gain.setValueAtTime(.0001, t); rg.gain.exponentialRampToValueAtTime(.4 * v, T1 - .01); rg.gain.setValueAtTime(0, T1);
          r.connect(rf); rf.connect(sh); sh.connect(rg); rg.connect(B.music); rg.connect(B.rev); r.start(t); r.stop(T1 + .02);
          const o = ac.createOscillator(), of = ac.createBiquadFilter(), og = ac.createGain(); o.type = 'sawtooth';
          o.frequency.setValueAtTime(mtof(D.root + 12), t); o.frequency.exponentialRampToValueAtTime(mtof(D.root + 36 + Math.round(L.size * 12)), T1);
          of.type = 'lowpass'; of.frequency.setValueAtTime(300, t); of.frequency.exponentialRampToValueAtTime(5000, T1);
          og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(.13 * v, T1 - .01); og.gain.setValueAtTime(0, T1);
          o.connect(of); of.connect(og); og.connect(B.music); og.connect(B.dly); o.start(t); o.stop(T1 + .02);
        }
        if (T.dir === 'schranz') {                            // denderende trein: rails, diesel, hoorn
          if (at.local === 0 || abs === play.startStep) INST.rumble(B, t, t + (n - at.local) * sd, v);
          const gap = u < .33 ? 8 : u < .66 ? 4 : 2;
          if (s % gap === 0 || (gap > 2 && s % gap === 1)) INST.clack(B, tt, v * (.5 + u * .7));
          const lb = n - Math.min(16, n);
          if (at.local === lb) INST.horn(B, t, sd * 3, v);
          if (at.local === lb + 6) INST.horn(B, t, sd * 10, v);
        }
        if (u >= .5) { const k = u < .75 ? 4 : u < .9 ? 2 : 1; if (s % k === 0) { INST[D.snare](B, tt, v * (.2 + u * .8), c); hit(tt, .4 + u * .5); } }
        else if (s % 8 === 0) hit(tt, .3);
        break;
      }
      case 'melodie': {
        const mp = D.mel[lv], d = mp[s];
        if (d !== '.') {
          const sc = D.scale, k = +d + (bar % 2 === 1 && s >= 8 ? 1 : 0), n = root + 48 + sc[k % sc.length] + 12 * Math.floor(k / sc.length) + p;
          let len = 1; while (len < 4 && mp[(s + len) % 16] === '.') len++;
          play.prevHz['m' + L.id] = INST.lead(B, tt, n, len * sd * .85, v, c, D, play.prevHz['m' + L.id]); hit(tt, .8);
        }
        break;
      }
      case 'stem': {                                         // het woord: lv 0 om de maat, groter = vaker
        if (ch === 'w' && (lv > 0 || bar % 2 === 0)) {
          const base = { zing: 24, grom: 12, roep: 24, fluister: 31 }[D.voice] ?? 24;
          INST.word(B.at('music', D.voice === 'zing' ? (bar % 2 ? .25 : -.25) : 0), tt, root + base + p, v, D.voice); hit(tt, 1);
        }
        break;
      }
      case 'diepte': {                                       // elke maat een lange sub-noot op de grondtoon, de hele maat door
        if (s === 0 || abs === play.startStep) { const rest = 16 - s; INST.depth(B, t, root + p - (root > 33 ? 12 : 0), rest * sd, v * (.2 + .8 * L.size), c); hit(t, .7); }   // klein = echt zacht
        else if (s === 8) hit(t, .3);
        break;
      }
      case 'textuur': {
        const key = L.id + ':' + at.i;
        if (!play.started.has(key) && (at.local === 0 || abs === play.startStep)) {
          play.started.add(key);
          const restSteps = (next ? Math.min(secSteps(sec), at.nl) : secSteps(sec)) - at.local;
          INST.bed(B, t, restSteps * sd, v, c, D, !!next);
          hit(t, .6);
        }
        if (D.tex === 'vinyl') INST.crackle(B, t, sd, v);
        if (D.tex === 'rain' && s % 8 === 4 && rngFrom(sec.id + abs)() < .22) INST.bird(B, t + sd * 2 * Math.random(), v * 2);
        if (s === 0) hit(t, .35);
        break;
      }
    }
  }
}
const has = (sec, type) => sec.layers.some(l => l.type === type);
function pulse(L, t, v) { const q = vis.layer(L).pq; if (q.length < 24) q.push([t, v]); }
function playPos(now) {     // waar de afspeelkop nu is: [cel-index, fractie]
  const p = play; if (!p) return null;
  let st = p.startStep + (now - p.t0) / stepDur();
  if (st < p.startStep) return null;
  if (p.loop && st >= p.loop.b) st = p.loop.a + (st - p.loop.a) % (p.loop.b - p.loop.a);
  const at = stepToSec(Math.floor(st)); if (!at) return null;
  return { i: at.i, f: (st - at.start) / secSteps(T.sections[at.i]) };
}

/* ================= 6. ketting: model, opslag, ongedaan maken ================= */
function newLayer(type, size = .5, edge = .3, seed = null) { return { id: nid('l'), type, size, edge, pitch: 0, seed, vr: 0 }; }
function newSection(bars = 8, layers = []) { return { id: nid('s'), bars, layers }; }
function starter() {
  const S = (bars, ls) => newSection(bars, ls.map(([t, s, e]) => newLayer(t, s, e)));
  return {
    v: 1, dir: 'downtempo', bpm: 90,
    sections: [
      S(8, [['textuur', .5, .3], ['akkoord', .45, .2], ['tik', .3, .2]]),
      S(8, [['kick', .55, .3], ['bas', .5, .3], ['tik', .5, .3], ['akkoord', .4, .2]]),
      S(16, [['kick', .75, .4], ['bas', .8, .45], ['tik', .7, .35], ['klap', .6, .4], ['perc', .5, .3]]),
      S(8, [['akkoord', .6, .2], ['textuur', .6, .3], ['bas', .3, .2], ['spanning', .75, .5]]),
      S(16, [['kick', .85, .55], ['bas', .9, .6], ['tik', .8, .5], ['klap', .75, .5], ['perc', .65, .4], ['akkoord', .4, .3]]),
    ],
  };
}
function sanitize(d) {
  if (!d || !Array.isArray(d.sections)) return null;
  const dir = DIRS[d.dir] ? d.dir : 'downtempo';
  const t = { v: 1, dir, bpm: DIRS[dir].bpms.includes(d.bpm) ? d.bpm : DIRS[dir].bpm, raw: d.raw === undefined ? .5 : clamp(+d.raw || 0, 0, 1), sections: [] };
  for (const s of d.sections.slice(0, 64)) {
    if (!s || !Array.isArray(s.layers)) continue;
    const bars = [2, 4, 8, 16].includes(s.bars) ? s.bars : 8;
    const layers = s.layers.filter(l => l && TYPES[l.type]).slice(0, 12).map(l => ({
      id: String(l.id || nid('l')), type: l.type, size: clamp(+l.size || .5, .1, 1), edge: clamp(+l.edge || 0, 0, 1),
      pitch: clamp(Math.round(+l.pitch || 0), -12, 12), vr: clamp(Math.round(+l.vr || 0), 0, 7),
      ...(isFinite(+l.ox) && isFinite(+l.oy) && l.ox !== undefined && l.oy !== undefined ? { ox: clamp(+l.ox, -1, 1), oy: clamp(+l.oy, -1, 1) } : {}),   // zelf neergezette plek in de bel
      seed: l.seed && Array.isArray(l.seed.steps) ? { steps: l.seed.steps.map(Number).filter(n => n >= 0 && n < 32), from: String(l.seed.from || '') } : null,
    }));
    const sec = { id: String(s.id || nid('s')), bars, layers, lock: !!s.lock, ov: clamp(Math.round(+s.ov || 0), 0, 8) };
    if (SEC_FX.includes(s.fx)) sec.fx = s.fx;
    t.sections.push(sec);
  }
  return t;
}
const undoStack = [], redoStack = [];
const SEC_FX = ['gap', 'half', 'up', 'fake', 'tape'];
function change(fn) {
  undoStack.push(JSON.stringify(T)); if (undoStack.length > 60) undoStack.shift(); redoStack.length = 0;
  ui.touched = true; fn(); afterChange();
}
function undo() { if (!undoStack.length) return; redoStack.push(JSON.stringify(T)); T = JSON.parse(undoStack.pop()); afterChange(); ui.syncTop(); }
function redo() { if (!redoStack.length) return; undoStack.push(JSON.stringify(T)); T = JSON.parse(redoStack.pop()); afterChange(); ui.syncTop(); }
let saveTimer = null;
function afterChange() {
  if (play) play.endStep = totalSteps();
  if (play && play.loop) { const i = T.sections.indexOf(play.loop.sec); if (i < 0) play.loop = null; else { play.loop.a = secStarts()[i]; play.loop.b = play.loop.a + secSteps(play.loop.sec); } }   // bel veranderd of weg
  clearTimeout(saveTimer); saveTimer = setTimeout(save, 1200);
}
// opslag: in Claude de database van deze pagina, daarbuiten (GitHub, lokaal) de browser zelf
let db = null, loaded = false;
function save() {
  const data = { ...JSON.parse(JSON.stringify(T)), updatedAt: Date.now() };
  if (db) { if (loaded) db.doc('nummers/werk').set(data).catch(() => {}); return; }
  try { localStorage.setItem('bp-nummer', JSON.stringify(data)); } catch (e) {}
}

/* ================= 7. beeld: phygital objecten =================
   Licht, melkachtig studio-oppervlak. Het nummer is een ruggengraat (buis) die door
   doorschijnende hars-cellen loopt; de lagen zijn objecten die eraan vast zitten:
     kick = tandwielringen om de buis · bas = geribbelde slang die eromheen lust
     tikken = draadbol / discobal · klap = stekelster met bliksems · percussie = koraal
     akkoorden = gestreepte glazen bol op de buis · textuur = rooster-plaat onder de hars
     ritmes uit de verzameling = losse vondsten (kralen, stippenbuis, spiegelpiramide, knoop, ring, lens) */
const W3 = [255, 255, 255], K3 = [30, 14, 34];
const C = { pink: [255, 0, 150], hot: [255, 0, 80], orange: [255, 80, 0], lime: [120, 255, 0], cyan: [0, 235, 255], cobalt: [40, 40, 255],
  lemon: [255, 238, 0], lilac: [150, 0, 255], mint: [0, 255, 140], coral: [255, 30, 60], milk: [255, 255, 255], silver: [215, 225, 255], teal: [0, 210, 200],
  red: [255, 16, 40], uv: [110, 0, 255] };   // neon RGB, geen drukinkt
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const STYLE = {   // vier echt verschillende werelden, fel op donker
  downtempo: { spine: 'zigzag', rims: [C.uv, C.red, C.lilac, C.pink], bolt: C.red, glow: C.uv,
    bg: [[74, 0, 170], [26, 0, 70], [4, 0, 12]], neb: [C.uv, C.red, C.pink],
    col: { kick: C.red, bas: C.lilac, tik: C.pink, klap: C.red, perc: C.uv, akkoord: C.pink, textuur: C.lilac, spanning: C.red, diepte: C.uv, melodie: C.lemon, stem: C.hot } },
  reggaeton: { spine: 'beads', rims: [C.lemon, C.red, C.orange, C.lemon], bolt: C.lemon, glow: C.red,
    bg: [[150, 8, 0], [56, 2, 0], [8, 0, 0]], neb: [C.red, C.lemon, C.orange],
    col: { kick: C.red, bas: C.lemon, tik: C.lemon, klap: C.orange, perc: C.red, akkoord: C.orange, textuur: C.lemon, spanning: C.red, diepte: C.orange, melodie: C.hot, stem: C.hot } },
  schranz: { spine: 'laser', rims: [C.lime, C.pink, C.mint, C.pink], bolt: C.pink, glow: C.lime,
    bg: [[0, 48, 14], [0, 16, 6], [0, 2, 1]], neb: [C.lime, C.pink, C.mint],
    col: { kick: C.pink, bas: C.lime, tik: C.lime, klap: C.hot, perc: C.mint, akkoord: C.pink, textuur: C.lime, spanning: C.pink, diepte: C.mint, melodie: C.cyan, stem: C.hot } },   // fluorgroen met knalroze als tegenhanger
  drill: { spine: 'ribbon', rims: [C.cyan, C.pink, C.silver, C.cyan], bolt: C.cyan, glow: C.cyan,
    bg: [[0, 44, 92], [0, 12, 34], [0, 1, 6]], neb: [C.pink, C.cyan, C.lemon],
    col: { kick: C.pink, bas: C.cyan, tik: C.lemon, klap: C.pink, perc: C.cyan, akkoord: C.pink, textuur: C.cyan, spanning: C.lemon, diepte: C.cobalt, melodie: C.lemon, stem: C.hot } },
};
const LK = () => STYLE[T.dir];
const SEED_FORMS = ['beads', 'dots', 'pyramid', 'knot', 'coil', 'lens', 'torus', 'shard', 'drop', 'stack', 'urchin'];
const SEED_COLS = [C.pink, C.orange, C.lime, C.cyan, C.cobalt, C.lemon, C.lilac, C.mint, C.coral, C.hot];
const seedLooks = new Map();
function seedLook(id) {
  let s = seedLooks.get(id);
  if (!s) {
    const r = rngFrom('look' + id), pick = a => a[Math.floor(r() * a.length)];
    s = { form: pick(SEED_FORMS), a: pick(SEED_COLS), b: pick(SEED_COLS), jit: r(), scale: .5 + r() * 1.2, n: 3 + Math.floor(r() * 5), depth: .6 + r() * .6, orb: r() };
    seedLooks.set(id, s);
  }
  return s;
}
const vis = {
  L: new Map(), S: new Map(),
  layer(l) {
    let v = this.L.get(l.id);
    if (!v) {
      const r = rngFrom(l.id);
      v = { x: NaN, y: 0, vx: 0, vy: 0, pulse: 0, spawn: 0, pq: [], tt: r() * 50,
            ph: [0, 1, 2, 3].map(() => r() * TAU), w: [0, 1, 2].map(() => .4 + r() * .9), cj: (r() - .5) * .3,
            sp: Array.from({ length: 24 }, () => .75 + r() * .5), tile: Array.from({ length: 64 }, () => r()),
            stx: 0, sty: 0, svx: 0, svy: 0 };
      this.L.set(l.id, v);
    }
    return v;
  },
  sec(s) {
    let v = this.S.get(s.id);
    if (!v) { const r = rngFrom(s.id); v = { x: NaN, rx: 80, ry: 70, glow: 0, tt: r() * 40, a: [0, 1, 2].map(() => .02 + r() * .03), ph: [0, 1, 2, 3].map(() => r() * TAU), w: [0, 1, 2].map(() => .2 + r() * .4), rim: Math.floor(r() * 4), ovr: 0, energy: 0 }; this.S.set(s.id, v); }
    return v;
  },
};
const radius = l => (8 + 44 * Math.pow(l.size, 1.35)) * TYPES[l.type].k * (l.seed && l.seed.from ? seedLook(l.seed.from).scale : 1);
function hueRot(c, deg) {          // kleur over het kleurenwiel draaien
  const a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), [r, g, b] = c;
  const m = [.213 + co * .787 - si * .213, .715 - co * .715 - si * .715, .072 - co * .072 + si * .928,
    .213 - co * .213 + si * .143, .715 + co * .285 + si * .140, .072 - co * .072 - si * .283,
    .213 - co * .213 - si * .787, .715 - co * .715 + si * .715, .072 + co * .928 + si * .072];
  return [r * m[0] + g * m[1] + b * m[2], r * m[3] + g * m[4] + b * m[5], r * m[6] + g * m[7] + b * m[8]].map(v => clamp(Math.round(v), 0, 255));
}
const varK = l => (l.pitch || 0) * (['kick', 'klap', 'spanning'].includes(l.type) ? 2 : 1);   // hoe ver een variant van de basis af zit
function colOf(l) {
  const lv = vis.layer(l); let c = LK().col[l.type];
  c = mixc(c, lv.cj < 0 ? K3 : W3, Math.abs(lv.cj));
  if (l.pitch) c = hueRot(c, varK(l) * 13);
  return c;
}

const BAR_W = 24;
let layoutW = 0, maxRy = 60;
function layout() {
  let x = 0; maxRy = 60;
  T.sections.forEach((s, i) => {
    const v = vis.sec(s);
    x -= ovOf(i) * BAR_W * 1.0;   // overlap ook zichtbaar
    const area = s.layers.reduce((a, l) => a + Math.pow(radius(l) * 1.15, 2), 0);
    const need = Math.sqrt(area) * 1.32 + 18;   // iets meer ruimte zodat vormen niet over elkaar hoeven
    v.energy = Math.min(1, s.layers.reduce((a, l) => a + l.size, 0) / 4);
    v.trx = Math.max(s.bars * BAR_W * .36 + 26, need * .92);                        // minder uitgerekt in de lengte
    v.try = Math.max(44, need * .9) * (.72 + v.energy * .85);                       // rustig = laag, vol = hoog: veel verschil in de hoogte
    v.tx = x + v.trx; x += v.trx * 2 - 8;
    maxRy = Math.max(maxRy, v.try);
  });
  layoutW = Math.max(x, 1);
}
const headX = () => -58, tailX = () => layoutW + 44;
function spineY(x, t) { const k = LK().spine; return k === 'beads' ? 16 * Math.sin(x * .014 + t * .7) : k === 'ribbon' ? 6 * Math.sin(x * .02 + t * .9) : 0; }
function thAt(x) {
  let prev = null;
  for (const s of T.sections) {
    const v = vis.sec(s); if (isNaN(v.x)) continue;
    const th = 7 + v.energy * 8;
    if (x < v.x) { if (!prev) return th; const u = clamp((x - prev[0]) / (v.x - prev[0] || 1), 0, 1); return lerp(prev[1], th, u * u * (3 - 2 * u)); }
    prev = [v.x, th];
  }
  return prev ? prev[1] : 7;
}
// thuisplek per soort in de cel: [x t.o.v. breedte, y t.o.v. hoogte, 1 = op de buis / 0 = zwevend / 2 = onder de hars]
const HOME = { stem: [.3, .52, 0], kick: [-.42, 0, 1], akkoord: [.32, 0, 1], bas: [0, 0, 1], klap: [0, -.64, 0], tik: [.46, -.6, 0], perc: [-.22, .62, 0], textuur: [.12, -.04, 2], spanning: [-.5, -.66, 0], diepte: [-.08, .42, 0], melodie: [.2, -.5, 0] };
const homeOf = l => l.ox !== undefined && l.type !== 'textuur' ? [l.ox, l.oy, 0] : (l.type === 'perc' && l.seed) ? [.44, .6, 0] : HOME[l.type];   // eigen plek gaat voor
const isMoving = l => drag && drag.layer === l && drag.mode === 'move' && drag.moved;
function physics(dt, pt) {
  for (const s of T.sections) {
    const v = vis.sec(s);
    if (isNaN(v.x)) { v.x = v.tx; v.rx = v.trx * .2; v.ry = v.try * .2; }
    if (drag && drag.kind === 'section' && drag.sec === s && drag.moved) v.x += (drag.wx - v.x) * .5;
    else v.x += (v.tx - v.x) * Math.min(1, dt * 7);
    const trx = v.ovr || v.trx;
    if (v.shk > 0) { v.x += Math.sin(pt * 70) * v.shk * 5; v.shk = Math.max(0, v.shk - dt * 2.5); }
    v.rx += (trx - v.rx) * Math.min(1, dt * (v.ovr ? 16 : 6)); v.ry += (v.try - v.ry) * Math.min(1, dt * 6);
    v.tt += dt;
    const ls = s.layers;
    for (const l of ls) { const lv = vis.layer(l); if (isNaN(lv.x) || isNaN(lv.y)) { const h = homeOf(l); lv.x = v.x + h[0] * v.rx + (Math.random() - .5) * 8; lv.y = h[2] === 1 ? 0 : h[1] * v.ry + (Math.random() - .5) * 8; lv.vx = lv.vy = 0; } }
    ls.forEach((l, i) => {
      const lv = vis.layer(l), h = homeOf(l);
      if (!(drag && drag.layer === l && drag.mode === 'stretch' && drag.moved)) {   // terugveren na uitrekken (wiebelt na)
        lv.svx += (-lv.stx * 60 - lv.svx * 5) * dt; lv.svy += (-lv.sty * 60 - lv.svy * 5) * dt;
        lv.stx += lv.svx * dt; lv.sty += lv.svy * dt;
      }
      if (isMoving(l)) { lv.x = drag.wx; lv.y = drag.wy; lv.vx = lv.vy = 0; return; }
      const hx = v.x + h[0] * v.rx; let hy = h[1] * v.ry; if (h[2] === 1) hy = spineY(hx, pt);
      if (isNaN(lv.x)) { lv.x = hx; lv.y = hy; }
      let ax = (hx - lv.x) * 14, ay = (hy - lv.y) * 14;
      if (h[2] === 0) {
        const wb = play ? 1.5 : 5; ax += Math.sin(pt * lv.w[0] + lv.ph[0]) * wb; ay += Math.cos(pt * lv.w[1] + lv.ph[1]) * wb;   // zweven alleen als het stil is
        for (let j = 0; j < ls.length; j++) {
          if (j === i || homeOf(ls[j])[2] === 2) continue; const o = vis.layer(ls[j]);
          const dx = lv.x - o.x, dy = lv.y - o.y, d = Math.hypot(dx, dy) || .01, min = (radius(l) + radius(ls[j])) * 1.02 + 6;
          if (d < min) { const f = (min - d) * (homeOf(ls[j])[2] === 1 ? 90 : 60); ax += dx / d * f; ay += dy / d * f; }   // vormen houden ruimte tussen elkaar
        }
        const sy = spineY(lv.x, pt), gap = radius(l) + thAt(lv.x) + 4;
        if (Math.abs(lv.y - sy) < gap) ay += Math.sign((lv.y - sy) || h[1]) * (gap - Math.abs(lv.y - sy)) * 30;
      }
      lv.vx = (lv.vx + ax * dt) * Math.exp(-dt * 6); lv.vy = (lv.vy + ay * dt) * Math.exp(-dt * 6);
      lv.x += lv.vx * dt; lv.y += lv.vy * dt;
      if (h[2] === 1) lv.y = spineY(lv.x, pt);
    });
  }
}
const rings = [];
let camKick = 0, camBas = 0;   // de camera voelt de kick en de bas (alleen in volle cellen)
const DECAY = { stem: .9, kick: .78, tik: .66, klap: .8, perc: .76, bas: .93, akkoord: .965, diepte: .96, melodie: .88, textuur: .9, spanning: .9 };
function consumePulses(now, pt) {
  const k60 = Math.min(3, frameDt * 60 || 1);
  for (const s of T.sections) {
    const sv = vis.sec(s);
    for (const l of s.layers) {
      const lv = vis.layer(l);
      while (lv.pq.length && lv.pq[0][0] <= now) {
        const [, pv] = lv.pq.shift(); lv.pulse = Math.max(lv.pulse, pv); lv.hitAt = pt; lv.hits = (lv.hits || 0) + 1;
        if (l.type === 'kick') { sv.bump = Math.max(sv.bump || 0, pv); if (vis.sec(s).energy > (clean || exportG ? .3 : .55) && pv > .6) camKick = Math.max(camKick, pv * (vis.sec(s).energy - (clean || exportG ? .15 : .4))); }
        if (l.type === 'bas' && vis.sec(s).energy > .55) camBas = Math.max(camBas, pv * .8);
        if (pv > .5 && !lowFx && rings.length < 40 && (l.type === 'kick' || l.type === 'klap')) rings.push({ x: lv.x, y: lv.y, r: radius(l), t: pt, c: colOf(l) });
      }
      lv.spawn = Math.min(1, lv.spawn + .05);
      lv.pulse = lv.pulse > .01 ? lv.pulse * Math.pow(DECAY[l.type] || .86, k60) : 0;
    }
    sv.bump = sv.bump > .01 ? sv.bump * Math.pow(.8, k60) : 0;
  }
  camKick = camKick > .005 ? camKick * Math.pow(.82, k60) : 0; camBas = camBas > .005 ? camBas * Math.pow(.9, k60) : 0;
}

// ---------- tekenhulpjes ----------
function blobPath(g, cx, cy, rx, ry, V, t, edge) {
  const N = 40; g.beginPath();
  let px = 0, py = 0, fx = 0, fy = 0;
  for (let i = 0; i <= N; i++) {
    const th = (i % N) / N * TAU;
    let k = 1;
    for (let j = 0; j < 3; j++) k += V.a[j] * Math.sin((j + 2) * th + V.ph[j] + t * V.w[j]);
    const x = cx + Math.cos(th) * rx * k, y = cy + Math.sin(th) * ry * k;
    if (i === 0) { fx = x; fy = y; g.moveTo((x + fx) / 2, (y + fy) / 2); }
    else { const mx = (px + x) / 2, my = (py + y) / 2; g.quadraticCurveTo(px, py, mx, my); }
    px = x; py = y;
  }
  g.closePath();
}
function shadow(g, x, y, rx, ry, a) {
  if (!(rx > 0 && ry > 0)) return;
  g.save(); g.translate(x, y); g.scale(rx, ry);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, `rgba(0,0,0,${Math.min(.8, a * 2.6)})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
}
function ball(g, x, y, r, c, a = 1) {
  if (!(r > 0)) return;
  const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .03, x, y, r);
  gr.addColorStop(0, rgba(mixc(c, W3, .85), a)); gr.addColorStop(.28, rgba(mixc(c, W3, .15), a)); gr.addColorStop(.72, rgba(mixc(c, K3, .45), a)); gr.addColorStop(1, rgba(mixc(c, K3, .75), a));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  if (r > 3) {   // randlicht van de ruimte achter
    const rl = g.createRadialGradient(x + r * .25, y + r * .3, r * .55, x, y, r);
    rl.addColorStop(0, 'rgba(0,0,0,0)'); rl.addColorStop(.85, rgba(rimC, 0)); rl.addColorStop(1, rgba(rimC, .55 * a));
    g.fillStyle = rl; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
}
let rimC = [255, 120, 200];
function spec(g, x, y, rx, ry, rot, a = .85) { g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.ellipse(0, 0, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); g.fillStyle = `rgba(255,255,255,${a})`; g.fill(); g.restore(); }

// ---------- de objecten (rond 0,0 getekend) ----------
function drGear(g, r, t, p, e, c, n) {
  const rr = r * .85 / (1 + (n - 1) * .35), sp = rr * 2.05;
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * sp, w = rr * (1 + p * .14), h = rr * (1 + p * .14);   // rond, niet platgedrukt
    const teeth = 9 + Math.round(e * 9), tl = .1 + e * .18, N = teeth * 4;
    g.beginPath();
    for (let i = 0; i <= N; i++) { const a = i / N * TAU, q = i % 4, o = (q === 1 || q === 2) ? 1 + tl : 1; g.lineTo(x + Math.cos(a) * w * o, Math.sin(a) * h * o); }
    g.closePath();
    const lg = g.createLinearGradient(x - w, -h, x + w, h);
    lg.addColorStop(0, rgba(mixc(c, W3, .45))); lg.addColorStop(.5, rgba(c)); lg.addColorStop(1, rgba(mixc(c, K3, .35)));
    g.fillStyle = lg; g.fill();
    g.beginPath(); g.ellipse(x - w * .18, 0, w * .6, h * .7, 0, 0, TAU); g.fillStyle = rgba(mixc(c, K3, .12)); g.fill();
    g.beginPath(); g.ellipse(x - w * .2, 0, w * .2, h * .26, 0, 0, TAU); g.fillStyle = 'rgba(40,10,30,.22)'; g.fill();
    spec(g, x - w * .45, -h * .55, w * .12, h * .18, .2, .7);
  }
}
function drHose(g, r, t, p, e, c, span, ph, loops) {
  const A = r * (.85 + p * .2), N = 70; g.beginPath();
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = -span + 2 * span * u;
    let y = -A * Math.sin(u * TAU * loops + t * .8 + ph);
    if (e > .05) y += e * A * .22 * Math.sin(u * TAU * loops * 6);
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  const lw = Math.max(3, r * .36); g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = lw; g.strokeStyle = rgba(mixc(c, K3, .28)); g.stroke();
  g.save(); g.translate(0, -lw * .1);
  g.lineWidth = lw * .8; g.strokeStyle = rgba(e > .5 ? mixc(c, C.pink, (e - .5) * .8) : c); g.stroke();
  g.setLineDash([lw * .12, lw * .2]); g.lineWidth = lw * .82; g.strokeStyle = rgba(mixc(c, K3, .35), .3); g.stroke(); g.setLineDash([]);
  g.translate(0, -lw * .22); g.lineWidth = lw * .16; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke();
  g.restore();
}
function drWire(g, r, t, p, e, c, lv) {
  if (e >= .5) {   // hard: discobal
    ball(g, 0, 0, r, C.silver);
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
    const ts = r * .24, NB = 4, bins = starBins; let k = 0;
    for (let q = 0; q < NB; q++) bins[q].length = 0;
    for (let y = -r; y < r; y += ts) for (let x = -r; x < r; x += ts) {
      const b = lv.tile[k++ % 64], tw = .5 + .5 * Math.sin(t * 3 + b * 20), L = .32 + b * .45 + p * .4 * tw;
      const sh = 1 - Math.hypot(x + ts / 2, y + ts / 2) / r * .45;
      bins[Math.min(NB - 1, clamp(L * sh, 0, 1.2) / 1.2 * NB | 0)].push(x, y);
    }
    for (let q = 0; q < NB; q++) {     // vier keer verven in plaats van ~70 keer
      const B = bins[q]; if (!B.length) continue; const lv8 = (q + .5) / NB * 1.2 * 255 | 0;
      g.beginPath(); for (let j = 0; j < B.length; j += 2) g.rect(B[j] + .8, B[j + 1] + .8, ts - 1.6, ts - 1.6);
      g.fillStyle = `rgba(${Math.min(255, lv8)},${Math.min(255, lv8)},${Math.min(255, lv8 + 18)},.6)`; g.fill();
    }
    g.restore();
    spec(g, -r * .35, -r * .42, r * .16, r * .1, -.5, .9);
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = 1; g.strokeStyle = 'rgba(110,116,128,.5)'; g.stroke();
  } else {         // zacht: draadbol
    g.fillStyle = rgba(c, .07 + p * .12); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.lineWidth = Math.max(1.1, r * .055); g.strokeStyle = rgba(mixc(c, K3, .1), .95); g.stroke();
    for (let k = 0; k < 3; k++) { const a = t * .5 + k * Math.PI / 3; g.beginPath(); g.ellipse(0, 0, Math.abs(Math.cos(a)) * r + .5, r, 0, 0, TAU); g.stroke(); }
    for (const yy of [-.55, 0, .55]) { const w = Math.sqrt(1 - yy * yy) * r; g.beginPath(); g.ellipse(0, yy * r, w, w * .22, 0, 0, TAU); g.stroke(); }
  }
}
function drBurst(g, r, t, p, e, c, lv, bolt) {
  const n = 9 + Math.round(e * 9), ri = r * .38;
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU + lv.ph[0] + t * .05; const rr = i % 2 ? ri : r * lv.sp[(i >> 1) % 24] * (1 + p * .3); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath();
  const gr = g.createRadialGradient(-r * .2, -r * .25, 0, 0, 0, r * 1.1);
  gr.addColorStop(0, rgba(mixc(c, W3, .6))); gr.addColorStop(.5, rgba(c)); gr.addColorStop(1, rgba(mixc(c, K3, .3)));
  g.fillStyle = gr; g.fill(); g.lineWidth = 1; g.strokeStyle = rgba(mixc(c, W3, .5), .8); g.stroke();
  ball(g, 0, 0, ri * .9, mixc(c, W3, .15));
  const nb = 1 + Math.round(e * 3) + (p > .5 ? 1 : 0);
  for (let b = 0; b < nb; b++) {
    const a = lv.ph[b % 4] + b * 2.2, ca = Math.cos(a), sa = Math.sin(a), L0 = r * .6, L1 = r * (1.45 + p * .5), z = r * .13;
    g.beginPath();
    for (let i = 0; i <= 5; i++) { const d = lerp(L0, L1, i / 5), o = (i % 2 ? 1 : -1) * z * (i && i < 5 ? 1 : 0); g.lineTo(ca * d - sa * o, sa * d + ca * o); }
    g.lineJoin = 'miter'; g.lineCap = 'butt';
    g.lineWidth = r * .13; g.strokeStyle = rgba(mixc(bolt, K3, .3)); g.stroke();
    g.lineWidth = r * .07; g.strokeStyle = rgba(bolt); g.stroke();
  }
}
function drCoral(g, r, t, p, e, c, lv, lvl) {
  const n = 6 + lvl * 4; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : .5, a = -Math.PI * (.1 + .8 * u) + Math.sin(t * 1.3 + i) * .1;
    const L = r * (.75 + .5 * lv.sp[i % 24]) * (1 + p * .2), bx = (u - .5) * r * .5, by = r * .25;
    const tx = bx + Math.cos(a) * L, ty = by + Math.sin(a) * L, mx = bx + Math.cos(a + .35) * L * .5, my = by + Math.sin(a + .35) * L * .5;
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mx, my, tx, ty);
    g.lineWidth = Math.max(1.2, r * .075); g.strokeStyle = rgba(mixc(c, K3, .08)); g.stroke();
    if (e > .35) { const qx = (bx + tx) / 2, qy = (by + ty) / 2; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + Math.cos(a - .8) * L * .32, qy + Math.sin(a - .8) * L * .32); g.stroke(); }
    ball(g, tx, ty, r * (.07 + e * .04) * (1 + p * .4), mixc(c, W3, .25));
  }
  ball(g, 0, r * .3, r * .3, mixc(c, K3, .05));
}
function drBulb(g, r, t, p, e, c) {
  const rx = r * .78 * (1 + p * .06), ry = r * (1 + p * .06);
  g.save(); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); g.clip();
  if (e < .5) for (let k = -4; k <= 4; k++) { g.beginPath(); g.ellipse(k * rx * .28 + Math.sin(t * .4) * rx * .1, 0, rx * .07, ry, 0, 0, TAU); g.fillStyle = rgba(c, .72); g.fill(); }
  else { const s = r * .26; for (let y = -ry, row = 0; y < ry; y += s, row++) for (let x = -rx; x < rx + s; x += s) { g.beginPath(); g.arc(x + (row % 2) * s * .5, y, s * .17, 0, TAU); g.fillStyle = rgba(c, .85); g.fill(); } }
  const gg = g.createRadialGradient(-rx * .3, -ry * .35, 0, 0, 0, ry);
  gg.addColorStop(0, 'rgba(255,255,255,.55)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gg; g.fillRect(-rx, -ry, rx * 2, ry * 2);
  g.restore();
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.lineWidth = 1.4; g.strokeStyle = rgba(mixc(c, W3, .3), .75); g.stroke();
  spec(g, -rx * .45, -ry * .5, rx * .12, ry * .22, .4, .8);
}
function drGrid(g, r, t, p, e, c, lv) {
  const R = r * 1.45 * (1 + p * .05);
  g.save(); g.rotate(lv.ph[0] * .4 - .5 + Math.sin(t * .15) * .06);
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip();
  const s = R * (.22 - e * .09), c2 = mixc(c, C.cobalt, .55);
  for (let x = -R; x < R; x += s) { g.fillStyle = rgba(c2, .7); g.fillRect(x, -R, s * .28, R * 2); }
  for (let y = -R; y < R; y += s) { g.fillStyle = rgba(c, .82); g.fillRect(-R, y, R * 2, s * .32); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-R, y, R * 2, s * .08); }
  g.restore();
}
function drSpire(g, r, t, p, e, c, lv) {   // spanning: een draaiende wervelkegel die oplaadt
  const ch = lv.charge || 0, n = 7 + Math.round(e * 6), Hh = r * 1.5 * (1 + ch * .6), R = r * (1.3 + ch * 2.2);
  const gl = g.createRadialGradient(0, -Hh * .3, 0, 0, -Hh * .3, R);
  gl.addColorStop(0, rgba(c, .22 + ch * .55)); gl.addColorStop(1, rgba(c, 0));
  g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.beginPath(); g.arc(0, -Hh * .3, R, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), y = Hh * .55 - u * Hh * 1.25, w = r * (1 - u * .82) * (1 + p * .15), rot = t * (1.4 + ch * 7) + u * 3 + lv.ph[0];
    g.beginPath(); g.ellipse(Math.sin(rot) * r * .14 * (1 - u), y, w, w * .3, Math.sin(rot * .5) * .25, 0, TAU);
    g.lineWidth = Math.max(1.5, r * .13 * (1 - u * .5)); g.strokeStyle = rgba(mixc(c, K3, .45)); g.stroke();
    g.lineWidth *= .55; g.strokeStyle = rgba(mixc(c, W3, u * .5 + ch * .4)); g.stroke();
  }
  ball(g, 0, -Hh * .75, r * (.13 + ch * .14), mixc(c, W3, .55));
}
function drSeed(g, r, t, p, L, lv) {
  switch (L.form) {
    case 'torus': {
      const lg = g.createLinearGradient(-r, -r, r, r);
      lg.addColorStop(0, rgba(mixc(L.a, W3, .7))); lg.addColorStop(.45, rgba(mixc(L.a, K3, .5))); lg.addColorStop(.6, rgba(mixc(L.a, W3, .4))); lg.addColorStop(1, rgba(mixc(L.a, K3, .7)));
      g.beginPath(); g.ellipse(0, 0, r * .78, r * .5, Math.sin(t * .3) * .15, 0, TAU); g.lineWidth = r * .42 * (1 + p * .2); g.strokeStyle = lg; g.stroke();
      g.beginPath(); g.ellipse(0, -r * .08, r * .78, r * .5, Math.sin(t * .3) * .15, Math.PI * 1.1, Math.PI * 1.6); g.lineWidth = r * .06; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
      break;
    }
    case 'shard': {
      const k = L.n + 2;
      for (let i = 0; i < k; i++) {
        const a = -Math.PI / 2 + (i - (k - 1) / 2) * .38 + Math.sin(t * .4 + i) * .03, Lg = r * (.7 + .6 * lv.sp[i]) * (1 + p * .25), w = r * .2;
        const ca = Math.cos(a), sa = Math.sin(a);
        g.beginPath(); g.moveTo(-sa * w, ca * w + r * .4); g.lineTo(ca * Lg, sa * Lg + r * .4); g.lineTo(sa * w, -ca * w + r * .4); g.closePath();
        const lg = g.createLinearGradient(0, r * .4, ca * Lg, sa * Lg + r * .4);
        lg.addColorStop(0, rgba(mixc(i % 2 ? L.a : L.b, K3, .3), .8)); lg.addColorStop(1, rgba(mixc(i % 2 ? L.a : L.b, W3, .6), .85));
        g.fillStyle = lg; g.fill();
      }
      break;
    }
    case 'drop': {
      const s2 = 1 + p * .2; g.beginPath(); g.moveTo(0, -r * 1.05 * s2);
      g.bezierCurveTo(r * .9 * s2, -r * .1, r * .8 * s2, r * .85 * s2, 0, r * .85 * s2); g.bezierCurveTo(-r * .8 * s2, r * .85 * s2, -r * .9 * s2, -r * .1, 0, -r * 1.05 * s2);
      const gr = g.createRadialGradient(-r * .25, -r * .1, r * .05, 0, r * .2, r * 1.1);
      gr.addColorStop(0, rgba(mixc(L.a, W3, .7), .95)); gr.addColorStop(.45, rgba(L.a, .85)); gr.addColorStop(.8, rgba(L.b, .85)); gr.addColorStop(1, rgba(mixc(L.b, K3, .6), .9));
      g.fillStyle = gr; g.fill(); spec(g, -r * .28, -r * .2, r * .1, r * .22, .3, .85);
      break;
    }
    case 'stack':
      for (let i = L.n - 1; i >= 0; i--) {
        const y = (i - (L.n - 1) / 2) * r * .3 + Math.sin(t * .8 + i) * r * .03, w = r * (.95 - Math.abs(i - (L.n - 1) / 2) * .08) * (1 + p * .12), c2 = i % 2 ? L.a : L.b;
        g.beginPath(); g.ellipse(0, y + r * .08, w, w * .3, 0, 0, TAU); g.fillStyle = rgba(mixc(c2, K3, .55)); g.fill();
        g.beginPath(); g.ellipse(0, y, w, w * .3, 0, 0, TAU); const lg = g.createLinearGradient(-w, 0, w, 0);
        lg.addColorStop(0, rgba(mixc(c2, W3, .35))); lg.addColorStop(.5, rgba(c2)); lg.addColorStop(1, rgba(mixc(c2, K3, .3))); g.fillStyle = lg; g.fill();
      }
      break;
    case 'urchin': {
      const n = 26 + L.n * 4; g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + lv.ph[0] + t * .1, Lg = r * (.75 + .45 * lv.sp[i % 24]) * (1 + p * .3);
        g.beginPath(); g.moveTo(Math.cos(a) * r * .3, Math.sin(a) * r * .3); g.lineTo(Math.cos(a) * Lg, Math.sin(a) * Lg);
        g.lineWidth = Math.max(1, r * .045); g.strokeStyle = rgba(mixc(L.b, W3, .2 + .3 * lv.sp[(i + 5) % 24]), .9); g.stroke();
      }
      ball(g, 0, 0, r * .42, L.a);
      break;
    }
    case 'beads':
      for (let i = 0; i < L.n; i++) {
        const a = lv.ph[i % 4] + i * 2.4 + Math.sin(t * .6 + i) * .08, d = i ? r * .5 * lv.sp[i] : 0, rr = r * (.22 + .22 * lv.sp[i + 6] - .1);
        ball(g, Math.cos(a) * d, Math.sin(a) * d, rr * (1 + p * .2), SEED_COLS[(i * 3 + Math.floor(L.jit * 10)) % SEED_COLS.length]);
      }
      break;
    case 'dots': {
      const w = r * .62, h = r * .85;
      g.save(); g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, w * .3); g.fillStyle = 'rgba(255,255,255,.42)'; g.fill(); g.clip();
      for (let y = -h, row = 0; y < h; y += r * .24, row++) for (let x = -w; x < w + r * .3; x += r * .26) { g.beginPath(); g.arc(x + (row % 2) * r * .13, y, r * .06, 0, TAU); g.fillStyle = rgba(L.a, .85); g.fill(); }
      g.restore();
            g.beginPath(); g.ellipse(0, -h + 2, w * .9, w * .2, 0, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke();
      break;
    }
    case 'pyramid': {
      g.beginPath(); g.moveTo(-r * .7, r * .9); g.lineTo(r * .7, r * .9); g.lineTo(r * .16, -r); g.lineTo(-r * .16, -r); g.closePath();
      const lg = g.createLinearGradient(-r, -r, r, r);
      lg.addColorStop(0, '#f4f6fa'); lg.addColorStop(.35, '#9aa2ae'); lg.addColorStop(.55, '#ffffff'); lg.addColorStop(1, '#7d8694');
      g.fillStyle = lg; g.fill();
      g.beginPath(); g.moveTo(-r * .3, r * .5); g.lineTo(r * .05, -r * .5); g.lineWidth = r * .08; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
      break;
    }
    case 'knot':
      g.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + lv.ph[0] + Math.sin(t * .4) * .1;
        g.beginPath(); g.ellipse(Math.cos(a) * r * .28, Math.sin(a) * r * .28, r * .48, r * .26, a, 0, TAU);
        g.lineWidth = r * .26; g.strokeStyle = rgba(mixc(L.b, K3, .2)); g.stroke();
        g.lineWidth = r * .2; g.strokeStyle = rgba(L.b); g.stroke();
        g.setLineDash([r * .07, r * .09]); g.lineWidth = r * .2; g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke(); g.setLineDash([]);
      }
      break;
    case 'coil':
      for (let i = 0; i < 9; i++) {
        g.beginPath(); g.ellipse(0, 0, r * .8, r * .62, 0, i / 9 * TAU + t * .2, (i + 1) / 9 * TAU + t * .2);
        g.lineWidth = r * .36; g.strokeStyle = rgba(SEED_COLS[(i + Math.floor(L.jit * 10)) % SEED_COLS.length]); g.stroke();
      }
      g.beginPath(); g.ellipse(0, -r * .06, r * .8, r * .62, 0, Math.PI * 1.1, Math.PI * 1.7); g.lineWidth = r * .07; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
      break;
    default: {   // lens
      g.beginPath(); g.ellipse(0, 0, r, r * .82, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill();
      g.save(); g.setLineDash([r * .1, r * .1]); g.beginPath(); g.ellipse(r * .1, -r * .1, r * .6, r * .5, 0, 0, TAU); g.lineWidth = r * .1; g.strokeStyle = rgba(L.a, .9); g.stroke(); g.restore();
      ball(g, r * .1, -r * .1, r * .38 * (1 + p * .2), L.b === L.a ? C.lime : L.b);
      spec(g, -r * .45, -r * .4, r * .16, r * .07, -.4, .8);
    }
  }
}
function drMouth(g, r, t, p, e, c) {   // stem: een volle abstracte mond die opengaat als hij 'smegmet' zegt, met klankringen eruit
  const op = .35 + p * .65, w = r * .95, gr = g.createRadialGradient(-r * .2, -r * .3, 0, 0, 0, r);
  gr.addColorStop(0, rgba(mixc(c, W3, .6))); gr.addColorStop(.6, rgba(c)); gr.addColorStop(1, rgba(mixc(c, K3, .45)));
  g.beginPath(); g.moveTo(-w, 0);                                                   // lippen: bovenlip met een boogje, volle onderlip
  g.bezierCurveTo(-w * .5, -r * (.55 + op * .2), -w * .15, -r * .62, 0, -r * .4);
  g.bezierCurveTo(w * .15, -r * .62, w * .5, -r * (.55 + op * .2), w, 0);
  g.bezierCurveTo(w * .6, r * (.55 + op * .45), -w * .6, r * (.55 + op * .45), -w, 0); g.closePath();
  g.fillStyle = gr; g.fill();
  g.beginPath(); g.moveTo(-w * .72, 0); g.quadraticCurveTo(0, -r * op * .38, w * .72, 0); g.quadraticCurveTo(0, r * op * .62, -w * .72, 0); g.closePath();
  g.fillStyle = 'rgba(14,0,24,.92)'; g.fill();
  spec(g, -r * .35, r * .32, r * .16, r * .07, .2, .7);
  const sharp = e > .5;
  for (let k = 0; k < 3; k++) { const q = ((t * .9 + k / 3) % 1), R = r * (1.05 + q * .6);
    g.beginPath(); if (sharp) { g.moveTo(R, -R * .3); g.lineTo(R * 1.1, 0); g.lineTo(R, R * .3); } else g.arc(0, 0, R, -.42, .42);
    g.lineWidth = 2; g.strokeStyle = rgba(mixc(c, W3, .4), (1 - q) * (.3 + p * .6)); g.stroke(); }
}
function drMoon(g, r, t, p, e, c) {   // melodie: een glanzende sikkel met een vonkje dat eromheen danst
  g.save(); g.rotate(-.6 + Math.sin(t * .9) * .15);
  const gr = g.createRadialGradient(-r * .2, -r * .2, 0, 0, 0, r * .7);
  gr.addColorStop(0, rgba(mixc(c, W3, .6))); gr.addColorStop(.5, rgba(c)); gr.addColorStop(1, rgba(mixc(c, K3, .55)));
  g.beginPath(); g.arc(0, 0, r * .62, 0, TAU); g.moveTo(r * .3 + r * .5, -r * .14); g.arc(r * .3, -r * .14, r * .5, 0, TAU, true);
  g.fillStyle = gr; g.fill('evenodd'); g.restore();
  const a = t * 2.2 + p * 3, dr = r * (.78 + p * .15);
  g.beginPath(); g.arc(Math.cos(a) * dr, Math.sin(a) * dr * .7, r * (.1 + p * .06), 0, TAU); g.fillStyle = rgba(mixc(c, W3, .7), .9); g.fill();
}
function drDeep(g, r, t, p, e, c) {   // diepte: donkere glanzende kern met trage, ademende lichtringen
  for (let i = 3; i >= 1; i--) {
    const rr = r * (.55 + i * .22) * (1 + Math.sin(t * 1.3 - i) * .03 + p * .08 * (4 - i) / 3);
    g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.strokeStyle = rgba(c, .22 + (3 - i) * .12 + p * .2); g.lineWidth = r * (.07 + e * .05); g.stroke();
  }
  const gr = g.createRadialGradient(-r * .18, -r * .22, 0, 0, 0, r * .58);
  gr.addColorStop(0, rgba(mixc(c, W3, .55))); gr.addColorStop(.35, rgba(c)); gr.addColorStop(1, rgba(mixc(c, K3, .8)));
  g.beginPath(); g.arc(0, 0, r * .58, 0, TAU); g.fillStyle = gr; g.fill();
  spec(g, -r * .22, -r * .3, r * .1, r * .16, .4, .8);
}
function drawElem(g, l, x, y, opt = {}) {
  const lv = vis.layer(l);
  const P = lv.pulse, ty = l.type, sinceHit = lv.hitAt ? performance.now() / 1000 - lv.hitAt : 9;
  const grow = ty === 'kick' ? .3 : ty === 'klap' ? .22 : ty === 'akkoord' || ty === 'diepte' ? .12 : ty === 'tik' ? .1 : .14;
  const r = (opt.r || radius(l)) * (.3 + .7 * (1 - Math.pow(1 - lv.spawn, 3))) * (1 + P * grow);
  const rw = rawOf(), c = opt.col || colOf(l), t = lv.tt, p = lv.pulse, e = clamp(l.edge + (rw - .5) * 1.1, 0, 1), rough = Math.max(0, rw - .55) / .45;
  const d = Math.hypot(lv.stx, lv.sty);
  g.save(); g.translate(x + lv.stx * .45, y + lv.sty * .45);
  if (d > .5) { const a = Math.atan2(lv.sty, lv.stx), s = 1 + Math.min(1.9, d / (r * 1.8)); g.rotate(a); g.scale(s, 1 / Math.sqrt(s)); g.rotate(-a); }
  if (opt.alpha) g.globalAlpha = opt.alpha;
  if (l.pitch) g.rotate(varK(l) * .2);
  if (rough > 0 && !opt.still) {   // rauw: schokt en scheeft mee op de klap, alsof het beeld ook overstuurt
    const j = rough * P * 9, q = (lv.hits || 0) * 7;   // alleen op de klap, en per tik één vaste schok (geen geflikker)
    g.translate(Math.sin(q * 12.9898) * j, Math.sin(q * 78.233) * j); g.transform(1, 0, Math.sin(q * 3.1) * rough * P * .35, 1, 0, 0);
  }
  // elk vormpje beweegt zoals het klinkt
  if (P > .02 && !opt.still) {
    if (ty === 'bas') { const w = Math.sin(sinceHit * 22) * P * .16; g.scale(1 + w, 1 - w); }                 // deint mee met de toon
    else if (ty === 'tik') g.rotate(((lv.hits || 0) % 2 ? 1 : -1) * P * .22);                               // tikje heen en weer
    else if (ty === 'perc') g.rotate(P * .45);
    else if (ty === 'melodie') g.translate(0, -P * r * .32);
    else if (ty === 'stem') g.scale(1 + P * .12, 1 + P * .12);                                                  // huppelt omhoog
    else if (ty === 'klap') g.rotate(((lv.hits || 0) % 2 ? .1 : -.1) * P);
  }   // variant: gedraaid (en een andere kleur), vorm blijft rond
  switch (l.type) {
    case 'kick': drGear(g, r, t, p, e, c, opt.n || 1 + level(l.size)); break;
    case 'bas': drHose(g, r, t, p, e, c, opt.span || r * 1.2, lv.ph[0], opt.loops || 1 + level(l.size) * .75); break;
    case 'tik': drWire(g, r, t, p, e, c, lv); break;
    case 'klap': drBurst(g, r, t, p, e, c, lv, LK().bolt); break;
    case 'perc': if (l.seed && l.seed.from) drSeed(g, r, t, p, seedLook(l.seed.from), lv); else drCoral(g, r, t, p, e, c, lv, level(l.size)); break;
    case 'akkoord': drBulb(g, r, t, p, e, c); break;
    case 'textuur': drGrid(g, r, t, p, e, c, lv); break;
    case 'spanning': drSpire(g, r, t, p, e, c, lv); break;
    case 'diepte': drDeep(g, r, t, p, e, c); break;
    case 'melodie': drMoon(g, r, t, p, e, c); break;
    case 'stem': drMouth(g, r, t, p, e, c); break;
  }
  g.restore();
}

// ---------- ruggengraat, kop (lens) en staart (kristal) ----------
function drawSpine(g, x0, x1, t, z, v0 = -Infinity, v1 = Infinity) {
  const k = LK().spine, pts = [], h0 = x0;
  x0 = Math.max(x0, h0 + Math.floor((v0 - h0) / 20) * 20); x1 = Math.min(x1, v1);   // alleen wat in beeld is (op een vast raster, zodat het patroon niet verschuift)
  for (let x = x0; x <= x1 + .1; x += 5) pts.push([x, spineY(x, t), thAt(x), Math.round((x - h0) / 5)]);
  if (pts.length < 2) return;
  const body = () => { g.beginPath(); pts.forEach(([x, y, h], i) => i ? g.lineTo(x, y - h) : g.moveTo(x, y - h)); for (let i = pts.length - 1; i >= 0; i--) { const [x, y, h] = pts[i]; g.lineTo(x, y + h); } g.closePath(); };
  const line = (off, col, lw) => { g.beginPath(); pts.forEach(([x, y, h], i) => i ? g.lineTo(x, y + h * off) : g.moveTo(x, y + h * off)); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); };
  // gloed als twee brede, doorschijnende lagen onder de lijn (een echte vervaging kost per beeld veel te veel)
  const L = LK(), glowLine = (path, col, lw, blur) => { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; path();
    if (blur > 0) { g.strokeStyle = rgba(col, .16); g.lineWidth = lw + blur * 1.1 / z; g.stroke(); g.strokeStyle = rgba(col, .3); g.lineWidth = lw + blur * .45 / z; g.stroke(); }
    g.strokeStyle = rgba(col); g.lineWidth = lw; g.stroke(); g.restore(); };
  if (k === 'zigzag') {          // rollend: scherpe UV-bliksem met een rode kern
    const zz = (amp) => { g.beginPath(); pts.forEach(([x, y, h, q], i) => { const yy = y + (q % 4 < 2 ? -1 : 1) * h * amp; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }); };
    glowLine(() => zz(1.1), C.uv, 7 / z, 24); glowLine(() => zz(1.1), C.red, 2.6 / z, 8); glowLine(() => zz(1.1), [255, 210, 230], 1 / z, 0);
  } else if (k === 'beads') {    // zwoel: een golvend snoer van gele en rode parels
    for (const [x, y, h, q] of pts) { if (q % 3) continue; const b = q / 3, c = b % 2 ? C.red : C.lemon, r = h * (b % 3 === 0 ? 1.05 : .7);
      g.globalAlpha = .7; g.drawImage(tinted(c), x - r * 2, y - r * 2, r * 4, r * 4); g.globalAlpha = 1;   // gloed als plaatje
      const gr = g.createRadialGradient(x - r * .35, y - r * .4, 0, x, y, r); gr.addColorStop(0, rgba(mixc(c, W3, .6))); gr.addColorStop(.45, rgba(c)); gr.addColorStop(1, rgba(mixc(c, K3, .55)));
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = gr; g.fill(); }
  } else if (k === 'chroom') {   // hardstyle: een dikke glimmende slang
    const ln = o => () => { g.beginPath(); pts.forEach(([x, y, h], i) => { const yy = y + Math.sin(x * .045 + t * 1.6) * h * 1.1 + o * h; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }); };
    glowLine(ln(0), C.roze, 11 / z, 18); glowLine(ln(.12), [60, 0, 90], 8 / z, 0); glowLine(ln(-.1), C.ijs, 4.5 / z, 0); glowLine(ln(-.28), [255, 255, 255], 1.6 / z, 0);
  } else if (k === 'snipper') {  // breakcore: een lijn die in stukken is geknipt en scheef teruggeplakt
    const hop = Math.floor(t * 3), L2 = [C.knalroze, C.papier, C.cyaan, C.zuur]; g.save(); g.lineCap = 'butt';
    for (let i = 0; i < pts.length - 4; i += 5) { const n = pts[i][3] / 5 | 0, q = Math.sin(n * 91.7 + hop * (n % 3 ? 0 : 1.7)), [x, y, h] = pts[i], [x2, y2] = pts[Math.min(pts.length - 1, i + 4 + (n % 2))], d = q * h * 1.5, l = h * (.5 + Math.abs(Math.sin(n * 37.3)) * 1.1); g.beginPath(); g.moveTo(x, y + d - l); g.lineTo(x2, y2 + d - l * .8 + q * 3); g.lineTo(x2 - 2, y2 + d + l * .7); g.lineTo(x + 2, y + d + l * .9); g.closePath(); g.fillStyle = rgba(L2[((n % 4) + 4) % 4]); g.fill(); g.lineWidth = 1 / z; g.strokeStyle = 'rgba(20,10,30,.8)'; g.stroke(); } g.restore();
  } else if (k === 'draad') {    // terror: gedraaid prikkeldraad
    for (const s of [0, Math.PI]) { const ln = () => { g.beginPath(); pts.forEach(([x, y, h], i) => { const yy = y + Math.sin(x * .12 + s) * h * .42; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }); }; glowLine(ln, s ? [70, 60, 58] : C.roest, 4 / z, s ? 0 : 14); glowLine(ln, s ? C.ijzer : C.bot, 1.5 / z, 0); }
    g.save(); g.lineCap = 'round'; for (const [x, y, h, q] of pts) { if (q % 7) continue; const a = q * 1.3, l = h * 2.1; for (const b of [.5, 1.35]) { const u = Math.cos(a + b) * l, w = Math.sin(a + b) * l * .55 + Math.sign(Math.sin(a + b) || 1) * h * .9; g.beginPath(); g.moveTo(x - u, y - w); g.lineTo(x + u, y + w); g.lineWidth = 4 / z; g.strokeStyle = 'rgba(20,8,6,.9)'; g.stroke(); g.lineWidth = 2 / z; g.strokeStyle = rgba(C.bot); g.stroke(); } } g.restore();
  } else if (k === 'stuiter') {  // bounce: een koord dat in bogen opspringt
    for (const [amp, col, lw, bl] of [[1.9, C.cyan, 5, 20], [1.3, C.lemon, 3, 8]]) glowLine(() => { g.beginPath(); pts.forEach(([x, y, h], i) => { const yy = y + h * .9 - Math.abs(Math.sin(x * .05 + t * 1.4 + amp)) * h * amp * 1.5; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }); }, col, lw / z, bl);
  } else if (k === 'laser') {    // techno: een dunne fluorgroene laser met scanstreepjes
    const ln = () => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
    glowLine(ln, C.lime, 9 / z, 30); glowLine(ln, C.lime, 3 / z, 10); glowLine(ln, [235, 255, 220], 1.2 / z, 0);
    g.save(); g.setLineDash([3 / z, 22 / z]); g.lineDashOffset = -t * 80; ln(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5 / z; g.stroke(); g.restore();
  } else {                       // house: een gedraaid lint, roze en cyaan
    for (let i = 0; i < pts.length - 1; i++) { const [x, y, h] = pts[i], [x2, y2, h2] = pts[i + 1], tw = Math.sin(x * .03 + t * 1.2), tw2 = Math.sin(x2 * .03 + t * 1.2);
      g.beginPath(); g.moveTo(x, y - h * tw * .9); g.lineTo(x2, y2 - h2 * tw2 * .9); g.lineTo(x2, y2 + h2 * tw2 * .9); g.lineTo(x, y + h * tw * .9); g.closePath();
      g.fillStyle = rgba(tw > 0 ? C.pink : C.cyan, .55 + Math.abs(tw) * .45); g.fill(); }
    glowLine(() => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); }, [255, 255, 255], 1 / z, 6);
  }
}
function drawHead(g, hx, hy, now, z) {   // kopje: bontkraag, glimbol en gele zigzag-sprieten, liggend met de lijn mee
  const r = 28, beat = 60 / T.bpm, ph = ((now % beat) + beat) % beat / beat, pul = Math.pow(1 - ph, 3) * (play ? 1 : .25);
  const DARK = [58, 26, 26], PINK = [255, 40, 110], YEL = [255, 236, 0];
  g.save(); g.translate(hx, hy); g.rotate(-Math.PI / 2);   // 'omhoog' wijst nu naar links, weg van de sliert
  const x = 0, y = r * 1.5;   // de lijn begint direct na de bontkraag
  // roze bontkraag
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 34; i++) { const q = Math.PI * (.05 + .9 * i / 33), w = Math.sin(now * 3 + i * 1.7) * .12, L = r * (.28 + ((i * 13) % 7) / 7 * .16) * (1 + pul * .25);
    const sx = x + Math.cos(q + Math.PI) * r * .18, sy = y - r * 1.5;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(q + Math.PI + w) * L * 1.6, sy + Math.abs(Math.sin(q + w)) * L * .55);
    g.strokeStyle = rgba(i % 3 ? PINK : [255, 210, 225], .85); g.lineWidth = 1.4 / z; g.stroke(); }
  g.restore();
  // glimmende donkere bol met open kopje
  const cy = y - r * 1.92, R = r * .44, sg = g.createRadialGradient(x - R * .35, cy - R * .4, 0, x, cy, R);
  sg.addColorStop(0, rgba(mixc(DARK, W3, .3))); sg.addColorStop(.5, rgba(DARK)); sg.addColorStop(1, rgba(mixc(DARK, K3, .6)));
  g.beginPath(); g.arc(x, cy, R, 0, TAU); g.fillStyle = sg; g.fill();
  g.beginPath(); g.ellipse(x + R * .1, cy - R * .62, R * .62, R * .2, -.15, 0, TAU); g.fillStyle = rgba(mixc(DARK, K3, .7)); g.fill();
  spec(g, x - R * .4, cy - R * .2, R * .14, R * .3, .4, .9);
  // drie gele zigzag-sprieten, die op de tel oplichten
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = rgba(YEL); g.shadowBlur = 4 + pul * 18;
  for (const [ang, amp] of [[-.42, 1], [.02, .25], [.4, 1]]) {
    const L = r * 2.3 * clamp(.4 + T.sections.length * .1, .45, 1) * (1 + pul * .08), n = Math.round(14 * clamp(.4 + T.sections.length * .1, .45, 1)), ux = Math.sin(ang), uy = -Math.cos(ang), nx = -uy, ny = ux, bx = x + ux * R * .7, by = cy + uy * R * .7;
    g.beginPath(); g.moveTo(bx, by);
    for (let i = 1; i <= n; i++) { const d = L * i / n, o = (i % 2 ? 1 : -1) * r * .07 * amp; g.lineTo(bx + ux * d + nx * o, by + uy * d + ny * o); }
    g.strokeStyle = rgba(YEL); g.lineWidth = 2.6 / z; g.stroke(); }
  g.restore();
  g.restore();
}
function drawTail(g, x, y, t, z) {
  const bi = Math.max(0, DIR().bpms.indexOf(T.bpm)), n = 4 + bi, r = 40, c = LK().rims[0];
  shadow(g, x + 18, y + 16, r * 1.2, r * .45, .14);
  for (let i = 0; i < n; i++) {
    const a = (n > 1 ? i / (n - 1) - .5 : 0) * 1.7 + Math.sin(t * .5 + i) * .05, L = r * (.8 + .55 * ((i * 37) % 7) / 7);
    g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.lineTo(x, y + 5); g.closePath();
    g.fillStyle = 'rgba(232,242,255,.6)'; g.fill(); g.lineWidth = 1.2 / z; g.strokeStyle = rgba(c, .65); g.stroke();
  }
  const b = LK().bolt;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + 6, y + s * 6); g.lineTo(x + 16, y + s * 16); g.lineTo(x + 12, y + s * 19); g.lineTo(x + 24, y + s * 30); g.lineWidth = 3 / z; g.strokeStyle = rgba(b); g.stroke(); }
}
function drawLock(g, v, z, pt) {
  const a = v.lockA || 0; if (a < .02) return;
  blobPath(g, v.x, 0, v.rx * 1.07 + 4, v.ry * 1.08 + 4, v, v.tt * .3, 0);
  g.fillStyle = `rgba(220,240,255,${.07 * a})`; g.fill();
  g.lineWidth = 2.2 / z; g.strokeStyle = `rgba(255,255,255,${.75 * a})`; g.stroke();
  g.save(); g.setLineDash([2 / z, 7 / z]); g.lineWidth = 5 / z; g.strokeStyle = `rgba(200,230,255,${.35 * a})`; g.stroke(); g.restore();
  for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + .3, x = v.x + Math.cos(q) * (v.rx * 1.07 + 4), y = Math.sin(q) * (v.ry * 1.08 + 4); ball(g, x, y, 3.4 * a, C.silver); }
}
function drawCell(g, v, z, ch = 0) {   // donkere hars: glas met gekleurde rand, laadt op bij een climax
  const lk = LK(), rim = mixc(lk.rims[v.rim % lk.rims.length], lk.glow, Math.max(ch * .7, v.glow * .35)), bm = 1 + (v.bump || 0) * .045;
  blobPath(g, v.x, 0, v.rx * bm, v.ry * bm, v, v.tt, 0);
  const gr = g.createRadialGradient(v.x - v.rx * .25, -v.ry * .35, 0, v.x, 0, Math.max(v.rx, v.ry) * 1.05);
  gr.addColorStop(0, rgba(mixc(rim, W3, .55), .2 + ch * .3)); gr.addColorStop(.7, rgba(mixc(rim, K3, .35), .16 + ch * .2)); gr.addColorStop(1, rgba(rim, .36 + ch * .3));
  g.fillStyle = gr; g.fill();
  g.lineWidth = (2 + v.glow * 2.5 + ch * 4) / z; g.strokeStyle = rgba(mixc(rim, W3, .25), .55 + v.glow * .4); g.stroke();
  blobPath(g, v.x, 0, v.rx * .94, v.ry * .92, v, v.tt + 1, 0); g.lineWidth = 4 / z; g.strokeStyle = rgba(rim, .13); g.stroke();
  g.beginPath(); g.ellipse(v.x - v.rx * .35, -v.ry * .64, v.rx * .24, v.ry * .05, -.15, 0, TAU); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill();
  g.beginPath(); g.ellipse(v.x + v.rx * .45, v.ry * .62, v.rx * .14, v.ry * .028, -.3, 0, TAU); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill();
}
// ---------- de ruimte: gekleurde diepte per richting, nevel, sterren die langzaam draaien ----------
const STARS = Array.from({ length: 340 }, (_, i) => { const r = rngFrom('st' + i); return { a: r() * TAU, d: Math.pow(r(), .55), z: .3 + r() * .9, tw: r() * TAU, s: r() }; });
const bgState = { from: null, t: -9, x: 0, y: 0 };
const starBins = [[], [], [], [], []];
let bgLayer = null;
const bgCache = new Map();
function cached(key, w, h, paint) {      // eenmalig tekenen, daarna alleen nog plakken (scheelt veel werk per beeld)
  let c = bgCache.get(key); if (c) return c;
  if (bgCache.size > 24) bgCache.clear();
  c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  paint(c.getContext('2d'), c.width, c.height); bgCache.set(key, c); return c;
}
function paintBg(g, W, H, key) {
  const k = .5, c = cached('bg' + key + W + 'x' + H, W * k, H * k, (x, w, h) => {   // zachte verloop: halve resolutie is genoeg
    const [c0, c1, c2] = STYLE[key].bg, bg = x.createRadialGradient(w * .5, h * .5, 0, w * .5, h * .5, Math.hypot(w, h) * .62);
    bg.addColorStop(0, rgba(c0)); bg.addColorStop(.42, rgba(c1)); bg.addColorStop(1, rgba(c2)); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  });
  g.drawImage(c, 0, 0, W, H);
}
const softDot = () => cached('soft', 128, 128, (x, w) => {   // zachte lichtvlek om te plakken
  const gr = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, w, w);
});
function tinted(c) {                       // gekleurde lichtvlek (per kleur één keer gemaakt)
  return cached('dot' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0), 128, 128, (x, w) => {
    const gr = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, rgba(c, 1)); gr.addColorStop(1, rgba(c, 0));
    x.fillStyle = gr; x.fillRect(0, 0, w, w);
  });
}
function background(g, W, H, pt, camPx, lowFx) {
  const w = bgState, e = clamp((pt - w.t) / 1.1, 0, 1);
  if (w.from && e < 1) {          // nieuwe richting: de kleur rolt als een golf vanaf het kristal over het scherm
    paintBg(g, W, H, w.from);
    const R = Math.pow(e, .8) * Math.hypot(W, H) * 1.1;
    g.save(); g.beginPath(); g.arc(w.x, w.y, Math.max(1, R), 0, TAU); g.clip(); paintBg(g, W, H, T.dir); g.restore();
    g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(w.x, w.y, Math.max(1, R), 0, TAU);
    g.lineWidth = 30 * (1 - e) + 2; g.strokeStyle = rgba(LK().glow, .5 * (1 - e)); g.stroke(); g.globalCompositeOperation = 'source-over';
  } else {   // achtergrond, nevel en zoete tint samen in één klein laagje, om de paar beelden ververst (de nevel beweegt heel traag)
    const k = .5, bw = Math.max(1, Math.round(W * k)), bh = Math.max(1, Math.round(H * k));
    if (!bgLayer || bgLayer.width !== bw || bgLayer.height !== bh) { bgLayer = document.createElement('canvas'); bgLayer.width = bw; bgLayer.height = bh; bgLayer.key = ''; }
    const r = rawOf(), key = T.dir + (lowFx ? 1 : 0) + (r < .45 ? Math.round(r * 40) : 'x');
    if (key !== bgLayer.key || ++bgLayer.n >= 4) {
      bgLayer.key = key; bgLayer.n = 0; const x = bgLayer.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; paintBg(x, bw, bh, T.dir); x.globalCompositeOperation = 'lighter';
      if (!lowFx) LK().neb.forEach((c, i) => {
        const nx = bw * (.5 + .38 * Math.cos(pt * .03 + i * 2.1)), ny = bh * (.5 + .32 * Math.sin(pt * .025 + i * 1.7)), R = Math.max(bw, bh) * (.3 + .08 * i);
        x.globalAlpha = .13; x.drawImage(tinted(c), nx - R, ny - R, R * 2, R * 2); x.globalAlpha = 1;
      });
      if (r < .45) { x.fillStyle = `rgba(255,150,190,${(.45 - r) * .22})`; x.fillRect(0, 0, bw, bh); }
      x.globalCompositeOperation = 'source-over';
    }
    g.drawImage(bgLayer, 0, 0, W, H);
  }
  g.globalCompositeOperation = 'lighter';
  const cx = W * .5, cy = H * .5, RR = Math.hypot(W, H) * .62, WW = W + 40, NB = 5, bins = starBins;
  for (let k = 0; k < NB; k++) bins[k].length = 0;
  const nStars = lowFx ? 170 : STARS.length;
  for (let i = 0; i < nStars; i++) {
    const s = STARS[i], a = s.a + pt * .01 * (1.3 - s.d), d = s.d * RR;
    let x = cx + Math.cos(a) * d - camPx * s.z * .08; const y = cy + Math.sin(a) * d * .6;
    x = ((x + 20) % WW + WW) % WW - 20;
    const b = .3 + .7 * (.5 + .5 * Math.sin(pt * (.7 + s.s * 2) + s.tw)), al = (.2 + .55 * s.z) * b;
    bins[Math.min(NB - 1, al * NB / .75 | 0)].push(x, y, .6 + s.z * 1.4);
  }
  for (let k = 0; k < NB; k++) {        // sterren in vijf helderheden: vijf keer verven in plaats van 340 keer
    const B = bins[k]; if (!B.length) continue;
    g.beginPath(); for (let j = 0; j < B.length; j += 3) g.rect(B[j], B[j + 1], B[j + 2], B[j + 2]);
    g.fillStyle = `rgba(255,238,228,${(k + .5) / NB * .75})`; g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}
const phX = pp => { const v = vis.sec(T.sections[pp.i]); return v.x - v.rx + pp.f * v.rx * 2; };
const pauseX = () => { if (pausedAt === null || !T.sections.length) return null; const a = stepToSec(pausedAt); return a ? phX({ i: a.i, f: (pausedAt - a.start) / secSteps(T.sections[a.i]) }) : null; };   // waar de lijn staat als je gepauzeerd bent

// tekent de scène; ook voor de video (zonder knoppen en zwevende vormen, camera volgt de afspeelkop)
function draw(g, W, H, cam, now, pt, lowFx, sc, withUI) {
  g.setTransform(sc, 0, 0, sc, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  rimC = mixc(LK().glow, W3, .35);
  const z = cam.zoom;
  background(g, W, H, pt, cam.x * z, lowFx);
  const fe = now - flashAt, fl = fe >= 0 && fe < 1.3 ? Math.pow(1 - fe / 1.3, 2) : 0;
  const punch = fl ? Math.exp(-fe * 7) * Math.cos(fe * 16) : 0;          // de klap: één stoot die uitveert (snel trillen leest als haperen)
  const zp = z * (1 + Math.max(0, punch) * .045 + camKick * .022), ox = W / 2 - cam.x * zp, oy = H * cam.cy - cam.y * zp + punch * 16 + camBas * 5;   // kick: korte zoom · bas: deint mee   // en heel even inzoomen
  const dk = withUI ? cleanF : (cam.dance || 0);
  if (dk > .01 && play) {   // schoon afspelen en video: de camera danst subtiel mee
    const ph = (now - play.t0) / (60 / T.bpm), k = dk, sw = Math.sin(ph * Math.PI / 2) * 7 * k, bob = Math.pow(1 - ((ph % 1) + 1) % 1, 5) * 4 * k, rot = Math.sin(ph * Math.PI / 4) * .007 * k;
    const cs = Math.cos(rot), sn = Math.sin(rot), Cx = W / 2, Cy = H * cam.cy;
    g.setTransform(zp * cs * sc, zp * sn * sc, -zp * sn * sc, zp * cs * sc, (cs * (ox - Cx) - sn * (oy - Cy) + Cx + sw) * sc, (sn * (ox - Cx) + cs * (oy - Cy) + Cy + bob) * sc);
  } else g.setTransform(zp * sc, 0, 0, zp * sc, ox * sc, oy * sc);
  const pp = playPos(now);
  T.sections.forEach((s, i) => {          // climax: oplaadstand van de cel
    let ch = 0;
    for (const l of s.layers) if (l.type === 'spanning') { const lv = vis.layer(l), tg = pp && pp.i === i ? pp.f : 0; lv.charge = (lv.charge || 0) + (tg - (lv.charge || 0)) * .12; ch = Math.max(ch, lv.charge); }
    vis.sec(s).charge = ch;
  });
  if (pp) {   // afspeelkop: licht dat onder de hars door reist
    const v = vis.sec(T.sections[pp.i]), x = phX(pp), R = v.ry * 1.6;
    const gr = g.createRadialGradient(x, 0, 0, x, 0, R);
    gr.addColorStop(0, 'rgba(60,170,255,.55)'); gr.addColorStop(.5, 'rgba(60,170,255,.16)'); gr.addColorStop(1, 'rgba(60,170,255,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(x, 0, R, 0, TAU); g.fill();
    const lg = g.createLinearGradient(x - 16, 0, x + 16, 0); lg.addColorStop(0, 'rgba(150,210,255,0)'); lg.addColorStop(.5, 'rgba(190,230,255,.42)'); lg.addColorStop(1, 'rgba(150,210,255,0)');
    g.fillStyle = lg; g.beginPath(); g.ellipse(x, 0, 16, v.ry * 1.9, 0, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  // alleen tekenen wat in beeld is (een lang nummer loopt ver buiten het scherm)
  const vx0 = cam.x - W / 2 / zp - 30, vx1 = cam.x + W / 2 / zp + 30, inView = (x, r) => x + r > vx0 && x - r < vx1;
  for (const s of T.sections) for (const l of s.layers) if (l.type === 'textuur' && !isMoving(l)) { const lv = vis.layer(l); if (inView(lv.x, radius(l) * 2)) drawElem(g, l, lv.x, lv.y); }
  T.sections.forEach((s, i) => {
    const v = vis.sec(s), act = pp && pp.i === i, nx = T.sections[i + 1];
    v.glow += ((act ? 1 : 0) - v.glow) * .08;
    v.seen = inView(v.x, v.rx * 1.25 + 40);
    if (!v.seen) return;
    if (nx) { const n = vis.sec(nx), bx = (v.x + v.rx + n.x - n.rx) / 2; g.beginPath(); g.ellipse(bx, spineY(bx, pt), 26, Math.min(v.ry, n.ry) * .45, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); }
    v.lockA = (v.lockA || 0) + ((s.lock ? 1 : 0) - (v.lockA || 0)) * .15;
    const dim = pp ? .42 + .58 * v.glow : 1; v.dim = dim;
    g.globalAlpha = dim; drawCell(g, v, z, v.charge || 0); g.globalAlpha = 1;
    if (act) {   // voortgang: een gloeiend boogje onder de cel, van links naar de afspeelkop
      const f = clamp(pp.f, 0, 1), b = 1 + (v.bump || 0) * .05;
      g.beginPath(); g.ellipse(v.x, 0, v.rx * 1.07 * b, v.ry * 1.07 * b, 0, Math.PI, Math.PI - Math.PI * f, true);
      g.lineWidth = 3.2 / z; g.lineCap = 'round'; g.strokeStyle = rgba(mixc(LK().glow, W3, .45), .9); g.stroke();
    }
  });
  { const hw = W / 2 / z + 60; drawSpine(g, headX(), tailX(), pt, z, cam.x - hw, cam.x + hw); }
  if (pp) {   // de hete kraal op de buis: hier ben je in het nummer
    const x = phX(pp), y = spineY(x, pt), gc = mixc(LK().glow, W3, .5);
    g.globalCompositeOperation = 'lighter';
    let gr = g.createRadialGradient(x, y, 0, x, y, 70); gr.addColorStop(0, rgba(gc, .7)); gr.addColorStop(.25, rgba(gc, .25)); gr.addColorStop(1, rgba(gc, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 70, 0, TAU); g.fill();
    gr = g.createRadialGradient(x, y, 0, x, y, 12); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  drawHead(g, headX(), spineY(headX(), pt), now, z);
  drawTail(g, tailX(), spineY(tailX(), pt), pt, z);
  for (const s of T.sections) {
    const v = vis.sec(s);
    for (const l of s.layers) {
      if (l.type === 'textuur' || isMoving(l)) continue;
      const lv = vis.layer(l), r = radius(l);
      if (!inView(lv.x, (l.type === 'bas' ? v.rx : r) * 1.6 + 20)) continue;
      if (!lowFx) {
        shadow(g, lv.x + r * .3 + lv.stx * .45, lv.y + r * .7 + lv.sty * .45, l.type === 'bas' ? v.rx * .8 : r * .9, r * .36, .12);
        if (lv.pulse > .06) { const R = r * (1.3 + lv.pulse), gr = g.createRadialGradient(lv.x, lv.y, 0, lv.x, lv.y, R); gr.addColorStop(0, rgba(colOf(l), .3 * lv.pulse)); gr.addColorStop(1, rgba(colOf(l), 0)); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(lv.x, lv.y, R, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
      }
      drawElem(g, l, lv.x, lv.y, { span: v.rx * .82, alpha: v.dim && v.dim < .99 ? v.dim : 0 });
    }
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const R = rings[i], e = (pt - R.t) / .7; if (e >= 1 || e < 0) { rings.splice(i, 1); continue; }
    g.lineWidth = 2 / z; g.strokeStyle = rgba(R.c, .6 * (1 - e));
    g.beginPath(); g.ellipse(R.x, R.y, R.r * (.9 + e * 1.1), R.r * (.9 + e * 1.1) * .8, 0, 0, TAU); g.stroke();
  }
  for (const s of T.sections) drawLock(g, vis.sec(s), z, pt);
  if (drag && drag.layer && isMoving(drag.layer)) drawElem(g, drag.layer, drag.wx, drag.wy, { alpha: drag.overTray ? .4 : 1, span: radius(drag.layer) * 1.4 });
  if (drag && drag.kind === 'new' && drag.moved) { vis.layer(drag.fake).spawn = 1; drawElem(g, drag.fake, drag.wx, drag.wy, { alpha: drag.overCanvas ? .85 : .4, span: radius(drag.fake) * 1.4 }); }
  g.setTransform(sc, 0, 0, sc, 0, 0);
  if (fl) { g.globalCompositeOperation = 'lighter'; g.fillStyle = rgba(mixc(LK().glow, W3, .4), fl * .6); g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  {   // vignet en korrel samen in één vooraf gemaakte laag (was drie schermvullende lagen)
    const gk = 5;   // vaste korrel: zo hoeft de laag niet opnieuw bij het schuiven met de zij-slider
    g.drawImage(cached('vig' + W + 'x' + H + 'g' + gk, W * .5, H * .5, (x, w, h) => {
      const vg = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.hypot(w, h) * .62);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = vg; x.fillRect(0, 0, w, h);
      if (gk) {   // korrel: lichte en donkere spikkels
        const img = x.getImageData(0, 0, w, h), d = img.data, a = gk / 20 * 120;
        for (let i = 0; i < d.length; i += 4) { const n = Math.random(); if (n < .5) { const v = n < .25 ? 255 : 0, al = a * (1 - Math.abs(n - .25) * 4) * .6, A = d[i + 3] / 255, o = al / 255, nA = o + A * (1 - o); if (nA > 0) { d[i] = (v * o + d[i] * A * (1 - o)) / nA; d[i + 1] = d[i]; d[i + 2] = d[i]; d[i + 3] = nA * 255; } } }
        x.putImageData(img, 0, 0);
      }
    }), 0, 0, W, H);
  }
  if (withUI) drawUI(g, W, H, pt, now);
}

/* camera: schermvullend; een lang nummer loopt buiten beeld (zoals een set), de camera volgt de afspeelkop
   of blijft bij het eind waar je bouwt. Zelf zoomen en schuiven kan ook. */
const cam = { uz: 1, pan: null, py: 0, sx: null };
let frameDt = 0;
function camFor(W, H, now, forExport) {
  const cy = .5, span = layoutW + 300, fitW = W * .9 / Math.max(span, 260), fillH = H * (forExport ? .52 : .44) / (Math.max(70, maxRy) * 2.2);
  const base = Math.min(fillH, Math.max(fitW, fillH * .8), T.sections.length < 3 ? fitW : Infinity), zoom = base * (forExport ? 1 : cam.uz * (1 + cleanF * Math.max(.6, Math.min(2.2, fillH * 1.15 / base - 1))));   // schoon afspelen: dichterbij, de bel vult het beeld
  const lo = headX() - 160 + W * .4 / zoom, hi = tailX() + 70 - W * .4 / zoom, fits = lo >= hi;
  const pp = playPos(now);
  let x = (headX() - 100 + tailX()) / 2, y = 0;   // ruimte links voor het totem-kopje
  if (!fits) x = pp ? clamp(phX(pp), lo, hi) : hi;
  else if (pp) x = x + (phX(pp) - x) * .25;   // past alles in beeld: toch zachtjes mee met de lijn
  if (forExport) {   // video: dichtbij zoals schoon afspelen, de camera loopt vloeiend mee met de lijn en danst
    const ez = Math.min(Math.max(zoom * 1.6, fillH * 1.6), W / 250), elo = headX() - 160 + W * .4 / ez, ehi = tailX() + 70 - W * .4 / ez, efit = elo >= ehi;
    const lx = pp ? phX(pp) : pauseX(), tx = lx === null ? x : efit ? x + (lx - x) * .6 : clamp(lx + W * .05 / ez, elo, ehi);
    const ec = expCam, dt = clamp(now - ec.t, 0, .2); ec.t = now;
    if (ec.x === null || !isFinite(ec.x)) ec.x = tx; else ec.x += (tx - ec.x) * (1 - Math.exp(-dt * 6));
    return { x: ec.x, y, zoom: ez, base, cy, fits: efit, dance: 1.3 };
  }
  const handPan = drag && (drag.kind === 'pan' || drag.kind === 'strip' || drag.kind === 'pinch');
  if (fits && !handPan && cam.pan !== null) { cam.sx = cam.pan; cam.pan = null; }   // alles past: los laten, glijdt terug naar het midden
  if (!handPan) cam.py += (0 - cam.py) * Math.min(1, frameDt * 3);                  // hoogte veert terug: de lijn blijft in het midden
  if (pp && !fits && cam.pan !== null && !handPan) {          // tikken op een cel: beeld blijft staan tot het licht de rand bereikt
    if (Math.abs(phX(pp) - cam.pan) * zoom > W * .3) { cam.sx = cam.pan; cam.pan = null; cam.py = 0; }
  }
  if (!pp && !fits && cam.pan === null && cam.sx !== null && isFinite(cam.sx)) x = clamp(cam.sx, lo, hi);   // stil: blijf waar je kijkt, niet naar het eind springen
  { const lx = !pp && !fits && cam.pan === null ? pauseX() : null; if (lx !== null) x = clamp(lx + W * .06 / zoom, lo, hi); }   // gepauzeerd: de lijn blijft in beeld
  if (pp && !fits && cam.pan === null && cam.sx !== null && isFinite(cam.sx)) {   // meelopen met speling: niet steeds centreren
    x = clamp(phX(pp) + W * .06 / zoom, lo, hi);   // de lijn loopt mee, net links van het midden
  }
  y = cam.py;
  if (cam.pan !== null) { x = cam.pan; cam.sx = x; }
  else { if (cam.sx === null || !isFinite(cam.sx)) cam.sx = x; const k = 1 - Math.exp(-frameDt * (pp ? 9 : 5)); cam.sx += (x - cam.sx) * k; x = cam.sx; }   // spelend: strak en vloeiend achter de lijn
  // zoom glijdt zacht mee (geen sprongen als er een cel bijkomt); bij openen een rustige inzoom
  if (!cam.zs || !isFinite(cam.zs)) cam.zs = zoom * .62;
  if (drag && drag.kind === 'pinch') cam.zs = zoom; else { const e = Math.min(1, frameDt * 2.6); cam.zs += (zoom - cam.zs) * e * e * (3 - 2 * e) + (zoom - cam.zs) * e * .4; }
  return { x, y, zoom: cam.zs, base, cy, fits };
}

/* ================= 8. bediening ================= */
let root, cv, g2, helpEl, W = 0, H = 0, dpr = 1, raf = 0, lastPt = 0, slowT = 0, lowFx = false;
let drag = null, isOpen = false, hover = null, hoverUI = null;
const ui = { touched: false, playState() {}, syncTop() {}, hint() {}, status() {} };

// ---------- sterrenstelsel: de vormen zweven in banen rond de sliert (geen plank) ----------
let gal = [], galBand = 120, spineSY = 300, galRot = 0;
const GAL_SIZE = { stem: 42, melodie: 34, kick: 58, spanning: 52, diepte: 50, klap: 46, bas: 42, akkoord: 38, perc: 34, textuur: 34, tik: 40 };   // knallers groot, tikjes klein
const START_SIZE = { kick: .68, spanning: .7, klap: .62, bas: .58, diepte: .6, tik: .6 };
// extra vormen in de ruimte met een vaste eigen klank: kick hard/vervormd (3), kick lange boem (5), knal-hat (1), open knal-hat (7)
const GAL_EXTRA = ['kick:3', 'kick:5', 'tik:1', 'tik:7'];
const galMap = new Map();
const trayLayers = new Map();
function trayLayer(key, type, seed) {
  let l = trayLayers.get(key);
  if (!l) { l = { id: 'tray-' + key, type, size: .5, edge: type === 'tik' ? .2 : .3, pitch: 0, seed }; trayLayers.set(key, l); }
  return l;
}
const VAR_PITCH = [0, -5, 3, 7, -3, 5, -7, 2], VAR_EDGE = [.3, .12, .55, .22, .75, .4, .18, .62];
function varLayer(type, n, key = type) {          // n-de variant van een soort: andere toonhoogte, hardheid, en bij perc een ander ritme
  const l = trayLayer(key, type, null);
  l.pitch = ['kick', 'klap', 'spanning'].includes(type) ? Math.round(VAR_PITCH[n % 8] / 2) : VAR_PITCH[n % 8];
  l.edge = VAR_EDGE[n % 8]; l.vr = n % 8;
  const ids = seedList.filter(id => seeds.get(id) && seeds.get(id).steps);
  l.seed = type === 'perc' && n > 0 && ids.length ? seeds.get(ids[(n - 1) % ids.length]) : null;
  return l;
}
function galItem(key, kind, extra) {
  let it = galMap.get(key);
  if (!it) { const r = rngFrom('g' + key); it = { key, kind, ...extra, th: r() * TAU, ring: r(), depth: .62 + r() * .55, wob: r() * TAU, hov: 0, x: 0, y: 0, r: 10 }; galMap.set(key, it); }
  return it;
}
const inSpace = sy => Math.abs(sy - spineSY) > galBand + 30;
function updateGalaxy(dt, pt) {
  const seen = new Set(), uniq = seedList.filter(id => { const f = seedLook(id).form; if (f === 'drop' || seen.has(f)) return false; seen.add(f); return true; });   // elke vorm maar één keer
  const tk = [...TYPE_ORDER, ...GAL_EXTRA].map(t => 'type:' + t), sk = uniq.map(id => 'seed:' + id), keys = [];
  for (let i = 0; i < Math.max(tk.length, sk.length); i++) { if (tk[i]) keys.push(tk[i]); if (sk[i]) keys.push(sk[i]); }   // om en om, gelijk verdeeld
  gal = keys.map(k => {
    if (k === 'egg') return galItem(k, 'egg', {});
    if (!k.startsWith('type:')) return galItem(k, 'seed', { id: k.slice(5) });
    const [type, v] = k.slice(5).split(':'), it = galItem(k, 'type', { type, tkey: k.slice(5), var: +v || 0 });
    if (!it.init) { it.init = true; varLayer(type, it.var, it.tkey); }
    return it;
  });
  spineSY = H * curCam.cy - curCam.y * curCam.zoom;
  galBand = Math.min(H * .34, Math.max(60, maxRy * curCam.zoom * 1.05 + 14));
  const top = Math.max(0, spineSY - galBand - 30 - SAFE.t), bot = Math.max(0, BOTY() - 92 - (spineSY + galBand));
  galRot += dt * .035;
  gal.forEach((it, i) => { it.slot = i; });
  for (const it of gal) {
    const held = (hoverUI && hoverUI.gal === it) || (drag && drag.src === it);
    it.hov += ((held ? 1 : 0) - it.hov) * Math.min(1, dt * 10);
    it.ring = (it.slot % 3) / 2; it.depth = .85 + ((it.slot * 7) % 5) / 4 * .4;
    if (!held) { const tgt = galRot + it.slot / gal.length * TAU; let d = ((tgt - it.th) % TAU + TAU * 1.5) % TAU - Math.PI; it.th += d * Math.min(1, dt * 1.5); }
    const base = it.kind === 'type' ? GAL_SIZE[it.type] : it.kind === 'egg' ? 13 : 30 + 16 * clamp((seedLook(it.id).scale - .5) / 1.2, 0, 1);
    it.r = base * it.depth * clamp(Math.min(W, H * 1.3) / 800, .4, 1) * (W < 520 ? .82 : 1) * (1 + it.hov * .3);   // telefoon: duidelijk kleiner, zodat ze niet overlappen
    const Rx = W * (.26 + it.ring * .14), s = Math.sin(it.th), room = s < 0 ? top : bot;
    it.x = clamp(W / 2 + Math.cos(it.th) * Rx, it.r + 14 + SAFE.l, W - it.r - 56 - SAFE.r);
    const off = it.r * .8 + Math.abs(s) * Math.max(0, room - it.r * 1.8);
    it.y = spineSY + (s < 0 ? -1 : 1) * (galBand + off) + Math.sin(pt * .6 + it.wob) * 4;
    it.y = clamp(it.y, TOPY() + 34 + it.r, BOTY() - 88 - it.r);   // niet over de knoppen boven en onder
  }
  for (const it of gal) { it.x += it.ox || 0; }
  for (let i = 0; i < gal.length; i++) for (let j = i + 1; j < gal.length; j++) {   // niet over elkaar: zachtjes uit elkaar duwen
    const a = gal[i], b = gal[j], dx = b.x - a.x, d = Math.abs(dx) || 1, ov = a.r + b.r + 12 - Math.hypot(dx, b.y - a.y);
    if (ov > 0) { const k = Math.min(ov, 30) * dt * 3 * Math.sign(dx || 1); a.ox = (a.ox || 0) - k; b.ox = (b.ox || 0) + k; }
  }
  for (const it of gal) { it.ox = clamp((it.ox || 0) * (1 - dt * .4), -W * .2, W * .2); }
  gal = [...gal].sort((a, b) => a.depth - b.depth);
}
// ---------- tussendoor bewaren: versies als kleine harsdruppels linksboven ----------
let versions = [], verFx = -9;
const TOPY = () => 40 + SAFE.t, BOTY = () => H - SAFE.b;
let fatOpen = false;   // de eitjes verschijnen pas als je de komeet hebt aangetikt
const emptyPos = () => [36 + SAFE.l, TOPY()], fatPos = () => [88 + SAFE.l, TOPY() + 2], vialPos = () => [(fatOpen ? 244 : 142) + SAFE.l, TOPY()];
const FAT_ORDER = [1, 0, 2, 3];   // eitjes van links naar rechts: kort, medium, lang, blanco
const fatEggs = () => fatOpen ? FAT_ORDER.map((m, k) => ({ m, x: 124 + SAFE.l + [0, 26, 56, 88][k], y: TOPY() + 1, r: [6.5, 8.5, 11, 8][k], blank: m === 3 })) : [];
let verShowUntil = 0, fatMark = null;
const ptr = { on: false, x: 0, y: 0 };
function verInfo(v) {
  if (!v._i) { let t = null; try { t = sanitize(JSON.parse(v.t)); } catch (e) {} v._i = t ? { dir: t.dir, secs: t.sections.map(s => [s.bars, Math.min(1, s.layers.reduce((a, l) => a + l.size, 0) / 4)]) } : { dir: 'downtempo', secs: [] }; }
  return v._i;
}
function verGeom() {
  const out = []; let x = 30 + SAFE.l; if (performance.now() > verShowUntil) return out;
  for (const v of versions.slice(0, 14)) { const n = verInfo(v).secs.length, rx = 7 + Math.min(12, n * 1.2); if (x + rx * 2 > W - 70 - SAFE.r) break; x += rx; out.push({ v, x, y: TOPY() + 40, rx, ry: 7.5 }); x += rx + 8; }
  return out;
}
function localVersions() { try { const a = JSON.parse(localStorage.getItem('bp-versies') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function saveVersion() {
  const v = { t: JSON.stringify(T), dir: T.dir, createdAt: Date.now() };
  verFx = performance.now() / 1000;
  blip((b, t) => { INST.chord(b, t, chordOf(DIR()).map(x => DIR().root + 36 + x), .7, .22, .3, 'stab'); INST.rim(b, t, .6); });
  if (db) { db.collection('versies').add(v).catch(() => {}); return; }
  const list = localVersions(); list.unshift({ id: nid('v'), ...v }); try { localStorage.setItem('bp-versies', JSON.stringify(list.slice(0, 30))); } catch (e) {}
  versions = list.slice(0, 30);
}
function loadVersion(v) {
  let t = null; try { t = sanitize(JSON.parse(v.t)); } catch (e) {}
  if (!t || !t.sections.length) return;
  const was = !!play; stopPlay(true);
  change(() => { T = t; });
  cam.pan = null; cam.sx = null; ui.playState(false);
  if (was) startPlay(0);
  blip((b, at) => INST.impact(b, at, .4));
}
// een vet nummer, door de bouwer zelf gemaakt: intro, groove, opbouw, climax, drop, break, tweede climax, laatste drop, outro
function fatTrack(mode = 0) {   // 0 = gemiddeld, 1 = kort, 2 = lang
  const r = Math.random, j = (v, a = .08) => clamp(v + (r() - .5) * 2 * a, .1, 1);
  const sd = () => seedList.length ? seeds.get(seedList[Math.floor(r() * seedList.length)]) || null : null;
  const S = (bars, ls) => newSection(bars, ls.filter(Boolean).map(([t, sz, e, seed]) => newLayer(t, j(sz), j(e, .1), seed || null)));
  const p1 = sd(), p2 = sd(), maybe = (x, k = .5) => r() < k ? x : null;
  const O = (sec, ov) => { sec.ov = ov; return sec; };
  const drop = (m, b = 16) => S(b, [['kick', 1, .75], ['bas', 1, .82], ['tik', .95, .65], ['klap', .9, .7], ['perc', .8, .6, p2 || p1], ['akkoord', .55, .6], ['diepte', .8, .45], ['melodie', m, .5]]);
  const F = (sec, fx) => { sec.fx = fx; return sec; };
  const build = (b, k) => S(b, [['spanning', k, .78], ['melodie', .3, .3], ['akkoord', .55, .3], ['textuur', .5, .4], ['tik', .45, .4], ['bas', .35, .4]]);
  // bouwstenen — korte bellen, en de hoogte zegt hoeveel er gebeurt (stil = laag en smal, vol = hoog)
  const hook = (b = 2) => S(b, [['melodie', .5, .35], ['akkoord', .32, .2], ['tik', .35, .3], ['diepte', .3, .15]]);                 // meteen iets om op te haken
  const groove = (k, b = 4) => S(b, [['kick', .45 + k * .3, .35], ['bas', .45 + k * .3, .4], ['tik', .4 + k * .3, .35], k > .3 ? ['klap', .35 + k * .3, .35] : null, ['diepte', .35 + k * .2, .2], k > .5 ? ['perc', .35 + k * .3, .4, p1] : null, k > .6 ? ['melodie', .35 + k * .2, .35] : null]);
  const breath = (b = 2) => S(b, [['melodie', .4, .3], ['akkoord', .45, .15], ['textuur', .4, .3]]);                                // even ademhalen: laag en smal
  const full = (m, b = 8) => S(b, [['kick', 1, .78], ['bas', 1, .85], ['tik', .95, .7], ['klap', .9, .72], ['perc', .8, .62, p2 || p1], ['akkoord', .55, .55], ['diepte', .8, .45], ['melodie', m, .55], ['stem', .45, .4]]);   // de stem zit in de volle delen
  const outro = (b = 2) => S(b, [['textuur', .35, .25], ['akkoord', .3, .12], ['diepte', .3, .12]]);
  if (mode === 1) return [   // kort (~26 maten): haakje, groove, stilte, klap, adem, finale een toon hoger
    hook(2),
    groove(.5, 4),
    F(build(4, 1), 'gap'),
    full(.7, 8),
    breath(2),
    F(full(.85, 4), 'up'),
    O(outro(2), 1),
  ];
  if (mode === 0) return [   // medium (~44 maten): haakje, groove die groeit, adem, schijn-drop, stilte, klap, halftempo, finale
    hook(2),
    groove(.35, 4),
    O(groove(.6, 4), 1),
    breath(2),
    build(4, .9),
    F(full(.5, 2), 'fake'),
    F(build(4, 1), 'gap'),
    full(.7, 8),
    F(groove(.9, 4), 'half'),
    F(full(.85, 4), 'up'),
    O(outro(2), 1),
  ];
  return [   // lang (~62 maten): alles van medium plus tape-stop, een tweede adem en een dubbele finale
    hook(2),
    groove(.3, 4),
    O(groove(.55, 4), 1),
    groove(.75, 8),
    breath(2),
    F(build(4, .95), 'gap'),
    full(.6, 8),
    F(groove(.85, 4), 'tape'),
    breath(4),
    F(groove(.9, 4), 'half'),
    build(4, .95),
    F(full(.5, 2), 'fake'),
    F(build(4, 1), 'gap'),
    F(full(.9, 8), 'up'),
    O(outro(4), 2),
  ];
}
let fatSeen = (() => { try { return localStorage.getItem('bp-meteoor') === '1'; } catch (e) { return false; } })();
// pauze / verder en terug naar het begin (vaste knopjes linksonder, altijd in beeld)
function togglePause() {
  if (play) { const st = Math.floor(play.startStep + Math.max(0, ac.currentTime - play.t0) / stepDur()); stopPlay(); pausedAt = st < totalSteps() ? st : null; }
  else startPlay(0, null, pausedAt);
}
// loop-knopje: tik een bel aan, dan verschijnt eronder een kringetje; daarop tikken laat die bel herhalen
let loopUI = null;   // { sec, until }
const loopOn = () => play && play.loop ? play.loop.sec : null;
function loopBtn() {
  const sec = loopOn() || (loopUI && performance.now() < loopUI.until ? loopUI.sec : null);
  if (!sec || !curCam || !T.sections.includes(sec)) return null;
  const v = vis.sec(sec), z = curCam.zoom;
  return { sec, x: (v.x - curCam.x) * z + W / 2, y: clamp((v.ry - curCam.y) * z + H * curCam.cy + 26, 60, BOTY() - 110), r: 15 };
}
function toggleLoop(sec) {
  if (loopOn() === sec) {           // uit: gewoon verder spelen vanaf waar je bent
    const sd = stepDur(), pp = play.startStep + (ac.currentTime - play.t0) / sd, cur = play.loop.a + Math.max(0, pp - play.loop.a) % (play.loop.b - play.loop.a);
    play.t0 = ac.currentTime - (cur - play.startStep) * sd; play.loop = null; loopUI = { sec, until: performance.now() + 2500 }; return;
  }
  const i = T.sections.indexOf(sec); if (i < 0) return;
  const a = secStarts()[i], b = a + secSteps(sec);
  startPlay(0, null, a, null, true); if (!play) return;
  play.loop = { a, b, sec }; cam.pan = null;
}
function restartPlay() { pausedAt = null; cam.pan = null; startPlay(0); }
const ppPos = () => [40 + SAFE.l, BOTY() - 40], rsPos = () => [88 + SAFE.l, BOTY() - 40], cleanPos = () => [W - 92 - SAFE.r, TOPY()];   // oogje rechtsboven naast de opnameknop
// schoon afspelen: de zwevende vormen verdwijnen, het nummer speelt met de lijn mee; vormen in de bellen blijven aanpasbaar
let clean = false, cleanF = 0;
function toggleClean() {
  clean = !clean;
  if (clean && !play) { cam.pan = null; cam.uz = 1; startPlay(pausedAt !== null ? 0 : 0, null, pausedAt); }
  if (clean) { cam.pan = null; cam.py = 0; }
}
const rawGeom = () => ({ x: W - 26 - SAFE.r, y0: H * .36, y1: H * .64 });   // boven = rauw, onder = zoet
function setRawFromY(sy) { const g = rawGeom(); T.raw = Math.round(clamp((g.y1 - sy) / (g.y1 - g.y0), 0, 1) * 100) / 100; applyRaw(); }
let fatIdx = -1;   // komeet: 0 medium, 1 kort, 2 lang, 3 blanco
function loadFat(mode = 0) {
  fatIdx = mode; fatOpen = true;
  fatSeen = true; try { localStorage.setItem('bp-meteoor', '1'); } catch (e) {}
  if (T.sections.length && JSON.stringify(T.sections) !== fatMark) saveVersion();   // alleen je eigen werk bewaren, niet elke komeet
  stopPlay(true);
  if (mode === 3) {   // blanco: lege sliert, eitjes blijven staan
    change(() => { T.sections = []; }); fatMark = JSON.stringify(T.sections); cam.pan = null; cam.sx = null; cam.uz = 1;
    blip((b, t) => { tone(b.drum, t, 'sine', 90, 30, .5, .6); noiseHit(b.rev, t, .3, 'bandpass', 600, 1.2, .8); });
    return;
  }
  change(() => { T.sections = fatTrack(fatIdx); });
  fatMark = JSON.stringify(T.sections);
  cam.pan = null; cam.sx = null; cam.uz = 1;
  startPlay(0);
}
function emptyTrack() {
  if (!T.sections.length) return;
  saveVersion();                                   // niets gaat verloren: de oude stand staat als druppel klaar
  fatOpen = false; fatIdx = -1;
  stopPlay(); change(() => { T.sections = []; }); cam.pan = null; cam.sx = null; cam.uz = 1;
  blip((b, t) => { tone(b.drum, t, 'sine', 90, 30, .5, .6); noiseHit(b.rev, t, .3, 'bandpass', 600, 1.2, .8); });
}
// op slot: een cel waar je tevreden over bent gaat niet meer per ongeluk kapot
function toggleLock(sec) {
  change(() => { sec.lock = !sec.lock; });
  const v = vis.sec(sec); rings.push({ x: v.x, y: 0, r: Math.max(v.rx, v.ry), t: performance.now() / 1000, c: [220, 240, 255] });
  blip((b, t) => { INST.hat(b, t, .5, .9, true, DIR()); INST.rim(b, t, .7); if (sec.lock) tone(b.music, t, 'triangle', 1800, 2400, .25, .12); });
  if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
}
function l2ring(l) { const v = vis.layer(l); rings.push({ x: v.x, y: v.y, r: radius(l), t: performance.now() / 1000, c: colOf(l) }); }
function nope(sec) {
  if (!sec) return; vis.sec(sec).shk = 1;
  blip((b, t) => { INST.rim(b, t, .5); tone(b.drum, t, 'sine', 140, 70, .12, .45); });
}
const locked = sec => !!(sec && sec.lock);
function removeVersion(v) {
  if (db && v.id && !String(v.id).startsWith('v')) { try { db.collection('versies').doc(v.id).delete().catch(() => {}); } catch (e) {} versions = versions.filter(x => x !== v); return; }
  versions = versions.filter(x => x !== v); try { localStorage.setItem('bp-versies', JSON.stringify(versions)); } catch (e) {}
}
// ---------- overzicht van het hele nummer onderaan, alleen als het buiten beeld loopt ----------
function stepAtX(wx) {          // wereld-x op de sliert → stap in het nummer
  const st = secStarts();
  for (let i = 0; i < T.sections.length; i++) {
    const s = T.sections[i], v = vis.sec(s), n = secSteps(s);
    if (wx < v.x + v.rx || i === T.sections.length - 1) { const f = clamp((wx - (v.x - v.rx)) / (v.rx * 2), 0, .999); return Math.max(0, st[i] + Math.floor(f * n)); }
  }
  return 0;
}
function seekTo(wx) {             // tijdlijn: naar die plek springen
  const st = stepAtX(wx);
  if (play) startPlay(0, null, st); else pausedAt = st;
  cam.pan = wx; cam.py = 0;
}
function stripGeom() { const w = Math.min(W * .46, 520); return { x0: (W - w) / 2, w, y: BOTY() - 70 }; }
const stripMap = (wx, sg) => sg.x0 + clamp((wx - headX()) / (tailX() - headX() || 1), 0, 1) * sg.w;
const stripUnmap = (sx, sg) => headX() + clamp((sx - sg.x0) / sg.w, 0, 1) * (tailX() - headX());

const recHide = () => rec.state === 'rec';
const rec = { state: 'idle', t0: 0, secs: 1, blob: null, name: '', cancel: null, bad: -9 };
const recPos = () => [W - 40 - SAFE.r, TOPY()];
function drawUI(g, W, H, pt, now) {
  g.save();
  if (ptr.on) { const R = drag ? 120 : 80, gc = mixc(LK().glow, W3, .4), gr = g.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, R);
    gr.addColorStop(0, rgba(gc, drag ? .24 : .1)); gr.addColorStop(1, rgba(gc, 0)); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(ptr.x, ptr.y, R, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
  if (T.sections.length && !recHide()) {
    const [px, py] = ppPos(), [qx, qy] = rsPos(), h1 = hoverUI && hoverUI.pp ? 1 : 0, h2 = hoverUI && hoverUI.rs ? 1 : 0;
    const beat = 60 / T.bpm, ph = ((now % beat) + beat) % beat / beat, pu = play ? Math.pow(1 - ph, 3) : 0, gc = LK().glow;
    const R = 20 * (1 + h1 * .1);
    const gr = g.createRadialGradient(px, py, 0, px, py, R * 2.2); gr.addColorStop(0, rgba(play ? C.lime : gc, .18 + pu * .3 + h1 * .15)); gr.addColorStop(1, rgba(gc, 0));
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(px, py, R * 2.2, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
    g.beginPath(); g.arc(px, py, R, 0, TAU); g.fillStyle = 'rgba(255,255,255,.08)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = `rgba(255,255,255,${.5 + h1 * .4})`; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.92)';
    if (play) { g.fillRect(px - 7, py - 8, 5, 16); g.fillRect(px + 2, py - 8, 5, 16); }        // pauze
    else { g.beginPath(); g.moveTo(px - 5, py - 9); g.lineTo(px + 9, py); g.lineTo(px - 5, py + 9); g.closePath(); g.fill(); }   // spelen / verder
    if (pausedAt !== null && !play) { const f = pausedAt / Math.max(1, totalSteps()); g.beginPath(); g.arc(px, py, R + 4, -Math.PI / 2, -Math.PI / 2 + f * TAU); g.lineWidth = 2.5; g.lineCap = 'round'; g.strokeStyle = rgba(C.lime, .9); g.stroke(); }
    { const [cx, cyy] = cleanPos(), h3 = hoverUI && hoverUI.clean ? 1 : 0, on = clean, w = 15 * (1 + h3 * .1);   // schoon afspelen: een lens
      if (on) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .45 + pu * .3; g.drawImage(tinted(gc), cx - 34, cyy - 34, 68, 68); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      g.beginPath(); g.moveTo(cx - w, cyy); g.quadraticCurveTo(cx, cyy - w * .9, cx + w, cyy); g.quadraticCurveTo(cx, cyy + w * .9, cx - w, cyy); g.closePath();
      g.lineWidth = 1.6; g.strokeStyle = `rgba(255,255,255,${on ? .95 : .5 + h3 * .4})`; g.stroke();
      g.beginPath(); g.arc(cx, cyy, w * (on ? .34 + pu * .1 : .28), 0, TAU); g.fillStyle = on ? rgba(mixc(gc, W3, .4), 1) : `rgba(255,255,255,${.55 + h3 * .4})`; g.fill(); }
    const a = .55 + h2 * .4; g.fillStyle = `rgba(255,255,255,${a})`;                        // terug naar het begin
    g.fillRect(qx - 9, qy - 8, 3.5, 16); g.beginPath(); g.moveTo(qx + 8, qy - 8); g.lineTo(qx - 4, qy); g.lineTo(qx + 8, qy + 8); g.closePath(); g.fill();
  }
  if (!recHide()) { // rond pijltje: opnieuw beginnen met een lege sliert
    const [ex, ey] = emptyPos(), hv = hoverUI && hoverUI.empty ? 1 : 0, r = 11 * (1 + hv * .15), a0 = -Math.PI * .35 + hv * Math.sin(pt * 6) * .2, a1 = a0 + Math.PI * 1.65;
    g.beginPath(); g.arc(ex, ey, r, a0, a1); g.lineWidth = 3.2; g.lineCap = 'round'; g.strokeStyle = `rgba(255,255,255,${.55 + hv * .4})`; g.stroke();
    const hx = ex + Math.cos(a1) * r, hy = ey + Math.sin(a1) * r, tx = -Math.sin(a1), ty = Math.cos(a1);
    g.beginPath(); g.moveTo(hx + tx * 6, hy + ty * 6); g.lineTo(hx - ty * 5 - tx * 1, hy + tx * 5 - ty * 1); g.lineTo(hx + ty * 5 - tx * 1, hy - tx * 5 - ty * 1); g.closePath();
    g.fillStyle = `rgba(255,255,255,${.55 + hv * .4})`; g.fill();
  }
  if (!recHide()) { // meteoor: een vet gegenereerd nummer
    const [fx, fy] = fatPos(), hv = hoverUI && hoverUI.fat ? 1 : 0, beat = 60 / T.bpm, ph = ((now % beat) + beat) % beat / beat, pu = Math.pow(1 - ph, 4);
    const r = 11 * (1 + hv * .18 + pu * .12), gc = mixc(LK().glow, [255, 170, 40], .55);
    if (!T.sections.length && !fatOpen) {   // lege sliert: de komeet licht op, hier begint het
      const br = .5 + .5 * Math.sin(pt * 3.2);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55 + br * .45; g.drawImage(tinted(gc), fx - 70, fy - 70, 140, 140); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.beginPath(); g.arc(fx, fy, 24, 0, TAU); g.lineWidth = 2.5; g.strokeStyle = `rgba(255,255,255,${.35 + br * .6})`; g.stroke();
      for (let k = 0; k < 3; k++) { const e = ((pt * .7 + k / 3) % 1); g.beginPath(); g.arc(fx, fy, 24 + e * 40, 0, TAU); g.lineWidth = 2.4 * (1 - e); g.strokeStyle = rgba(mixc(gc, W3, .5), .8 * (1 - e)); g.stroke(); }
    }
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) { const u = i / 7, tx = fx + 4 + u * 22, ty = fy + 4 + u * 13 + Math.sin(pt * 9 + i) * 1.5; const gr = g.createRadialGradient(tx, ty, 0, tx, ty, r * (1 - u * .8)); gr.addColorStop(0, rgba(gc, .5 * (1 - u))); gr.addColorStop(1, rgba(gc, 0)); g.fillStyle = gr; g.beginPath(); g.arc(tx, ty, r * (1 - u * .8), 0, TAU); g.fill(); }
    const gr = g.createRadialGradient(fx, fy, 0, fx, fy, r * 3.2); gr.addColorStop(0, rgba(gc, .45 + hv * .3)); gr.addColorStop(1, rgba(gc, 0)); g.fillStyle = gr; g.beginPath(); g.arc(fx, fy, r * 3.2, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
    ball(g, fx, fy, r, mixc(gc, [255, 240, 200], .3));
    for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + pt * .6, L = r * (1.35 + .25 * Math.sin(pt * 5 + i)); g.beginPath(); g.moveTo(fx + Math.cos(q) * r * .9, fy + Math.sin(q) * r * .9); g.lineTo(fx + Math.cos(q) * L, fy + Math.sin(q) * L); g.lineWidth = 1.6; g.strokeStyle = rgba(mixc(gc, W3, .5), .85); g.stroke(); }
  }
  // zwevende vormen
  for (const it of recHide() || cleanF > .99 ? [] : gal) {
    const a = clamp(.5 + (it.depth - .62) / .55 * .5, .5, 1) * (drag && drag.src === it ? .5 : 1) * (1 - cleanF);
    if (it.kind === 'egg') {
      const on = listen.on, fl = on ? Math.max(0, 1 - (performance.now() - listen.last) / 250) : 0, r = it.r;
      const gr = g.createRadialGradient(it.x, it.y, 0, it.x, it.y, r * (on ? 3.5 : 2)); gr.addColorStop(0, rgba(C.lime, on ? .45 + fl * .4 : .12)); gr.addColorStop(1, rgba(C.lime, 0));
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(it.x, it.y, r * (on ? 3.5 : 2), 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
      g.beginPath(); g.ellipse(it.x, it.y, r * .8 * (1 + fl * .15), r * (1 + fl * .15), 0, 0, TAU);
      const eg = g.createRadialGradient(it.x - r * .3, it.y - r * .4, 0, it.x, it.y, r); eg.addColorStop(0, '#fffaf0'); eg.addColorStop(1, '#bfae98'); g.fillStyle = eg; g.fill();
      if (on) for (let i = 0; i < Math.min(24, listen.taps.length); i++) { const q = i / 24 * TAU - Math.PI / 2; ball(g, it.x + Math.cos(q) * r * 1.9, it.y + Math.sin(q) * r * 1.9, 2.4, C.pink); }
      spec(g, it.x - r * .3, it.y - r * .45, r * .12, r * .22, .3, .9);
      continue;
    }
    const l = it.kind === 'type' ? trayLayer(it.tkey || it.type, it.type, null) : trayLayer('s:' + it.id, 'perc', { from: it.id });
    const lv = vis.layer(l); lv.spawn = 1; lv.tt = pt * .45 + lv.ph[0];
    const col = it.kind === 'type' ? LK().col[it.type] : seedLook(it.id).a;
    if (!lowFx) { const R = it.r * 2.2, gr = g.createRadialGradient(it.x, it.y, 0, it.x, it.y, R); gr.addColorStop(0, rgba(col, .16 + it.hov * .25)); gr.addColorStop(1, rgba(col, 0)); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(it.x, it.y, R, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
    drawElem(g, l, it.x, it.y, { r: it.type === 'textuur' ? it.r * .7 : it.r, n: 1, span: it.r * 1.2, loops: 1, col: it.kind === 'type' ? hueRot(LK().col[it.type], varK(l) * 13) : null, alpha: a });
  }
  if (!recHide()) {
  { const lb = loopBtn(); if (lb) {
    const on = loopOn() === lb.sec, hv = hoverUI && hoverUI.loop ? 1 : 0, gc = LK().glow, a0 = on ? performance.now() / 1000 * TAU * bpm() / 60 / 4 : -1.2;
    const fade = on ? 1 : clamp((loopUI.until - performance.now()) / 600, 0, 1);
    g.save(); g.globalAlpha = fade;
    if (on) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 * fade; g.drawImage(tinted(gc), lb.x - 40, lb.y - 40, 80, 80); g.globalAlpha = fade; g.globalCompositeOperation = 'source-over'; }
    g.lineCap = 'round'; g.lineWidth = 2.2; g.strokeStyle = `rgba(255,255,255,${on ? .95 : .55 + hv * .3})`;
    g.beginPath(); g.arc(lb.x, lb.y, lb.r * (1 + hv * .1), a0, a0 + TAU * .8); g.stroke();
    const ex = lb.x + Math.cos(a0 + TAU * .8) * lb.r, ey = lb.y + Math.sin(a0 + TAU * .8) * lb.r;
    g.beginPath(); g.arc(ex, ey, 3.2, 0, TAU); g.fillStyle = on ? rgba(mixc(gc, W3, .3), 1) : 'rgba(255,255,255,.7)'; g.fill();
    if (on) { g.beginPath(); g.arc(lb.x, lb.y, lb.r * .35, 0, TAU); g.fillStyle = rgba(mixc(gc, W3, .5), .9); g.fill(); }
    g.restore();
  } }
  {   // eitjes na de komeet: kort, medium, lang, blanco (de gekozen gloeit)
    const gc = mixc(LK().glow, [255, 170, 40], .55);
    for (const e of fatEggs()) {
      const on = fatIdx === e.m, hv = hoverUI && hoverUI.fatEgg === e.m ? 1 : 0, r = e.r * (1 + hv * .15);
      if (on) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.drawImage(tinted(gc), e.x - r * 2.6, e.y - r * 2.6, r * 5.2, r * 5.2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      g.beginPath(); g.ellipse(e.x, e.y, r * .78, r, 0, 0, TAU);
      if (e.blank) { g.lineWidth = 1.6; g.strokeStyle = `rgba(255,255,255,${on ? .95 : .5 + hv * .3})`; g.stroke(); continue; }   // blanco: een leeg eitje
      g.fillStyle = rgba(mixc(gc, W3, on ? .35 : .65), on ? 1 : .55 + hv * .3); g.fill();
      g.lineWidth = 1; g.strokeStyle = `rgba(255,255,255,${on ? .9 : .4})`; g.stroke();
      spec(g, e.x - r * .25, e.y - r * .4, r * .12, r * .22, .3, .8);
    }
  }
  // flesje: tussendoor bewaren · druppels: eerdere versies
  const [vx, vy] = vialPos(), vh = hoverUI && hoverUI.vial ? 1 : 0, vf = clamp(1 - (performance.now() / 1000 - verFx) / .6, 0, 1);
  { const gc = LK().glow, R = 30 + vf * 30, gr = g.createRadialGradient(vx, vy + 4, 0, vx, vy + 4, R); gr.addColorStop(0, rgba(gc, .18 + vh * .15 + vf * .5)); gr.addColorStop(1, rgba(gc, 0));
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(vx, vy + 4, R, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
    const s = 1 + vh * .12;
    g.save(); g.translate(vx, vy); g.scale(s, s);
    g.beginPath(); g.moveTo(-4, -18); g.lineTo(-4, -7.3); g.arc(0, 5, 12, -1.885, -1.256, true); g.lineTo(4, -18); g.closePath();
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); g.lineWidth = 1.3; g.strokeStyle = 'rgba(255,255,255,.65)'; g.stroke();
    g.save(); g.clip(); const lvl = 3 + Math.sin(pt * 2) * 1.2; g.beginPath(); g.moveTo(-14, lvl); for (let x = -14; x <= 14; x += 2) g.lineTo(x, lvl + Math.sin(x * .4 + pt * 3) * 1.4); g.lineTo(14, 20); g.lineTo(-14, 20); g.closePath();
    const lg = g.createLinearGradient(0, lvl, 0, 18); lg.addColorStop(0, rgba(mixc(gc, W3, .4), .9)); lg.addColorStop(1, rgba(mixc(gc, K3, .3), .9)); g.fillStyle = lg; g.fill(); g.restore();
    spec(g, -6, 0, 2, 5, .2, .8); g.restore(); }
  for (const c of verGeom()) {
    const inf = verInfo(c.v), hv = hoverUI && hoverUI.ver === c.v ? 1.35 : 1, rx = c.rx * hv, ry = c.ry * hv, tot = inf.secs.reduce((a, s) => a + s[0], 0) || 1;
    g.save(); g.beginPath(); g.ellipse(c.x, c.y, rx, ry, 0, 0, TAU); g.clip();
    let x = c.x - rx; inf.secs.forEach(([b, en], k) => { const w = b / tot * rx * 2; g.fillStyle = rgba(STYLE[inf.dir].rims[k % 4], .45 + en * .5); g.fillRect(x, c.y - ry, w + .5, ry * 2); x += w; });
    const gl = g.createLinearGradient(0, c.y - ry, 0, c.y + ry); gl.addColorStop(0, 'rgba(255,255,255,.55)'); gl.addColorStop(.45, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = gl; g.fillRect(c.x - rx, c.y - ry, rx * 2, ry * 2);
    g.restore(); g.beginPath(); g.ellipse(c.x, c.y, rx, ry, 0, 0, TAU); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
  }
  { // bewaren zichtbaar maken: een druppel vliegt uit het flesje naar de rij versies
    const e = (performance.now() / 1000 - verFx) / .7, vg = verGeom();
    if (e >= 0 && e < 1 && vg.length) {
      const [vx, vy] = vialPos(), t2 = vg[0], u = 1 - Math.pow(1 - e, 3), x = lerp(vx, t2.x, u), y = lerp(vy, t2.y, u) - Math.sin(u * Math.PI) * 26;
      const gc = mixc(LK().glow, W3, .4), gr = g.createRadialGradient(x, y, 0, x, y, 22);
      gr.addColorStop(0, rgba(gc, .8 * (1 - e * .5))); gr.addColorStop(1, rgba(gc, 0));
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(x, y, 22, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
      ball(g, x, y, 5, gc);
      if (e > .8) { g.beginPath(); g.ellipse(t2.x, t2.y, t2.rx + (e - .8) * 60, t2.ry + (e - .8) * 40, 0, 0, TAU); g.lineWidth = 2; g.strokeStyle = rgba(gc, (1 - e) * 4); g.stroke(); }
    }
  }
  // overzicht van het hele nummer (als het buiten beeld loopt)
  if (!curCam.fits && T.sections.length) {
    const sg = stripGeom(), hv = hoverUI && hoverUI.strip || (drag && drag.kind === 'strip') ? 1 : 0;
    T.sections.forEach((s, i) => { const v = vis.sec(s), a = stripMap(v.x - v.rx * .96, sg), b = stripMap(v.x + v.rx * .96, sg), th = 2.5 + (v.energy || 0) * 6 + (v.charge || 0) * 6;
      g.beginPath(); g.roundRect(a, sg.y - th / 2, Math.max(2, b - a - 1.5), th, th / 2); g.fillStyle = rgba(LK().rims[v.rim % 4], .55 + hv * .3 + v.glow * .3); g.fill(); });
    const va = stripMap(curCam.x - W / 2 / curCam.zoom, sg), vb = stripMap(curCam.x + W / 2 / curCam.zoom, sg);
    g.beginPath(); g.roundRect(va - 3, sg.y - 10, vb - va + 6, 20, 10); g.fillStyle = `rgba(255,255,255,${.06 + hv * .06})`; g.fill(); g.lineWidth = 1; g.strokeStyle = `rgba(255,255,255,${.35 + hv * .3})`; g.stroke();
    let pp = playPos(now), paused = false;
    if (!pp && pausedAt !== null) { const at = stepToSec(pausedAt); if (at) { pp = { i: at.i, f: (pausedAt - at.start) / secSteps(T.sections[at.i]) }; paused = true; } }
    if (pp) {   // waar je bent: een lichtlijn door de balk (bij pauze knipperend)
      const x = stripMap(phX(pp), sg), a = paused ? .45 + .45 * Math.sin(pt * 5) : 1, c = mixc(LK().glow, W3, .5);
      g.save(); g.globalCompositeOperation = 'lighter';
      const lg = g.createLinearGradient(0, sg.y - 16, 0, sg.y + 16); lg.addColorStop(0, rgba(c, 0)); lg.addColorStop(.5, rgba(c, a)); lg.addColorStop(1, rgba(c, 0));
      g.fillStyle = lg; g.fillRect(x - 1.5, sg.y - 16, 3, 32); g.restore();
      ball(g, x, sg.y, 4, [255, 255, 255]);
    }
  }
  }
  if (selOn()) {
    const l = sel.layer, v = vis.layer(l), x = (v.x - curCam.x) * curCam.zoom + W / 2, y = (v.y - curCam.y) * curCam.zoom + H * curCam.cy;
    const nowp = performance.now(), left = (sel.until - nowp) / SEL_MS, R = radius(l) * curCam.zoom + 12, fl = sel.flash ? Math.max(0, 1 - (nowp - sel.flash) / 350) : 0;
    const a = Math.min(1, left * 4) * (.55 + fl * .45), c = colOf(l);
    g.save(); g.lineCap = 'round';
    g.strokeStyle = `rgba(255,255,255,${a * .25})`; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, R + fl * 6, 0, TAU); g.stroke();
    g.strokeStyle = rgba(mixc(c, W3, .5), a); g.lineWidth = 3; g.shadowColor = rgba(c, a); g.shadowBlur = 10;
    g.beginPath(); g.arc(x, y, R + fl * 6, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left, 0, 1)); g.stroke(); g.restore();
  }
  { // zoet ↔ rauw: lichtstreep met een vorm die van rond naar stekelig verandert
    const rg = rawGeom(), r = rawOf(), y = lerp(rg.y1, rg.y0, r), hv = (hoverUI && hoverUI.raw) || (drag && drag.kind === 'raw') ? 1 : 0;
    const lg = g.createLinearGradient(0, rg.y0, 0, rg.y1); lg.addColorStop(0, `rgba(255,90,60,${.5 + hv * .3})`); lg.addColorStop(1, `rgba(255,170,210,${.5 + hv * .3})`);
    g.beginPath(); g.roundRect(rg.x - 2, rg.y0, 4, rg.y1 - rg.y0, 2); g.fillStyle = lg; g.fill();
    g.beginPath(); g.arc(rg.x, rg.y1 + 10, 3.5, 0, TAU); g.fillStyle = 'rgba(255,190,220,.8)'; g.fill();              // zoet: rond
    g.beginPath(); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU, rr = i % 2 ? 2 : 6; g.lineTo(rg.x + Math.cos(q) * rr, rg.y0 - 10 + Math.sin(q) * rr); } g.closePath(); g.fillStyle = 'rgba(255,110,70,.85)'; g.fill();   // rauw: stekelig
    const R = 11 * (1 + hv * .2), col = mixc([255, 170, 210], [255, 80, 50], r), n = 14, sp = r * r * .9;
    const gr = g.createRadialGradient(rg.x, y, 0, rg.x, y, R * 2.6); gr.addColorStop(0, rgba(col, .35 + hv * .25)); gr.addColorStop(1, rgba(col, 0));
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(rg.x, y, R * 2.6, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
    g.beginPath(); for (let i = 0; i <= n * 2; i++) { const q = i / (n * 2) * TAU + pt * (.3 + r), rr = R * (i % 2 ? 1 - sp * .55 : 1 + sp * .5) * (1 + (r > .6 ? (Math.random() - .5) * .12 * r : 0)); i ? g.lineTo(rg.x + Math.cos(q) * rr, y + Math.sin(q) * rr) : g.moveTo(rg.x + Math.cos(q) * rr, y + Math.sin(q) * rr); }
    g.closePath(); const bg2 = g.createRadialGradient(rg.x - R * .3, y - R * .35, 0, rg.x, y, R * 1.3); bg2.addColorStop(0, rgba(mixc(col, W3, .7))); bg2.addColorStop(.5, rgba(col)); bg2.addColorStop(1, rgba(mixc(col, K3, .5))); g.fillStyle = bg2; g.fill();
  }
  for (const d of dirDots()) {   // stijlbolletjes
    const st = STYLE[d.k], cur = d.k === T.dir, hv = hoverUI && hoverUI.dir && hoverUI.dir.k === d.k ? 1 : 0, r = (cur ? 14 : 10.5) * (1 + hv * .2);
    const gr = g.createRadialGradient(d.x, d.y, 0, d.x, d.y, r * 2.4); gr.addColorStop(0, rgba(st.glow, cur ? .35 : .12 + hv * .2)); gr.addColorStop(1, rgba(st.glow, 0));
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(d.x, d.y, r * 2.4, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
    ball(g, d.x, d.y, r, mixc(st.bg[0], st.glow, .35));
    if (cur) { g.beginPath(); g.arc(d.x, d.y, r + 4, 0, TAU); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke(); }
  }
  // discobal: video opnemen
  const [rx, ry] = recPos(), shake = performance.now() / 1000 - rec.bad < .5 ? Math.sin(pt * 60) * 3 : 0;
  const rl = trayLayer('rec', 'tik', null); rl.edge = 1; const rlv = vis.layer(rl); rlv.spawn = 1; rlv.tt = pt;
  if (rec.state === 'rec') {
    const c = rec.state === 'rec' ? [255, 60, 80] : [255, 196, 60], a = .35 + .25 * Math.sin(pt * (rec.state === 'rec' ? 6 : 3));
    const gr = g.createRadialGradient(rx, ry, 0, rx, ry, 42); gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(rx, ry, 42, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
  }
  rlv.pulse = rec.state === 'rec' ? .6 : 0;
  drawElem(g, rl, rx + shake, ry, { r: 15 });
  if (rec.state === 'rec') {
    const f = clamp((performance.now() - rec.t0) / 1000 / rec.secs, 0, 1);
    g.beginPath(); g.arc(rx, ry, 22, -Math.PI / 2, -Math.PI / 2 + f * TAU); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = rgba(C.pink, .9); g.stroke();
  }
  for (let i = liveFx.length - 1; i >= 0; i--) {   // live meegespeeld: een ring waar je tikte
    const F = liveFx[i], e = (pt - F.t) / (F.hold ? 1.2 : .6); if (e >= 1) { liveFx.splice(i, 1); continue; }
    const R = (F.big ? 30 : 20) + e * (F.rew ? 140 : 80);
    g.beginPath(); g.arc(F.x, F.y, R, 0, TAU); g.lineWidth = (F.big ? 5 : 3) * (1 - e); g.strokeStyle = rgba(F.c, .8 * (1 - e)); g.stroke();
  }
  if (rec.state === 'ask') {   // na het opnemen: bewaren (vinkje) of weggooien (kruis)
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, W, H);
    const q = askGeom(), bob = Math.sin(pt * 4) * 3;
    ball(g, q.a[0], q.a[1] + bob, q.r, C.lime); ball(g, q.b[0], q.b[1] - bob, q.r * .8, C.red);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = q.r * .16; g.beginPath(); g.moveTo(q.a[0] - q.r * .35, q.a[1] + bob); g.lineTo(q.a[0] - q.r * .08, q.a[1] + q.r * .28 + bob); g.lineTo(q.a[0] + q.r * .38, q.a[1] - q.r * .3 + bob); g.stroke();
    const k = q.r * .28; g.lineWidth = q.r * .13; g.beginPath(); g.moveTo(q.b[0] - k, q.b[1] - k - bob); g.lineTo(q.b[0] + k, q.b[1] + k - bob); g.moveTo(q.b[0] + k, q.b[1] - k - bob); g.lineTo(q.b[0] - k, q.b[1] + k - bob); g.stroke();
  }
  g.restore();
}
function askGeom() { const r = Math.min(46, W * .1); return { r, a: [W / 2 - r * 1.6, H / 2], b: [W / 2 + r * 1.6, H / 2] }; }
function pickUI(sx, sy) {
  if (rec.state === 'ask') { const q = askGeom(); if (Math.hypot(sx - q.a[0], sy - q.a[1]) < q.r + 8) return { ask: 'save' }; if (Math.hypot(sx - q.b[0], sy - q.b[1]) < q.r + 8) return { ask: 'no' }; return { block: true }; }
  const [rx, ry] = recPos();
  if (Math.hypot(sx - rx, sy - ry) < 26) return { rec: true };
  { const lb = loopBtn(); if (lb && Math.hypot(sx - lb.x, sy - lb.y) < lb.r + 10) return { loop: lb.sec }; }
  if (recHide()) {   // tijdens opnemen: alleen stijl en karakter, de rest is weg
    for (const d of dirDots()) if (Math.hypot(sx - d.x, sy - d.y) < 20) return { dir: d };
    const rg = rawGeom(); if (Math.abs(sx - rg.x) < 22 && sy > rg.y0 - 18 && sy < rg.y1 + 18) return { raw: true };
    return null;
  }
  const [vx, vy] = vialPos(); if (Math.hypot(sx - vx, sy - vy) < 22) return { vial: true };
  const [ex, ey] = emptyPos(); if (Math.hypot(sx - ex, sy - ey) < 19) return { empty: true };
  const [fx, fy] = fatPos(); if (Math.hypot(sx - fx, sy - fy) < 22) return { fat: true };
  for (const e of fatEggs()) if (Math.hypot(sx - e.x, sy - e.y) < Math.max(14, e.r + 6)) return { fatEgg: e.m };
  { const [a, b] = ppPos(); if (Math.hypot(sx - a, sy - b) < 26) return { pp: true }; }
  for (const d of dirDots()) if (Math.hypot(sx - d.x, sy - d.y) < 20) return { dir: d };
  { const rg = rawGeom(); if (Math.abs(sx - rg.x) < 22 && sy > rg.y0 - 18 && sy < rg.y1 + 18) return { raw: true }; }
  { const [a, b] = rsPos(); if (Math.hypot(sx - a, sy - b) < 20) return { rs: true }; }
  if (T.sections.length) { const [a, b] = cleanPos(); if (Math.hypot(sx - a, sy - b) < 21) return { clean: true }; }
  for (const c of verGeom()) if (Math.abs(sx - c.x) < c.rx + 3 && Math.abs(sy - c.y) < c.ry + 5) return { ver: c.v };
  if (!curCam.fits && T.sections.length) { const sg = stripGeom(); if (Math.abs(sy - sg.y) < 14 && sx > sg.x0 - 10 && sx < sg.x0 + sg.w + 10) return { strip: true }; }
  if (!clean) for (let i = gal.length - 1; i >= 0; i--) { const it = gal[i]; if (Math.hypot(sx - it.x, sy - it.y) < it.r + 7) return { gal: it }; }
  return null;
}

function build() {
  root = document.createElement('div'); root.id = 'bw';
  root.innerHTML = `<canvas id="bwCv"></canvas><div id="bwHelp" hidden><div class="in">
    <h4>Hoe het werkt</h4>
    <ul>
      <li>Het nummer is de lijn die van links naar rechts door de doorschijnende cellen (ballen) loopt. Elke cel is een stuk van het nummer; hoe breder, hoe langer. Een lang nummer loopt buiten beeld, zoals een set: de streep onderaan is de tijdlijn van het geheel: klik of sleep erop om naar die plek te springen (de lichtlijn laat zien waar je bent).</li>
      <li>De lichte kraal die over de lijn reist en de lichtzuil in de cel laten zien waar je in het nummer bent.</li>
      <li>Om de sliert zweven vormen in een sterrenstelsel. Sleep er een op een cel: hij kleeft vast. Laat hem los naast de sliert: een nieuwe cel. Laat hem los in de ruimte: niets.</li>
      <li><b>Pak een vorm vast en rek hem uit.</b> Omhoog = groter en voller, omlaag = kleiner en zachter, naar rechts = harder en stekeliger, naar links = ronder. Laat los en hij veert terug.</li>
      <li><b>Weghalen:</b> trek een vorm hard door tot hij losscheurt en gooi hem ver boven of onder de sliert de ruimte in. Een lege cel verdwijnt vanzelf.</li>
      <li>Pak de rand van een cel en rek: langer of korter (2 · 4 · 8 · 16 maten). Pak het midden om cellen van plek te wisselen.</li>
      <li><b>Een vorm vasthouden</b> (stilhouden): hij blaast op, groter en voller, tot je loslaat. Kleiner: omlaag slepen of met twee vingers knijpen.</li>
      <li><b>Op slot:</b> houd de cel zelf even vast, op een lege plek naast de vormen, tot hij een glazen schil met zilveren knopjes krijgt. Dan kan er niets meer aan veranderen; probeer je het toch, dan schudt hij nee. Nog eens vasthouden: weer los.</li>
    </ul>
    <h4>De vormen</h4>
    <ul>
      <li>Tandwielringen = kick · geribbelde slang = bas · draadbol (hard: discobal) = hi-hats · stekelster met bliksem = klap · koraal = percussie · glazen bol = akkoorden · rooster onder de hars = textuur/drone.</li>
      <li><b>De wervelkegel = climax.</b> Die cel bouwt op (filter, ruis, roffel, de kick valt weg) en de volgende cel valt er hard in. Groter = hoger en langer, harder = ruwer.</li>
      <li>De andere zwevende vondsten zijn ritmes uit je verzameling. Hoe groter, hoe meer tikken.</li>
    </ul>
    <h4>Spelen, bewaren, opnieuw</h4>
    <ul>
      <li><b>Linksonder</b> (altijd in beeld): de ronde knop = spelen / pauze / verder waar je was (de groene boog laat zien hoe ver je was); het streepje met pijl ernaast = terug naar het begin. Ook het beeldje met de gele sprieten aan het begin van de lijn is een speel/pauze-knop, en met de tijdlijn onderaan spring je naar een plek. Tikken op cellen en vormen start niets: dat werkt alleen op de vormen zelf (een tik = even horen).</li>
      <li><b>De lichtstreep rechts</b>: het karakter van het hele nummer. Sleep het bolletje omlaag = zoet (mooie volle akkoorden, zacht, meer galm, het beeld wordt warm en wazig) of omhoog = rauw (verzadigd, korrelig, scherp, alle vormen worden stekeliger). Het midden is de standaard.</li>
      <li><b>Live meespelen</b> terwijl hij speelt, in de lege ruimte: tik = extra kick, veeg omhoog/omlaag = snare, veeg opzij = bas, vasthouden = break (drums even weg), heen en weer schudden = een maat terugspoelen. Alles valt precies op de maat.</li>
      <li><b>Komeet</b>: 1e tik = gemiddeld nummer, 2e = kort, 3e = lang (de stipjes eronder laten zien welke).</li>
      <li><b>Opnemen</b> (discobal): neemt staand telefoonformaat op vanaf waar je bent. Tijdens het opnemen verdwijnt alles eromheen, maar je kunt de vormen, de stijl en zoet ↔ rauw nog veranderen. Nog een keer drukken = stoppen; dan kies je vinkje (bewaren) of kruis (weggooien).</li>
      <li><b>Middelste muisknop</b> op een bel haalt de hele bel weg (ongedaan maken kan).</li>
      <li><b>Stem</b> (de mond): zegt of zingt 'smegmet'. Per genre anders: autotune bij reggaeton, laag gegrom bij drill, een robot-kreet bij schranz, gefluisterd bij downtempo. Tik voor een andere voordracht; groter = vaker.</li>
      <li><b>Melodie</b> (de glanzende sikkel met het vonkje): een korte, hoge melodielijn. Elk genre zijn eigen klank; groter = drukkere lijn.</li>
      <li><b>Diepte</b> (de donkere kern met lichtringen): een zuivere sub en een warm, breed bed eronder. Maakt het geheel voller en volwassener.</li>
      <li><b>Overgangen</b>: sleep een cel over de vorige heen. Hoe verder over elkaar, hoe korter en punchier de overgang; ze klinken dan samen en de nieuwe neemt het over.</li>
      <li><b>Tik op een zwevende vorm</b>: je hoort een andere variant van dat geluid (andere toon, harder of zachter, bij koraal een ander ritme). Sleep hem dan in de sliert: die variant gaat mee.</li>
      <li><b>De vier gekleurde bolletjes onderaan</b>: tik er een om van stijl te wisselen (downtempo · reggaeton · schranz · drill); de ruimte kleurt mee vanaf dat bolletje. Het kristal aan het eind: tikken = volgende stijl, vasthouden = ander tempo (alleen gangbare bpm's).</li>
      <li>Het flesje linksboven: deze stand bewaren. Ernaast verschijnen druppels: tik er een om die versie terug te halen; vasthouden haalt de druppel weg.</li>
      <li>Je begint met een lege sliert. Het ronde pijltje helemaal linksboven: opnieuw leeg beginnen. Je huidige nummer wordt eerst automatisch als druppel bewaard.</li>
      <li><b>Het gloeiende meteoortje</b> ernaast (met de knipperende cirkel zolang je hem nog niet geprobeerd hebt): de bouwer maakt zelf een vet nummer in de huidige richting, met intro, opbouw, twee climaxen en drops, en speelt het meteen af. Elke tik een nieuwe variant; je eigen nummer gaat eerst als druppel opzij.</li>
      <li>De discobal rechtsboven neemt het hele nummer op als video. Tik tijdens het opnemen: afbreken. Gloeit hij goud: tik om te bewaren.</li>
    </ul>
    <h4>Toetsen en muis (computer)</h4>
    <ul>
      <li><b>H</b> of <b>?</b>: deze uitleg · <b>Spatie</b> pauze / verder · <b>Ctrl+Z</b> terug · <b>Ctrl+Y</b> of <b>Ctrl+Shift+Z</b> opnieuw · <b>Esc</b> loslaten / stoppen met tikken.</li>
      <li><b>Delete</b> of <b>Backspace</b>: de vorm onder de muis weghalen · <b>L</b>: de cel onder de muis op slot / los.</li>
      <li>Scrollen op een vorm: groter/kleiner · <b>Shift</b> + scrollen: harder/zachter · <b>Alt</b> + scrollen: toonhoogte · scrollen op een cel: lengte · scrollen op het kristal: tempo.</li>
      <li>Scrollen in de ruimte of <b>Ctrl</b> + scrollen: zoomen · slepen in de ruimte: schuiven · dubbelklik: alles terug in beeld.</li>
      <li>Rechtermuisknop op een cel: dupliceren · op een druppel: weghalen · middelste muisknop: stop.</li>
    </ul>
    <h4>Op je telefoon</h4>
    <ul>
      <li><b>Tik je een vorm aan, dan is hij 3 tellen gekozen</b> (een lichtring die afloopt). Andere vormen kun je dan niet per ongeluk raken; met twee vingers knijpen of spreiden, waar dan ook, werkt op die vorm. Tik in de lege ruimte om hem meteen los te laten.</li>
      <li>Alles met één vinger: slepen, uitrekken (omhoog = groter), tikken. <b>Twee vingers op een vorm spreiden of knijpen: die vorm groter of kleiner.</b> Twee vingers in de ruimte: zoomen. Eén vinger in de ruimte slepen: schuiven.</li>
      <li>Vasthouden doet wat op de computer een toets doet: vorm vasthouden = opblazen, lege plek in een cel vasthouden = op slot, kristal vasthouden = tempo, druppel vasthouden = weghalen.</li>
      <li>Zet het geluid van je telefoon aan (stille modus uit), anders hoor je niets.</li>
      <li>Deze uitleg: tik 5× snel rechtsonder in de hoek en houd de laatste keer vast.</li>
    </ul>
    <p class="fine">Alle klanken worden ter plekke gesynthetiseerd; er wordt geen audio van een origineel gebruikt. Tik ergens om verder te gaan.</p>
  </div></div>`;
  document.body.appendChild(root);
  cv = root.querySelector('#bwCv'); g2 = cv.getContext('2d'); helpEl = root.querySelector('#bwHelp');
  helpEl.addEventListener('pointerdown', e => { e.preventDefault(); closeHelp(); });
  if (lastDocs !== undefined) feed(lastDocs);
  cv.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && !drag) ptr.on = false; });
  window.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); if (drag && (drag.id === e.pointerId || drag.kind === 'pinch' || drag.kind === 'pinchL')) { clearTimeout(drag.hold); if (drag.kind === 'pinchL') afterChange(); drag = null; } cornerUp(); });
  cv.addEventListener('wheel', onWheel, { passive: false });
  cv.addEventListener('dblclick', e => { const [sx, sy] = sxy(e); const h = pick(sx, sy); if (!pickUI(sx, sy) && !h.sec && !h.layer && !h.head && !h.tail) { cam.uz = 1; cam.pan = null; cam.py = 0; } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lastPt = 0; });
  root.addEventListener('contextmenu', e => e.preventDefault());
  root.addEventListener('auxclick', e => e.preventDefault());
  window.addEventListener('keydown', onKey);
  new ResizeObserver(resize).observe(cv);
}
const SAFE = { t: 0, b: 0, l: 0, r: 0 };
function readSafe() {   // notch, statusbalk en thuisbalk op telefoons: daar geen knopjes
  let pr = document.getElementById('bwSafe');
  if (!pr) { pr = document.createElement('div'); pr.id = 'bwSafe'; pr.style.cssText = 'position:fixed;inset:0;pointer-events:none;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(pr); }
  const cs = getComputedStyle(pr), touch = matchMedia('(pointer: coarse)').matches;
  SAFE.t = (parseFloat(cs.paddingTop) || 0) + (touch ? 10 : 0); SAFE.b = (parseFloat(cs.paddingBottom) || 0) + (touch ? 18 : 0);
  SAFE.l = parseFloat(cs.paddingLeft) || 0; SAFE.r = parseFloat(cs.paddingRight) || 0;
}
/* kwaliteit past zich aan, beide kanten op: traag → minder effecten en minder pixels; weer vlot → terug.
   Telefoons tekenen standaard op 1,5× (scherp genoeg, de helft van het werk). */
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
let qLvl = 0, qEma = 1 / 60, qSlow = 0, qFast = 0;
function quality(dt) {
  if (ac && ac.currentTime - flashAt < 2) return;   // de klap zelf telt niet mee
  qEma += (dt - qEma) * .08;
  if (qEma > 1 / 42) { qSlow += dt; qFast = 0; } else if (qEma < 1 / 54) { qFast += dt; qSlow = 0; } else { qSlow = Math.max(0, qSlow - dt); qFast = Math.max(0, qFast - dt); }
  if (qSlow > (play ? 2.5 : .8) && qLvl < 3) { qLvl++; qSlow = 0; applyQ(); }
  else if (qFast > 5 && qLvl > 0) { qLvl--; qFast = 0; applyQ(); }
}
function applyQ() { lowFx = qLvl >= 1; const want = dprFor(); if (Math.abs(want - dpr) > .01) { if (play) qPend = true; else resize(); } }   // scherpte pas wisselen als het stil is
let qPend = false;
function dprFor() {   // ook: nooit meer dan ~4 miljoen pixels per beeld (groot scherm op 2× is anders onnodig zwaar)
  const dev = window.devicePixelRatio || 1, cap = [COARSE ? 1.35 : 2, COARSE ? 1.35 : 2, 1.2, 1][qLvl], area = Math.max(1, (cv ? cv.clientWidth * cv.clientHeight : 1));
  return Math.max(1, Math.min(dev, cap, Math.sqrt(2.6e6 / area)));
}
function resize() {
  readSafe();
  dpr = dprFor();
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
}
function restartIfPlaying() { if (play) { const pp = playPos(ac.currentTime); startPlay(pp ? pp.i : 0); } }
// stijl of tempo omgooien zonder opnieuw te beginnen: speel door vanaf de volgende tel
const curStep = () => play ? Math.max(play.startStep, play.startStep + (ac.currentTime - play.t0) / stepDur()) : null;
function swapKeepPlaying(fn) {
  if (!play) { fn(); return; }
  const p = play, sdo = stepDur(); let target = Math.ceil(curStep() / 4) * 4, tAt = p.t0 + (target - p.startStep) * sdo;
  while (tAt < ac.currentTime + .05) { target += 4; tAt += 4 * sdo; }   // op de volgende tel van het lopende raster: geen hapering
  const onEnd = p.onEnd; fn();
  startPlay(0, onEnd, target, tAt, true);
}
function setDir(key, x, y) {
  if (key === T.dir) return;
  Object.assign(bgState, { from: T.dir, t: performance.now() / 1000, x, y });
  swapKeepPlaying(() => change(() => { T.dir = key; T.bpm = DIR().bpm; }));
  blip((b, t) => INST.impact(b, t, .5));
}
function cycleDir() {
  setDir(DIR_ORDER[(DIR_ORDER.indexOf(T.dir) + 1) % DIR_ORDER.length], (tailX() - curCam.x) * curCam.zoom + W / 2, H * curCam.cy - curCam.y * curCam.zoom);
}
// vier gekleurde bolletjes onderaan: direct van stijl wisselen
const dirDots = () => DIR_ORDER.map((k, i) => ({ k, x: W / 2 + (i - 1.5) * 42, y: BOTY() - 34 }));
function blip(fn) { if (!ac) return; const b = newPlayBus(); fn(b, ac.currentTime + .01); setTimeout(() => b.kill(), 1600); }

// scherm ↔ wereld
let curCam = { x: 0, y: 0, zoom: 1, base: 1, cy: .44 };
const toWorld = (sx, sy) => ({ x: (sx - W / 2) / curCam.zoom + curCam.x, y: (sy - H * curCam.cy) / curCam.zoom + curCam.y });
function sxy(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function hitL(l, s, p) {
  const lv = vis.layer(l), r = radius(l), dx = p.x - lv.x, dy = p.y - lv.y;
  if (l.type === 'kick') { const n = 1 + level(l.size); return Math.abs(dx) < r * .42 + (n - 1) * r * .31 + 6 && Math.abs(dy) < r * 1.1; }
  if (l.type === 'bas') return Math.abs(dx) < vis.sec(s).rx * .82 && Math.abs(dy) < r * .95;
  if (l.type === 'textuur') return Math.hypot(dx, dy) < r * 1.4;
  return Math.hypot(dx, dy) < r * 1.05;
}
const PICK_ORDER = [l => l.type !== 'bas' && l.type !== 'textuur', l => l.type === 'bas', l => l.type === 'textuur'];
function pick(sx, sy, skip) {
  const p = toWorld(sx, sy);
  { const hx = headX(), hy = spineY(hx, lastPt); if (Math.abs(p.y - hy) < 45 && p.x < hx + 20 && p.x > hx - 130) return { head: true, p }; }
  if (p.x > tailX() - 10 && p.x < tailX() + 62 && Math.abs(p.y) < 46) return { tail: true, p };
  for (const f of PICK_ORDER) for (let i = T.sections.length - 1; i >= 0; i--) {
    const s = T.sections[i];
    for (let j = s.layers.length - 1; j >= 0; j--) { const l = s.layers[j]; if (l !== skip && f(l) && hitL(l, s, p)) return { sec: s, layer: l, i, p }; }
  }
  for (let i = T.sections.length - 1; i >= 0; i--) { const v = vis.sec(T.sections[i]); const dx = (p.x - v.x) / v.rx, dy = p.y / v.ry; if (dx * dx + dy * dy < 1.05) return { sec: T.sections[i], i, p }; }
  return { p };
}
function insertIndex(wx) { let i = 0; for (const s of T.sections) { if (wx > vis.sec(s).x) i++; } return i; }
function addLayerTo(sec, type, seed, from) {
  const ex = sec.layers.find(l => l.type === type);
  if (ex) { ex.size = clamp(ex.size + .15, .1, 1); if (seed) ex.seed = seed; if (from) { ex.pitch = from.pitch || 0; ex.edge = from.edge; ex.vr = from.vr || 0; } vis.layer(ex).pulse = 1; return ex; }
  const l = newLayer(type, from && from.size ? from.size : START_SIZE[type] || .5, from ? from.edge : .3, seed); if (from) { l.pitch = from.pitch || 0; l.vr = from.vr || 0; } sec.layers.push(l); return l;
}
function removeLayer(l) {
  change(() => { for (const s of T.sections) { const i = s.layers.indexOf(l); if (i >= 0) s.layers.splice(i, 1); } T.sections = T.sections.filter(s => s.layers.length); });
}
function preview(l) {
  if (play || !ac) return;
  const b = newPlayBus(), D = vD(DIR(), l), t = ac.currentTime + .02, v = (.35 + .65 * l.size) * TYPES[l.type].gain, c = clamp(l.edge + (rawOf() - .5) * .7, 0, 1), p = l.pitch || 0, r0 = D.root;
  ({ stem: () => INST.word(b, t, r0 + ({ zing: 24, grom: 12, roep: 24, fluister: 31 }[D.voice] ?? 24) + p, v, D.voice), kick: () => INST.kick(b, t, v, c, p, D), klap: () => INST[D.snare](b, t, v, c), tik: () => { const sd = stepDur(); for (let i = 0; i < 4; i++) INST.hat(b, t + i * sd, v * (i % 2 ? .6 : 1), c, i === 3, D); },   // een kort loopje: zo hoor je hoe hij klinkt
     bas: () => INST.bass(b, t, r0 + p, v, c, D, stepDur() * 2, false, 0), perc: () => INST.perc(b, t, v, c, p, D.perc),
     akkoord: () => INST.chord(b, t, chordOf(D).map(x => r0 + 36 + x + p), .5, v * .5, c, 'stab'), textuur: () => INST.bed(b, t, 1, v, c, D, false), spanning: () => INST.impact(b, t, v), melodie: () => INST.lead(b, t, r0 + 48 + p, .3, v, c, D, 0), diepte: () => INST.depth(b, t, r0 + p - (r0 > 33 ? 12 : 0), 1.2, v, c) })[l.type]();
  pulse(l, t, .8); setTimeout(() => b.kill(), 1800);
}

// ---------- verborgen uitleg: 5× klikken rechtsonder, dan vasthouden ----------
const corner = { n: 0, last: 0, timer: 0 };
function cornerDown() {
  const now = performance.now(); if (now - corner.last > 900) corner.n = 0;
  corner.n++; corner.last = now; clearTimeout(corner.timer);
  if (corner.n >= 5) corner.timer = setTimeout(openHelp, 650);
}
function cornerUp() { clearTimeout(corner.timer); }
function openHelp() { corner.n = 0; stopPlay(); if (listen.on) stopListen(); helpEl.hidden = false; }
function closeHelp() { helpEl.hidden = true; }

// ---------- zelf een ritme tikken (het eitje) ----------
const listen = { on: false, taps: [], timer: 0, last: 0 };
function startListen() { drag = null; stopPlay(); listen.on = true; listen.taps = []; listen.last = performance.now(); clearTimeout(listen.timer); listen.timer = setTimeout(stopListen, 6000); blip((b, t) => INST.perc(b, t, .6, .3, 7, 'h')); }
function stopListen() { listen.on = false; clearTimeout(listen.timer); }
function tapIn() {
  const t = performance.now(); listen.taps.push(t); listen.last = t;
  blip((b, at) => INST.rim(b, at, .7));
  clearTimeout(listen.timer); listen.timer = setTimeout(finishListen, 2000);
}
function finishListen() {
  const ts = listen.taps.slice(); stopListen();
  if (ts.length < 4) return;
  const span = ts[ts.length - 1] - ts[0]; if (span <= 0) return;
  const iv = []; for (let i = 1; i < ts.length; i++) iv.push(ts[i] - ts[i - 1]);
  const med = median(iv);
  const doc = { name: 'Getikt', note: '', tags: [], bpm: med > 0 ? Math.round(60000 / med) : 120, pattern: ts.map(x => Math.round((x - ts[0]) / span * 1e4) / 1e4),
                tapCount: ts.length, spanMs: Math.round(span), createdAt: Date.now(), source: { kind: 'tap' } };
  if (db) db.collection('beats').add(doc).catch(() => {});
  else { const list = localSeeds(); list.push({ id: nid('t'), data: doc }); try { localStorage.setItem('bp-zaden', JSON.stringify(list.slice(-60))); } catch (e) {} feed(null); }
  blip((b, t) => INST.chord(b, t, [0, 3, 7, 10].map(x => DIR().root + 36 + x), .6, .25, .2, 'stab'));
}

// ---------- muis / touch ----------
const pointers = new Map();
// telefoon: een aangetikte vorm blijft even geselecteerd; andere vormen reageren dan niet
const SEL_MS = 3000;
let sel = null, selClear = null;
function selOn() {
  if (!sel) return false;
  if (performance.now() > sel.until || !T.sections.some(s => s.layers.includes(sel.layer))) { sel = null; return false; }
  return true;
}
function selFlash() { if (sel) { sel.flash = performance.now(); vis.layer(sel.layer).pulse = .6; } }
function onDown(e) {
  audio();
  if (e.pointerType === 'touch' && pointers.size === 0) selClear = null;
  const [sx, sy] = sxy(e); pointers.set(e.pointerId, [sx, sy]);
  if (pointers.size === 2 && !listen.on) {
    const [a, b] = [...pointers.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    selClear = null;
    if (selOn() && !locked(T.sections.find(s => s.layers.includes(sel.layer))) && !(drag && drag.layer && drag.layer !== sel.layer)) {
      if (drag && drag.layer && drag.mode === 'stretch') { drag.layer.size = drag.size0; drag.layer.edge = drag.edge0; }
      const l = sel.layer; vis.layer(l).stx = vis.layer(l).sty = 0; pushUndoOnce(); sel.until = performance.now() + SEL_MS;
      drag = { kind: 'pinchL', id: -1, layer: l, d0, size0: l.size, moved: true };
      return;
    }
    if (drag && drag.layer && drag.mode === 'stretch' && !locked(drag.sec)) {   // knijpen op een element: alleen dat element groter / kleiner
      const l = drag.layer, lv = vis.layer(l); l.edge = drag.edge0; lv.stx = lv.sty = 0;
      if (!drag.moved) pushUndoOnce();
      drag = { kind: 'pinchL', id: -1, layer: l, d0, size0: l.size, moved: true };
      return;
    }
    if (drag && drag.layer) { const l = drag.layer; if (drag.mode === 'stretch') { l.size = drag.size0; l.edge = drag.edge0; } }
    drag = { kind: 'pinch', id: -1, d0: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, uz0: cam.uz, moved: true };
    return;
  }
  if (sx > W - 90 && sy > H - 90) { cornerDown(); return; }
  if (listen.on) { e.preventDefault(); tapIn(); return; }
  if (e.button === 1) {   // middelste knop: op een bel = hele bel weg (terug te halen met ongedaan maken), elders = stop
    e.preventDefault();
    const h = pick(sx, sy), sec = h && (h.sec || (h.layer && T.sections.find(x => x.layers.includes(h.layer))));
    if (sec && !locked(sec)) { change(() => { T.sections = T.sections.filter(x => x !== sec); }); blip((b, t) => INST.impact(b, t, .5)); }
    else if (!sec) stopPlay();
    return;
  }
  const u = pickUI(sx, sy);
  if (rec.state === 'ask') { if (u && u.ask && e.button === 0) { if (u.ask === 'save') saveVideo(); else { rec.state = 'idle'; rec.blob = null; } } return; }
  if (u && u.rec) { if (e.button === 0) recClick(); return; }
  if (u) {
    e.preventDefault();
    if (u.ver) {
      if (e.button === 2) { removeVersion(u.ver); return; }
      if (e.button !== 0) return;
      const d = { kind: 'ver', v: u.ver, id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false };
      d.hold = setTimeout(() => { if (drag === d && !d.moved) { removeVersion(d.v); d.done = true; blip((b, t) => INST.rim(b, t, .5)); } }, 700);
      drag = d; return;
    }
    if (e.button !== 0) return;
    if (u.vial) {     // tik = bewaren · vasthouden = je bewaarde versies laten zien
      const d = { kind: 'vial', id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false };
      d.hold = setTimeout(() => { if (drag === d) { d.done = true; verShowUntil = performance.now() + 9000; blip((b, t) => INST.rim(b, t, .4)); } }, 450);
      drag = d; return;
    }
    if (u.empty) { emptyTrack(); return; }
    if (u.fat) { loadFat(1); return; }   // eerste tik: het korte voorbeeld
    if (u.fatEgg !== undefined) { loadFat(u.fatEgg); return; }
    if (u.pp) { togglePause(); return; }
    if (u.clean) { audio(); toggleClean(); return; }
    if (u.dir) { setDir(u.dir.k, u.dir.x, u.dir.y); return; }
    if (u.raw) { audio(); pushUndoOnce(); drag = { kind: 'raw', id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: true }; setRawFromY(sy); return; }
    if (u.rs) { restartPlay(); return; }
    if (u.loop) { audio(); toggleLoop(u.loop); return; }
    if (u.strip) { drag = { kind: 'strip', id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: true }; cam.pan = stripUnmap(sx, stripGeom()); cam.py = 0; return; }
    const it = u.gal; if (!it) return;
    if (e.pointerType === 'touch' && selOn()) { selFlash(); return; }
    if (it.kind === 'egg') { drag = { kind: 'egg', src: it, id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, hold: setTimeout(startListen, 550) }; return; }
    const tl = it.kind === 'type' ? varLayer(it.type, it.var || 0, it.tkey || it.type) : null;
    const fake = tl ? { ...newLayer(it.type, START_SIZE[it.type] || .5, tl.edge, tl.seed), pitch: tl.pitch, vr: tl.vr } : newLayer('perc', .5, .3, seeds.get(it.id));
    drag = { kind: 'new', fake, src: it, id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, overCanvas: false, wx: 0, wy: 0 };
    return;
  }
  const hit = pick(sx, sy);
  if (e.pointerType === 'touch' && selOn()) {
    if (hit.layer === sel.layer) sel.until = performance.now() + SEL_MS;
    else if (hit.layer || hit.sec || hit.tail || hit.head) { e.preventDefault(); selFlash(); return; }   // iets anders aangeraakt: niets doen
    else selClear = { id: e.pointerId, x: sx, y: sy };                                                 // lege ruimte: bij een tik loslaten
  }
  if (e.button === 2) { if (hit.sec) duplicateSection(hit.sec); return; }
  if (e.button !== 0) return;
  e.preventDefault();
  if (hit.head) { togglePause(); return; }
  const base = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, wx: hit.p.x, wy: hit.p.y, p0: hit.p, camX: curCam.x, camY: curCam.y, touch: e.pointerType === 'touch' };
  if (hit.tail) {        // tik: andere richting · vasthouden: ander tempo
    const d = { ...base, kind: 'tail' };
    d.hold = setTimeout(() => { if (drag !== d || d.moved) return; d.done = true; const o = DIR().bpms; swapKeepPlaying(() => change(() => { T.bpm = o[(o.indexOf(T.bpm) + 1) % o.length]; })); blip((b, t) => INST.rim(b, t, .7)); }, 550);
    drag = d; return;
  }
  if (hit.layer && e.pointerType === 'touch') sel = { layer: hit.layer, until: performance.now() + SEL_MS, t0: performance.now() };
  if (hit.layer && !locked(hit.sec)) drag = { ...base, kind: 'layer', mode: 'stretch', layer: hit.layer, sec: hit.sec, size0: hit.layer.size, edge0: hit.layer.edge };
  else if (hit.sec && locked(hit.sec)) drag = { ...base, kind: 'locked', sec: hit.sec };
  else if (hit.sec) {
    const v = vis.sec(hit.sec), side = Math.sign(hit.p.x - v.x) || 1;
    drag = { ...base, kind: Math.abs(hit.p.x - v.x) > v.rx * .6 ? 'cellstretch' : 'section', sec: hit.sec, side, rx0: v.rx, bars0: hit.sec.bars, grab: hit.p.x - v.x };
  }
  if (drag && drag.kind === 'layer' && drag.id === e.pointerId) {   // een vorm vasthouden: hij blaast op zolang je vasthoudt
    const d = drag;
    d.hold = setTimeout(() => { if (drag !== d || d.moved) return; d.done = true; d.kind = 'grow'; pushUndoOnce(); }, 380);
    return;
  }
  if (drag && drag.sec && drag.id === e.pointerId) {   // de cel zelf vasthouden: op slot / los
    const d = drag;
    d.hold = setTimeout(() => { if (drag !== d || d.moved) return; d.done = true; d.kind = 'held'; toggleLock(d.sec); }, 650);
    return;
  }
  if (play && !hit.layer && !hit.sec) {   // tijdens het spelen is de lege ruimte een instrument: tik = kick, veeg = snare/bas, vasthouden = break, schudden = terugspoelen
    const d = { ...base, kind: 'live', t0: performance.now(), x0: sx, y0: sy, lx: sx, ldx: 0, flips: [] };
    d.hold = setTimeout(() => { if (drag === d && !d.moved && !d.shook) { d.brk = true; liveBreak(true, sx, sy); } }, 420);
    drag = d; return;
  }
  drag = { ...base, kind: 'pan' };
}
// ---------- live meespelen ----------
const liveFx = [];
function liveGrid(ahead = 1) {   // eerstvolgende zestiende op het lopende raster
  const sd = stepDur(), k = Math.max(0, Math.ceil((ac.currentTime + .012 - play.t0) / sd)) + (ahead - 1);
  return { t: play.t0 + k * sd, step: play.startStep + k, sd };
}
function liveHit(kind, x, y) {
  if (!play) return;
  const D = DIR(), B = play.bus, g = liveGrid(), root = D.root + D.prog[((g.step / 16) | 0) % D.prog.length], c = clamp(.45 + (rawOf() - .5) * .7, 0, 1);
  if (kind === 'kick') INST.kick(B, g.t, .95, c, 0, D);
  else if (kind === 'klap') INST[D.snare](B, g.t, .9, c);
  else INST.bass(B, g.t, root, .85, c, D, g.sd * 2, true, 0);
  liveFx.push({ x, y, t: performance.now() / 1000, c: LK().col[kind === 'bas' ? 'bas' : kind], big: kind === 'kick' });
}
function liveBreak(on, x, y) {
  if (!play) return;
  const p = play.bus.drum.gain, t = ac.currentTime;
  p.cancelScheduledValues(t); p.setTargetAtTime(on ? 0 : 1, t, on ? .02 : .01);
  if (on) liveFx.push({ x, y, t: performance.now() / 1000, c: W3, hold: true });
}
function liveRewind(x, y) {
  if (!play) return;
  const p = play, sd = stepDur(); let tgt = Math.ceil(curStep() / 4) * 4, tAt = p.t0 + (tgt - p.startStep) * sd;
  while (tAt < ac.currentTime + .09) { tgt += 4; tAt += 4 * sd; }
  const B = p.bus, t = ac.currentTime, o = ac.createOscillator(), og = ac.createGain();   // bandje dat terugspoelt
  o.type = 'sawtooth'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(70, tAt);
  og.gain.setValueAtTime(.12, t); og.gain.exponentialRampToValueAtTime(.001, tAt); o.connect(og); og.connect(B.music); o.start(t); o.stop(tAt + .02);
  noiseHit(B.music, t, .25, 'bandpass', 2500, tAt - t + .02, 2);
  startPlay(0, p.onEnd, Math.max(0, tgt - 16), tAt, true);
  liveFx.push({ x, y, t: performance.now() / 1000, c: mixc(LK().glow, W3, .4), rew: true });
}
function onMove(e) {
  if (!isOpen) return;
  const [sx, sy] = sxy(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [sx, sy]);
  if (drag && drag.kind === 'live' && drag.id === e.pointerId) {   // schudden = terugspoelen
    const dx = sx - drag.lx;
    if (Math.abs(dx) > 6) {
      const sg = Math.sign(dx), n = performance.now();
      if (drag.ldx && sg !== drag.ldx) { drag.flips = drag.flips.filter(q => n - q < 650); drag.flips.push(n); if (drag.flips.length >= 3) { drag.flips = []; drag.shook = true; liveRewind(sx, sy); } }
      drag.ldx = sg; drag.lx = sx;
    }
    if (!drag.moved && Math.hypot(sx - drag.x0, sy - drag.y0) > 10) { drag.moved = true; if (!drag.brk) clearTimeout(drag.hold); }
    return;
  }
  if (drag && drag.kind === 'pinchL') {
    if (pointers.size >= 2) {
      const [a, b] = [...pointers.values()], k = Math.hypot(a[0] - b[0], a[1] - b[1]) / drag.d0, l = drag.layer;
      const ns = clamp(Math.round((drag.size0 + Math.log2(k) * .7) * 100) / 100, .1, 1);
      if (ns !== l.size) { l.size = ns; vis.layer(l).pulse = .4; const now = performance.now(); if (now - (drag.lastPrev || 0) > 170) { drag.lastPrev = now; preview(l); } }
    }
    return;
  }
  if (drag && drag.kind === 'pinch') {
    if (pointers.size >= 2) { const [a, b] = [...pointers.values()]; cam.uz = clamp(drag.uz0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / drag.d0, .35, 3); if (play || pausedAt !== null) cam.pan = null; }   // knijpen: inzoomen op de lijn
    return;
  }
  ptr.x = sx; ptr.y = sy; ptr.on = e.pointerType !== 'touch' || !!drag;
  if (!drag) {
    hoverUI = pickUI(sx, sy); const h = hoverUI ? null : pick(sx, sy);
    hover = h && h.layer ? h : null;
    cv.style.cursor = hoverUI || (h && (h.layer || h.sec || h.head || h.tail)) ? 'grab' : 'default';
    return;
  }
  if (drag.id !== e.pointerId) return;
  if (drag.kind === 'raw') { setRawFromY(sy); return; }
  if (drag.kind === 'strip') { cam.pan = stripUnmap(sx, stripGeom()); cam.py = 0; return; }
  if (drag.kind === 'held' || drag.kind === 'grow') return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > (drag.touch ? 11 : 5)) {
    drag.moved = true; clearTimeout(drag.hold);
    if (drag.kind === 'layer' || drag.kind === 'section' || drag.kind === 'cellstretch') pushUndoOnce();
  }
  if (drag.kind === 'locked') { if (drag.moved && !drag.shook) { drag.shook = true; nope(drag.sec); } return; }
  if (drag.kind === 'tail' || drag.kind === 'ver' || drag.kind === 'vial') return;
  if (!drag.moved || drag.kind === 'egg') return;
  cv.style.cursor = 'grabbing';
  const p = toWorld(sx, sy); drag.wx = p.x; drag.wy = p.y;
  drag.overTray = inSpace(sy); drag.overCanvas = !drag.overTray;
  if (drag.kind === 'pan') { cam.pan = drag.camX - (e.clientX - drag.sx) / curCam.zoom; cam.py = drag.camY - (e.clientY - drag.sy) / curCam.zoom; return; }
  if (drag.kind === 'layer') {
    const l = drag.layer, lv = vis.layer(l);
    if (drag.mode !== 'stretch') return;
    const dx = p.x - drag.p0.x, dy = p.y - drag.p0.y, d = Math.hypot(dx, dy);
    const r0 = (8 + 44 * Math.pow(drag.size0, 1.35)) * TYPES[l.type].k;
    if (d > (r0 * 1.8 + 60 / curCam.zoom) * (drag.touch ? 1.5 : 1)) {          // losgescheurd: nu verplaatsen
      l.size = drag.size0; l.edge = drag.edge0; drag.mode = 'move';
      lv.stx = lv.sty = 0; lv.svx = lv.svy = 0;
      rings.push({ x: lv.x, y: lv.y, r: radius(l) * 1.3, t: performance.now() / 1000, c: colOf(l) });
      blip((b, t) => { INST.rim(b, t, .8); noiseHit(b.drum, t, .25, 'highpass', 3000, .06, .7); });
      return;
    }
    lv.stx = dx; lv.sty = dy; lv.svx = lv.svy = 0;
    const ns = clamp(Math.round((drag.size0 - dy / 150) * 100) / 100, .1, 1), ne = clamp(Math.round((drag.edge0 + dx / 180) * 20) / 20, 0, 1);
    if (ns !== l.size || ne !== l.edge) {
      l.size = ns; l.edge = ne;
      const now = performance.now(); if (now - (drag.lastPrev || 0) > 170) { drag.lastPrev = now; preview(l); }
    }
    return;
  }
  if (drag.kind === 'section') {
    // ver van de sliert af slepen (omhoog of omlaag) = cel weggooien — werkt ook op de telefoon (daar is geen middelste knop)
    const off = !locked(drag.sec) && Math.abs(sy - H * curCam.cy) > Math.max(130, H * .3), v0 = vis.sec(drag.sec);
    if (off !== !!drag.off) { drag.off = off; blip((b, t) => INST.rim(b, t, off ? .6 : .3)); }
    v0.ovr = off ? v0.trx * .5 : 0; if (off) v0.shk = Math.max(v0.shk || 0, .25);
    if (off) return;
    const from = T.sections.indexOf(drag.sec), to = T.sections.filter(s => s !== drag.sec && vis.sec(s).x < p.x).length;
    if (to !== from) { T.sections.splice(from, 1); T.sections.splice(to, 0, drag.sec); drag.sec.ov = 0; }
    const i = T.sections.indexOf(drag.sec);
    if (i > 0) {   // over de vorige cel heen schuiven = overlap: kortere, punchier overgang
      const pv = vis.sec(T.sections[i - 1]), v = vis.sec(drag.sec), left = p.x - (drag.grab || 0) - v.rx;
      const over = (pv.x + pv.rx) - left - 8, mx = Math.floor(Math.min(drag.sec.bars, T.sections[i - 1].bars) / 2);
      const ov = clamp(Math.round(over / BAR_W), 0, mx);
      if (ov !== (drag.sec.ov || 0)) { drag.sec.ov = ov; blip((b, t) => INST.rim(b, t, .3 + ov * .08)); }
    }
    return;
  }
  if (drag.kind === 'cellstretch') {
    const v = vis.sec(drag.sec), out = (p.x - drag.p0.x) * drag.side;
    v.ovr = Math.max(34, drag.rx0 + out * .5);
    const want = drag.bars0 * v.ovr / drag.rx0;
    let best = 2; for (const b of [2, 4, 8, 16]) if (Math.abs(Math.log2(b / want)) < Math.abs(Math.log2(best / want))) best = b;
    if (best !== drag.sec.bars) { drag.sec.bars = best; for (const l of drag.sec.layers) vis.layer(l).pulse = .5; blip((b, t) => INST.rim(b, t, .4)); }
  }
}
function pushUndoOnce() { undoStack.push(JSON.stringify(T)); if (undoStack.length > 60) undoStack.shift(); redoStack.length = 0; ui.touched = true; }
function onUp(e) {
  pointers.delete(e.pointerId); cornerUp();
  if (selClear && selClear.id === e.pointerId) { const [ux, uy] = sxy(e); if (Math.hypot(ux - selClear.x, uy - selClear.y) < 12) sel = null; selClear = null; }
  if (!drag) return;
  if (drag.kind === 'pinch') { if (pointers.size < 2) drag = null; return; }
  if (drag.kind === 'pinchL') { if (pointers.size < 2) { const v = vis.layer(drag.layer); rings.push({ x: v.x, y: v.y, r: radius(drag.layer), t: performance.now() / 1000, c: colOf(drag.layer) }); drag = null; afterChange(); } return; }
  if (drag.id !== e.pointerId) return;
  clearTimeout(drag.hold);
  const d = drag; drag = null; cv.style.cursor = 'default';
  if (e.pointerType === 'touch') ptr.on = false;
  if (sel && d.layer === sel.layer) sel.until = performance.now() + SEL_MS;
  if (d.kind === 'live') {
    const [ux, uy] = sxy(e), dist = Math.hypot(ux - d.x0, uy - d.y0), dur = performance.now() - d.t0;
    if (d.brk) liveBreak(false);
    else if (!d.shook) {
      if (dist < 12 && dur < 380) liveHit('kick', ux, uy);
      else if (dist > 45 && dur < 600) liveHit(Math.abs(uy - d.y0) > Math.abs(ux - d.x0) ? 'klap' : 'bas', ux, uy);
    }
    return;
  }
  if (d.kind === 'raw') { afterChange(); return; }
  if (d.kind === 'grow') { l2ring(d.layer); afterChange(); return; }
  if (d.kind === 'strip') { seekTo(stripUnmap(sxy(e)[0], stripGeom())); return; }
  if (d.kind === 'egg' || d.done) return;
  if (d.kind === 'tail') { if (!d.moved) cycleDir(); return; }
  if (d.kind === 'ver') { if (!d.moved) loadVersion(d.v); return; }
  if (d.kind === 'vial') { if (!d.done) { saveVersion(); verShowUntil = performance.now() + 3500; } return; }
  if (d.kind === 'locked' && d.moved) return;
  if (!d.moved) {
    if (d.kind === 'new') {
      if (d.src && d.src.kind === 'type') { d.src.var = ((d.src.var || 0) + 1) % 8; const tl = varLayer(d.src.type, d.src.var, d.src.tkey || d.src.type); vis.layer(tl).pulse = 1; preview(tl); }
      else preview(d.fake);
      return;
    }
    if (d.layer) preview(d.layer);   // tikken doet alleen iets met de vorm zelf: even horen; afspelen gaat via de knoppen
    const ts = d.sec || (d.layer && T.sections.find(x => x.layers.includes(d.layer)));
    if (ts) loopUI = { sec: ts, until: performance.now() + 5000 };
    return;
  }
  if (d.kind === 'new') {
    if (!d.overCanvas) return;
    const [sx, sy] = sxy(e), hit = pick(sx, sy);
    let added = null;
    change(() => {
      if (hit.sec && locked(hit.sec)) { nope(hit.sec); return; }
      if (hit.sec) { added = addLayerTo(hit.sec, d.fake.type, d.fake.seed, d.fake); const lv = vis.layer(added); if (isNaN(lv.x)) { lv.x = d.wx; lv.y = d.wy; } }
      else { const s = newSection(8, []); added = addLayerTo(s, d.fake.type, d.fake.seed, d.fake); const lv = vis.layer(added); lv.x = d.wx; lv.y = d.wy; T.sections.splice(insertIndex(d.wx), 0, s); vis.sec(s).x = d.wx; }
    });
    if (added) preview(added);
    return;
  }
  if (d.kind === 'layer') {
    if (d.mode === 'stretch') { afterChange(); return; }      // veert terug, de nieuwe maat blijft
    const [sx, sy] = sxy(e), hit = pick(sx, sy, d.layer), from = T.sections.find(s => s.layers.includes(d.layer));
    if (!from) return;
    if (d.overTray) {                                            // terug de ruimte in: weg
      from.layers.splice(from.layers.indexOf(d.layer), 1);
      T.sections = T.sections.filter(s => s.layers.length); afterChange(); return;
    }
    if (hit.sec && hit.sec !== from && locked(hit.sec)) { nope(hit.sec); afterChange(); return; }
    const place = sec => { const v = vis.sec(sec); d.layer.ox = clamp((d.wx - v.x) / (v.rx || 1), -.92, .92); d.layer.oy = clamp(d.wy / (v.ry || 1), -.92, .92); };   // vrij neerzetten
    if (hit.sec === from && d.mode === 'move') { place(from); afterChange(); return; }
    if (hit.sec && hit.sec !== from) {
      from.layers.splice(from.layers.indexOf(d.layer), 1);
      const ex = hit.sec.layers.find(l => l.type === d.layer.type);
      if (ex) { ex.size = clamp(Math.max(ex.size, d.layer.size) + .1, .1, 1); ex.edge = Math.max(ex.edge, d.layer.edge); if (d.layer.seed) ex.seed = d.layer.seed; vis.layer(ex).pulse = 1; }
      else { place(hit.sec); hit.sec.layers.push(d.layer); }
    } else if (!hit.sec) {                                        // los in de leegte: eigen cel
      from.layers.splice(from.layers.indexOf(d.layer), 1);
      const s = newSection(8, [d.layer]); T.sections.splice(insertIndex(d.wx), 0, s); vis.sec(s).x = d.wx;
    }
    T.sections = T.sections.filter(s => s.layers.length); afterChange(); return;
  }
  if (d.kind === 'cellstretch') { vis.sec(d.sec).ovr = 0; afterChange(); return; }
  if (d.kind === 'section') {
    vis.sec(d.sec).ovr = 0;
    if (d.off && !locked(d.sec)) { T.sections = T.sections.filter(x => x !== d.sec); blip((b, t) => INST.impact(b, t, .5)); }
    afterChange();
  }
}
function duplicateSection(sec) {
  change(() => { const i = T.sections.indexOf(sec); const c = JSON.parse(JSON.stringify(sec)); c.id = nid('s'); c.lock = false; c.layers.forEach(l => { const o = l.id; l.id = nid('l'); const ov = vis.layer({ id: o }), nv = vis.layer(l); nv.x = ov.x; nv.y = ov.y; }); T.sections.splice(i + 1, 0, c); vis.sec(c).x = vis.sec(sec).x; });
}
const wheelAcc = new WeakMap();
function onWheel(e) {
  e.preventDefault();
  if (rec.state === 'rec' || listen.on) return;
  const [sx, sy] = sxy(e);
  if (pickUI(sx, sy)) return;
  const hit = pick(sx, sy);
  if (e.ctrlKey || (!hit.layer && !hit.sec && !hit.tail && !hit.head)) {
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { cam.pan = curCam.x + e.deltaX / curCam.zoom; cam.py = curCam.y; return; }
    cam.uz = clamp(cam.uz * Math.exp(-e.deltaY * .0015), .35, 3);   // zoomen: naar de afspeellijn (of vanuit het midden als er geen lijn is)
    if (play || pausedAt !== null) cam.pan = null; else if (cam.pan === null) cam.sx = curCam.x;
    return;
  }
  const key = hit.layer || hit.sec || (hit.tail ? cam : rec);
  let a = (wheelAcc.get(key) || 0) + (e.deltaY || e.deltaX); const steps = Math.trunc(a / 90); a -= steps * 90; wheelAcc.set(key, a);
  if (!steps) return;
  const s = -steps;   // omhoog = meer
  if (hit.tail) {
    const o = DIR().bpms, i = o.indexOf(T.bpm), ni = clamp(i + s, 0, o.length - 1);
    if (ni !== i) { change(() => { T.bpm = o[ni]; }); restartIfPlaying(); }
  } else if ((hit.layer || hit.sec) && locked(hit.sec)) { nope(hit.sec);
  } else if (hit.layer) {
    const l = hit.layer;
    change(() => {
      if (e.altKey) l.pitch = clamp((l.pitch || 0) + s, -12, 12);
      else if (e.shiftKey) l.edge = clamp(Math.round((l.edge + s * .1) * 10) / 10, 0, 1);
      else l.size = clamp(Math.round((l.size + s * .08) * 100) / 100, .1, 1);
    });
    vis.layer(l).pulse = .6; preview(l);
  } else if (hit.sec) {
    const opts = [2, 4, 8, 16], i = opts.indexOf(hit.sec.bars), ni = clamp(i + s, 0, opts.length - 1);
    if (ni !== i) change(() => { hit.sec.bars = opts[ni]; });
  }
}
function onKey(e) {
  if (!isOpen) return;
  if (!helpEl.hidden) { if (e.key === 'Escape' || e.key === ' ') { e.preventDefault(); closeHelp(); } return; }
  if ((e.key === '?' || e.key.toLowerCase() === 'h') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openHelp(); return; }
  if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (listen.on) tapIn(); else togglePause(); return; }
  if (rec.state === 'rec') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  else if (e.key === 'Escape') { if (listen.on) stopListen(); else if (drag) drag = null; }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && hover && hover.layer) { e.preventDefault(); if (locked(hover.sec)) nope(hover.sec); else { removeLayer(hover.layer); hover = null; } }
  else if (e.key.toLowerCase() === 'l' && !e.ctrlKey && !e.metaKey) { const h = pick(ptr.x, ptr.y); if (h.sec) toggleLock(h.sec); }
}

/* ---------- lus ---------- */
function frame() {
  if (!isOpen) { raf = 0; return; }
  const pt = performance.now() / 1000, rawDt = pt - (lastPt || pt), dt = Math.min(.05, rawDt); lastPt = pt;
  if (rawDt < .25) quality(rawDt);   // langer = tabblad lag op de achtergrond, telt niet
  if (qPend && !play) { qPend = false; resize(); }
  tick();   // ook vanuit het beeld plannen: de klok van setInterval hapert op telefoons
  const now = ac ? ac.currentTime : pt;
  for (const s of T.sections) for (const l of s.layers) { const lv = vis.layer(l); lv.tt += dt * (play ? .2 + lv.pulse * 2.6 : .45); }   // tijdens spelen: stil tussen de tellen, beweegt op de klank
  cleanF += ((clean ? 1 : 0) - cleanF) * Math.min(1, dt * 4); if (!T.sections.length) clean = false;
  layout(); physics(dt, pt); consumePulses(now, pt);
  frameDt = dt; curCam = camFor(W, H, now, false); updateGalaxy(dt, pt);
  if (drag && drag.kind === 'grow') {         // opblazen
    const l = drag.layer, lv = vis.layer(l);
    if (l.size < 1) { l.size = Math.min(1, l.size + dt * .4); lv.pulse = Math.max(lv.pulse, .35); const n = performance.now(); if (n - (drag.lastPrev || 0) > 240) { drag.lastPrev = n; preview(l); } }
    else lv.pulse = .5 + .3 * Math.sin(pt * 20);
  }
  draw(g2, W, H, curCam, now, pt, lowFx, dpr, true);
  raf = requestAnimationFrame(frame);
}

/* ---------- video-export (beeld + geluid, realtime opgenomen) ---------- */
// Waar het kan: WebCodecs (H.264 + AAC) in een gewone mp4 met de juiste lengte erin — opent in Foto's/Google Foto's en gaat door WhatsApp.
// Anders: MediaRecorder in één stuk (geen tijdplakjes: die gaven een bestand dat '3 seconden' leek te duren).
let exportG = null, downloads = null;
const expCam = { x: null, t: 0 };
function pickMime() {
  if (!window.MediaRecorder) return null;
  for (const m of ['video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'])
    if (MediaRecorder.isTypeSupported(m)) return m;
  return null;
}
function recClick() {
  if (rec.state === 'idle') exportVideo();
  else if (rec.state === 'rec') { if (rec.finish) rec.finish(); }
}
const VW = 720, VH = 1280, FPS = 30;
async function codecsOK(sr) {
  if (!window.VideoEncoder || !window.AudioEncoder || !window.VideoFrame || !window.AudioData) return null;
  let v = null;
  for (const codec of ['avc1.42e028', 'avc1.42001f', 'avc1.4d0028', 'avc1.640028']) {
    const c = { codec, width: VW, height: VH, bitrate: 5e6, framerate: FPS, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) { v = c; break; } } catch (x) {}
  }
  if (!v) return null;
  const a = { codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: 2, bitrate: 160000 };
  try { if (!(await AudioEncoder.isConfigSupported(a)).supported) return null; } catch (x) { return null; }
  return { v, a };
}
function startExportCommon() {
  const secs = totalSteps() * stepDur();
  const ec = document.createElement('canvas'); ec.width = VW; ec.height = VH;   // staand, telefoonformaat
  ec.style.cssText = 'position:fixed;left:-9999px;top:0;width:72px;height:128px;pointer-events:none;opacity:0'; document.body.appendChild(ec);
  exportG = ec.getContext('2d'); expCam.x = null; expCam.t = ac.currentTime;
  rec.state = 'rec'; rec.t0 = performance.now(); rec.secs = secs + 1.8;
  return ec;
}
function nameFor(ext) { const d = new Date(), z = n => String(n).padStart(2, '0');   // elke opname een eigen naam: datum + tijd tot op de seconde
  return `nummer-${T.dir}-${T.bpm}bpm-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${ext}`; }
async function exportVideo() {
  if (!T.sections.length) { rec.bad = performance.now() / 1000; return; }
  audio(); if (listen.on) stopListen();
  try { if (ac.state !== 'running') await ac.resume(); } catch (x) {}
  rec.state = 'prep';
  const cfg = await codecsOK(ac.sampleRate);
  rec.state = 'idle';
  if (cfg) exportWebCodecs(cfg); else exportRecorder();
}
function exportWebCodecs(cfg) {
  const ec = startExportCommon(), sr = ac.sampleRate, t0 = ac.currentTime;
  const V = { chunks: [], desc: null }, A = { chunks: [], desc: null };
  let failed = false, cancelled = false, painter = 0, frameNo = 0, lastTs = -1;
  const fail = () => { failed = true; };
  const venc = new VideoEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); V.chunks.push({ data: b, ts: c.timestamp, key: c.type === 'key' }); if (m && m.decoderConfig && m.decoderConfig.description && !V.desc) V.desc = new Uint8Array(m.decoderConfig.description.buffer || m.decoderConfig.description, m.decoderConfig.description.byteOffset || 0, m.decoderConfig.description.byteLength); }, error: fail });
  const aenc = new AudioEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); A.chunks.push({ data: b, dur: c.duration }); if (m && m.decoderConfig && m.decoderConfig.description && !A.desc) A.desc = new Uint8Array(m.decoderConfig.description.buffer || m.decoderConfig.description, m.decoderConfig.description.byteOffset || 0, m.decoderConfig.description.byteLength); }, error: fail });
  venc.configure(cfg.v); aenc.configure(cfg.a);
  // geluid: de master afluisteren, blok voor blok naar de AAC-encoder
  const N = 4096, sp = ac.createScriptProcessor(N, 2, 2), mute = ac.createGain(); mute.gain.value = 0;
  let aPos = -1;
  const pushAudio = (L, R, n) => { const d = new Float32Array(n * 2); d.set(L.subarray(0, n), 0); d.set(R.subarray(0, n), n);
    const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(aPos / sr * 1e6), data: d }); aPos += n; try { aenc.encode(ad); } catch (x) { fail(); } ad.close(); };
  sp.onaudioprocess = e => {
    if (!exportG) return;
    const ib = e.inputBuffer, L = ib.getChannelData(0), R = ib.numberOfChannels > 1 ? ib.getChannelData(1) : L;
    if (aPos < 0) { aPos = 0; let gap = Math.round(((e.playbackTime || ac.currentTime) - N / sr - t0) * sr); const z = new Float32Array(N);   // stilte tot het eerste blok: beeld en geluid lopen gelijk
      while (gap > 0) { const n = Math.min(N, gap); pushAudio(z, z, n); gap -= n; } }
    pushAudio(L, R, ib.length);
  };
  out.connect(sp); sp.connect(mute); mute.connect(ac.destination);
  const paint = () => {
    if (!exportG || failed) return; const n = ac.currentTime, q = performance.now() / 1000;
    try { draw(exportG, VW, VH, camFor(VW, VH, n, true), n, q, false, 1, false); } catch (x) {}
    const ts = Math.max(0, Math.round((n - t0) * 1e6)); if (ts <= lastTs) return; lastTs = ts;
    if (venc.encodeQueueSize > 6) return;   // telefoon even te druk: dit beeldje overslaan, de tijd klopt toch
    try { const f = new VideoFrame(ec, { timestamp: ts }); venc.encode(f, { keyFrame: frameNo++ % (FPS * 2) === 0 }); f.close(); } catch (x) { fail(); }
  };
  function cleanup() { clearInterval(painter); sp.onaudioprocess = null; try { out.disconnect(sp); } catch (x) {} try { sp.disconnect(); mute.disconnect(); } catch (x) {} ec.remove(); exportG = null; }
  rec.cancel = () => { cancelled = true; cleanup(); try { venc.close(); aenc.close(); } catch (x) {} rec.state = 'idle'; };
  rec.finish = async () => {
    rec.finish = null; cleanup();
    try { await venc.flush(); await aenc.flush(); } catch (x) { failed = true; }
    try { venc.close(); aenc.close(); } catch (x) {}
    if (cancelled) return;
    if (failed || !V.chunks.length || !A.chunks.length || !V.desc) { rec.state = 'idle'; rec.bad = performance.now() / 1000; return; }
    rec.blob = new Blob([muxMp4(V, A, sr)], { type: 'video/mp4' }); rec.name = nameFor('mp4'); rec.state = 'ask';
  };
  painter = setInterval(paint, 1000 / FPS);
  if (!play) startPlay(0, null, pausedAt);   // opnemen begint waar je bent
}
function exportRecorder() {
  const mime = pickMime(); if (!mime) { rec.bad = performance.now() / 1000; return; }
  const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
  const ec = startExportCommon();
  const vs = ec.captureStream(FPS), ad = ac.createMediaStreamDestination(); out.connect(ad); recDest = ad;
  const stream = new MediaStream([...vs.getVideoTracks(), ...ad.stream.getAudioTracks()]);
  let mr, cancelled = false, painter = 0;
  function cleanup() { clearInterval(painter); ec.remove(); exportG = null; try { out.disconnect(ad); } catch (x) {} vs.getTracks().forEach(t => t.stop()); }
  try { mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5e6, audioBitsPerSecond: 160000 }); }
  catch (err) { cleanup(); rec.state = 'idle'; rec.bad = performance.now() / 1000; return; }
  const chunks = []; mr.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
  rec.cancel = () => { cancelled = true; try { mr.stop(); } catch (x) {} cleanup(); rec.state = 'idle'; };
  rec.finish = () => { rec.finish = null; try { mr.stop(); } catch (x) {} };
  mr.onstop = () => { cleanup(); if (cancelled) return; rec.blob = new Blob(chunks, { type: mime.split(';')[0] }); rec.name = nameFor(ext); rec.state = 'ask'; };
  const paint = () => { if (!exportG) return; const n = ac.currentTime, q = performance.now() / 1000; try { draw(exportG, VW, VH, camFor(VW, VH, n, true), n, q, false, 1, false); } catch (x) {} };
  mr.start();   // in één stuk: dan staat de lengte goed in het bestand
  painter = setInterval(paint, 1000 / FPS);
  if (!play) startPlay(0, null, pausedAt);
}
// kleine mp4-schrijver: ftyp + moov (vooraan, 'faststart') + mdat, beeld en geluid om de halve seconde door elkaar
function muxMp4(V, A, sr) {
  const enc = new TextEncoder();
  const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = n => [n >> 8 & 255, n & 255];
  const cat = parts => { let len = 0; for (const p of parts) len += p.length; const o = new Uint8Array(len); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
  const box = (type, ...parts) => { const body = cat(parts.map(p => p instanceof Uint8Array ? p : new Uint8Array(p))); return cat([new Uint8Array([...u32(body.length + 8), ...enc.encode(type)]), body]); };
  const full = (type, v, f, ...parts) => box(type, [v, f >> 16 & 255, f >> 8 & 255, f & 255], ...parts);
  const MAT = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
  // beeld: tijden en duur per beeldje (tijdschaal 90000)
  const VTS = 90000, vs = V.chunks, vPts = vs.map(c => Math.round(c.ts * VTS / 1e6)), base = vPts[0];
  const vDts = vPts.slice().sort((a, b) => a - b);
  const vDur = vDts.map((t, i) => i + 1 < vDts.length ? Math.max(1, vDts[i + 1] - t) : Math.round(VTS / FPS));
  const vCt = vPts.map((p, i) => Math.max(0, p - vDts[i]));
  const aDur = A.chunks.map(c => c.dur ? Math.max(1, Math.round(c.dur * sr / 1e6)) : 1024);
  const vTotal = vDur.reduce((a, b) => a + b, 0), aTotal = aDur.reduce((a, b) => a + b, 0);
  // stukken van ~0,5 s, op volgorde van tijd door elkaar
  const chunkify = (n, tOf) => { const ch = []; let cur = null; for (let i = 0; i < n; i++) { const t = tOf(i); if (!cur || t - cur.t >= .5) { cur = { t, first: i, n: 0 }; ch.push(cur); } cur.n++; } return ch; };
  let acc = 0; const aT = aDur.map(d => { const t = acc / sr; acc += d; return t; });
  let vacc = 0; const vT = vDur.map(d => { const t = vacc / VTS; vacc += d; return t; });
  const vCh = chunkify(vs.length, i => vT[i]), aCh = chunkify(A.chunks.length, i => aT[i]);
  const order = [...vCh.map(c => ({ c, tr: 'v' })), ...aCh.map(c => ({ c, tr: 'a' }))].sort((x, y) => x.c.t - y.c.t);
  const runs = (arr, f) => { const o = []; for (const x of arr) { const k = f(x); if (o.length && o[o.length - 1][1] === k) o[o.length - 1][0]++; else o.push([1, k]); } return o; };
  const sttsOf = durs => { const r = runs(durs, d => d); return full('stts', 0, 0, u32(r.length), ...r.map(([c, d]) => [...u32(c), ...u32(d)])); };
  const stscOf = ch => { const o = []; ch.forEach((c, i) => { if (!o.length || o[o.length - 1][1] !== c.n) o.push([i + 1, c.n]); }); return full('stsc', 0, 0, u32(o.length), ...o.map(([f, n]) => [...u32(f), ...u32(n), ...u32(1)])); };
  const stszOf = list => full('stsz', 0, 0, u32(0), u32(list.length), ...list.map(c => u32(c.data.length)));
  const mvDur = Math.round(Math.max(vTotal / VTS, aTotal / sr) * 1000);
  const build = (vOff, aOff) => {
    const stco = (offs) => full('stco', 0, 0, u32(offs.length), ...offs.map(u32));
    const avc1 = box('avc1', [0, 0, 0, 0, 0, 0, ...u16(1), ...u16(0), ...u16(0), ...u32(0), ...u32(0), ...u32(0), ...u16(VW), ...u16(VH), ...u32(0x480000), ...u32(0x480000), ...u32(0), ...u16(1), ...new Array(32).fill(0), ...u16(0x18), 0xff, 0xff], box('avcC', V.desc));
    let asc = A.desc && A.desc.length >= 2 ? A.desc : null;
    if (!asc) { const idx = Math.max(0, [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000].indexOf(sr)), v = (2 << 11) | (idx << 7) | (2 << 3); asc = new Uint8Array([v >> 8, v & 255]); }
    const dsi = [0x05, asc.length, ...asc], dcd = [0x04, 13 + dsi.length, 0x40, 0x15, 0, 0, 0, ...u32(160000), ...u32(160000), ...dsi], esd = [0x03, 3 + dcd.length + 3, ...u16(1), 0, ...dcd, 0x06, 1, 0x02];
    const mp4a = box('mp4a', [0, 0, 0, 0, 0, 0, ...u16(1), ...u32(0), ...u32(0), ...u16(2), ...u16(16), ...u16(0), ...u16(0), ...u32(sr * 65536 >>> 0)], full('esds', 0, 0, esd));
    const keys = []; vs.forEach((c, i) => { if (c.key) keys.push(i + 1); });
    const ctts = vCt.some(x => x) ? (() => { const r = runs(vCt, x => x); return full('ctts', 0, 0, u32(r.length), ...r.map(([c, d]) => [...u32(c), ...u32(d)])); })() : new Uint8Array(0);
    const trak = (id, isV, ts, dur, stbl) => box('trak',
      full('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(Math.round(dur / ts * 1000)), u32(0), u32(0), u16(0), u16(isV ? 0 : 1), u16(isV ? 0 : 0x100), u16(0), MAT, u32(isV ? VW * 65536 : 0), u32(isV ? VH * 65536 : 0)),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(ts), u32(dur), u16(0x55c4), u16(0)),
        full('hdlr', 0, 0, u32(0), enc.encode(isV ? 'vide' : 'soun'), u32(0), u32(0), u32(0), enc.encode(isV ? 'VideoHandler\0' : 'SoundHandler\0')),
        box('minf', isV ? full('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)) : full('smhd', 0, 0, u16(0), u16(0)),
          box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl)));
    const vStbl = box('stbl', full('stsd', 0, 0, u32(1), avc1), sttsOf(vDur), ctts, full('stss', 0, 0, u32(keys.length), ...keys.map(u32)), stscOf(vCh), stszOf(vs), stco(vOff));
    const aStbl = box('stbl', full('stsd', 0, 0, u32(1), mp4a), sttsOf(aDur), stscOf(aCh), stszOf(A.chunks), stco(aOff));
    return box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(mvDur), u32(0x10000), u16(0x100), u16(0), u32(0), u32(0), MAT, ...new Array(6).fill(u32(0)), u32(3)),
      trak(1, true, VTS, vTotal, vStbl), trak(2, false, sr, aTotal, aStbl));
  };
  const ftyp = box('ftyp', enc.encode('isom'), u32(512), enc.encode('isomiso2avc1mp41'));
  // eerst met nep-offsets meten hoe groot moov wordt, dan de echte offsets invullen
  const moov0 = build(vCh.map(() => 0), aCh.map(() => 0));
  const sizeOf = (tr, c) => { const list = tr === 'v' ? vs : A.chunks; let n = 0; for (let i = c.first; i < c.first + c.n; i++) n += list[i].data.length; return n; };
  let off = ftyp.length + moov0.length + 8; const vOff = [], aOff = [];
  for (const o of order) { (o.tr === 'v' ? vOff : aOff).push(off); off += sizeOf(o.tr, o.c); }
  const vMap = new Map(vCh.map((c, i) => [c, vOff[i]])), aMap = new Map(aCh.map((c, i) => [c, aOff[i]]));
  const vO = vCh.map(c => vMap.get(c)), aO = aCh.map(c => aMap.get(c));
  const moov = build(vO, aO);
  const parts = [ftyp, moov, new Uint8Array(u32(off - ftyp.length - moov.length)), enc.encode('mdat')];
  for (const o of order) { const list = o.tr === 'v' ? vs : A.chunks; for (let i = o.c.first; i < o.c.first + o.c.n; i++) parts.push(list[i].data); }
  return new Blob(parts, { type: 'video/mp4' });
}
async function saveVideo() {
  const b = rec.blob; if (!b) { rec.state = 'idle'; return; }
  if (downloads) {
    try { await downloads.save({ filename: rec.name, data: b }); rec.state = 'idle'; rec.blob = null; }
    catch (err) { rec.bad = performance.now() / 1000; }
  } else {   // buiten Claude (GitHub, lokaal): op de telefoon het deel-menu, anders gewone download
    try {
      const f = new File([b], rec.name, { type: b.type });
      if (COARSE && navigator.canShare && navigator.canShare({ files: [f] }) && (!navigator.userActivation || navigator.userActivation.isActive)) {
        await navigator.share({ files: [f] }); rec.state = 'idle'; rec.blob = null; return;
      }
    } catch (err) { if (err && err.name === 'AbortError') return; }   // deel-menu weggeklikt: blijf bij de vraag
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = rec.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    rec.state = 'idle'; rec.blob = null;
  }
}

/* ---------- ritmes: database (Claude) of meegeleverd + zelf getikt (los) ---------- */
const seeds = new Map(); let seedList = [], lastDocs;
function localSeeds() { try { const a = JSON.parse(localStorage.getItem('bp-zaden') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function feed(docs) {
  lastDocs = docs;
  const list = docs ? docs.map(s => ({ id: s.id, d: (typeof s.data === 'function' ? s.data() : s.data) || {} }))
                    : [...(window.BP_ZADEN || []), ...localSeeds()].map(x => ({ id: x.id, d: x.data || {} }));
  const map = {}; list.forEach(x => { map[x.id] = x; });
  const kindOf = x => (x.d.source && x.d.source.kind) || (/^audio-/.test(x.id) || (x.d.tags || []).includes('uit opname') ? 'analysis' : x.d.familyOf && map[x.d.familyOf] ? kindOf(map[x.d.familyOf]) : 'tap');
  seeds.clear(); seedList = [];
  for (const x of list.slice().sort((a, b) => (a.d.familyOf ? 1 : 0) - (b.d.familyOf ? 1 : 0))) {
    if (!Array.isArray(x.d.pattern) || x.d.pattern.length < 2) continue;
    const par = x.d.familyOf && map[x.d.familyOf];
    const span = par ? seedFromPattern(par.d.pattern, par.d.bpm, kindOf(par)).span : 0;
    const sd = seedFromPattern(x.d.pattern, x.d.bpm, kindOf(x), span);
    seeds.set(x.id, { steps: sd.steps, from: x.id });
    const L = seedLook(x.id), n = x.d.tapCount || x.d.pattern.length;
    L.scale = clamp(.35 + Math.pow(Math.min(1, n / 48), .7) * 1.35 + L.jit * .55, .35, 2.25);   // meer tikken = grotere vondst, plus toeval
    seedList.push(x.id);
    if (seedList.length >= 32) break;
  }
}
function setDb(d) {
  db = d;
  if (!db) versions = localVersions();
  else try { db.collection('versies').orderBy('createdAt', 'desc').limit(30).onSnapshot(snap => { versions = snap.docs.map(x => ({ id: x.id, ...(typeof x.data === 'function' ? x.data() : x.data) })); }, () => {}); } catch (e) {}
  if (!db) {
    loaded = false;
    try {   // je begint altijd met een lege sliert (downtempo); je vorige nummer staat als druppel bij het flesje
      const t = sanitize(JSON.parse(localStorage.getItem('bp-nummer') || 'null'));
      if (t && t.sections.length) {
        const js = JSON.stringify(t), list = localVersions();
        if (!list.some(v => v.t === js)) { list.unshift({ id: nid('v'), t: js, dir: t.dir, createdAt: Date.now() }); localStorage.setItem('bp-versies', JSON.stringify(list.slice(0, 30))); versions = list.slice(0, 30); }
        localStorage.removeItem('bp-nummer');
      }
    } catch (e) {}
    return;
  }
  db.doc('nummers/werk').get().then(snap => {
    // niet terugzetten: je begint altijd met een lege, paarse sliert (eerdere versies staan bij het flesje)
    loaded = true;
  }).catch(() => {});
}
function setDownloads(d) { downloads = d; }

/* ---------- openen ---------- */
function open() {
  if (!root) build();
  isOpen = true; root.hidden = false; resize();
  if (!raf) { lastPt = 0; raf = requestAnimationFrame(frame); }
}
function close() { if (!root || rec.state === 'rec') return; stopPlay(); isOpen = false; root.hidden = true; }
T = { v: 1, dir: 'downtempo', bpm: 100, raw: .5, sections: [] };   // je begint met een lege sliert
function outLevel() {
  if (!audio.meter) return 0; const a = new Float32Array(audio.meter.fftSize); audio.meter.getFloatTimeDomainData(a);
  let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); return m;
}
window.BOUWER = { open, close, feed, setDb, setDownloads, isOpen: () => isOpen, level: outLevel, _dbg: () => ({ sel, T, cam, curCam, gal, rec, seedList, versions, saveVersion, loadVersion, recClick, expCam,
  pos: T.sections.map(s => s.layers.map(l => { const v = vis.layer(l); return [l.type, Math.round((v.x - curCam.x) * curCam.zoom + W / 2), Math.round((v.y - curCam.y) * curCam.zoom + H * curCam.cy)]; })) }) };
// doorgeefluik voor de live-machine (map live/): dezelfde klanken en vormen, de bouwer zelf verandert er niet door
BOUWER.kit = { get ac() { return ac; }, get out() { return out; }, buses: () => ({ drum: drumBus, music: musicBus, rev: revIn, dly: dlyIn }), setT: x => { T = x; }, setRim: c => { rimC = c; },
  audio, applyRaw, INST, DIRS, DIR_ORDER, TYPES, SWEET, FILLS, STYLE, C, W3, K3, vis, drawElem, drawCell, drawSpine, drawSeed: drSeed, seedLook, background, bgState, ball, rgba, mixc, rngFrom, seedFromPattern, noiseHit, clamp, lerp };
})();
