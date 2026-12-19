/* =====================================================================
   PhygitalTerror LIVE — een machine die doordendert tot je op finish drukt.
   Klanken en vormen komen uit bouwer.js (BOUWER.kit), de drie genres uit genres.js; hier staat alleen het live-deel:
   1. toestand   2. geluid per vorm   3. sequencer   4. opname en mp3
   5. indeling   6. beeld             7. bediening
   Alles is gesynthetiseerd; er wordt nooit bestaande audio gebruikt.
   ===================================================================== */
(() => {
'use strict';
if (matchMedia('(pointer: coarse)').matches) window.BUFFER = .04;      // telefoon: iets meer geluid vooruit klaarzetten, dan kraakt het niet als het druk wordt
const K = BOUWER.kit, { INST, DIRS, DIR_ORDER, TYPES, SWEET, STYLE, C, W3, K3, vis, rgba, mixc, clamp, lerp } = K;
const TAU = Math.PI * 2, $ = id => document.getElementById(id);

/* ================= 1. toestand ================= */
const ROLES = ['kick', 'knal', 'bas', 'tik', 'klap', 'perc', 'akkoord', 'melodie', 'stem'];
const SOLO = { bas: 1, stem: 1 }, KICKS = { kick: 1, knal: 1 };               // één bas en één stem tegelijk; van de kicks mogen er drie samen
const DRUMS = { kick: 1, knal: 1, bas: 1, tik: 1, klap: 1, perc: 1 };
const START = { kick: .62, knal: .5, bas: .62, tik: .5, klap: .55, perc: .5, akkoord: .5, melodie: .5, stem: .6 };
const INTRO = { hardstyle: ['kick', 'bas'], breakcore: ['perc', 'melodie'], terror: ['kick', 'perc'] };   // zo klein begint een jam; de rest zet je zelf aan
const BPMS = [140, 150, 160, 165, 170, 175, 180, 190, 200, 210, 220];
// de tweede kick: per genre een heel ander soort klap, met een ritme dat tussen de eerste door valt
const KNAL = {
  hardstyle: { pat: '......x...x..x..', k: k => ({ kind: 'staart', f0: 1500, f1: 65, hold: .13, drive: 9, mid: 1500 }) },    // korte toktok tussen de grote stampen
  breakcore: { pat: '...x..x..x....xx', k: k => ({ f0: 420, f1: 44, sw: .06, dec: .3, drive: .9 }) },                  // lage bom die struikelt
  terror: { pat: '..x...x...x.x.x.', k: k => ({ kind: 'staart', f0: 900, f1: 82, hold: .09, drive: 60, mid: 2800 }) },      // drilboor op de tegentel
};
TYPES.knal = { ...TYPES.kick, gain: .8 };
for (const g of DIR_ORDER) { const p = KNAL[g].pat; DIRS[g].pat.knal = [p, p, p]; KNAL[g].D = { ...DIRS[g], kick: KNAL[g].k(DIRS[g].kick) }; }
const EERST = 'hardstyle', T = { v: 1, dir: EERST, bpm: DIRS.hardstyle.bpm, raw: .5, sections: [] };   // de vorm die de bouwer verwacht
K.setT(T);
const shapes = [], genres = {};
for (const g of DIR_ORDER) {
  genres[g] = { vol: .7, cell: { id: 'live-' + g } };
  for (const type of ROLES) shapes.push({ id: 'live-' + g + '-' + type, g, type, size: START[type], edge: .35, pitch: 0, seed: null, vr: 0, on: g === EERST && INTRO[g].includes(type),
    pat: type === 'stem' ? Array(16).fill('x') : DIRS[g].pat[type] ? DIRS[g].pat[type][1].split('') : DIRS[g].mel[1].split(''), filt: .5, room: 0 });
}
// deuntjes: cijfer = trede van de toonladder, streepje = aanhouden, punt = stil
const TUNES = {
  hardstyle: ['0-.0-.2-3-.2-.0.', '4-.4-.5-4-.2-.0.', '0.0.0.2.3.3.2.4.', '7--.6--.4--.2-3-', '0-0-4-4-3-3-2-2-', '4.3.2.0.4.3.2.5.'],
  breakcore: ['0.2.4.7.4.2.1...', '7.6.4.2.7.6.4.1.', '4...2...0..2.4.6', '0.4.2.4.0.4.2.4.', '5..4..2..1..2.4.', '0...7...6...4.2.'],
  terror: ['0---3-1-0---6-4-', '0-0-0-1-0-0-3-1-', '4-----3-0-------', '0.0.0.0.1.1.3.3.', '0-------1---3---', '6-4-3-1-0---0---'],

};
const note = c => c !== '.' && c !== '-', topOf = s => Math.min(9, DIRS[s.g].scale.length * 2 - 1);
function freshTunes() { for (const s of shapes) if (s.type === 'melodie') { s.tune = Math.random() * 6 | 0; s.pat = [...TUNES[s.g][s.tune]]; s.eigen = false; s.mijn = null; } }   // elke keer een ander begin
freshTunes();
let sel = shapes.find(s => s.g === EERST && s.type === 'perc'), key = EERST, pending = null, run = null, state = 'stil';   // stil · speelt · sluit · klaar
const pads = { bouw: 0, hak: 0, gat: 0, mond: 0 };                  // ingedrukt?
let strip = [];                                                     // het spoor van de jam: per maat één kraal
const byId = (g, type) => shapes.find(s => s.g === g && s.type === type);
const hitChar = s => s.type === 'perc' ? DIRS[s.g].perc : s.type === 'akkoord' ? 's' : s.type === 'melodie' ? '0' : 'x';

/* ================= 2. geluid per vorm ================= */
const chan = new Map(); let master = null;
function now() { return K.ac ? K.ac.currentTime : 0; }
function wake() {
  K.audio(); const ac = K.ac; if (ac.state !== 'running') ac.resume();
  if (master) return;
  const real = K.buses(), gate = k => { const g = ac.createGain(); g.connect(real[k]); return g; };
  master = { drum: gate('drum'), music: gate('music'), rev: gate('rev'), dly: gate('dly') }; master.at = () => master;
  for (const s of shapes) {          // elke vorm: eigen volume, filter en ruimte, dus draaien hoor je meteen
    const mk = dest => { const i = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(), e = ac.createGain(), r = ac.createGain(); f.Q.value = 1.1; g.gain.value = 0; e.gain.value = r.gain.value = 0;
      p.pan.value = { tik: .25, perc: -.35, melodie: .12 }[s.type] || 0; i.connect(f); f.connect(g); g.connect(p); p.connect(dest); g.connect(e); e.connect(master.dly); g.connect(r); r.connect(master.rev); return { i, f, g, e, r }; };
    const a = mk(master.drum), b = mk(master.music), rv = ac.createGain(), dl = ac.createGain(); rv.gain.value = dl.gain.value = 0; rv.connect(master.rev); dl.connect(master.dly);
    const B = { drum: a.i, music: b.i, rev: rv, dly: dl }; B.at = () => B;
    chan.set(s, { a, b, rv, dl, B }); apply(s, 0);
  }
  delays(); initRec();
}
const loud = s => s.on && !(pads.gat && DRUMS[s.type]) && !(s.type === 'bas' && run && run.dreun) ? Math.pow(s.size / .6, 1.35) * Math.pow(genres[s.g].vol / .7, 1.4) : 0;
function apply(s, t, tau = .012) {   // knoppen → geluid
  const c = chan.get(s); if (!c) return; t = Math.max(t || 0, now()); const v = loud(s);
  for (const x of [c.a, c.b]) {
    x.g.gain.setTargetAtTime(v, t, tau); x.e.gain.setTargetAtTime(s.room * .7, t, .03); x.r.gain.setTargetAtTime(s.room * .9, t, .03);
    const u = s.filt; x.f.type = u <= .5 ? 'lowpass' : 'highpass';   // links dicht, midden open, rechts dun
    x.f.frequency.setTargetAtTime(u <= .5 ? 160 * Math.pow(125, u * 2) : 20 * Math.pow(200, (u - .5) * 2), t, .02);
  }
  c.rv.gain.setTargetAtTime(v, t, tau); c.dl.gain.setTargetAtTime(v, t, tau);
}
const applyAll = (t, tau) => shapes.forEach(s => apply(s, t, tau));
function delays() { const a = K.audio, t = now(); if (!a.dl) return; const sd = 15 / T.bpm; a.dl.delayTime.setTargetAtTime(sd * 3, t, .05); a.dl2.delayTime.setTargetAtTime(sd, t, .05); }
function setOn(s, on, t) {
  s.on = on;
  if (on && SOLO[s.type]) for (const o of shapes) if (o !== s && o.type === s.type && o.on) { o.on = false; apply(o, t); }
  if (on && KICKS[s.type]) { s.since = ++order; const k = shapes.filter(o => o.on && KICKS[o.type]).sort((a, b) => (a.since || 0) - (b.since || 0)); while (k.length > 3) { const o = k.shift(); o.on = false; apply(o, t); } }   // de vierde duwt de oudste eruit
  apply(s, t); findKey();
}
let order = 0;
function findKey() {                 // de bas bepaalt de toonsoort en het hele gezicht
  const b = shapes.find(s => s.type === 'bas' && s.on); let k = b && b.g;
  if (!k) { let m = 0; for (const g of DIR_ORDER) { const n = shapes.filter(s => s.g === g && s.on).length; if (n > m) { m = n; k = g; } } }
  if (k && k !== key) { const q = G.cells && G.cells[k]; K.bgState.from = key; K.bgState.t = performance.now() / 1000; K.bgState.x = q ? q.x : W / 2; K.bgState.y = q ? q.y : H / 2; key = k; T.dir = k; }
}
function takeover(g, t) {
  front = g;
  const nieuw = g !== key || !shapes.some(s => s.g === g && s.on);      // klein beginnen: een paar klanken, plus wat je er zelf al bij had gezet
  for (const s of shapes) { s.on = s.g === g && (s.on || (nieuw && INTRO[g].includes(s.type))); apply(s, t); }
  T.bpm = DIRS[g].bpm; delays(); findKey();
}
function setRaw(r) { T.raw = clamp(r, 0, 1); if (K.ac) K.applyRaw(); }

/* ================= 3. sequencer ================= */
const LOOK = .16;
function beat(s, t, v) { const q = vis.layer(s).pq; if (q.length < 24) q.push([t, v]); }
// één slag van één vorm; toonsoort en akkoordgang komen van het leidende genre, de klank van de vorm zelf
function fire(s, ch, st, bar, t, sd) {
  const A = DIRS[s.g], KD = DIRS[key], B = chan.get(s).B, v = TYPES[s.type].gain * .8 * ((A.mix && A.mix[s.type]) || 1), c = clamp(s.edge + (T.raw - .5) * .7, 0, 1), p = s.pitch;
  const root = KD.root + KD.prog[bar % KD.prog.length];
  switch (s.type) {
    case 'kick': case 'knal': INST.kick(B, t, v * (ch === 'o' ? .55 : 1) / Math.sqrt(Math.max(1, shapes.filter(x => x.on && KICKS[x.type]).length * .75)), c, p, s.type === 'knal' ? KNAL[s.g].D : A); break;   // samen niet te hard
    case 'klap': INST[A.snare](B, t, v * (ch === 'o' ? .35 : 1), c); break;
    case 'tik': { const vel = v * (ch === 'o' ? .45 : ch === 'X' ? 1.2 : .85) * (.85 + Math.random() * .25), D = p ? { ...A, hatF: A.hatF * Math.pow(2, p / 12) } : A;
      if (A.rolls && bar % 2 && (st === 6 || st === 14)) INST.hatRoll(B, t, sd, vel, c, D, 3); else INST.hat(B, t, vel, c, ch === 'O', D); break; }
    case 'perc': INST.perc(B, t, v, c, p, ch); break;
    case 'bas': { const n = root + (ch === 'u' ? 12 : ch === 'n' ? 1 : ch === 'b' ? -1 : 0) + (bar % 2 && st >= 12 && A.bass !== 'rumble' ? 12 : 0) + p, slide = A.bass === '808' || A.bass === 'round';
      s.hz = INST.bass(B, t, n, v * (ch === 'X' ? 1.05 : .9), c, A, sd, ch === 'X', slide ? s.hz : 0); break; }
    case 'akkoord': { const notes = (T.raw < .7 ? SWEET[s.g] : A.chord).map(x => root + 24 + x + p);
      if (ch === 'p') INST.chord(B, t, notes, sd * 16, v * .55, c, A.pad === 'stab' ? 'pad' : A.pad);
      else { const k = A.stab || 'stab'; INST.chord(B, t, notes.map(x => x + 12), sd * (k === 'stab' ? 1.6 : 3), v * (k === 'stab' ? .5 : .7), c, k); } break; }
    case 'melodie': { const sc = KD.scale, d = (+ch || 0) + (!s.eigen && bar % 4 === 3 && st >= 8 ? 1 : 0), n = root + 48 + sc[d % sc.length] + 12 * Math.floor(d / sc.length) + p;
      let len = 1; while (len < 8 && s.pat[(st + len) % 16] === '-') len++; if (len === 1 && s.pat[(st + 1) % 16] === '.') len = 1.7; s.hz = INST.lead(B, t, n, len * sd * .85, v, c, A, s.hz); break; }
  }
  beat(s, t, ch === 'o' ? .35 : s.type === 'tik' ? .6 : 1);
}
function step(abs, t, sd) {
  const s = abs % 16, bar = (abs / 16) | 0;
  if (s === 0) {
    if (pending) { const g = pending; pending = null; takeover(g, t); INST.impact(master, t, .6); flash(t, .5); sd = 15 / T.bpm; }
    const live = shapes.filter(x => x.on); run.bars.push([t, key, clamp(live.reduce((a, x) => a + x.size * genres[x.g].vol, 0) / 3.2, .12, 1), 0]);
  }
  const D = DIRS[key], tt = t + (s % 2 ? sd * D.swing * .45 : 0);
  // opbouwen zolang de kegel vast is; loslaten = de klap op de eerstvolgende tel
  const bu = run.build;
  if (pads.bouw && !bu) startBuild(abs, t);
  else if (bu && !pads.bouw && s % 4 === 0) { endBuild(t, true); if (run.bars.length) run.bars[run.bars.length - 1][3] = 1; }
  const b = run.build, u = b ? clamp((abs - b.abs) / 64, 0, 1) : 0;
  if (b) {
    K.audio.ten.frequency.setTargetAtTime(10 * Math.pow(60, u) + u * 200, t, .05);
    const every = abs - b.abs < 16 ? 4 : abs - b.abs < 32 ? 2 : 1; if (s % every === 0) INST[D.snare](master, tt, .16 + u * .3, .5);
  }
  if (pads.hak && !run.hak) run.hak = { abs }; if (!pads.hak) run.hak = null;
  let ps = s; if (run.hak) { const n = abs - run.hak.abs, len = n < 8 ? 4 : n < 16 ? 2 : 1; ps = (run.hak.abs + n % len) % 16; }   // hakken: steeds kleinere stukjes op herhaling
  mouth(abs, t, sd);
  if (run.gatOut && !pads.gat) { run.gatOut = 0; INST.impact(master, t, .7); flash(t, .6); }
  if (pads.gat) run.gatOut = 1;
  const hold = dreunStep(abs, t, sd, bar, b);
  const fill = bar % 4 === 3 && s >= 12 && !b && !run.hak ? K.FILLS[key][(K.rngFrom('f' + bar)() * 4) | 0] : '';   // elke vierde maat een afsluiter
  if (fill === 'tom' && shapes.some(x => x.type === 'kick' && x.on) && !pads.gat) INST.tom(master, tt, .6, [230, 190, 155, 120][s - 12] * 1);
  for (const x of shapes) {
    if (!x.on || x.type === 'stem' || hold) continue;
    if (x.skip === abs) { x.skip = -1; continue; }                                  // net met de hand gespeeld
    if (b && KICKS[x.type] && abs - b.abs >= 16) continue;                        // opbouw: na een maat valt de kick weg
    if (pads.gat && DRUMS[x.type]) continue;
    if (fill === 'gap' && s >= 14 && DRUMS[x.type]) continue;
    const knip = x.g === 'breakcore' && bar % 4 === 2 && !run.hak && (x.type === 'perc' || x.type === 'klap' || x.type === 'tik'), kp = knip ? ([4, 12, 0, 8][(bar >> 2) + (s >> 2) & 3] + (s >> 3 & 1 ? s % 2 + 2 : s % 4)) % 16 : ps;      // breakcore: elke vierde maat wordt het drumstel anders aan elkaar geplakt
    let ch = x.pat[kp]; if (fill === 'hatroll' && x.type === 'tik' && ch === '.') ch = 'x';
    if (fill === 'roll' && x.type === 'klap') ch = 'x';
    if (x.type === 'melodie' && !x.eigen && bar % 4 === 2 && ps < 8) continue;      // het deuntje haalt adem; wat je zelf tekent blijft precies zo
    if (note(ch)) { fire(x, ch, ps, bar, tt, sd); if (x.g === 'breakcore' && x.type === 'klap' && ch !== 'o' && Math.random() < .28) INST.ratel(chan.get(x).B, tt + sd, TYPES.klap.gain * .55, clamp(x.edge, 0, 1), 1, sd * 2, 4 + (Math.random() * 5 | 0)); }
  }
}
/* stemmen: elke bel heeft een mond (aan of uit, net als de rest); de knop met de lippen laat het leidende genre één regel doen */
let vox = null; const nextLine = {}, mouthT = [];
const drop = (v, t) => { if (!v) return; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .02); setTimeout(() => v.g.disconnect(), (t - now() + .5) * 1000); };
function hush(t) { drop(vox, t); vox = null; for (const s of shapes) if (s.v) { drop(s.v, t); s.v = null; } }
const upNext = g => nextLine[g] ?? (nextLine[g] = Math.random() * STEM.LINES[g].length | 0);
const tint = s => s ? [s.pitch, Math.max(0, Math.round((s.edge - .35) * 5) / 5)] : [0, 0];            // toon en karakter van de vorm
function args(g, line, part, sd, bar, s) { const D = DIRS[key]; return [g, line, part, sd, K.ac.sampleRate, D.root, D.root + D.prog[bar % D.prog.length], ...tint(s)]; }
function warmUp(g, line, part, sd, bar, s) { if (part < STEM.LINES[g][line].length) STEM.warm(...args(g, line, part, sd, bar, s)); }
function lineUp(g, B, at) {          // elke keer de volgende regel, te beginnen bij een willekeurige
  const ac = K.ac, S = STEM.VOICE[g], v = { genre: g, line: upNext(g), part: 0, at, B, g: ac.createGain() }; nextLine[g] = (v.line + 1) % STEM.LINES[g].length;
  v.g.gain.value = S.gain; v.g.connect(B.music); for (const k of ['rev', 'dly']) { const x = ac.createGain(); x.gain.value = S[k]; v.g.connect(x); x.connect(B[k]); } return v;
}
function singPart(v, t, sd, bar, s) {
  const ac = K.ac, a = args(v.genre, v.line, v.part, sd, bar, s), c = STEM.chunk(...a), at = Math.max(t - c.pre, now() + .004), skip = at - (t - c.pre);
  for (const l of c.layers) {
    if (!l.buf) { l.buf = ac.createBuffer(1, l.data.length, ac.sampleRate); l.buf.copyToChannel(l.data, 0); }
    const n = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(); n.buffer = l.buf; p.pan.value = l.pan; g.gain.setValueAtTime(skip ? 0 : l.gain, at); g.gain.linearRampToValueAtTime(l.gain, at + .004); n.connect(g); g.connect(p); p.connect(v.g); n.start(at + l.late, skip);
  }
  const on = [...c.onsets]; if (STEM.LINES[v.genre][v.line][v.part][2]) { INST.word(v.B, t, a[6] + 31, .45, 'fluister'); on.push(.25, .6); }
  for (const o of on) { mouthT.push(t + o); if (s) beat(s, t + o, .95); } while (mouthT.length > 60) mouthT.shift();
  v.part++;
}
const REST = 32;                     // na een regel houdt hij twee maten zijn mond
function sing(v, abs, t, sd, s) {    // geeft false als de regel (en de rust erna) voorbij is
  const n = abs - v.at, L = STEM.LINES[v.genre][v.line], bar = (abs / 16) | 0; if (n % 8) return true;
  if (v.part < L.length) { singPart(v, t, sd, bar, s); warmUp(v.genre, v.line, v.part, sd, ((abs + 8) / 16) | 0, s); return true; }
  return s ? n < L.length * 8 + REST : false;
}
function stemStep(s, abs, t, sd) {   // een mond in een bel; de zestien puntjes op de ring knippen zijn zang in stukjes
  const c = chan.get(s); if (!s.gate) { s.gate = K.ac.createGain(); s.gate.connect(c.B.music); s.out = { ...c.B, music: s.gate }; }
  s.gate.gain.setTargetAtTime(s.pat[abs % 16] === '.' ? 0 : 1, t, .006);
  if (s.v && !sing(s.v, abs, t, sd, s)) { drop(s.v, t + 3); s.v = null; }
  if (!s.v) { const q = STEM.VOICE[s.g].grid; if (abs % q) warmUp(s.g, upNext(s.g), 0, sd, (Math.ceil(abs / q) * q / 16) | 0, s); else { s.v = lineUp(s.g, s.out, abs); sing(s.v, abs, t, sd, s); } }
}
function mouth(abs, t, sd) {         // de knop
  const g = key, own = byId(g, 'stem'), q = STEM.VOICE[g].grid;
  for (const s of shapes) if (s.type === 'stem') { if (s.on) stemStep(s, abs, t, sd); else if (s.v) { drop(s.v, t); s.v = null; } }
  if (vox && vox.genre !== g) { drop(vox, t); vox = null; }
  if (pads.mond === 1) {
    if (own.on) { pads.mond = 2; drop(own.v, t); own.v = null; }                                     // zingt hij al, dan springt hij naar de volgende regel
    else if (abs % q) warmUp(g, upNext(g), 0, sd, (Math.ceil(abs / q) * q / 16) | 0);
    else { pads.mond = 2; drop(vox, t); vox = lineUp(g, master, abs); }
  }
  if (vox && !sing(vox, abs, t, sd)) { drop(vox, t + 3); vox = null; if (pads.mond === 2 && !own.on) { vox = lineUp(g, master, abs); sing(vox, abs, t, sd); } }
}
function sayNow(g = key, s) {        // buiten de jam: één regel ter plekke
  wake(); openUp(); hush(now()); const sd = 15 / T.bpm, t = now() + .34, v = vox = lineUp(g, master, 0);
  const go = () => { if (vox !== v || run || v.part >= STEM.LINES[g][v.line].length) return; singPart(v, t + v.part * 8 * sd, sd, v.part >> 1, s); warmUp(g, v.line, v.part, sd, v.part >> 1, s); setTimeout(go, (t + (v.part * 8 - 4) * sd - now()) * 1000); }; go();
}
/* de dreun: een losse knop die blijft staan. Hij haalt de gewone bas weg en zet er een diepe sub onder met een dreunend loopje van het genre.
   bas: [tel, halve tonen, lengte] · loop: [tel, halve tonen] */
const DREUN = {
  hardstyle: { bas: [[1, 0, 1], [2, 0, 1], [3, 0, 1], [5, 0, 1], [6, 0, 1], [7, 0, 1], [9, 0, 1], [10, 0, 1], [11, 0, 1], [13, 0, 1], [14, 0, 1], [15, 7, 1]], loop: [[[0, 12], [3, 12], [6, 15], [8, 19], [11, 15], [14, 12]], [[0, 12], [3, 12], [6, 15], [8, 20], [11, 19], [14, 15]]], len: 2.2, oct: 24, v: .42 },
  breakcore: { bas: [[0, 0, 3], [3, 0, 1], [6, 3, 2], [10, 0, 4], [14, -2, 2]], loop: [[[0, 0], [1, 0], [3, 0], [6, 12], [7, 10], [10, 0], [11, 0], [13, 3]], [[0, 0], [1, 0], [3, 12], [5, 0], [8, 15], [9, 12], [10, 10], [13, -2]]], len: 1.1, oct: 12, v: .5 },
  terror: { bas: [[0, 0, 1.6], [2, 0, 1], [3, 0, 1], [4, 0, 1.6], [6, 0, 1], [7, 0, 1], [8, 0, 1.6], [10, 0, 1], [11, 0, 1], [12, 1, 1.6], [14, 1, 1], [15, 1, 1]], loop: [[[0, 12], [4, 12], [8, 13], [12, 18]], [[0, 12], [4, 12], [8, 18], [12, 13], [14, 15]]], len: 3.4, oct: 12, v: .42 },
};
let dreunOn = false; const dreunHit = []; let squash = null;
const hzOf = n => 440 * Math.pow(2, (n - 69) / 12), deep = n => { while (n > 38) n -= 12; while (n < 27) n += 12; return n; };
function sub(t, n, len, slide) {     // voel je in je buik; het randje erboven maakt hem ook op een telefoon hoorbaar
  const ac = K.ac, hz = hzOf(n), from = run && run.dreun && run.dreun.hz && slide ? run.dreun.hz : hz * 1.9, o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), x = ac.createGain(), sh = ac.createWaveShaper(), g = ac.createGain(), end = t + len;
  if (!squash) { squash = new Float32Array(1025); for (let i = 0; i < 1025; i++) squash[i] = Math.tanh((i / 512 - 1) * 2.2) / Math.tanh(2.2); }
  o.type = 'sine'; o2.type = 'sawtooth'; for (const q of [o, o2]) { q.frequency.setValueAtTime(from, t); q.frequency.exponentialRampToValueAtTime(hz, t + (slide ? .09 : .035)); }
  f.type = 'lowpass'; f.Q.value = 4; f.frequency.setValueAtTime(90, t); f.frequency.linearRampToValueAtTime(420 + T.raw * 900, t + Math.min(.06, len * .3)); f.frequency.exponentialRampToValueAtTime(110, end);
  x.gain.value = .5; sh.curve = squash; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42, t + .006); g.gain.setValueAtTime(.42, Math.max(t + .01, end - .05)); g.gain.linearRampToValueAtTime(0, end);
  o.connect(sh); o2.connect(f); f.connect(x); x.connect(sh); sh.connect(g); g.connect(master.music); for (const q of [o, o2]) { q.start(t); q.stop(end + .02); } if (run && run.dreun) run.dreun.hz = hz;
}
function dreunTone(t, n, len, kind, v) {   // het loopje: toeter, hoover, donkere klok of grommende buis
  const ac = K.ac, hz = hzOf(n), f = ac.createBiquadFilter(), g = ac.createGain(), end = t + len, osc = [], add = (type, mul, cents, a) => { const o = ac.createOscillator(), q = ac.createGain(); o.type = type; o.detune.value = cents; o.frequency.value = hz * mul; q.gain.value = a; o.connect(q); q.connect(f); osc.push([o, mul]); return o; };
  f.type = 'lowpass'; let wet = .25, echo = .12;
  if (kind === 'hardstyle') { add('sawtooth', 1, -12, .34); add('sawtooth', 1, 12, .34); add('sawtooth', 1.5, 4, .2); add('square', .5, 0, .25); f.Q.value = 5; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(4200 + T.raw * 2500, t + len * .5); f.frequency.exponentialRampToValueAtTime(1300, end); for (const [o, m] of osc) { o.frequency.setValueAtTime(hz * m * .7, t); o.frequency.exponentialRampToValueAtTime(hz * m, t + .04); } echo = .25; wet = .35; }
  else if (kind === 'breakcore') { add('sawtooth', 1, -28, .4); add('sawtooth', 1, 25, .4); add('square', .5, 0, .4); f.Q.value = 9; const u = run && run.dreun ? (run.dreun.n * 5 + Math.round(hz)) % 4 : 0; f.frequency.setValueAtTime([2600, 500, 1600, 900][u] + T.raw * 1200, t); f.frequency.exponentialRampToValueAtTime([400, 2400, 700, 3000][u], end); wet = .08; }
  else { add('sawtooth', 1, -30, .34); add('sawtooth', 1, 27, .34); add('sawtooth', 2, 9, .2); add('square', .5, 0, .4); f.Q.value = 2; f.frequency.setValueAtTime(3200 + T.raw * 2500, t); f.frequency.exponentialRampToValueAtTime(900, end); for (const [o, m] of osc) { o.frequency.setValueAtTime(hz * m * 2, t); o.frequency.exponentialRampToValueAtTime(hz * m, t + .09); } wet = .3; }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setValueAtTime(v, t + len * .5); g.gain.exponentialRampToValueAtTime(.001, end);
  f.connect(g); g.connect(master.music); for (const [k, a] of [['rev', wet], ['dly', echo]]) { const x = ac.createGain(); x.gain.value = a; g.connect(x); x.connect(master[k]); } for (const [o] of osc) { o.start(t); o.stop(end + .02); }
}
function dreunPlay(k, s, n, t, sd, bar, solo) {
  const D = DIRS[k], Q = DREUN[k], root = D.root + D.prog[bar % D.prog.length], stut = n % 4 === 3 && s >= 8;                         // elke vierde maat ratelt het loopje omhoog
  for (const [i, o, l] of Q.bas) if (i === s) { sub(t, deep(root + o), l * sd * .96, o !== 0); dreunHit.push(t); }
  if (stut) dreunTone(t, root + Q.oct + [0, 0, 0, 0, 3, 3, 7, 7][s - 8], sd * .9, k, Q.v); else for (const [i, o] of Q.loop[n % 2]) if (i === s) dreunTone(t, root + Q.oct + o, Q.len * sd, k, Q.v);
  if (!solo && !pads.gat && !shapes.some(x => x.on && KICKS[x.type]) && note(D.pat.kick[1][s])) { INST.kick(master, t, .7, .5, 0, D); dreunHit.push(t); }   // zonder kick geen feest
  while (dreunHit.length > 40) dreunHit.shift();
}
function dreunStep(abs, t, sd, bar, b) {   // geeft true in de halve tel stilte vlak voor de klap
  const s = abs % 16, d = run.dreun;
  if (s === 0 && dreunOn && !d) { run.dreun = { n: 0, hz: 0 }; applyAll(t); INST.drop(master, t, .9); flash(t, 1); if (run.bars.length) run.bars[run.bars.length - 1][3] = 1; }
  else if (s === 0 && d) { if (!dreunOn) { run.dreun = null; applyAll(t); return false; } d.n++; }
  if (!run.dreun) return dreunOn && s >= 14;
  if (b && abs - b.abs >= 16) return false;                                                                                        // tijdens een opbouw zakt hij weg, na de klap is hij er weer
  dreunPlay(key, s, run.dreun.n, t + (s % 2 ? sd * DIRS[key].swing * .45 : 0), sd, bar); return false;
}
function dreunTap() {                // aan blijft aan; buiten de jam hoor je één maat
  if (run) { dreunOn = !dreunOn; return; }
  wake(); openUp(); hush(now()); const sd = 15 / T.bpm, t = now() + .06; for (let s = 0; s < 16; s++) dreunPlay(key, s, 0, t + s * sd, sd, 0, true);
}
function startBuild(abs, t) {        // ruis en toon die blijven klimmen zolang je vasthoudt
  const ac = K.ac, g = ac.createGain(), n = ac.createBufferSource(), f = ac.createBiquadFilter(), o = ac.createOscillator(), og = ac.createGain(), bar4 = 240 / T.bpm * 4;
  const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = buf; n.loop = true; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(8500, t + bar4);
  o.type = 'sawtooth'; const r = 440 * Math.pow(2, (DIRS[key].root + 12 - 69) / 12); o.frequency.setValueAtTime(r, t); o.frequency.exponentialRampToValueAtTime(r * 8, t + bar4); og.gain.value = .22;
  g.gain.setValueAtTime(.02, t); g.gain.linearRampToValueAtTime(.34, t + bar4); n.connect(f); f.connect(g); o.connect(og); og.connect(f); g.connect(master.music); g.connect(master.rev); n.start(t); o.start(t);
  run.build = { abs, t, g, stop: [n, o] };
}
function endBuild(t, drop) {
  const b = run.build; if (!b) return; run.build = null;
  b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, .008); b.stop.forEach(x => x.stop(t + .1));
  const f = K.audio.ten.frequency; f.cancelScheduledValues(t); f.setValueAtTime(10, t);
  if (drop) { INST.drop(master, t, clamp((t - b.t) / 8, .3, 1)); flash(t, 1); }
}
const flashes = []; const flash = (t, v) => flashes.push([t, v]);
function tick() {
  if (!run || run.over) return;
  if (now() - run.nextT > .4) run.nextT = now() + .05;                                 // lag het tabblad stil: niet alles tegelijk inhalen
  while (run.nextT < now() + LOOK) {
    if (state === 'sluit' && run.step % 16 === 0 && run.step > 0) { close(run.nextT); return; }
    const sd = 15 / T.bpm; step(run.step, run.nextT, sd); run.times.push([run.nextT, run.step]); if (run.times.length > 64) run.times.shift();
    run.step++; run.nextT += 15 / T.bpm;
  }
}
function openUp() {                 // na een slot of herstart staan de kranen dicht
  const ac = K.ac;
  for (const k of ['drum', 'music', 'rev', 'dly']) { const g = master[k].gain; g.cancelScheduledValues(0); g.setValueAtTime(1, ac.currentTime); }
  const f = K.audio.sweep.frequency; f.cancelScheduledValues(0); f.setValueAtTime(20000, ac.currentTime); K.audio.ten.frequency.cancelScheduledValues(0); K.audio.ten.frequency.setValueAtTime(10, ac.currentTime); applyAll(0);
}
function begin() {                  // tijdens het spelen: opnieuw opbouwen vanaf een paar intro-klanken, met al je bijstellingen
  if (run) { for (const s of shapes) s.on = s.g === key && INTRO[key].includes(s.type); if (!sel.on) sel = byId(key, INTRO[key][0]); endBuild(now(), false); for (const s of shapes) vis.layer(s).pq.length = 0; if (rec && !rec.closed) { rec.quiet = true; recStop(now()); } pending = null; }
  dreunOn = false; wake(); const ac = K.ac, t = ac.currentTime + .12;
  openUp(); preview(null); hush(now());
  run = { step: 0, nextT: t, t0: t, bars: [], times: [], build: null, hak: null }; strip = run.bars; state = 'speelt'; $('klaar').hidden = true; $('band').pause();
  do1('begin'); applyAll(0); recStart(t); INST.impact(master, t, .5); flash(t, 1);
}
let fresh = null; const snap = () => JSON.stringify(shapes, (k, v) => ['x', 'y', 'n', 'hl', 'spot', 'hz', 'skip', 'since', 'tune', 'mijn', 'eigen', 'v', 'gate', 'out'].includes(k) ? undefined : v), dirty = () => state !== 'stil' || snap() !== (fresh = fresh || snap()) || T.raw !== .5 || T.bpm !== DIRS[EERST].bpm;
function restart() {                 // terug naar een schone machine; wat je al had gejamd blijft bewaard als laatste opname
  if (run) {
    const t = now(); endBuild(t, false); for (const k of ['drum', 'music', 'rev', 'dly']) { const x = master[k].gain; x.cancelScheduledValues(t); x.setTargetAtTime(0, t, .04); }
    if (rec && !rec.closed) { rec.quiet = true; recStop(t + .5); }
  }
  if (K.ac) hush(now()); run = null; pending = null; dreunOn = false; strip = []; state = 'stil'; for (const k in pads) pads[k] = 0; ptr.clear();
  JSON.parse(fresh || snap()).forEach((o, i) => { Object.assign(shapes[i], o); vis.layer(shapes[i]).pq.length = 0; }); freshTunes(); fresh = snap(); preview(null); for (const k of DIR_ORDER) genres[k].vol = .7; sel = byId(EERST, 'perc'); front = EERST;
  T.bpm = DIRS[EERST].bpm; setRaw(.5); findKey(); if (K.ac) { applyAll(); delays(); flash(now(), .7); }
}
function finish() { if (state === 'speelt') { state = 'sluit'; for (const k in pads) pads[k] = 0; } }
function close(t) {                  // het slot: laatste klap, akkoord dat uitklinkt, geluid gaat dicht
  endBuild(t, false); run.over = true; run.endT = t; hush(t); const ac = K.ac;
  for (const s of shapes) { const c = chan.get(s); for (const g of [c.a.g, c.b.g, c.rv, c.dl]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .05); } }
  INST.ending(master, t); flash(t, 1); recStop(t + 4.2);
}

/* ================= 4. opname en mp3 ================= */
let worker = null, workerOK = false, rec = null, take = null, inline = null;
try { worker = new Worker('mp3-werker.js'); worker.onmessage = e => { if (e.data.pong) workerOK = true; if (e.data.blob) done(e.data.blob); }; worker.onerror = () => { workerOK = false; }; worker.postMessage({ ping: 1 }); } catch (e) { worker = null; }
let recReady = null;
function initRec() {
  const ac = K.ac, mute = ac.createGain(); mute.gain.value = 0; mute.connect(ac.destination);
  const script = () => { const sp = ac.createScriptProcessor(4096, 2, 2); let f = -1;     // oudere browsers
    sp.onaudioprocess = e => { if (f < 0) f = Math.round(ac.currentTime * ac.sampleRate); const L = e.inputBuffer.getChannelData(0).slice(), R = e.inputBuffer.getChannelData(1).slice(); onAudio(f, L, R); f += L.length; };
    K.out.connect(sp); sp.connect(mute); };
  if (!ac.audioWorklet) { script(); return; }
  recReady = ac.audioWorklet.addModule('opname.js').then(() => { const n = new AudioWorkletNode(ac, 'opname', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' }); n.port.onmessage = e => onAudio(...e.data); K.out.connect(n); n.connect(mute); }).catch(script);
}
function recStart(t) {
  const sr = K.ac.sampleRate; let half = sr > 48000 ? Math.ceil(sr / 48000) : 1;              // mp3 kent hooguit 48 kHz
  if (rec && !rec.closed) endRec();
  rec = { from: Math.round((t - .03) * sr), to: Infinity, half, strip, rate: Math.round(sr / half), frames: 0, worker: workerOK, buf: [] };
  if (rec.worker) worker.postMessage({ start: rec.rate });
}
function recStop(t) { rec.name = `${key}-${T.bpm}bpm`; rec.to = Math.round(t * K.ac.sampleRate); }
function onAudio(f, L, R) {
  if (!rec || rec.closed) return; const n = L.length, a = clamp(rec.from - f, 0, n), b = clamp(rec.to - f, 0, n);
  if (b > a) {
    L = L.slice(a, b); R = R.slice(a, b);
    if (rec.half > 1) { const h = rec.half, d = x => { const o = new Float32Array(Math.floor(x.length / h)); for (let i = 0; i < o.length; i++) { let s = 0; for (let j = 0; j < h; j++) s += x[i * h + j]; o[i] = s / h; } return o; }; L = d(L); R = d(R); }
    const fi = rec.to - Math.round(.5 * K.ac.sampleRate) - f;                                    // laatste halve seconde zacht weg
    if (fi < n) for (let i = 0; i < L.length; i++) { const g = clamp((rec.to - f - a - i * rec.half) / (.5 * K.ac.sampleRate), 0, 1); L[i] *= g; R[i] *= g; }
    rec.frames += L.length;
    if (rec.worker) worker.postMessage({ L, R }, [L.buffer, R.buffer]); else rec.buf.push([L, R]);
  }
  if (f + n >= rec.to) endRec();
}
const recs = []; function endRec() { rec.closed = true; recs.push(rec); if (rec.worker) worker.postMessage({ klaar: 1 }); else encodeHere(rec); }
async function encodeHere(r) {       // zonder eigen draad: hier, in hapjes
  if (!window.lamejs) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lamejs.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const e = new window.lamejs.Mp3Encoder(2, r.rate, 192), out = [], i16 = f => Int16Array.from(f, v => clamp(v, -1, 1) * 32767); let t = performance.now();
  for (const [L, R] of r.buf) { const b = e.encodeBuffer(i16(L), i16(R)); if (b.length) out.push(new Uint8Array(b)); if (performance.now() - t > 14) { await new Promise(q => setTimeout(q)); t = performance.now(); } }
  const b = e.flush(); if (b.length) out.push(new Uint8Array(b)); done(new Blob(out, { type: 'audio/mpeg' }));
}
function done(blob) {
  const rec = recs.shift(); if (rec.quiet && rec.frames < rec.rate * 8) return;        // valse start: niet bewaren
  if (take) URL.revokeObjectURL(take.url);
  const d = new Date(), z = n => String(n).padStart(2, '0');
  take = { blob, url: URL.createObjectURL(blob), secs: rec.frames / rec.rate, strip: rec.strip, name: `terror-${rec.name}-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.mp3` };
  $('band').src = take.url; if (rec.quiet) return; state = 'klaar'; run = null; $('klaar').hidden = false;
}
const band = $('band'), icon = () => $('luisterP').setAttribute('d', band.paused ? 'M7 4l13 8-13 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z');
band.onplay = band.onpause = band.onended = icon;
$('luister').onclick = () => band.paused ? band.play() : band.pause();
$('opnieuw').onclick = () => { band.pause(); $('klaar').hidden = true; restart(); };   // de laatste opname blijft terug te halen via het schijfje
$('bewaar').onclick = async () => {
  if (!take) return;
  try {
    const f = new File([take.blob], take.name, { type: 'audio/mpeg' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = take.url; a.download = take.name; document.body.appendChild(a); a.click(); a.remove();
};

/* ================= 5. indeling ================= */
const cv = $('cv'), scene = document.createElement('canvas'), map = document.createElement('canvas'), mg = map.getContext('2d');
const lens = window.LENS ? LENS(cv, scene, map) : null, vel = (lens ? scene : cv).getContext('2d'); let g = vel;      // zonder WebGL: gewoon direct tekenen
let W = 1, H = 1, dpr = 1; const tikscherm = matchMedia('(pointer: coarse)').matches,
  // standen: scherpte, zoveel tekenbeurten per lensbeeld, hoogste aantal beelden per seconde, en hoeveel monsters de lens neemt
  STAND = [{ s: 2, om: 1, fps: 75, n: 18, g: 10 }, { s: 1.35, om: 2, fps: 60, n: 8, g: 4 }, { s: 1.1, om: 1, fps: 30, n: 6, g: 3 }, { s: .8, om: 1, fps: 30, n: 4, g: 1 }], maatje = { f: [], beurt: 0, toen: 0, bu: 0 }; let stand = tikscherm ? 1 : 0;
const S = { t: 0, r: 0, b: 0, l: 0 }, G = {}, view = { z: 1, x: 0, y: 0 };
const SPOT = { stem: [.02, -.62], kick: [-.54, -.03], knal: [0, .62], bas: [.08, 0], akkoord: [.64, 0], klap: [-.46, -.5], tik: [.47, -.5], perc: [-.44, .47], melodie: [.44, .46] };
for (const s of shapes) { const r = K.rngFrom('plek' + s.id); s.spot = [SPOT[s.type][0] + (r() - .5) * .14, SPOT[s.type][1] + (r() - .5) * .2]; s.n = r() * 9; s.hl = 0; }
function resize() {
  W = innerWidth; H = innerHeight; const c = getComputedStyle($('safe')); S.t = parseFloat(c.paddingTop) || 0; S.r = parseFloat(c.paddingRight) || 0; S.b = parseFloat(c.paddingBottom) || 0; S.l = parseFloat(c.paddingLeft) || 0;
  dpr = Math.min(Math.max(1, devicePixelRatio || 1), STAND[stand].s, Math.sqrt(1.9e6 / (W * H))); if (lens) lens.stand(STAND[stand].n, STAND[stand].g); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); scene.width = cv.width; scene.height = cv.height;
  map.width = 192; map.height = Math.max(32, Math.round(192 * H / W));
  const tall = W < H * .95, top = S.t + 10, bot = H - S.b - 10, old = G.cells || {}; G.tall = tall; G.cells = {};
  const dr = clamp(Math.min(W, H) * .055, 21, 30), cell = (k, x, y, rx, ry) => { G.cells[k] = { hx: x, hy: y, x, y, rx, ry, k: old[k] ? old[k].k : .9 }; };
  G.tempo = { x: S.l + dr + 22, y: top + dr + 4, r: dr }; G.raw = { x: W - S.r - dr - 24, y: top + dr + 8, r: dr };
  G.strip = { x0: G.tempo.x + dr + 18, x1: G.raw.x - dr - 18, y: top + dr + 4 };
  const y0 = top + dr * 2 + 16, usable = bot - y0;
  if (tall) {
    const rowH = usable * .235, mr = Math.min(W * .105, usable * .052), my = y0 + mr + 2;      // één genre in beeld; de andere twee zijn kleine bellen erboven
    G.slots = { big: [W * .5, y0 + mr * 2 + 16 + (rowH * 2 - mr * 2 - 10) * .5, W * .43, (rowH * 2 - mr * 2 - 14) * .5], mini: [.3, .7].map((u, i) => [W * u, my + [2, -3][i], W * .13, mr]) }; DIR_ORDER.forEach(k => cell(k, ...slotOf(k)));
    const pR = Math.min(W * .225, usable * .13), cy = y0 + rowH * 2 + pR + 22; G.ring = { x: pR + 26, y: cy, r: pR };
    const sx = G.ring.x + pR + 46, sw = (W - 24 - sx) / 3; G.slid = [0, 1, 2, 3].map(i => ({ x: sx + sw * i, y0: cy - pR * .9 + [6, -5, 3, -2][i], y1: cy + pR * .72 + [0, 7, -4, 5][i] }));
    const yb = bot - Math.min(40, W * .1), sy = (cy + pR + yb - 44) / 2 + 6; G.again = { x: W * .14, y: sy + 3, r: 19 }; G.dreun = { x: W * .5, y: sy - 3, r: Math.min(42, W * .1) };
    const pr = Math.min(28, W * .066), xs = [.09, .245, .755, .91]; G.pads = ['bouw', 'hak', 'gat', 'mond'].map((k, i) => ({ k, x: W * xs[i], y: yb - 4 + [4, -5, -3, 5][i], r: pr })); G.begin = { x: W * .405, y: yb - 1, r: Math.min(34, W * .079) }; G.stop = { x: W * .597, y: yb - 8, r: Math.min(35, W * .083) };
  } else {
    const rowH = usable * .53; DIR_ORDER.forEach((k, i) => cell(k, W * (i + .5) / 3 + [0, 4, -6][i], y0 + rowH * .5 + [-.04, .035, -.03][i] * rowH, Math.min(W * .145, rowH * .72), rowH * .41));
    const py = y0 + rowH + usable * .245, pR = Math.min(usable * .19, W * .12); G.ring = { x: W * .43, y: py, r: pR };
    const sx = G.ring.x + pR + 56, gap = Math.min(56, W * .045); G.slid = [0, 1, 2, 3].map(i => ({ x: sx + gap * i, y0: py - pR * .9 + [10, -6, 4, -9][i], y1: py + pR * .85 + [-4, 8, -7, 5][i] }));
    const pr = Math.min(34, usable * .07), px = W * .12; G.pads = ['bouw', 'hak', 'gat', 'mond'].map((k, i) => ({ k, x: px + (i % 2 ? 1 : -1) * pr * 1.4 + [0, 6, 9, -3][i], y: py + (i > 1 ? 1 : -1) * pr * 1.32 + [4, -6, 2, 9][i], r: pr }));
    G.dreun = { x: W * .838, y: py + usable * .145, r: Math.min(48, usable * .078) }; G.begin = { x: W * .785, y: py - usable * .045 + 6, r: Math.min(46, usable * .1, W * .045) }; G.stop = { x: W * .89, y: py - usable * .045 - 6, r: Math.min(52, usable * .112, W * .05) }; G.again = { x: G.stop.x + G.stop.r * 1.35, y: G.stop.y + G.stop.r * 1.12, r: Math.max(17, G.stop.r * .38) };
  }
  place(0, 1);
}
let front = EERST; const slotOf = k => k === front ? G.slots.big : G.slots.mini[DIR_ORDER.filter(x => x !== front).indexOf(k)], mini = k => G.tall && k !== front;
function place(pt, e) {              // de bellen ademen; wie leidt komt naar voren, wie zwijgt zakt weg
  for (const k of DIR_ORDER) { const c = G.cells[k], lit = shapes.some(s => s.g === k && s.on), to = G.tall ? (k === front ? 1 : lit ? 1.06 : .94) : k === key && lit ? 1.13 : lit ? 1 : .88; if (G.tall) { const q = slotOf(k), u = Math.min(1, e * 1.6); c.hx += (q[0] - c.hx) * u; c.hy += (q[1] - c.hy) * u; c.rx += (q[2] - c.rx) * u; c.ry += (q[3] - c.ry) * u; } c.k += (to - c.k) * e; const m = G.tall ? c.rx * c.k + 6 : c.rx * c.k * 1.12 + 8; c.x = clamp(c.hx, m, W - m) + Math.sin(pt * .31 + c.hx) * 3; c.y = c.hy + Math.sin(pt * .37 + c.hx * 2) * 4; }
  for (const s of shapes) { const c = G.cells[s.g], lv = vis.layer(s); s.x = c.x + s.spot[0] * c.rx * c.k; s.y = c.y + s.spot[1] * c.ry * c.k - s.pitch / 12 * c.ry * .12; lv.x = s.x; lv.y = s.y; lv.spawn = 1; }
}
const shapeR = s => { const c = G.cells[s.g]; return Math.min(c.rx * .23, c.ry * .25) * c.k * (.5 + s.size * .85) * (s.type === 'tik' || s.type === 'melodie' ? .9 : 1); };
const PA = p => -Math.PI / 2 + p / 12 * 2.45;                       // toon → hoek
const unview = (x, y) => [(x - view.x) / view.z + view.x, (y - view.y) / view.z + view.y];   // schermpunt → punt in het ingezoomde beeld

/* ================= 6. beeld ================= */
const zacht = matchMedia('(prefers-reduced-motion: reduce)').matches, oog = { x: 0, w: 0 }, fx = { k: 0, tot: 0, duur: 1, x: 0, y: 0, laatst: 0, tel: -1 }, vliegers = [];
let fl = 0, last = 0, dim = 0, shake = 0, NOW = 0, hover = null, chopV = 0, gatV = 0;
const links = new Map(), foc = { v: 0, set: new Set() };
function withDir(k, fn) { const o = T.dir; T.dir = k; try { fn(); } finally { T.dir = o; } }
// vrije vormen: elke ronding krijgt een eigen, langzaam bewegende afwijking
const wob = (a, s) => 1 + .07 * Math.sin(2 * a + s * 1.7 + NOW * .5) + .05 * Math.sin(3 * a - s * 2.3 - NOW * .37) + .025 * Math.sin(5 * a + s * 3.1 + NOW * .6);
function blob(x, y, r, s, sx = 1, sy = 1) {
  const N = r < 9 ? 10 : r < 40 ? 18 : 34, P = []; for (let i = 0; i < N; i++) { const a = i / N * TAU, q = r * wob(a, s); P.push([x + Math.cos(a) * q * sx, y + Math.sin(a) * q * sy]); }
  g.beginPath(); for (let i = 0; i <= N; i++) { const a = P[i % N], b = P[(i + 1) % N], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; i ? g.quadraticCurveTo(a[0], a[1], mx, my) : g.moveTo(mx, my); } g.closePath();
}
function fillBlob(x, y, r, s, col) { if (r <= 0) return; blob(x, y, r, s); g.fillStyle = col; g.fill(); }
function bead(x, y, r, c, s) { if (r <= 0) return; const q = g.createRadialGradient(x - r * .35, y - r * .4, 0, x, y, r * 1.15); q.addColorStop(0, rgba(mixc(c, W3, .85))); q.addColorStop(.35, rgba(c)); q.addColorStop(1, rgba(mixc(c, K3, .6))); blob(x, y, r, s); g.fillStyle = q; g.fill(); }
function warc(x, y, r, a0, a1, lw, col, s) { const n = Math.max(3, Math.ceil(Math.abs(a1 - a0) * 9)); g.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, q = r * wob(a, s); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.lineWidth = lw; g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; g.stroke(); }
const onArc = (b, r, a, s) => [b.x + Math.cos(a) * r * wob(a, s), b.y + Math.sin(a) * r * wob(a, s)];
function glow(x, y, r, c, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(c, a)); q.addColorStop(1, rgba(c, 0)); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
// een draad tussen knop en wat die beïnvloedt; er stroomt licht van de knop naar het doel
function cord(a, b, n, amp) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d; return u => { const e = Math.sin(u * Math.PI), o = e * (Math.sin(n) * d * .13 + amp * Math.sin(u * d / 34 + n * 3 + NOW * 1.3)); return [a.x + dx * u + nx * o, a.y + dy * u + ny * o]; }; }
function tether(a, b, c, v, n, live) {
  const f = cord(a, b, n, 5), N = 26; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= N; i++) g.lineTo(...f(i / N));
  g.strokeStyle = rgba(c, .2 * v); g.lineWidth = 11 * v + 2; g.stroke(); g.strokeStyle = rgba(mixc(c, W3, .25), .85 * v); g.lineWidth = 1 + 2 * v; g.stroke();
  if (live) for (let i = 0; i < 5; i++) { const u = (NOW * .9 + i / 5) % 1, [x, y] = f(u); fillBlob(x, y, (3 + 3 * Math.sin(u * Math.PI)) * v, i + n, rgba(mixc(c, W3, .7), v)); }
}
// waar werkt deze knop op in?
function influence(h) {
  if (!h) return null; const lit = shapes.filter(s => s.on), top = G.cells, all = DIR_ORDER.map(k => ({ x: top[k].x, y: top[k].y - top[k].ry * top[k].k * .8, g: k })), R = G.ring;
  if (['toon', 'stap', 'speel', 'teken', 'wissel'].includes(h.k)) return { id: h.k, a: R, to: [sel], set: [sel] };
  if (h.k === 'schuif') { const b = G.slid[h.i]; return { id: 's' + h.i, a: { x: b.x, y: headY(h.i) }, to: [sel], set: [sel] }; }
  if (h.k === 'shape') return { id: 'vorm', a: h.s, to: [], set: [h.s], soft: 1 };
  if (h.k === 'tempo' || h.k === 'raw') return { id: h.k, a: G[h.k], to: all, set: lit };
  if (h.k === 'pad') { const a = G.pads.find(p => p.k === h.p); if (h.p === 'mond') return { id: h.p, a, to: [top[key]], set: lit }; const q = h.p === 'gat' ? lit.filter(s => DRUMS[s.type]) : lit; return { id: h.p, a, to: q, set: h.p === 'gat' ? lit.filter(s => !DRUMS[s.type]) : q }; }
  if (h.k === 'dreun') return { id: 'dreun', a: G.dreun, to: [top[key]], set: lit };
  return null;
}
function head() {                    // waar in de maat zijn we (0..16)
  if (!run) return null; const t = now(); let h = null; for (const x of run.times) if (x[0] <= t) h = x; return h ? (h[1] % 16) + clamp((t - h[0]) / (15 / T.bpm), 0, 1) : 0;
}
const buildU = t => run && run.build ? clamp((t - run.build.t) / (960 / T.bpm), 0, 1) : 0;
function frame() {
  requestAnimationFrame(frame); tick();
  const pt = performance.now() / 1000, q0 = STAND[stand], gat = pt - maatje.toen; if (gat < 1 / q0.fps - .004 || W < 60 || H < 60) return; maatje.toen = pt;      // een 120Hz-scherm hoeft niet alles dubbel te doen
  if (gat < .25) { maatje.f.push(gat); if (maatje.f.length >= 60) { const m = maatje.f.sort((x, y) => x - y)[36]; maatje.f = []; if (stand < 3 && m > 1.35 / Math.min(60, q0.fps)) { stand++; resize(); } } }   // hapert het, dan een stand lichter
  if (lens && q0.om > 1 && ++maatje.beurt % q0.om) { lensBeeld(pt, maatje.bu, true); return; }      // tussenbeeld: alleen schudden, golven en korrel; het tekenwerk blijft staan
  const raw = pt - (last || pt), dt = Math.min(.05, raw); last = pt; NOW = pt;
  const t = now(), k60 = dt * 60, ez = v => 1 - Math.pow(1 - v, k60);
  for (const s of shapes) { const lv = vis.layer(s);
    while (lv.pq.length && lv.pq[0][0] <= t) { const v = lv.pq.shift()[1]; if (s.on) { lv.pulse = Math.max(lv.pulse, v); lv.hitAt = pt; lv.hits = (lv.hits || 0) + 1; if (KICKS[s.type]) { shake = Math.max(shake, .35 + s.size * .65); vis.sec(genres[s.g].cell).bump = 1; } } }
    lv.pulse *= Math.pow(s.type === 'akkoord' || s.type === 'bas' ? .93 : .82, k60); lv.tt += dt * (s.on && state === 'speelt' ? .25 + lv.pulse * 2.6 : .12); lv.stx *= Math.pow(.8, k60); lv.sty *= Math.pow(.8, k60); }
  shake *= Math.pow(.84, k60); fl = 0; for (let i = flashes.length - 1; i >= 0; i--) { const e = t - flashes[i][0]; if (e > 1.2) flashes.splice(i, 1); else if (e >= 0) fl = Math.max(fl, flashes[i][1] * Math.pow(1 - e / 1.2, 2)); }
  dim += ((state === 'klaar' ? 1 : 0) - dim) * ez(.12); chopV += ((run && run.hak ? 1 : 0) - chopV) * ez(.35); gatV += ((pads.gat && run ? 1 : 0) - gatV) * ez(.16);
  dreunBeat(t, k60, ez); place(pt, ez(.08)); coachStep(pt, dt);
  // wat wordt er nu aangeraakt, en waar werkt dat op?
  const held = [...ptr.values()].filter(d => d.k !== 'carry'), act = held.length ? held.map(d => [influence(d), 1]) : hover && !ptr.size && state !== 'klaar' ? [[influence(hover), .6]] : [];
  if (coach && coach.show && coach.p && coach.p.link && coach.u > .3 && coach.u < .8 && !held.length) act.push([influence(coach.p.link), .8]);   // ook het voordoen laat de draad oplichten
  for (const k in pads) if (pads[k] && !held.some(d => d.p === k)) act.push([influence({ k: 'pad', p: k }), 1]);
  let want = 0; const seen = new Set(), marked = new Set(), next = new Set();
  for (const [f, v] of act) if (f) {
    if (!f.soft || held.length) { want = Math.max(want, f.soft ? .5 : v); f.set.forEach(s => next.add(s)); if (f.set.length === 1) marked.add(f.set[0]); }
    f.to.forEach((b, i) => { const id = f.id + ':' + (b.id || b.g || i), q = links.get(id); seen.add(id); links.set(id, { v: q ? q.v : 0, a: f.a, b, want: v, n: i * 1.9 + f.id.length }); });
  }
  if (want) foc.set = next; foc.v += (want - foc.v) * ez(.14);
  for (const [id, q] of links) { q.v += ((seen.has(id) ? q.want : 0) - q.v) * ez(.16); if (q.v < .02 && !seen.has(id)) links.delete(id); }
  for (const s of shapes) s.hl += ((marked.has(s) ? 1 : 0) - s.hl) * ez(.18);
  // camera: duikt naar het leidende genre, veert op de kick, kruipt dichterbij tijdens een opbouw
  const hd = head(), L = STYLE[key], bu = buildU(t), lead = G.cells[key], cz = 1 + shake * .034 + bu * .11 + fl * .085 + foc.v * .01 + (run ? .012 + .01 * Math.sin(pt * .4) : 0);
  view.z += (cz - view.z) * ez(.4); view.x += (lerp(W / 2, lead.x, .25) - view.x) * ez(.05); view.y += (lerp(H / 2, lead.y, .4) - view.y) * ez(.05);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; K.setRim(mixc(L.glow, W3, .35)); oog.x += (oog.w - oog.x) * ez(.06); K.background(g, W, H, pt, (oog.x + Math.sin(pt * .2) * .4) * W * 1.4, G.tall); director(pt, t);
  g.setTransform(dpr * view.z, 0, 0, dpr * view.z, view.x * (1 - view.z) * dpr, view.y * (1 - view.z) * dpr);
  drawCords(); for (const k of DIR_ORDER) if (mini(k)) drawMini(k, hd, pt, t); else drawGenre(k, hd, pt, t);
  const sc = mixc(STYLE[sel.g].col[sel.type], W3, .15); if (!mini(sel.g)) tether(G.ring, sel, sc, .3, 2, false);                        // gekozen vorm hangt altijd zichtbaar aan de ring
  for (const [id, q] of links) if (q.v > .02) tether(q.a, q.b, /^(s\d|toon|stap|speel|teken|wissel)/.test(id) ? sc : id.startsWith('raw') ? C.hot : id.startsWith('tempo') ? C.lemon : mixc(L.glow, W3, .3), q.v, q.n, true);
  vliegen(pt); drawCrowd(pt); drawStrip(t, pt); drawSliders(sc); drawRing(hd, pt); drawDials(pt); drawDreun(pt); drawPads(pt, t);
  if (dim > .01) { g.fillStyle = `rgba(5,1,12,${dim * .8})`; g.fillRect(-50, -50, W + 100, H + 100); if (state === 'klaar') drawStrip(t, pt, true); }
  drawStop(pt, t);
  for (const d of ptr.values()) if (d.k === 'carry') { const to = d.to && (d.to.k === 'shape' ? d.to.s : d.to.k === 'ring' ? G.ring : d.to.k === 'cell' && d.s ? byId(d.to.g, d.s.type) : null); if (to && to !== d.s) tether(d, to, d.s ? STYLE[d.s.g].col[d.s.type] : C.mint, 1, 1, true); drawShape(d.s, d.x, d.y, 30); }
  if (fl > .01) { g.globalCompositeOperation = 'lighter'; g.fillStyle = rgba(mixc(L.glow, W3, .4), fl * .42); g.fillRect(-50, -50, W + 100, H + 100); g.globalCompositeOperation = 'source-over'; }
  drawCoach(pt);
  maatje.bu = bu; if (lens) { paintMap(bu); lensBeeld(pt, bu, false); }
}
function lensBeeld(pt, bu, zelfde) {
  const L = STYLE[key], sh = (shake * (1.8 + T.raw * 4) + thump * 4.5 + bu * bu * 4) * (zacht ? .2 : 1) * clamp(W / 900, .6, 1), q = fx.k && pt < fx.tot; lens({ shk: [Math.sin(pt * 71) * sh, Math.cos(pt * 59 + 1) * sh], rol: Math.sin(pt * 47) * sh * .0011, gloed: .42 + shake * .2 + fl * .4, fk: q ? fx.k : 0, fa: q ? clamp((fx.tot - pt) / fx.duur * 1.6, 0, 1) * (zacht ? .07 : .2) : 0, fp: [fx.x, fx.y], k1: L.glow.map(v => v / 255), k2: L.neb[1].map(v => v / 255),  res: [W, H], mid: [view.x, view.y], t: pt % 600, grain: .07 + T.raw * T.raw * .3 + bu * .4 + shake * .06 * T.raw + gatV * .12, disp: 2 + T.raw * 1.6 + shake * T.raw * 2.2, chop: chopV, chroma: shake * T.raw * 2.4 + bu * 1.5 + fl * 4 + chopV * 2.2, zoom: bu * .07 + fl * .16 + shake * .012, far: clamp(Math.min(W, H) / 36, 11, 24) }, zelfde);
}
// een kleine bel is een plaatje dat af en toe ververst wordt; op dit formaat zie je het verschil niet
const plaatjes = {};
function drawMini(k, hd, pt, t) {
  const c = G.cells[k], bezig = pending === k || drops().has(k), om = bezig ? 1 : shapes.some(s => s.g === k && s.on) ? 2 : 6, q = plaatjes[k] || (plaatjes[k] = { v: document.createElement('canvas'), n: DIR_ORDER.indexOf(k) * 2, rx: 0 });
  if (++q.n >= om || Math.abs(c.rx / q.rx - 1) > .1 || q.d !== dpr) {
    q.n = 0; q.d = dpr; q.rx = c.rx; q.mx = c.rx * 1.5; q.my = c.ry * 1.6; const w = Math.ceil(q.mx * 2 * dpr), h = Math.ceil(q.my * 2 * dpr), x = q.v.getContext('2d');
    if (q.v.width !== w || q.v.height !== h) { q.v.width = w; q.v.height = h; } x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.setTransform(dpr, 0, 0, dpr, (q.mx - c.x) * dpr, (q.my - c.y) * dpr);
    g = x; try { drawGenre(k, hd, pt, t); } finally { g = vel; }
  }
  const u = c.rx / q.rx; g.globalAlpha = 1; g.drawImage(q.v, c.x - q.mx * u, c.y - q.my * u, q.mx * 2 * u, q.my * 2 * u);
}
/* ---- onverwacht: op de tel, maar je weet niet wanneer en niet wat. Alleen in het donker eromheen, zodat je blijft zien wat je doet; nooit sneller dan ongeveer twee keer per seconde ---- */
function flits(v = 1) { if (NOW - fx.laatst < .6) return; fx.laatst = NOW; fx.k = (fx.k + (Math.random() * 3 | 0)) % 4 + 1; fx.duur = (.35 + Math.random() * .5) * (v > .8 ? 1.3 : 1); fx.tot = NOW + fx.duur; fx.x = (Math.random() - .5) * .7; fx.y = (Math.random() - .5) * .6; }
function vlieg() { const l = shapes.filter(s => s.on); if (vliegers.length > 1 || !l.length) return; vliegers.push({ s: l[Math.random() * l.length | 0], t: NOW, a: Math.random() * TAU, d: .9 + Math.random() * .5 }); }
function director(pt, t) {
  if (!run || run.over || !run.times.length) { fx.tel = -1; return; } if (fl > .6) flits(fl); let st = -1; for (const x of run.times) if (x[0] <= t) st = x[1]; const tel = st >> 2; if (st < 0 || tel === fx.tel) return; fx.tel = tel;
  const gek = (.04 + T.raw * .08 + (run.dreun ? .12 : 0) + buildU(t) * .2 + (tel % 8 === 7 ? .14 : 0)) * (zacht ? .3 : 1), d = Math.random(); if (d < gek) flits(); else if (d < gek * 1.7) vlieg();
}
function vliegen(pt) {               // een klinkende vorm die vlak langs de camera scheert
  for (let i = vliegers.length - 1; i >= 0; i--) { const q = vliegers[i], u = (pt - q.t) / q.d; if (u >= 1) { vliegers.splice(i, 1); continue; } const e = u * u, m = Math.min(W, H); g.save(); g.translate(W / 2 + Math.cos(q.a) * W * (.08 + e * .7), H * .42 + Math.sin(q.a) * H * (.06 + e * .6)); g.rotate(u * 3); g.globalAlpha = Math.sin(u * Math.PI) * .55; drawShape({ ...q.s, room: 0, pitch: 0 }, 0, 0, m * (.02 + e * .3)); g.restore(); }
}
// de scherptekaart: wat telt is scherp, de rest raakt uit beeld
const near2 = k => hover && (hover.g === k || (hover.s && hover.s.g === k));
const sblur = s => clamp((mini(s.g) ? .02 : s.on ? Math.max(0, .5 - s.filt) * 1.7 : near2(s.g) ? .06 : coachOn('aan') && s.g === key ? .03 : .27) + (DRUMS[s.type] ? gatV * .9 : 0) + foc.v * (foc.set.has(s) ? 0 : .42), 0, 1);
const snoise = s => s.on ? Math.max(0, s.filt - .5) * .9 + Math.max(0, s.edge - .55) * .5 : 0;
function spot(x, y, r, b, n, w) { const k = map.width / W, X = ((x - view.x) * view.z + view.x) * k, Y = ((y - view.y) * view.z + view.y) * k, q = mg.createRadialGradient(X, Y, 0, X, Y, r * k), c = `${clamp(b, 0, 1) * 255 | 0},${clamp(n, 0, 1) * 255 | 0},${clamp(w, 0, 1) * 255 | 0}`; q.addColorStop(0, `rgba(${c},1)`); q.addColorStop(.68, `rgba(${c},1)`); q.addColorStop(1, `rgba(${c},0)`); mg.fillStyle = q; mg.beginPath(); mg.arc(X, Y, r * k, 0, TAU); mg.fill(); }
function paintMap(bu) {
  const b0 = clamp(.16 + bu * .7, 0, 1); mg.fillStyle = `rgb(${b0 * 255 | 0},0,${bu * 60 | 0})`; mg.fillRect(0, 0, map.width, map.height);
  for (const k of DIR_ORDER) { const c = G.cells[k], lit = shapes.some(s => s.g === k && s.on), b = (mini(k) || (G.tall && k === front) ? 0 : k === key && lit ? 0 : lit ? .08 : near2(k) ? .05 : .17) + foc.v * .17 + bu * (k === key ? .1 : .6); spot(c.x, c.y, Math.max(c.rx, c.ry) * c.k * 1.12, b, 0, vis.sec(genres[k].cell).bump * .25); }
  for (const s of [...shapes].sort((a, b) => a.hl - b.hl || a.on - b.on)) if (!mini(s.g)) spot(s.x, s.y, shapeR(s) * 1.9, sblur(s), snoise(s), s.edge * vis.layer(s).pulse * .5);
  const R = G.ring; spot(R.x, R.y, R.r * 1.5, 0, 0, 0); spot(R.x, R.y, R.r * .62, sel.filt < .5 ? (.5 - sel.filt) * 1.7 : 0, snoise(sel), sel.edge * .25);
  G.slid.forEach(b => spot(b.x, (b.y0 + b.y1) / 2, (b.y1 - b.y0) * .72, 0, 0, 0)); spot(G.slid[2].x, headY(2), 24, Math.max(0, .5 - sel.filt) * 1.5, Math.max(0, sel.filt - .5), 0);
  for (const b of [...G.pads, G.dreun, G.begin, G.stop, G.tempo, G.raw, G.again]) spot(b.x, b.y, b.r * 1.9, 0, 0, 0);
  spot(G.raw.x, G.raw.y, G.raw.r * 1.5, 0, T.raw * .7, T.raw * .4);
  if (coach && coach.show && coach.p) spot(coach.p.x, coach.p.y, 84, 0, 0, 0);
  if (dim > .3) { mg.fillStyle = `rgb(${dim * 120 | 0},0,0)`; mg.fillRect(0, 0, map.width, map.height); mg.fillStyle = '#000'; mg.fillRect(0, map.height * .27, map.width, map.height * .26); }
}
// een vorm laat aan zichzelf zien hoe hij klinkt: groot = hard, stekelig = scherp, wazig = dicht, dun = filter open, spoken = galm
function drawKnal(s, x, y, r, a) {   // de tweede kick: een lomp tandwiel met vijf dikke lobben en een gat
  const lv = vis.layer(s), c = STYLE[s.g].col.knal, q = r * .92 * (1 + lv.pulse * .34), N = 60, e = .16 + s.edge * .2, rot = lv.tt * 1.4 + s.n;
  g.save(); g.globalAlpha = a; g.translate(x + lv.stx * .45, y + lv.sty * .45); g.beginPath();
  for (let i = 0; i < N; i++) { const u = i / N * TAU, w = Math.sin(u * 5), z = q * wob(u, s.n) * (1 + e * Math.sign(w) * Math.pow(Math.abs(w), .55)); g.lineTo(Math.cos(u + rot) * z, Math.sin(u + rot) * z); } g.closePath();
  for (let i = 12; i >= 0; i--) { const u = i / 12 * TAU, z = q * .34 * wob(u, s.n + 3); i === 12 ? g.moveTo(Math.cos(u) * z, Math.sin(u) * z) : g.lineTo(Math.cos(u) * z, Math.sin(u) * z); } g.closePath();
  const l = g.createLinearGradient(-q, -q, q, q); l.addColorStop(0, rgba(mixc(c, W3, .6))); l.addColorStop(.5, rgba(c)); l.addColorStop(1, rgba(mixc(c, K3, .6))); g.fillStyle = l; g.fill('evenodd'); g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = rgba(mixc(c, K3, .5)); g.stroke(); g.restore();
}
/* ---- de monden: per genre een andere, met dikke glimmende lippen die nergens recht of gelijk zijn ----
   hardstyle galmt met chromen lippen en gouden tanden, breakcore is van losse snippers aan elkaar geplakt, terror is een berenval. p = hoe hard hij nu klinkt */
function lips(w, up, lo, open, col, warp, inside) {
  const H = u => Math.pow(Math.max(0, 1 - u * u), .55), N = 30, line = f => { for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N, q = warp(u * w, f(u)); g.lineTo(q[0], q[1]); } }, back = f => { for (let i = N; i >= 0; i--) { const u = -1 + 2 * i / N, q = warp(u * w, f(u)); g.lineTo(q[0], q[1]); } };
  const top = u => -open * H(u) - up * Math.pow(H(u), .7) * (1 - .34 * Math.exp(-Math.pow((u - .04) / .15, 2)) + .12 * Math.exp(-Math.pow((Math.abs(u) - .3) / .16, 2))), bot = u => open * H(u) + lo * Math.pow(H(u), .8) * (1 + .1 * Math.sin(u * 5 + 1)), it = u => -open * H(u) + up * .06 * Math.sin(u * 7), ib = u => open * H(u) + lo * .05 * Math.sin(u * 6 + 2);
  g.beginPath(); line(top); back(bot); g.closePath(); const c = g.createLinearGradient(0, -open - up, 0, open + lo); c.addColorStop(0, rgba(mixc(col, W3, .18))); c.addColorStop(.42, rgba(mixc(col, K3, .38))); c.addColorStop(.6, rgba(mixc(col, K3, .2))); c.addColorStop(.82, rgba(mixc(col, W3, .3))); c.addColorStop(1, rgba(mixc(col, K3, .35))); g.fillStyle = c; g.fill();
  g.lineCap = 'round'; g.strokeStyle = rgba(mixc(col, K3, .5), .45); g.lineWidth = w * .018; for (let i = 1; i < 12; i++) { const u = -1 + i / 6, v = u * 1.04; if (Math.abs(u) > .88) continue; for (const [a, b] of [[it, top], [ib, bot]]) { g.beginPath(); const q0 = warp(u * w, a(u)), q1 = warp(v * w, a(u) + (b(u) - a(u)) * (.45 + .25 * Math.sin(i * 2.7))); g.moveTo(...q0); g.lineTo(...q1); g.stroke(); } }      // groefjes
  g.save(); g.beginPath(); line(it); back(ib); g.closePath(); g.fillStyle = '#16000f'; g.fill(); g.clip(); inside && inside(H); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = lo * .15; for (const [a, b] of [[-.42, -.1], [.02, .12]]) { g.beginPath(); for (let i = 0; i <= 6; i++) { const u = a + (b - a) * i / 6; g.lineTo(...warp(u * w, ib(u) + (bot(u) - ib(u)) * .42)); } g.stroke(); } g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = up * .1; g.beginPath(); for (let i = 0; i <= 6; i++) { const u = -.5 + .28 * i / 6; g.lineTo(...warp(u * w, it(u) + (top(u) - it(u)) * .66)); } g.stroke();      // natte glans
}
function tand(x, y, w, h, col, skew = 0) { g.beginPath(); g.moveTo(x - w * .5, y); g.bezierCurveTo(x - w * .56, y + h * .6, x - w * .3 + skew, y + h * 1.04, x + skew, y + h); g.bezierCurveTo(x + w * .38 + skew, y + h * .98, x + w * .55, y + h * .5, x + w * .5, y); g.closePath(); g.fillStyle = col; g.fill(); }
function tong(pts, w, col) { for (const [m, c] of [[1, mixc(col, K3, .12)], [.8, mixc(col, W3, .08)], [.09, mixc(col, K3, .3)]]) { g.beginPath(); g.moveTo(...pts[0]); g.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); g.strokeStyle = rgba(c); g.lineWidth = w * m; g.stroke(); } }
function gekkeMond(genre, x, y, r, t, p, a) {
  g.save(); g.globalAlpha *= a; g.translate(x, y); g.lineCap = g.lineJoin = 'round'; const col = STYLE[genre].col.stem, sw = Math.sin(t * 1.3), o = .1 + p * .55;
  if (genre === 'hardstyle') {            // chromen lippen, gouden tanden en ringen geluid eruit
    for (let i = 0; i < 3; i++) { const q = (t * .9 + i / 3) % 1; warc(0, r * .05, r * (1.05 + q * .75 * (.4 + p)), -2.7 + i * .2, -.5 - i * .1, r * .09 * (1 - q), rgba(i % 2 ? C.ijs : C.goud, (1 - q) * (.15 + p * .85)), i); }
    const warp = (a0, b0) => [a0, b0 - Math.pow(a0 / r, 2) * r * .22 + Math.sin(a0 / r * 2 + t) * r * .03], O = r * (.2 + p * .5);
    lips(r * 1.12, r * .4, r * .46, O, col, warp, () => { g.fillStyle = rgba(mixc(C.cobalt, K3, .6)); g.fillRect(-r * 1.2, -r, r * 2.4, r * 2); fillBlob(r * .05, O * .95, r * .5, 3, rgba(mixc(C.roze, C.lilac, .35))); for (let i = 0; i < 8; i++) { const X = r * (-.84 + i * .24); tand(X, -O * 1.02 - Math.pow(X / r, 2) * r * .1, r * .23, r * (.24 + .03 * Math.sin(i * 3)), i % 2 ? '#ffd64a' : '#fff2b0', r * .01); } });
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineWidth = r * .07; for (const [k, y0] of [[-1, -.2], [1, .26]]) { g.beginPath(); for (let i = 0; i <= 10; i++) { const u = -.62 + i * .1; g.lineTo(...warp(u * r, y0 * r + k * O * Math.pow(1 - u * u, .55))); } g.strokeStyle = rgba(k < 0 ? C.ijs : W3, .75); g.stroke(); } g.restore();
  } else if (genre === 'breakcore') {     // vier repen uit vier verschillende monden, verkeerd op elkaar
    const z = Math.floor(t * 5 + (p > .5 ? 3 : 0)), O = r * (.22 + p * .5);
    for (let i = 0; i < 4; i++) { const x0 = r * (-1.15 + i * .58); g.save(); g.translate(VORM.R2(i, 3) * r * .05, VORM.R2(i, z) * r * (.1 + p * .22) + (i % 2 ? r * .1 : -r * .08)); VORM.hoekig(g, [[x0, -r * 1.02], [x0 + r * .64, -r * .94], [x0 + r * .57, r * 1.02], [x0 - r * .05, r * .95]]); g.fillStyle = rgba([C.inkt, C.zuur, C.knalroze, C.inkt][i]); g.fill(); g.lineWidth = r * .07; g.strokeStyle = rgba(C.papier); g.stroke(); g.clip();
      lips(r * (1.02 + .1 * VORM.R2(i, 7)), r * (.26 + .12 * VORM.rnd(i, 2)), r * (.34 + .12 * VORM.rnd(i, 5)), O * (.75 + .6 * VORM.rnd(i, z)), [col, C.cyaan, C.cyaan, C.lemon][i], (a0, b0) => [a0, b0], () => { for (let k = 0; k < 8; k++) tand(r * (-.86 + k * .24), -O * .95, r * .24, r * .22, k % 2 ? '#fff' : '#ece2c4'); }); g.restore(); }
  } else {                                // een berenval: ijzeren kaken met een gloeiende keel
    const j = p * r * .04, O = r * (.16 + p * .62); g.translate(Math.sin(t * 43) * j, Math.sin(t * 37) * j); g.rotate(-.1);
    VORM.hoekig(g, VORM.rond((u, i) => 1 + .04 * VORM.R2(i, 1), 16).map(q => [q[0] * r * .98, q[1] * (O + r * .1)])); const l = g.createRadialGradient(0, 0, 0, 0, 0, r); l.addColorStop(0, rgba(mixc(C.roest, C.lemon, p))); l.addColorStop(.5, rgba(mixc(C.bloed, K3, .35))); l.addColorStop(1, '#0a0203'); g.fillStyle = l; g.fill();
    for (const k of [1, -1]) { const P = [], N = 9, boog = u => -O * Math.pow(Math.max(0, 1 - u * u), .5); for (let i = 0; i <= 12; i++) { const u = -1 + i / 6; P.push([u * r * 1.2, -(O + r * .34) * Math.pow(Math.max(0, 1 - u * u * .92), .5) - r * .1 + VORM.R2(i, k) * r * .03]); } for (let i = N; i >= 0; i--) { const u = -1 + 2 * i / N; P.push([u * r * .98, boog(u)]); if (i) P.push([(u - 1 / N) * r * .98, boog(u - 1 / N) + r * (.3 + .16 * VORM.rnd(i, k + 4)) * (.55 + p * .5)]); } g.save(); g.scale(1, k); VORM.ijzer(g, P, k > 0 ? C.bot : mixc(C.bot, C.roest, .35), r); g.restore(); }
    for (const x0 of [-1.12, 1.12]) { VORM.hoekig(g, VORM.rond((u, i) => r * .2 * (1 + .1 * VORM.R2(i, 3)), 7).map(q => [q[0] + x0 * r, q[1]])); g.fillStyle = rgba(C.roest); g.fill(); g.lineWidth = r * .06; g.strokeStyle = '#0a0405'; g.stroke(); }
  }
  g.restore();
}
function drawShape(s, x, y, r) {
  if (s.type === 'stem') { const lv = vis.layer(s), thin = Math.max(0, s.filt - .5) * 1.3, a = s.on ? 1 - thin : coachOn('aan') && s.g === key ? .6 : .34; if (s.on && s.room > .04) for (let j = 2; j; j--) gekkeMond(s.g, x + Math.cos(s.n + j * .5) * r * j * .75 * s.room, y + Math.sin(s.n + j * .5) * r * j * .75 * s.room, r * 1.05, NOW - j * .15, lv.pulse, .35 * s.room / j); gekkeMond(s.g, x, y, r * 1.05, NOW + s.n, s.on ? lv.pulse : 0, a); return; }
  if (VORM.heeft(s.g, s.type)) {         // elke bel heeft zijn eigen vormen
    if (s.type === 'kick') r *= .8 + s.size * .42; r *= .99; const lv = vis.layer(s), o = { edge: s.edge, n: s.n, raw: T.raw, still: !s.on, col: STYLE[s.g].col[s.type] }, thin = Math.max(0, s.filt - .5) * 1.3; g.save(); g.translate(x, y); if (s.pitch) g.rotate(s.pitch / 12 * .3);
    if (s.on && s.room > .04) for (let j = 2; j; j--) VORM.teken(g, s.g, s.type, Math.cos(s.n + j * .5) * r * j * .75 * s.room, Math.sin(s.n + j * .5) * r * j * .75 * s.room, r * (1 + j * .1), lv, { ...o, alpha: .42 * s.room / j + .04 });
    VORM.teken(g, s.g, s.type, 0, 0, r, lv, { ...o, alpha: s.on ? 1 - thin : coachOn('aan') && s.g === key ? .6 : .34 }); g.restore(); return;
  }
  if (s.type === 'knal') { const thin = Math.max(0, s.filt - .5) * 1.3; if (s.on && s.room > .04) for (let j = 3; j; j--) drawKnal(s, x + Math.cos(s.n + j * .5) * r * j * .75 * s.room, y + Math.sin(s.n + j * .5) * r * j * .75 * s.room, r, .42 * s.room / j + .04); drawKnal(s, x, y, r, s.on ? 1 - thin : .34); return; }
  if (s.type === 'kick') r *= [1, 1.12, 1.3][s.size < .38 ? 0 : s.size < .7 ? 1 : 2];      // net als in de sliert: harder = meer tandwielen
  const o = { r, span: r * 1.5, n: s.type === 'kick' ? undefined : 1, loops: 1.5, still: !s.on }, thin = Math.max(0, s.filt - .5) * 1.3;
  withDir(s.g, () => {
    if (s.on && s.room > .04) for (let j = 3; j; j--) K.drawElem(g, s, x + Math.cos(s.n + j * .5) * r * j * .75 * s.room, y + Math.sin(s.n + j * .5) * r * j * .75 * s.room, { ...o, r: r * (1 + j * .12), alpha: .42 * s.room / j + .04 });
    K.drawElem(g, s, x, y, { ...o, alpha: s.on ? 1 - thin : coachOn('aan') && s.g === key ? .6 : .34 });
  });
}
function drawCords() {               // de drie genres zijn één doorlopende sliert
  if (G.tall) {                      // telefoon: de kleine bellen als kralen aan een draad, het grote genre aan zijn eigen draad
    const row = DIR_ORDER.filter(mini).map(k => [k, G.cells[k]]).sort((a, b) => a[1].x - b[1].x), seg = (a, b, k, w) => { const f = cord(a, b, k.length, 3); g.beginPath(); for (let j = 0; j <= 10; j++) g.lineTo(...f(j / 10)); g.lineCap = 'round'; g.strokeStyle = rgba(STYLE[k].glow, .22); g.lineWidth = w * 3; g.stroke(); g.strokeStyle = rgba(STYLE[k].glow, .75); g.lineWidth = w; g.stroke(); };
    let p = { x: -20, y: row[0][1].y + 6 }; for (const [k, c] of row) { const e = c.rx * c.k * .96; seg(p, { x: c.x - e, y: c.y }, k, 2); p = { x: c.x + e, y: c.y }; } seg(p, { x: W + 20, y: p.y - 6 }, row[row.length - 1][0], 2);
    const c = G.cells[front], e = c.rx * c.k * .96; seg({ x: -20, y: c.y + 8 }, { x: c.x - e, y: c.y }, front, 3.5); seg({ x: c.x + e, y: c.y }, { x: W + 20, y: c.y - 8 }, front, 3.5); return;
  }
  DIR_ORDER.forEach((k, i) => {
    const c = G.cells[k], e = c.rx * c.k * .96, n = G.cells[DIR_ORDER[i + 1]], lit = shapes.some(s => s.g === k && s.on), col = STYLE[k].glow;
    const line = (a, b, c1, c2) => {
      const f = cord(a, b, i + 1, 4), q = g.createLinearGradient(a.x, a.y, b.x + .1, b.y); q.addColorStop(0, rgba(c1, lit ? .95 : .4)); q.addColorStop(1, rgba(c2, .5));
      g.beginPath(); for (let j = 0; j <= 16; j++) g.lineTo(...f(j / 16)); g.lineCap = 'round'; g.strokeStyle = q; g.globalAlpha = .3; g.lineWidth = 12; g.stroke(); g.globalAlpha = 1; g.lineWidth = 3.5; g.stroke();
    };
    if (i === 0) line({ x: -20, y: c.y + 14 }, { x: c.x - e, y: c.y }, col, col);
    if (n && n.x > c.x) line({ x: c.x + e, y: c.y }, { x: n.x - n.rx * n.k * .96, y: n.y }, col, STYLE[DIR_ORDER[i + 1]].glow); else line({ x: c.x + e, y: c.y }, { x: W + 20, y: c.y - 12 }, col, col);
  });
}
function drawGenre(k, hd, pt, t) {
  const c = G.cells[k], v = vis.sec(genres[k].cell), mine = shapes.filter(s => s.g === k), n = mine.filter(s => s.on).length, vol = genres[k].vol, act = n > 0;
  const sc = (.84 + vol * .23) * c.k; v.x = 0; v.rx = c.rx * sc; v.ry = c.ry * sc; v.tt = pt * .5 + c.hx; v.bump = (v.bump || 0) * .82; v.glow += ((k === key && act ? 1 : act ? .5 : 0) - v.glow) * .1;
  const over = drops().has(k);
  withDir(k, () => {
    g.save(); g.translate(c.x, c.y); const e = c.rx * c.k * .97;
    g.globalAlpha = act ? 1 - gatV * .6 : .3; K.drawSpine(g, -e, e, act ? pt : 0, 1.25);   // de lijn van dit genre
    g.globalAlpha = act ? 1 : .5; { const ch = over ? .5 : pending === k ? .5 + .5 * Math.sin(pt * 14) : 0; VORM.cel(g, k, v, ch, () => K.drawCell(g, v, 1, ch)); }
    if (hd !== null) {               // waar we zijn: een golvend vlies, geen streep
      const x = -v.rx + hd / 16 * v.rx * 2, h = Math.sqrt(Math.max(0, 1 - Math.pow(x / v.rx, 2))) * v.ry * .93; g.globalAlpha = act ? 1 : .35;
      g.beginPath(); for (let i = 0; i <= 14; i++) { const y = -h + h * 2 * i / 14; g.lineTo(x + Math.sin(y / 17 + pt * 4) * 4 * Math.sin(i / 14 * Math.PI), y); }
      g.lineCap = 'round'; g.strokeStyle = 'rgba(210,235,255,.22)'; g.lineWidth = 8; g.stroke(); g.strokeStyle = 'rgba(230,243,255,.75)'; g.lineWidth = 2.2; g.stroke(); if (act) glow(x, 0, 34, STYLE[k].glow, .55);
    }
    g.restore(); g.globalAlpha = 1;
    for (const s of mine) {
      if ([...ptr.values()].some(d => d.k === 'carry' && d.s === s)) continue;
      const lv = vis.layer(s), r = shapeR(s) * (1 + s.hl * .3), col = STYLE[k].col[s.type];
      if (s.on && (lv.pulse > .06 || s.hl > .05)) glow(s.x, s.y, r * (1.7 + lv.pulse), col, .45 * lv.pulse + s.hl * .3);
      drawShape(s, s.x, s.y, r);
      if (s === sel && !mini(k)) { g.save(); g.setLineDash([3, 6]); g.lineDashOffset = -pt * 14; warc(s.x, s.y, r * 1.5 + 4, 0, TAU, 2, '#fff', s.n); g.restore(); }
      if (over === false && dropsOn(s)) warc(s.x, s.y, r * 1.6 + 5, 0, TAU, 3, '#fff', s.n + 1);
    }
  });
}
function drops() { const o = new Set(); for (const d of ptr.values()) if (d.k === 'carry' && d.to && d.to.k === 'cell') o.add(d.to.g); return o; }
function dropsOn(s) { for (const d of ptr.values()) if (d.k === 'carry' && d.to && d.to.k === 'shape' && d.to.s === s && d.s !== s) return true; return false; }
// het spoor van de jam: elke maat een kraal in de kleur van het genre; het sterretje staat op één minuut
function drawStrip(t, pt, big) {
  const x0 = big ? W * .12 : G.strip.x0, x1 = big ? W * .88 : G.strip.x1, hh = big ? Math.min(70, H * .1) : 14, list = strip.filter(b => b[0] <= t || state === 'klaar'), Y = x => (big ? H * .4 : G.strip.y) + Math.sin(x / (big ? 70 : 46) + NOW * .7) * (big ? 12 : 5) + Math.sin(x / 19 - NOW) * 1.5;
  const t0 = list.length ? list[0][0] : 0, span = Math.max(60, list.length ? list[list.length - 1][0] - t0 + 240 / T.bpm : 0), px = s => lerp(x0, x1, s / span);
  g.lineCap = 'round'; g.beginPath(); for (let x = x0; x <= x1; x += 6) g.lineTo(x, Y(x)); g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke();
  list.forEach((b, i) => {
    const a = px(b[0] - t0), z = px((list[i + 1] ? list[i + 1][0] : Math.min(b[0] + 240 / T.bpm, state === 'speelt' ? t : 1e9)) - t0), c = STYLE[b[1]].glow === C.uv ? C.lilac : STYLE[b[1]].glow, r = Math.max(1, (z - a) / 2 + .6), m = (a + z) / 2;
    blob(m, Y(m), r, i * 1.3, 1, Math.max(2, b[2] * hh) / r * (.82 + .3 * Math.abs(Math.sin(i * 2.1)))); g.fillStyle = rgba(c, .88); g.fill(); if (b[3]) fillBlob(m, Y(m), big ? 7 : 3.5, i, '#fff');
  });
  const m = Math.min(px(60), x1); g.save(); g.translate(m, Y(m) - hh - (big ? 14 : 6)); g.rotate(Math.sin(NOW) * .2); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = (i % 2 ? .45 : 1 + .22 * Math.sin(i * 2.6)) * (big ? 11 : 7); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#ffee00'; g.fill(); g.restore();
  if (big && take && band.duration) { const x = Math.min(px(band.currentTime), x1); g.beginPath(); for (let i = 0; i <= 10; i++) { const y = Y(x) - hh - 8 + (hh * 2 + 16) * i / 10; g.lineTo(x + Math.sin(i * .8 + NOW * 4) * 3, y); } g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
}
function swap(pt) { const R = G.ring;  // twee pijltjes rond het midden: tik voor iets anders
  for (const o of [0, Math.PI]) { const r = R.r * .27, e = o + pt * .25 + 2.3, [hx, hy] = onArc(R, r, e, 8), d = e + Math.PI / 2; warc(R.x, R.y, r, o + pt * .25, e, 2.5, 'rgba(255,255,255,.75)', 8); g.beginPath(); for (const [u, l] of [[0, .075], [2.1, .06], [-2.1, .06]]) g.lineTo(hx + Math.cos(d + u) * R.r * l, hy + Math.sin(d + u) * R.r * l); g.closePath(); g.fillStyle = '#fff'; g.fill(); }
}
function drawTune(hd, pt, s, col, lv) {   // de melodie als levende lijn: rondom = tijd, naar buiten = hoger
  const R = G.ring, A = i => i / 16 * TAU - Math.PI / 2, P = (i, v, o = 0) => onArc(R, R.r * (F0 + stepF(s) * v), A(i + o), 3), top = topOf(s), tone = v => v / top < .5 ? mixc(C.hot, C.orange, v / top * 2) : mixc(C.orange, C.lemon, v / top * 2 - 1); if (hd === null && pvI >= 0) hd = pvI;
  for (let j = 0; j <= 3; j++) warc(R.x, R.y, R.r * (F0 + .2 * j), 0, TAU, j ? 1 : 1.5, `rgba(255,255,255,${j ? .1 : .18})`, 3);
  for (let i = 0; i < 16; i++) fillBlob(...onArc(R, R.r * 1.14, A(i), 3), R.r * (i % 4 ? .018 : .034), i, 'rgba(255,255,255,.55)');
  if (hd !== null) { g.beginPath(); for (let j = 0; j <= 8; j++) g.lineTo(...onArc(R, R.r * (.4 + j * .09), A(hd) + Math.sin(j + pt * 5) * .03, 3)); g.lineCap = 'round'; g.lineWidth = R.r * .09; g.strokeStyle = 'rgba(220,240,255,.16)'; g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(230,245,255,.7)'; g.stroke(); }
  g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < 16; i++) { const a = levelAt(s, i), b = levelAt(s, (i + 1) % 16); if (a === null) continue; const p = P(i, a), q = b === null ? P(i, a, .55) : P(i + 1, b), m1 = P(i, a, .45), m2 = b === null ? m1 : P(i, b, .55); g.beginPath(); g.moveTo(...p); g.bezierCurveTo(...m1, ...m2, ...q); g.strokeStyle = rgba(col, .25); g.lineWidth = R.r * .16; g.stroke(); g.strokeStyle = rgba(tone(a)); g.lineWidth = R.r * .055; g.stroke(); }
  for (let i = 0; i < 16; i++) { const v = levelAt(s, i), cur = hd !== null && Math.floor(hd) === i; if (v === null) { fillBlob(...P(i, 0), R.r * .022, i, 'rgba(255,255,255,.35)'); continue; } const p = P(i, v); if (cur) glow(...p, R.r * .34, col, .8); if (note(s.pat[i])) bead(...p, R.r * .088 * (cur ? 1.4 : 1), cur ? mixc(tone(v), W3, .5) : tone(v), i * 1.7); }
  // midden: tik voor een ander deuntje
  if (lv.pulse > .05) glow(R.x, R.y, R.r * .4, col, lv.pulse * .5); drawShape({ ...s, pitch: 0 }, R.x, R.y, R.r * .13);
  swap(pt);
}
function drawRing(hd, pt) {          // het hart van de bediening: ritme buitenom, toon binnenin, de vorm in het midden
  const R = G.ring, s = sel, col = mixc(STYLE[s.g].col[s.type], W3, .2), lv = vis.layer(s), beat = 1 + lv.pulse * .03;
  const q0 = g.createRadialGradient(R.x, R.y, R.r * .2, R.x, R.y, R.r * 1.25); q0.addColorStop(0, 'rgba(8,2,20,.35)'); q0.addColorStop(.75, 'rgba(8,2,20,.62)'); q0.addColorStop(1, rgba(col, .34));
  blob(R.x, R.y, R.r * 1.17 * beat, 3); g.fillStyle = q0; g.fill(); g.lineWidth = 2.5; g.strokeStyle = rgba(col, .6); g.stroke();
  if (s.type === 'melodie') { drawTune(hd, pt, s, col, lv); return; }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU - Math.PI / 2, on = s.pat[i] !== '.', cur = hd !== null && Math.floor(hd) === i, r = R.r * (on ? .105 : i % 4 ? .045 : .07) * (cur ? 1.4 : 1), [x, y] = onArc(R, R.r * beat, a, 3);
    if (cur) glow(x, y, R.r * .3, on ? col : W3, .7);
    on ? bead(x, y, r * (s.pat[i] === 'o' ? .7 : 1), cur ? mixc(col, W3, .6) : col, i * 1.7) : fillBlob(x, y, r, i, i % 4 ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.75)');
  }
  const q = R.r * .7; warc(R.x, R.y, q, PA(-12), PA(12), 4, 'rgba(255,255,255,.18)', 5); if (s.pitch) warc(R.x, R.y, q, Math.min(PA(0), PA(s.pitch)), Math.max(PA(0), PA(s.pitch)), 6, rgba(col), 5);
  fillBlob(...onArc(R, q, PA(0), 5), 3.5, 1, '#fff'); bead(...onArc(R, q, PA(s.pitch), 5), Math.max(10, R.r * .11), W3, 8);
  if (lv.pulse > .05) glow(R.x, R.y, R.r * .6, col, lv.pulse * .5); drawShape({ ...s, pitch: 0 }, R.x, R.y, s.type === 'stem' ? R.r * .17 : R.r * .17 + R.r * .19 * s.size); if (s.type === 'stem') swap(pt);
}
const SL = ['size', 'edge', 'filt', 'room'], headY = i => lerp(G.slid[i].y1, G.slid[i].y0, sel[SL[i]]), stalk = (i, y) => G.slid[i].x + Math.sin(y / 29 + i * 1.9 + NOW * .6) * 5;
function faceOf(i, v, x, y, r, c, a) {   // de knop van de schuif ziet eruit als wat hij doet
  g.save(); g.globalAlpha = a;
  if (i === 0) bead(x, y, r * (.35 + v * 1.15), c, 2);
  else if (i === 1) { const N = 22; g.beginPath(); for (let j = 0; j < N; j++) { const u = j / N * TAU, q = r * wob(u, 4) * (j % 2 ? 1 - v * .45 : 1 + v * .55); g.lineTo(x + Math.cos(u) * q, y + Math.sin(u) * q); } g.closePath(); g.fillStyle = rgba(mixc(c, W3, .4)); g.fill(); }
  else if (i === 2) {
    if (v < .5) glow(x, y, r * (2.3 - v * 2), c, .5);
    if (v <= .55) bead(x, y, r, c, 6); else { blob(x, y, r, 6); g.lineWidth = Math.max(1.2, r * (2 - v * 2) * .8); g.strokeStyle = rgba(mixc(c, W3, .5)); g.stroke(); }
  } else { for (let j = 3; j; j--) { g.globalAlpha = a * v * .6 / j; warc(x, y, r * (1 + j * .5 * v), 0, TAU, 2.5, rgba(mixc(c, W3, .4)), j); } g.globalAlpha = a; bead(x, y, r * (1 - v * .25), c, 7); }
  g.restore();
}
function drawSliders(col) {
  const R = G.ring;
  G.slid.forEach((b, i) => {        // steeltjes die uit de ring groeien
    const v = sel[SL[i]], y = headY(i), [rx, ry] = onArc(R, R.r * 1.15, .62 - i * .12, 3), path = (from, to) => { g.beginPath(); for (let j = 0; j <= 14; j++) { const yy = lerp(from, to, j / 14); g.lineTo(stalk(i, yy), yy); } };
    g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(rx, ry); g.bezierCurveTo(rx + 20, ry + 34 + i * 7, b.x - 8, b.y1 + 34 + i * 4, stalk(i, b.y1), b.y1); g.strokeStyle = rgba(col, .35); g.lineWidth = 3; g.stroke();
    path(b.y1, b.y0); g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,.15)'; g.stroke(); path(i === 2 ? (b.y0 + b.y1) / 2 : b.y1, y); g.lineWidth = 6; g.strokeStyle = rgba(col); g.stroke();
    faceOf(i, 1, stalk(i, b.y0), b.y0 - 17, 6, col, .55); faceOf(i, 0, stalk(i, b.y1), b.y1 + 16, 6, col, .55);
    faceOf(i, v, stalk(i, y), y, 11, mixc(col, W3, .45), 1);
  });
}
function dial(b, v, col, s) { fillBlob(b.x, b.y, b.r * 1.18, s, 'rgba(8,2,20,.55)'); warc(b.x, b.y, b.r, Math.PI * .75, Math.PI * 2.25, 4, 'rgba(255,255,255,.2)', s); const a = Math.PI * (.75 + 1.5 * v); warc(b.x, b.y, b.r, Math.PI * .75, a, 4.5, rgba(col), s); bead(...onArc(b, b.r, a, s), 7.5, W3, s + 2); }
function drawDials(pt) {
  const a = G.tempo, b = G.raw, i = BPMS.indexOf(T.bpm); dial(a, i / (BPMS.length - 1), C.lemon, 1); dial(b, T.raw, C.hot, 4);
  const ph = run ? ((now() - run.t0) * T.bpm / 60) : pt * T.bpm / 60, q = Math.sin(ph * Math.PI) * .55, tx = a.x + Math.sin(q) * a.r * .8, ty = a.y + a.r * .42 - Math.cos(q) * a.r * .8;
  g.lineCap = 'round'; g.lineWidth = 3; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(a.x, a.y + a.r * .42); g.quadraticCurveTo(a.x - Math.cos(ph * Math.PI) * 5, a.y, tx, ty); g.stroke(); fillBlob(tx, ty, 3.5, 2, '#fff'); fillBlob(a.x, a.y + a.r * .42, 4, 3, '#fff');   // slinger = tempo
  g.beginPath(); for (let j = 0; j < 24; j++) { const u = j / 24 * TAU, r = b.r * wob(u, 9) * (.4 + (j % 2 ? -1 : 1) * T.raw * .17 * (1 + .5 * Math.sin(j * 2.3))); g.lineTo(b.x + Math.cos(u) * r, b.y + Math.sin(u) * r); } g.closePath(); g.fillStyle = rgba(mixc(C.lilac, C.hot, T.raw)); g.fill();   // rond en zacht → stekelig en rauw
}
const padShape = { bouw: { id: 'pad-bouw', type: 'spanning', size: .6, edge: .4, pitch: 0, seed: null }, mond: { id: 'pad-mond', type: 'stem', size: .6, edge: .3, pitch: 0, seed: null } };
function drawPads(pt, t) {
  G.pads.forEach((b, n) => {
    const on = pads[b.k] > 0, x = b.x, y = b.y, r = b.r * (on ? 1.16 : 1), L = STYLE[key]; if (on) glow(x, y, r * 2.2, L.glow, .6);
    blob(x, y, r * 1.1, n * 2.2); g.fillStyle = on ? rgba(L.glow, .45) : 'rgba(8,2,20,.6)'; g.fill(); g.lineWidth = on ? 3 : 2; g.strokeStyle = on ? '#fff' : rgba(mixc(L.glow, W3, .4), .5); g.stroke();
    if (padShape[b.k]) { const s = padShape[b.k], lv = vis.layer(s); lv.spawn = 1; lv.tt = pt * (on ? 2 : .4); lv.pulse = b.k === 'mond' && mouthT.some(m => now() >= m && now() < m + .09) ? 1 : lv.pulse * .86; lv.charge = buildU(t) || (lv.charge || 0) * .8; if (b.k === 'mond') gekkeMond(key, x, y - r * .04, r * .56, NOW, lv.pulse, 1); else K.drawElem(g, s, x, y + (b.k === 'bouw' ? r * .12 : 0), { r: r * (b.k === 'bouw' ? .5 + buildU(t) * .35 : .62) }); }
    else if (b.k === 'hak') {       // een rups die in steeds kleinere stukjes wordt gehakt
      const u = on ? (pt * T.bpm / 15) % 4 : (pt * 1.2) % 6; let px = x - r * .8;
      for (let j = 0; j < 5; j++) {
        const q = r * (.27 - j * .04), hop = Math.floor(u) === j % 4 ? 1 : 0, yy = y + Math.sin(j * 1.5 + pt * 2) * r * .13 - hop * r * (on ? .34 : .13); px += q;
        bead(px, yy, q * (hop ? 1.15 : 1), mixc(L.glow, j % 2 ? C.lemon : C.hot, .55), j * 2); if (!j) { fillBlob(px - q * .3, yy - q * .2, q * .2, 1, '#fff'); fillBlob(px + q * .3, yy - q * .25, q * .2, 2, '#fff'); } px += q * .95 + r * .03;
      }
    } else {                         // een gat dat de drums opslokt
      fillBlob(x, y, r * .62, 5, rgba(C.mint, .9)); fillBlob(x, y, r * .46, 6, '#000');
      for (let j = 0; j < 4; j++) { const u = (pt * (on ? 1.4 : .25) + j / 4) % 1, a = j * 1.6 + u * 4, q = r * (1 - u) * .95; bead(x + Math.cos(a) * q, y + Math.sin(a) * q, r * .15 * (1 - u * .8), STYLE[key].col[['kick', 'klap', 'tik', 'perc'][j]], j); }
    }
  });
}
function drawStop(pt, t) {           // links het begin, rechts het eind; de ring om het eind is na een minuut rond
  if (state === 'klaar') return; const b = G.stop, n = G.begin, idle = state === 'stil';
  const e = run ? Math.max(0, (run.over ? run.endT : t) - run.t0) : 0, f = clamp(e / 60, 0, 1), full = f >= 1, pul = run ? Math.pow(1 - (((t - run.t0) * T.bpm / 60) % 1 + 1) % 1, 3) : .5 + .5 * Math.sin(pt * 2.4);
  tether(n, b, idle ? W3 : C.hot, idle ? .25 : .5, 4, !!run && !run.over);                                        // van begin naar eind
  { const r = n.r * (1 + (idle ? pul * .08 : 0)), q = n.r * .36, w = i => Math.sin(pt * 1.4 + i * 2.1) * q * .12; glow(n.x, n.y, n.r * (1.7 + pul * .4), C.mint, idle ? .4 + pul * .35 : .12); fillBlob(n.x, n.y, r, 2, 'rgba(8,2,20,.85)'); warc(n.x, n.y, r, 0, TAU, idle ? 5 : 3, rgba(C.mint, idle ? .95 : .4), 2);
    g.globalAlpha = idle ? 1 : .6; g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(n.x - q * .6 + w(1), n.y - q * .95); g.quadraticCurveTo(n.x + q * .4, n.y - q * .75 + w(2), n.x + q + w(3), n.y + w(4)); g.quadraticCurveTo(n.x + q * .2, n.y + q * .6 + w(5), n.x - q * .65, n.y + q * .9 + w(1)); g.quadraticCurveTo(n.x - q * .35 + w(2), n.y, n.x - q * .6 + w(1), n.y - q * .95); g.closePath(); g.lineWidth = q * .35; g.stroke(); g.fill(); g.globalAlpha = 1; }
  const r = b.r * (1 + (run ? pul * .05 : 0)), q = b.r * .36; if (!idle) glow(b.x, b.y, b.r * (1.7 + pul * .4), full ? C.lemon : C.hot, .45);
  fillBlob(b.x, b.y, r, 6, 'rgba(8,2,20,.85)'); warc(b.x, b.y, r, 0, TAU, 6, 'rgba(255,255,255,.18)', 6);
  if (f > 0) warc(b.x, b.y, r, -Math.PI / 2, -Math.PI / 2 + f * TAU, 7, full ? '#ffee00' : rgba(C.hot), 6);
  if (e > 60) bead(...onArc(b, r, -Math.PI / 2 + (e % 60) / 60 * TAU, 6), 8, W3, 3);   // tweede ronde: een kraal
  if (state === 'sluit') fillBlob(b.x, b.y, q * 1.2 * (run.over ? clamp(1 - (t - run.endT) / 4, 0, 1) : .7 + .3 * Math.sin(pt * 16)), 4, '#ffee00');
  else {                             // wapperende finishvlag
    const F = (i, j) => [b.x - q * 1.05 + i * q * .53 + Math.sin(j * 1.1 + pt * 3) * q * .1, b.y - q + j * q * .5 + Math.sin(i * 1.2 - pt * 4) * q * .2]; g.globalAlpha = idle ? .35 : 1;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) g.lineTo(...F(i + u, j + v)); g.closePath(); g.fillStyle = (i + j) % 2 ? '#1e0e36' : '#fff'; g.fill(); } g.globalAlpha = 1;
  }
  if (state === 'stil' && take) { const p = backPos(); bead(p.x, p.y, p.r * 1.1, C.hot, 4); fillBlob(p.x, p.y, p.r * .3, 2, '#fff'); }
  const a = G.again, spin = pt * (run ? .25 : .08), d = spin + 5.4 + Math.PI / 2; g.globalAlpha = dirty() ? 1 : .45; blob(a.x, a.y, a.r * 1.2, 8); g.fillStyle = 'rgba(8,2,20,.7)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();   // opnieuw beginnen
  warc(a.x, a.y, a.r * .58, spin + .5, spin + 5.4, 3.5, '#fff', 8); const [hx, hy] = onArc(a, a.r * .58, spin + 5.4, 8); g.beginPath(); for (const [o, l] of [[0, .5], [2, .42], [-2, .42]]) g.lineTo(hx + Math.cos(d + o) * a.r * l, hy + Math.sin(d + o) * a.r * l); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1;
}
const backPos = () => G.tall ? { x: W / 2, y: G.stop.y - G.stop.r * 1.3, r: 11 } : ({ x: G.stop.x + G.stop.r * 1.05, y: G.stop.y - G.stop.r * 1.05, r: 12 });   // de laatste opname

/* ---- de dreun in beeld: zware lagen die op de bas naar buiten klappen, en een publiek dat losgaat ---- */
let thump = 0, crowd = 0;
function dreunBeat(t, k60, ez) { while (dreunHit.length && dreunHit[0] <= t) { const h = dreunHit.shift(); if (t - h < .2) { thump = 1; if (run && run.dreun) { shake = Math.max(shake, .75); for (const k of DIR_ORDER) vis.sec(genres[k].cell).bump = Math.max(vis.sec(genres[k].cell).bump || 0, .8); } } } thump *= Math.pow(.86, k60); crowd += ((run && run.dreun && !run.over ? 1 : 0) - crowd) * ez(.07); }
function drawCrowd(pt) {             // lange zachte armen die uit de vloer komen en op de tel springen
  if (crowd < .02) return; const n = Math.round(clamp(W / 34, 12, 44)), L = STYLE[key], cs = [L.glow, C.hot, L.col.melodie, L.col.kick], ph = run ? (now() - run.t0) * T.bpm / 60 : 0; g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < n; i++) { const q = Math.sin(i * 12.9898) * 43758.5, r = q - Math.floor(q), x = W * (i + .5 + (r - .5) * .7) / n, jump = Math.pow(Math.abs(Math.sin((ph + (i % 3 ? 0 : .5)) * Math.PI)), .6), h = (H * (.07 + r * .1) + jump * H * .05 + thump * 16) * crowd, sway = Math.sin(ph * Math.PI / 2 + i * .8) * 16, y0 = H + 12, c = cs[i % 4], w = 7 + r * 8;
    for (const [m, a] of [[w, .34], [w * .42, .62]]) { g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x + sway * .2, y0 - h * .4, x - sway * .7, y0 - h * .7, x + sway, y0 - h); g.strokeStyle = rgba(i % 5 ? c : mixc(c, W3, .4), a * crowd); g.lineWidth = m; g.stroke(); }
    for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(x + sway, y0 - h); g.quadraticCurveTo(x + sway + j * 5, y0 - h - 7, x + sway + j * (8 + thump * 5) + Math.sin(pt * 7 + i) * 2, y0 - h - 12 - thump * 6); g.strokeStyle = rgba(c, .7 * crowd); g.lineWidth = w * .3; g.stroke(); } }
}
function drawDreun(pt) {
  const b = G.dreun, L = STYLE[key], live = !!(run && run.dreun), wait = dreunOn !== live, on = live || dreunOn, p = thump, r = b.r * (1 + p * .16), c1 = mixc(L.glow, C.hot, .35);
  if (on) glow(b.x, b.y, b.r * (2 + p * 1.6), L.glow, .35 + p * .4 + (wait ? .25 * Math.sin(pt * 16) : 0));
  if (live) for (const k of [0, .33, .66]) { const u = (pt * T.bpm / 120 + k) % 1; warc(b.x, b.y, b.r * (1.1 + u * 2.6), 0, TAU, 7 * (1 - u), rgba(k ? L.glow : C.hot, .55 * (1 - u)), 4 + k * 9); }   // de lucht die hij verplaatst
  for (let j = 0; j < 5; j++) { const q = r * (1.12 - j * .2) * (1 + p * .2 * Math.sin(j * 1.7 + 1)), o = p * r * .05 * (j % 2 ? 1 : -1); fillBlob(b.x + Math.sin(j * 2.3) * r * .05 + o, b.y + Math.cos(j * 1.9) * r * .05, q, j * 2.1 + 1, j % 2 ? '#12041f' : rgba(mixc(j ? C.lemon : c1, on ? W3 : K3, on ? p * .35 : j ? .35 : .45))); }
  fillBlob(b.x, b.y, r * .17 * (1 + p), 7, on ? '#fff' : rgba(C.hot));
  g.strokeStyle = on ? '#fff' : rgba(mixc(c1, W3, .35), .8); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + pt * .12, q = r * 1.16 * wob(a, 1), l = r * (.1 + p * .34 + (on ? .07 * Math.sin(pt * 9 + i * 2) : 0)); g.lineWidth = r * .09; g.beginPath(); g.moveTo(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q); g.lineTo(b.x + Math.cos(a + .16) * (q + l), b.y + Math.sin(a + .16) * (q + l)); g.stroke(); }   // stekels die uitslaan
}
/* ---- voordoen: alleen de eerste keer wijst een gloeidruppel wat je kunt doen. Doe je het na, of duurt het te lang, dan komt het volgende ---- */
let coach = (() => { try { return localStorage.getItem('terror-gezien') ? null : { i: 0, t: 0, n: 0 }; } catch (e) { return { i: 0, t: 0, n: 0 }; } })();
const did = {}, do1 = k => { did[k] = (did[k] || 0) + 1; };
const COACH = ['begin', 'aan', 'stap', 'schuif', 'genre'];      // alleen het hoognodige; de rest ontdek je
function coachDone() { coach = null; try { localStorage.setItem('terror-gezien', '1'); } catch (e) {} }
const asleep = () => ['kick', 'stem', 'bas', 'tik', 'klap', 'melodie', 'knal'].map(k => byId(key, k)).filter(s => !s.on);
const coachOn = k => coach && COACH[coach.i] === k && coach.show;
function coachPlan(k) {              // waar gaat de druppel heen, en wat doet hij daar?
  if (k === 'begin') return { x: G.begin.x, y: G.begin.y, r: G.begin.r };
  if (k === 'aan') { const s = asleep()[0]; return s && { x: s.x, y: s.y, r: shapeR(s) * 1.3, s }; }
  if (k === 'vorm') { const s = sel.on ? sel : shapes.find(q => q.on); return s && { x: s.x, y: s.y, r: shapeR(s) * 1.2, s, drag: 34 }; }
  if (k === 'stap') { const R = G.ring; let i = 0; if (sel.type !== 'melodie') while (i < 15 && sel.pat[(i + 2) % 16] !== '.') i++; const a = ((i + 2) % 16) / 16 * TAU - Math.PI / 2; return { x: R.x + Math.cos(a) * R.r, y: R.y + Math.sin(a) * R.r, r: 15 }; }
  if (k === 'schuif') { const b = G.slid[2]; return { x: b.x, y: (b.y0 + b.y1) / 2, r: 15, drag: (b.y1 - b.y0) * .34, link: { k: 'schuif', i: 2 } }; }
  if (k === 'genre') { const c = G.cells[DIR_ORDER[(DIR_ORDER.indexOf(key) + 1) % 3]]; return { x: c.x - c.rx * c.k * .12, y: c.y + c.ry * c.k * .3, r: c.rx * c.k * .5 }; }
  if (k === 'dreun') return { x: G.dreun.x, y: G.dreun.y, r: G.dreun.r, link: { k: 'dreun' } };
  const b = G.pads.find(p => p.k === 'mond'); return { x: b.x, y: b.y, r: b.r, link: { k: 'pad', p: 'mond' } };
}
function coachStep(pt, dt) {
  if (!coach) return; const k = COACH[coach.i]; if (state === 'klaar' || state === 'sluit') { if (did.begin) coachDone(); return; }
  const need = 1, long = k === 'begin' ? 1e9 : 2.6;
  if ((did[k] || 0) >= need || coach.t > long || (k === 'aan' && !asleep().length)) { coach.i++; coach.t = -1.6; coach.n = 0; coach.show = false; if (coach.i >= COACH.length) coachDone(); return; }
  if (k !== 'begin' && state !== 'speelt') { coach.show = false; return; }
  if (ptr.size) { coach.t = Math.min(coach.t, 0); coach.n = 0; coach.show = false; return; }                 // je bent zelf bezig: de druppel gaat opzij
  coach.t += dt; if (coach.t > 0) coach.n += dt; const wait = k === 'begin' ? 2 : .2; coach.show = coach.t > 0 && coach.n > wait && coach.n < wait + 2.2; coach.u = clamp((coach.n - wait) / 2.2, 0, 1);      // één keer voordoen is genoeg
   coach.p = coach.show ? coachPlan(k) : null; if (!coach.p) coach.show = false;
}
// geen vinger maar een gloeidruppel: hij kringelt naar binnen, spat in de vorm, of hangt aan het vel en trekt het op en neer
function coachAt(p, u) {
  const e = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  if (p.drag) { const v = clamp((u - .24) / .6, 0, 1), q = 1 - e(u / .22), w = e((u - .86) / .14), o = Math.sin(v * TAU) * p.drag; return [p.x + Math.sin(v * TAU * 2) * 5 + Math.cos(u * 22) * q * 44 + w * 30, p.y - o + Math.sin(u * 22) * q * 44 + w * 26]; }
  const q = 1 - e(u / .4); return [p.x + Math.cos(u * 17 + 1) * q * 74, p.y + Math.sin(u * 17 + 1) * q * 60];
}
function drawCoach(pt) {
  if (!coach || !coach.show || !coach.p) return; const p = coach.p, u = coach.u, z = G.tall ? .5 : .62, [x, y] = coachAt(p, u), C1 = mixc(STYLE[key].glow, W3, .6), C2 = STYLE[key].glow; g.save(); g.globalAlpha = .7;
  const fade = clamp((1 - u) / .12, 0, 1);
  if (p.drag) {                      // het vel rekt mee met de druppel
    const on = clamp((u - .2) / .08, 0, 1) * clamp((.9 - u) / .08, 0, 1), o = p.y - y, d = Math.abs(o) / p.drag, up = -Math.PI / 2 * Math.sign(o || 1);
    if (on > 0 && p.s) { const grow = 1 + o / p.drag * .35, P = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, k = Math.max(0, Math.cos(a - up)), q = p.r * grow * wob(a, p.s.n) + Math.pow(k, 7) * d * p.r * .75; P.push([p.x + Math.cos(a) * q, p.y + Math.sin(a) * q]); }
      g.beginPath(); for (let i = 0; i <= 40; i++) { const a = P[i % 40], b = P[(i + 1) % 40], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; i ? g.quadraticCurveTo(a[0], a[1], mx, my) : g.moveTo(mx, my); } g.closePath(); g.fillStyle = rgba(C1, .13 * on); g.fill(); g.lineWidth = 3.5; g.strokeStyle = rgba(C1, .95 * on); g.stroke(); }
    if (on > 0) for (const q of [-1, 1]) for (let i = 1; i < 4; i++) { const v = (pt * 1.1 + i / 3) % 1; fillBlob(p.x + (p.s ? p.r * 1.75 : 22) + Math.sin(i * 2 + pt * 3) * 3, p.y + q * (4 + v * p.drag * 1.2), (4.5 - v * 3) * z, i, rgba(q < 0 ? C1 : C2, on * (1 - v))); }   // omhoog meer, omlaag minder
  } else if (u > .38) {              // de druppel spat: slierten schieten eruit en vallen terug
    const v = (u - .38) / .5; if (v < 1) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + Math.sin(i * 7) * .25, l = p.r * .6 * (.75 + .55 * Math.abs(Math.sin(i * 4.7))) * Math.sin(Math.pow(v, .55) * Math.PI) * 1.25, r0 = p.r * .55, b = a + Math.sin(i * 3 + v * 4) * .22, c = i % 3 ? C1 : C2, X = p.x + Math.cos(b) * (r0 + l), Y = p.y + Math.sin(b) * (r0 + l);
      g.strokeStyle = rgba(c, 1 - v * v); g.lineCap = 'round'; g.lineWidth = (6 - 4 * v) * z; g.beginPath(); g.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0); g.quadraticCurveTo(p.x + Math.cos(a) * (r0 + l * .6), p.y + Math.sin(a) * (r0 + l * .6), X, Y); g.stroke(); fillBlob(X, Y, (5.5 - 3 * v) * z, i, rgba(mixc(c, W3, .4), 1 - v * v)); }
  }
  const body = p.drag ? fade : clamp((.46 - u) / .06, 0, 1); if (body <= 0) { g.restore(); return; }
  for (let j = 13; j; j--) { const [a, b] = coachAt(p, Math.max(0, u - j * .011)); fillBlob(a, b, (10.5 - j * .72) * z * body, j + 3, rgba(mixc(C1, C2, j / 13), body * (1 - j / 16))); }   // staart
  glow(x, y, 40 * z, C1, .5 * body); fillBlob(x, y, 15 * z * body, 9, '#12042a'); bead(x, y, 12.5 * z * body, C1, 9); fillBlob(x + Math.cos(pt * 5) * 3, y + Math.sin(pt * 4) * 3, 4.6 * z * body, 5, rgba(C2)); g.restore();
}

/* ================= 7. bediening ================= */
const ptr = new Map(), near = (b, x, y, r) => Math.hypot(x - b.x, y - b.y) < r;
function hit(x, y) {
  if (state === 'stil' && take && near(backPos(), x, y, 20)) return { k: 'terug' };
  if (near(G.again, x, y, G.again.r * 1.35)) return { k: 'opnieuw' };
  if (near(G.begin, x, y, G.begin.r * 1.15)) return { k: 'begin' };
  if (near(G.stop, x, y, G.stop.r * 1.15)) return { k: 'stop' };
  if (near(G.dreun, x, y, G.dreun.r * 1.25)) return { k: 'dreun' };
  for (const b of G.pads) if (near(b, x, y, b.r * 1.25)) return { k: 'pad', p: b.k };
  if (near(G.tempo, x, y, G.tempo.r * 1.4)) return { k: 'tempo', b: G.tempo }; if (near(G.raw, x, y, G.raw.r * 1.4)) return { k: 'raw', b: G.raw };
  const R = G.ring, d = Math.hypot(x - R.x, y - R.y);
  if (sel.type === 'stem' && d < R.r * .48) return { k: 'wissel' };
  if (sel.type === 'melodie' && d < R.r * 1.27) return d < R.r * .36 ? { k: 'wissel' } : { k: 'teken', s: sel };
  if (d < R.r * .48) return { k: 'speel' }; if (d < R.r * .84) return { k: 'toon', b: R }; if (d < R.r * 1.22) return { k: 'stap', i: Math.round(((Math.atan2(y - R.y, x - R.x) + Math.PI / 2) / TAU * 16 + 16)) % 16 };
  for (let i = 0; i < 4; i++) { const b = G.slid[i]; if (Math.abs(x - b.x) < 21 && y > b.y0 - 20 && y < b.y1 + 42) return { k: 'schuif', i }; }
  if (G.tall) for (const k of DIR_ORDER) if (mini(k)) { const q = slotOf(k); if (Math.pow((x - q[0]) / (q[2] * 1.12), 2) + Math.pow((y - q[1]) / (q[3] * 1.12), 2) < 1) return { k: 'cell', g: k }; }      // ook als de bellen nog onderweg zijn
  let best = null, bd = 1e9; for (const s of shapes) { if (mini(s.g)) continue; const q = Math.hypot(x - s.x, y - s.y); if (q < Math.max(21, shapeR(s) * 1.35) && q < bd) { bd = q; best = s; } } if (best) return { k: 'shape', s: best };
  for (const k of DIR_ORDER) { const c = G.cells[k]; if (Math.pow((x - c.x) / (c.rx * c.k * 1.06), 2) + Math.pow((y - c.y) / (c.ry * c.k * 1.06), 2) < 1) return { k: 'cell', g: k }; }
  return { k: 'leeg' };
}
function rhythm(to, steps) { const old = to.pat, h = hitChar(to), sc = [0, 2, 4, 2, 1, 3]; let n = 0; to.pat = Array.from({ length: 16 }, (_, i) => !steps(i) ? '.' : note(old[i]) && old[i] !== 'p' ? old[i] : to.type === 'melodie' ? String(sc[n++ % 6]) : h); if (to.type === 'melodie') { to.eigen = true; to.mijn = [...to.pat]; to.tune = 6; } vis.layer(to).pulse = 1; }
function toggleStep(s, i, on) { s.pat[i] = on ? (DIRS[s.g].pat[s.type] ? (DIRS[s.g].pat[s.type][1][i] !== '.' ? DIRS[s.g].pat[s.type][1][i] : hitChar(s)) : (DIRS[s.g].mel[1][i] !== '.' ? DIRS[s.g].mel[1][i] : String([0, 2, 4, 1][i % 4]))) : '.'; }
function playNow() {                 // met de hand meespelen: klinkt meteen en komt in het ritme
  wake(); if (!run) openUp(); const s = sel, t = now() + .005; if (!s.on) setOn(s, true);
  if (run && !run.over && run.times.length) {
    const sd = 15 / T.bpm, l = run.times[run.times.length - 1], abs = Math.max(0, Math.round(l[1] + (t - l[0]) / sd)); toggleStep(s, abs % 16, true); if (abs > l[1]) s.skip = abs;
    fire(s, s.pat[abs % 16] === 'p' ? 's' : s.pat[abs % 16], abs % 16, (abs / 16) | 0, t, sd);
  } else fire(s, hitChar(s), 0, 0, t, 15 / T.bpm);
}
// ---------- de melodie: teken hem in de ring; naar buiten is hoger, het midden is stil ----------
const F0 = .47, stepF = s => .6 / topOf(s);
const levelAt = (s, i) => { for (let j = 0; j < 16; j++) { const c = s.pat[(i - j + 16) % 16]; if (c === '.') return null; if (c !== '-') return +c; } return null; };
function tidy(s) { for (let i = 0; i < 32; i++) if (s.pat[i % 16] === '-' && s.pat[(i + 15) % 16] === '.') s.pat[i % 16] = '.'; }
function setNote(s, i, v, dir) {
  let c = v === null ? '.' : String(v);
  if (v !== null && dir > 0 && levelAt(s, (i + 15) % 16) === v) { let n = 1; while (n < 4 && s.pat[(i - n + 16) % 16] === '-') n++; if (n < 4) c = '-'; }     // zelfde hoogte doortrekken = langere toon
  s.pat[i] = c; if (v !== null && dir < 0 && s.pat[(i + 1) % 16] === String(v)) s.pat[(i + 1) % 16] = '-';
  tidy(s); s.eigen = true; s.mijn = [...s.pat]; s.tune = 6;
  if (!run && note(c)) fire(s, c, i, 0, now() + .01, 15 / T.bpm);
}
function pen(d, x, y) {
  const R = G.ring, s = d.s, a = Math.atan2(y - R.y, x - R.x), i = Math.round((a + Math.PI / 2) / TAU * 16 + 16) % 16, f = Math.hypot(x - R.x, y - R.y) / (R.r * wob(a, 3)); let v = f < .38 ? null : clamp(Math.round((f - F0) / stepF(s)), 0, topOf(s));
  if (d.li === undefined) { d.same = v !== null && note(s.pat[i]) && Math.abs(+s.pat[i] - v) < 2; if (d.same) v = +s.pat[i]; setNote(s, i, v, 0); }
  else if (i !== d.li) { const n = (i - d.li + 24) % 16 - 8, dir = Math.sign(n); for (let k = 1; k <= Math.abs(n); k++) { const u = k / Math.abs(n), w = v === null || d.lv === null ? v : Math.round(lerp(d.lv, v, u)); setNote(s, (d.li + dir * k + 16) % 16, w, dir); } }
  else if (v !== d.lv) setNote(s, i, v, 0);
  d.li = i; d.lv = v;
}
let pvTimer = 0, pvI = -1;
function preview(s) {                // buiten de jam: laat het deuntje één keer horen
  clearTimeout(pvTimer); pvI = -1; if (!s || run) return; let i = 0;
  const go = () => { if (run || i > 15) { pvI = -1; return; } pvI = i; if (note(s.pat[i])) fire(s, s.pat[i], i, 0, now() + .01, 15 / T.bpm); i++; pvTimer = setTimeout(go, 15000 / T.bpm); }; go();
}
function nextTune(s) { if (s.type === 'stem') { if (!run) { setOn(s, true); sayNow(s.g, s); } else if (!s.on) setOn(s, true); else { drop(s.v, now()); s.v = null; } return; }
  const l = [...TUNES[s.g], ...(s.mijn ? [s.mijn] : [])]; s.tune = ((s.tune || 0) + 1) % l.length; s.pat = [...l[s.tune]]; s.eigen = s.tune === 6; vis.layer(s).pulse = 1; ready(s); preview(s); }
function ready(s) { wake(); if (!run) openUp(); if (!s.on) setOn(s, true); }
const angle = (b, x, y) => Math.atan2(y - b.y, x - b.x);
const setP = (s, key2, v) => { s[key2] = clamp(v, key2 === 'size' ? .05 : 0, 1); apply(s); };
const letGo = p => { if (p === 'mond' && pads.mond === 1 && run) { const w = setInterval(() => { if (pads.mond !== 1) { pads.mond = 0; clearInterval(w); } }, 30); } else pads[p] = 0; if (p === 'gat' && K.ac) applyAll(); };   // een tikje op de mond wacht op de tel
const press = p => { pads[p] = 1; if (p === 'mond') do1('mond'); if (p === 'mond' && !run) sayNow(); if (p === 'gat' && K.ac) applyAll(); };
let empties = [];
cv.addEventListener('pointerdown', e => {
  if (state === 'klaar' || state === 'sluit') return; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  const [x, y] = unview(e.clientX, e.clientY), h = hit(x, y), d = { ...h, x, y, sx: x, sy: y, moved: false }; ptr.set(e.pointerId, d);
  if (h.k === 'pad') press(h.p);
  else if (h.k === 'dreun') { do1('dreun'); dreunTap(); }
  else if (h.k === 'speel') playNow();
  else if (h.k === 'wissel') nextTune(sel);
  else if (h.k === 'teken') { preview(null); ready(d.s); pen(d, x, y); }
  else if (h.k === 'stap') { d.on = sel.pat[h.i] === '.'; toggleStep(sel, h.i, d.on); d.li = h.i; }
  else if (h.k === 'toon') { d.a = angle(h.b, x, y); d.v = sel.pitch; }
  else if (h.k === 'tempo') { d.a = angle(h.b, x, y); d.v = BPMS.indexOf(T.bpm); } else if (h.k === 'raw') { d.a = angle(h.b, x, y); d.v = T.raw; }
  else if (h.k === 'schuif') slide(d, y);
  else if (h.k === 'shape') { d.size = h.s.size; d.edge = h.s.edge; d.was = sel === h.s; sel = h.s; }
  else if (h.k === 'cell') { d.vol = genres[h.g].vol; if (mini(h.g)) d.kijk = setTimeout(() => { if (ptr.get(e.pointerId) === d && !d.moved) { d.gekeken = true; front = h.g; sel = byId(h.g, sel.type); } }, 380); }      // vasthouden: alleen kijken, om er losse klanken uit te pakken
  else if (h.k === 'leeg') { const n = performance.now(); empties = [...empties.filter(q => n - q < 1600), n]; if (empties.length >= 5) { empties = []; $('hulp').hidden = false; } }
});
function slide(d, y) { const b = G.slid[d.i]; let v = clamp((b.y1 - y) / (b.y1 - b.y0), 0, 1); if (d.i === 2 && Math.abs(v - .5) < .05) v = .5; setP(sel, SL[d.i], v); }
cv.addEventListener('pointermove', e => {
  const d = ptr.get(e.pointerId), [x, y] = unview(e.clientX, e.clientY);
  if (!d) { const h = state === 'klaar' ? { k: 'leeg' } : hit(x, y); hover = e.pointerType === 'touch' ? null : h; oog.w = clamp(e.clientX / W * 2 - 1, -1, 1); cv.style.cursor = h.k === 'leeg' ? 'default' : h.k === 'teken' ? 'crosshair' : ['toon', 'tempo', 'raw', 'shape'].includes(h.k) ? 'grab' : 'pointer'; return; }
  const dx = x - d.sx, dy = y - d.sy, dist = Math.hypot(dx, dy); if (dist > 6) d.moved = true;
  if (d.k === 'teken') pen(d, x, y);
  else if (d.k === 'stap') { const h = hit(x, y); if (h.k === 'stap' && h.i !== d.li) { d.li = h.i; toggleStep(sel, h.i, d.on); } }
  else if (d.k === 'toon' || d.k === 'tempo' || d.k === 'raw') {
    let a = angle(d.b, x, y), da = a - d.a; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; d.a = a;
    if (d.k === 'toon') { d.v = clamp(d.v + da / 2.45 * 12, -12, 12); sel.pitch = Math.round(d.v); }
    else if (d.k === 'tempo') { d.v = clamp(d.v + da / (Math.PI * 1.5) * (BPMS.length - 1), 0, BPMS.length - 1); const n = BPMS[Math.round(d.v)]; if (n !== T.bpm) { T.bpm = n; if (K.ac) delays(); } }
    else { d.v = clamp(d.v + da / (Math.PI * 1.5), 0, 1); setRaw(d.v); }
  } else if (d.k === 'schuif') slide(d, y);
  else if (d.k === 'shape' && d.moved) {
    if (dist > Math.max(64, shapeR(d.s) * 2.6)) { d.k = 'carry'; d.home = d.s.g; setP(d.s, 'size', d.size); setP(d.s, 'edge', d.edge); }       // losgescheurd
    else { setP(d.s, 'size', d.size - dy / 95); setP(d.s, 'edge', d.edge + dx / 110); const lv = vis.layer(d.s); lv.stx = dx; lv.sty = dy; }
  }
  else if (d.k === 'cell' && d.moved) { genres[d.g].vol = clamp(d.vol - dy / 160, 0, 1); shapes.forEach(s => s.g === d.g && apply(s)); }
  d.x = x; d.y = y;
  if (d.k === 'carry') { const h = hit(x, y); d.to = h.k === 'cell' ? h : h.k === 'shape' ? h : ['speel', 'toon', 'stap', 'teken', 'wissel'].includes(h.k) ? { k: 'ring' } : null; }
});
function up(e) {
  const d = ptr.get(e.pointerId); if (!d) return; ptr.delete(e.pointerId); const gone = e.type === 'pointercancel';
  if (d.k === 'pad') { letGo(d.p); return; }
  if (gone) return;
  if (d.k === 'stap' || d.k === 'teken') do1('stap'); else if (d.k === 'schuif') do1('schuif'); else if (d.k === 'shape' && d.moved) do1('vorm'); else if (d.k === 'cell' || (d.s && d.s.g !== key)) do1('genre');
  if (d.k === 'teken') { if (!d.moved && d.same) setNote(d.s, d.li, null, 0); }      // tik op een noot = weg
  else if (d.k === 'begin' && !d.moved) begin();
  else if (d.k === 'stop' && !d.moved) finish();
  else if (d.k === 'opnieuw' && !d.moved) restart();
  else if (d.k === 'terug') { state = 'klaar'; strip = take.strip || strip; $('klaar').hidden = false; }
  else if (d.k === 'shape' && !d.moved) { if (!d.s.on) { setOn(d.s, true); do1('aan'); if (d.s.type === 'stem' && !run) sayNow(d.s.g, d.s); } else if (d.was) { setOn(d.s, false); if (d.s.type === 'stem' && !run && K.ac) hush(now()); } }
  else if (d.k === 'cell' && !d.moved) { if (d.gekeken) return; front = d.g; if (run) pending = pending === d.g ? null : d.g; else takeover(d.g); sel = byId(d.g, sel.type); }
  else if (d.k === 'carry') {
    const src = i => note(d.s.pat[i]), to = d.to;
    if (to && to.k === 'ring') {}
    else if (to && to.k === 'shape' && to.s !== d.s) { rhythm(to.s, src); if (!to.s.on) setOn(to.s, true); sel = to.s; }
    else if (to && to.k === 'cell' && d.s && to.g !== d.s.g) { const o = byId(to.g, d.s.type); rhythm(o, src); setOn(o, true); sel = o; }   // dezelfde rol in het andere genre krijgt het ritme
    else if (!to && d.s) setOn(d.s, false);
  }
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('pointerleave', () => { hover = null; });
let wheelAcc = 0;
cv.addEventListener('wheel', e => {
  e.preventDefault(); if (state === 'klaar' || state === 'sluit') return; const h = hit(...unview(e.clientX, e.clientY)), u = -clamp(e.deltaY, -120, 120) / 120; wheelAcc += u; const n = Math.trunc(wheelAcc * 1.01); if (n) wheelAcc = 0;
  if (h.k === 'shape') { do1('vorm'); sel = h.s; setP(h.s, 'size', h.s.size + u * .06); } else if (h.k === 'cell') { genres[h.g].vol = clamp(genres[h.g].vol + u * .06, 0, 1); shapes.forEach(s => s.g === h.g && apply(s)); }
  else if (h.k === 'schuif') setP(sel, SL[h.i], sel[SL[h.i]] + u * .06); else if (h.k === 'raw') setRaw(T.raw + u * .05);
  else if (n && (h.k === 'toon' || h.k === 'speel' || h.k === 'wissel')) sel.pitch = clamp(sel.pitch + n, -12, 12);
  else if (n && (h.k === 'stap' || h.k === 'teken')) sel.pat = sel.pat.map((_, i) => sel.pat[(i - n + 16) % 16]);
  else if (n && h.k === 'tempo') { T.bpm = BPMS[clamp(BPMS.indexOf(T.bpm) + n, 0, BPMS.length - 1)]; if (K.ac) delays(); }
}, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());
const PADKEY = { q: 'bouw', w: 'hak', e: 'gat', r: 'mond' };
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (k === 'escape') { $('hulp').hidden = true; return; }
  if (state === 'klaar' || state === 'sluit') return;
  if (k === ' ') { e.preventDefault(); state === 'stil' ? begin() : finish(); }
  else if (k === 't') { do1('dreun'); dreunTap(); }
  else if (PADKEY[k]) press(PADKEY[k]);
  else if ('1234'.includes(k)) { const x = DIR_ORDER[+k - 1]; run ? pending = x : takeover(x); sel = byId(x, sel.type); }
});
addEventListener('keyup', e => { const p = PADKEY[e.key.toLowerCase()]; if (p) letGo(p); });
addEventListener('blur', () => { for (const k in pads) pads[k] = 0; if (K.ac) applyAll(); });
$('hulp').onclick = () => { $('hulp').hidden = true; };
addEventListener('resize', resize);
fresh = snap(); resize(); setInterval(tick, 25); requestAnimationFrame(frame);
window.LIVE = { setOn, get stand() { return stand; }, set stand(v) { stand = v; resize(); }, fx, flits, vlieg, get front() { return front; }, get state() { return state; }, get take() { return take; }, get run() { return run; }, get key() { return key; }, get sel() { return sel; }, get rec() { return rec; }, T, shapes, G, pads, genres, level: BOUWER.level, begin, finish, restart, view, foc, links, get coach() { return coach; }, get vox() { return vox; }, mouthT, now, dreunTap, get dreunOn() { return dreunOn; } };   // om te testen
})();
