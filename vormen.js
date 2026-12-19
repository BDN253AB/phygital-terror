/* Elke bel is van een ander materiaal, zodat je in één blik ziet waar je zit:
   hardstyle = opgeblazen chroom, rond en glimmend · breakcore = gescheurd papier, scheef over elkaar geplakt · terror = ijzer, roest en prikkeldraad.
   Alles rond (0,0) getekend. r = grootte, t = tijd, p = de klap van nu (0..1), e = karakter, c = kleur, n = eigen toeval, h = hoeveelste klap */
'use strict';
const VORM = (() => {
  const { C, W3, K3, rgba, mixc, clamp } = BOUWER.kit, TAU = Math.PI * 2, { sin, cos, abs, PI } = Math;
  const rnd = (a, b = 0) => { const x = sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453; return x - Math.floor(x); }, R2 = (a, b) => rnd(a, b) * 2 - 1;
  const glad = (g, P) => { const N = P.length; g.beginPath(); for (let i = 0; i <= N; i++) { const a = P[i % N], b = P[(i + 1) % N], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? g.quadraticCurveTo(a[0], a[1], m[0], m[1]) : g.moveTo(m[0], m[1]); } g.closePath(); };
  const hoekig = (g, P) => { g.beginPath(); P.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); };
  const rond = (f, N) => Array.from({ length: N }, (_, i) => { const u = i / N * TAU, q = f(u, i); return [cos(u) * q, sin(u) * q]; });
  const lijn = (g, P, w, col) => { g.beginPath(); P.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };

  /* ---------- hardstyle: opgeblazen chroom ---------- */
  const spiegel = (g, c, r) => { const l = g.createLinearGradient(-r * .25, -r, r * .25, r); l.addColorStop(0, rgba(mixc(c, W3, .92))); l.addColorStop(.26, rgba(mixc(c, W3, .25))); l.addColorStop(.46, rgba(mixc(c, [20, 0, 70], .72))); l.addColorStop(.53, rgba(mixc(c, W3, .7))); l.addColorStop(.76, rgba(c)); l.addColorStop(1, rgba(mixc(c, [30, 0, 80], .6))); return l; };
  const chroom = (g, P, c, r) => { glad(g, P); g.fillStyle = spiegel(g, c, r); g.fill(); g.lineWidth = Math.max(1, r * .05); g.strokeStyle = rgba(mixc(c, [24, 0, 70], .65)); g.stroke(); };
  const glans = (g, x, y, r, a = -.5) => { g.beginPath(); g.ellipse(x, y, r, r * .42, a, 0, TAU); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill(); };
  const parel = (g, x, y, r, c, s, t) => { g.save(); g.translate(x, y); glad(g, rond(u => r * (1 + .1 * sin(u * 2 + s + t)), 10)); const l = g.createRadialGradient(-r * .3, -r * .4, 0, 0, 0, r * 1.1); l.addColorStop(0, '#fff'); l.addColorStop(.35, rgba(mixc(c, W3, .35))); l.addColorStop(1, rgba(mixc(c, [30, 0, 110], .65))); g.fillStyle = l; g.fill(); g.restore(); };
  const bol = (g, x, y, r, c, s, t) => { g.save(); g.translate(x, y); chroom(g, rond(u => r * (1 + .06 * sin(u * 2 + s + t) + .04 * sin(u * 3 - s)), 14), c, r); glans(g, -r * .3, -r * .45, r * .2); g.restore(); };
  const slang = (g, P, w, c) => { g.lineCap = g.lineJoin = 'round'; const sch = d => P.map(q => [q[0] + d * w * .3, q[1] + d * w]); lijn(g, P, w * 1.16, rgba(mixc(c, [24, 0, 70], .7))); lijn(g, P, w, rgba(c)); lijn(g, sch(.16), w * .42, rgba(mixc(c, [24, 0, 70], .5))); lijn(g, sch(-.1), w * .34, rgba(mixc(c, W3, .55))); lijn(g, sch(-.24), w * .13, '#fff'); };
  const hardstyle = {
    kick(g, r, t, p, e, c, n) {      // kop met een staart: zo klinkt hij ook
      for (let i = 5; i; i--) bol(g, r * (-.42 + i * .33 * (1 + p * .16)), r * (sin(t * 3 - i * .8) * .1 * (1 + p * 2) + i * .035), r * (.66 - i * .085), i % 2 ? mixc(c, C.ijs, .75) : c, n + i, t);
      bol(g, -r * .42, 0, r * (.74 + p * .12), c, n, t);
      if (e > .5) for (let i = 0; i < 5; i++) { const a = 2.3 + i * .42; g.lineCap = 'round'; lijn(g, [[cos(a) * r * .8 - r * .42, sin(a) * r * .8], [cos(a + .1) * r * (1 + e * .4) - r * .42, sin(a + .1) * r * (1 + e * .4)]], r * .1, rgba(C.goud)); }
    },
    knal(g, r, t, p, e, c, n) {      // een opgeblazen bliksem
      const k = 1 + p * .2; g.rotate(sin(t * 1.1 + n) * .12);
      chroom(g, [[.12, -1.12], [.5, -.98], [.2, -.28], [.72, -.34], [.68, -.02], [-.2, 1.14], [-.42, 1.02], [-.1, .2], [-.62, .26], [-.6, -.06]].flatMap(([x, y]) => [[x * r * k, y * r * k], [x * r * k * .96, y * r * k * .97]]), c, r * 1.1); glans(g, r * .16, -r * .72, r * .13, -1.1);
    },
    bas(g, r, t, p, e, c) {          // zwelt aan en breekt af, drie keer
      for (let k = 0; k < 3; k++) {
        const x0 = r * (-1.45 + k * .95), L = r * .92, a = .2 + .46 * (.75 + .25 * sin(t * 2.4 + k * 1.9)) * (1 + p * .3), P = [], y = (u, z) => z * r * (.05 + a * Math.pow(u, 1.35)) + sin(u * 5 + t * 2 + k) * r * .05;
        for (let i = 0; i <= 8; i++) P.push([x0 + L * i / 8, y(i / 8, -1)]); P.push([x0 + L * 1.17, -r * a * .72], [x0 + L * 1.24, 0], [x0 + L * 1.17, r * a * .72]); for (let i = 8; i >= 0; i--) P.push([x0 + L * i / 8, y(i / 8, 1)]);
        chroom(g, P, k === 1 ? mixc(c, C.roze, .7) : c, r * .72); glans(g, x0 + L * .72, -r * a * .42, r * .13, -.4);
      }
    },
    tik(g, r, t, p, e, c, n, h) {    // drie fonkels
      [[-.34, .2, .78], [.5, -.42, .52], [.42, .62, .36]].forEach(([x, y, k], i) => {
        const q = r * k * (1 + (i === h % 3 ? p * .6 : 0)), m = .2 + .06 * sin(t * 3 + i); g.save(); g.translate(x * r, y * r); g.rotate(sin(t * .8 + i * 2) * .3);
        chroom(g, rond((u, j) => q * (j % 4 === 0 ? 1.7 + .3 * R2(j, i) : j % 2 ? m * 1.5 : m * 1.2), 16), i === 1 ? C.goud : c, q); g.restore();
      });
    },
    klap(g, r, t, p, e, c, n) {      // twee schelpen die tegen elkaar slaan
      const gat = r * .52 * (1 - p);
      for (const k of [-1, 1]) {
        g.save(); g.rotate(.5); g.scale(k, 1); g.translate(gat * .5 + r * .06, 0); g.rotate(-.16 * (1 - p));
        const P = []; for (let i = 0; i <= 9; i++) { const u = -PI / 2 + PI * i / 9; P.push([cos(u) * r * (.82 + .12 * sin(i * 1.9)), sin(u) * r * 1.02]); } P.push([-r * .1, r * .98], [-r * .04, r * .5], [r * .12, 0], [-r * .04, -r * .5], [-r * .1, -r * .98]);
        chroom(g, P, k > 0 ? c : mixc(c, C.roze, .8), r); glans(g, r * .48, -r * .45, r * .17, .7); g.restore();
      }
      g.lineCap = 'round'; if (p > .25) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + n; lijn(g, [[cos(a) * r * 1.05, sin(a) * r * 1.05], [cos(a + .06) * r * (1.15 + p * .45), sin(a + .06) * r * (1.15 + p * .45)]], r * .09, rgba(i % 2 ? C.ijs : W3, p)); }
    },
    perc(g, r, t, p, e, c, n) {      // een veer
      g.rotate(-.75); const P = [], k = 1 - p * .35;
      for (let i = 0; i <= 64; i++) { const u = i / 64; P.push([cos(u * TAU * 4.4) * r * (.5 + .12 * sin(u * 4 + n)), (u - .5) * r * 2.1 * k + sin(u * TAU * 4.4) * r * .17]); } slang(g, P, r * .24, c);
    },
    akkoord(g, r, t, p, e, c, n) {   // een waaier van licht uit één bol
      g.save(); g.translate(0, r * .72); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const a = -PI / 2 + (i - 3) * .3 * (1 + .12 * sin(t * 1.3)) + sin(t * 1.7 + i) * .05, L = r * (1.75 + .3 * sin(i * 2.3 + n) + p * .5), w = r * (.17 + p * .08), q = i % 2 ? mixc(C.ijs, C.cobalt, .2) : c, l = g.createLinearGradient(0, 0, cos(a) * L, sin(a) * L);
        l.addColorStop(0, rgba(mixc(q, W3, .5), .95)); l.addColorStop(.75, rgba(q, .6)); l.addColorStop(1, rgba(q, .06));
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(cos(a - .09) * L * .5 + sin(t + i) * r * .04, sin(a - .09) * L * .5, cos(a) * L + sin(a) * w, sin(a) * L - cos(a) * w); g.lineTo(cos(a) * L - sin(a) * w, sin(a) * L + cos(a) * w); g.closePath(); g.fillStyle = l; g.fill();
      }
      g.globalCompositeOperation = 'source-over'; bol(g, 0, 0, r * (.36 + p * .08), C.goud, n, t); g.restore();
    },
    melodie(g, r, t, p, e, c, n) {   // een krul die omhoog giert
      const P = []; for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * TAU * 1.55 + 1.2 + sin(t) * .1, q = r * (.12 + u * .72); P.push(u <= .8 ? [cos(a) * q, sin(a) * q + r * .15] : [P[32][0] + (u - .8) * r * 2.2, P[32][1] - Math.pow((u - .8) * 5, 1.4) * r * (.8 + p * .5)]); }
      g.scale(1.15, 1.15); slang(g, P, r * (.27 + p * .06), c); const z = P[40]; bol(g, z[0], z[1], r * (.23 + p * .1), C.roze, n, t);
    },
  };

  /* ---------- breakcore: gescheurd papier ---------- */
  // scheur elke zijde in stukjes; z = welke scheur (verandert per klap, dus hij wordt steeds opnieuw geknipt)
  const scheur = (P, d, z, k = 4) => P.flatMap((a, i) => { const b = P[(i + 1) % P.length], o = [a]; for (let j = 1; j < k; j++) { const u = j / k + R2(i * 9 + j, z) * .08; o.push([a[0] + (b[0] - a[0]) * u + R2(i * 7 + j, z + 3) * d, a[1] + (b[1] - a[1]) * u + R2(i * 5 + j, z + 8) * d]); } return o; });
  function papier(g, P, col, r, z, mis = 1, stip = false) {
    const m = r * .09 * mis; g.save(); g.translate(m * 1.3, m); hoekig(g, scheur(P, r * .06, z)); g.fillStyle = rgba(C.inkt, .85); g.fill();
    g.translate(-m * 2.4, -m * .5); hoekig(g, scheur(P, r * .07, z + 1)); g.fillStyle = rgba(col === C.cyaan ? C.knalroze : C.cyaan); g.fill(); g.restore();      // drukfout: de kleur eronder ligt ernaast
    hoekig(g, scheur(P.map(q => [q[0] * 1.07, q[1] * 1.07]), r * .075, z + 2, 5)); g.fillStyle = rgba(C.papier); g.fill(); hoekig(g, scheur(P, r * .035, z + 4)); g.fillStyle = rgba(col); g.fill();
    if (stip) {
      const [x0, y0] = P[0], [x1, y1] = P[2]; g.beginPath();
      for (let i = 1; i < 5; i++) for (let j = 1; j < 5; j++) { const x = x0 + (x1 - x0) * (i + (j % 2) * .4) / 5.6, y = y0 + (y1 - y0) * j / 5, q = r * .075 * (1.3 - i * .2); g.moveTo(x + q, y); g.arc(x, y, q, 0, TAU); } g.fillStyle = rgba(C.inkt, .75); g.fill();
    }
  }
  const vak = (x, y, w, h, s = 0) => [[x - w + s, y - h], [x + w * .94 + s, y - h * 1.12], [x + w - s, y + h], [x - w * 1.06 - s, y + h * .9]];
  const breakcore = {
    kick(g, r, t, p, e, c, n, h) {   // een blok in drie repen, elke klap anders verschoven
      [c, C.lemon, c].forEach((k, i) => { const x = (R2(h + i, n) * .3 + [-.12, .16, -.05][i]) * r * (1 + p * 1.1); papier(g, vak(x, (i - 1) * r * .6, r * .85, r * .25, r * .06 * R2(i, n)), k, r, n + h % 5 + i * 10, 1 + p * 2, i === 1); });
    },
    knal(g, r, t, p, e, c, n, h) {   // scherven
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + n + (h % 3) * .5, d = r * (.4 + p * .5); g.save(); g.translate(cos(a) * d, sin(a) * d); g.rotate(a + R2(i, n) * .5); papier(g, [[-r * .3, -r * .34], [r * (.62 + .2 * rnd(i, n)), -r * .04], [-r * .22, r * .32]], i % 2 ? C.lemon : c, r * .8, n + i + h % 4); g.restore(); }
    },
    bas(g, r, t, p, e, c, n, h) {    // een strook die in stukken is gehakt
      const z = Math.floor(t * 4);
      for (let i = 0; i < 6; i++) { const x = r * (-1.35 + i * .54), y = r * R2(i, n + (i % 2 ? z : h)) * .3, hh = r * (.24 + .34 * rnd(i * 3, n + h) * (1 + p * .5)); papier(g, vak(x, y, r * .25, hh, r * .08 * (i % 2 ? 1 : -1)), [c, C.inkt, C.knalroze, c, C.papier, C.knalroze][i], r * .8, n + i + (h % 4) * 6, 1, i === 3); }
    },
    tik(g, r, t, p, e, c, n, h) {    // snippers die bij elke tik opnieuw vallen
      for (let i = 0; i < 8; i++) {
        const x = R2(i, h + n) * r * .95, y = R2(i + 20, h + n) * r * .85 - p * r * .2, q = r * (.13 + .15 * rnd(i, 4)), d = r * .05; g.save(); g.translate(x, y); g.rotate(rnd(i, h) * 6);
        hoekig(g, [[-q + d, -q * .6 + d], [q + d, -q * .8 + d], [q * .8 + d, q * .7 + d], [-q * 1.1 + d, q * .5 + d]]); g.fillStyle = rgba(C.inkt, .8); g.fill(); hoekig(g, [[-q, -q * .6], [q, -q * .8], [q * .8, q * .7], [-q * 1.1, q * .5]]); g.fillStyle = rgba([c, C.knalroze, C.cyaan, C.lemon][i % 4]); g.fill(); g.restore();
      }
    },
    klap(g, r, t, p, e, c, n, h) {   // een uitgeknipte ontploffing, drie keer over elkaar gedrukt
      const ster = (k, z, d) => rond((u, i) => r * k * (i % 2 ? .52 + .1 * rnd(i, z) : 1 + .42 * rnd(i, z)) * (1 + p * d), 22), vul = (k, z, d, kl) => { hoekig(g, ster(k, n + z + h % 6, d)); g.fillStyle = rgba(kl); g.fill(); };
      g.rotate(h % 2 ? .12 : -.12); g.save(); g.translate(-r * .12, r * .06); vul(1.08, 0, .4, C.cyaan); g.translate(r * .24, -r * .1); vul(1.04, 2, .3, C.knalroze); g.restore(); vul(.98, 4, .2, C.inkt); vul(.86, 4, .2, c); vul(.42, 5, .5, C.papier);
    },
    perc(g, r, t, p, e, c, n, h) {   // plakband kruislings, haastig
      for (let i = 0; i < 4; i++) {
        g.save(); g.rotate(i * .85 + .3 + R2(i, n + h) * .3); g.translate(R2(i, n + 4) * r * .2, R2(i, n + h) * r * (.16 + p * .2)); const L = r * (1.02 + .15 * R2(i, n)), w = r * .2, P = [[-L, -w]];
        for (let k = 1; k < 6; k++) P.push([-L + 2 * L * k / 6, -w + R2(k, i) * r * .03]); P.push([L, -w * .9]); for (let k = 1; k < 5; k++) P.push([L + (k % 2 ? -1 : 1) * r * .07, -w + 2 * w * k / 5]); P.push([L, w], [-L, w * .9]); for (let k = 1; k < 5; k++) P.push([-L + (k % 2 ? 1 : -1) * r * .07, w - 2 * w * k / 5]);
        hoekig(g, P); g.fillStyle = rgba([c, C.lemon, C.papier, C.knalroze][i], .88); g.fill(); g.lineWidth = r * .05; g.strokeStyle = rgba(C.inkt, .85); g.stroke(); for (let k = 0; k < 3; k++) lijn(g, [[-L * .7 + k * L * .55, -w * .5], [-L * .5 + k * L * .55, w * .5]], r * .05, rgba(C.inkt, .5)); g.restore();
      }
    },
    akkoord(g, r, t, p, e, c, n, h) { // een stapel vellen
      [[C.knalroze, .42], [C.zuur, -.3], [c, .07]].forEach(([k, a], i) => {
        g.save(); g.rotate(a * (1 + p * .8) + sin(t * .7 + i) * .04); g.translate((i - 1) * r * .12, (i - 1) * -r * .08); papier(g, vak(0, 0, r * .66, r * .86, r * .05), k, r, n + i * 4 + (i === 2 ? h % 3 : 0), .8);
        if (i === 2) for (let j = 0; j < 3; j++) lijn(g, [[-r * .45, r * (-.5 + j * .42)], [-r * .1, r * (-.56 + j * .42 + .1 * R2(j, n))], [r * .4, r * (-.48 + j * .42)]], r * .13, rgba(C.inkt)); g.restore();
      });
    },
    melodie(g, r, t, p, e, c, n, h) { // een driftige krabbel, elke noot opnieuw gezet
      g.lineCap = 'round'; g.lineJoin = 'round'; const P = d => Array.from({ length: 15 }, (_, i) => [R2(i, n + h % 7) * r * .95 * (i % 2 ? 1 : .8) + d, (i / 14 - .5) * r * 1.7 + R2(i + 30, n + h % 7) * r * .42 + d]);
      lijn(g, P(r * .09), r * .24, rgba(C.inkt)); lijn(g, P(-r * .06), r * .17, rgba(C.cyaan)); lijn(g, P(0), r * .17, rgba(c)); lijn(g, P(-r * .02), r * .05, rgba(C.papier)); if (p > .1) { hoekig(g, rond((u, i) => r * .3 * p * (i % 2 ? .5 : 1.3), 10)); g.fillStyle = rgba(C.lemon); g.fill(); }
    },
  };

  /* ---------- terror: ijzer ---------- */
  const smeed = (g, c, r) => { const l = g.createLinearGradient(-r * .7, -r, r * .7, r); l.addColorStop(0, rgba(mixc(c, W3, .75))); l.addColorStop(.24, rgba(mixc(c, C.bot, .25))); l.addColorStop(.5, rgba(mixc(c, K3, .5))); l.addColorStop(.7, rgba(mixc(c, C.roest, .75))); l.addColorStop(1, rgba(mixc(C.roest, K3, .72))); return l; };
  const ijzer = (g, P, c, r, gat) => { hoekig(g, P); if (gat) { gat.slice().reverse().forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); } g.fillStyle = smeed(g, c, r); g.fill('evenodd'); g.lineJoin = 'miter'; g.miterLimit = 5; g.lineWidth = Math.max(1.4, r * .085); g.strokeStyle = '#0a0405'; g.stroke(); g.lineWidth = Math.max(.8, r * .034); g.strokeStyle = rgba(C.bot, .85); g.stroke(); };
  const barst = (g, a, r0, r1, w, col, s) => { const P = []; for (let i = 0; i <= 5; i++) { const q = r0 + (r1 - r0) * i / 5, b = a + R2(i, s) * .3; P.push([cos(b) * q, sin(b) * q]); } g.lineJoin = 'miter'; lijn(g, P, w, col); };
  const terror = {
    kick(g, r, t, p, e, c, n) {      // een gepinde kogel, gloeiend in de barsten
      g.rotate(t * .5 + n); ijzer(g, rond((u, i) => i % 4 === 0 ? r * (1.22 + .18 * rnd(i, n) + e * .25 + p * .15) : i % 2 ? r * (.74 + .05 * R2(i, n)) : r * .7, 36), c, r); ijzer(g, rond((u, i) => r * (.64 + .05 * R2(i, n + 2)), 13), mixc(c, K3, .3), r * .7);
      for (let i = 0; i < 5; i++) barst(g, i / 5 * TAU + .4, r * .08, r * (.5 + p * .1), r * (.06 + p * .08), rgba(mixc(C.roest, C.lemon, p)), n + i);
    },
    knal(g, r, t, p, e, c, n) {      // een kromgeslagen moer
      g.rotate(-t * .6 + p * .7); ijzer(g, rond((u, i) => r * (i % 2 ? .87 : 1.12) * (1 + .08 * R2(i, n)), 12), c, r, rond((u, i) => r * (.43 + .06 * R2(i, n + 5)), 10));
      for (let i = 0; i < 4; i++) lijn(g, [[cos(i * 1.6) * r * .58, sin(i * 1.6) * r * .58], [cos(i * 1.6 + .3) * r * .84, sin(i * 1.6 + .3) * r * .84]], r * .07, 'rgba(10,4,4,.7)');
    },
    bas(g, r, t, p, e, c, n) {       // een ketting onder spanning
      g.lineCap = g.lineJoin = 'round';
      for (const laag of [0, 1]) for (let i = 0; i < 5; i++) {
        if ((i % 2) !== laag) continue; g.save(); g.translate(r * (-1.28 + i * .64), sin(t * 5 + i * 1.3) * r * (.05 + p * .16)); g.rotate(R2(i, n) * .2);
        const P = rond(u => r * (i % 2 ? .3 : .46) * (1 + .04 * sin(u * 3 + i)), 14).map(q => [q[0] * (i % 2 ? 1.55 : 1.05), q[1] * (i % 2 ? .62 : 1)]); P.push(P[0], P[1]);
        lijn(g, P, r * .32, '#0a0405'); lijn(g, P, r * .22, rgba(mixc(c, i % 2 ? C.roest : K3, .4))); lijn(g, P.map(q => [q[0] - r * .02, q[1] - r * .05]), r * .07, rgba(mixc(c, C.bot, .7))); g.restore();
      }
    },
    tik(g, r, t, p, e, c, n, h) {    // drie spijkers
      for (let i = 0; i < 3; i++) { const k = h % 3 === i ? p : 0; g.save(); g.translate(r * (-.6 + i * .6), r * (.1 * R2(i, n) + k * .32)); g.rotate((i - 1) * -.2 + .1 * R2(i, n)); ijzer(g, [[-r * .3, -r * .98], [r * .27, -r * 1.06], [r * .29, -r * .84], [r * .1, -r * .78], [r * .11, r * .5], [r * .02, r * 1.02], [-r * .09, r * .5], [-r * .1, -r * .74], [-r * .28, -r * .8]], i === 1 ? mixc(c, C.roest, .5) : c, r); g.restore(); }
    },
    klap(g, r, t, p, e, c, n, h) {   // een inslag: gat met barsten
      g.rotate((h % 4) * 1.1); g.lineCap = 'butt';
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R2(i, n) * .2, L = r * (.95 + .45 * rnd(i, n + 1) + p * .4); barst(g, a, r * .3, L, r * .17, '#0a0405', n + i); barst(g, a, r * .3, L * .97, r * (.065 + p * .06), rgba(mixc(c, C.roest, 1 - p)), n + i); }
      ijzer(g, rond((u, i) => r * (i % 2 ? .4 : .62) * (1 + .22 * R2(i, n)), 14), mixc(c, C.roest, .3), r * .6); hoekig(g, rond((u, i) => r * (.27 + .07 * R2(i, n + 3) + p * .06), 9)); g.fillStyle = p > .3 ? rgba(mixc(C.bloed, C.lemon, p)) : '#050203'; g.fill();
    },
    perc(g, r, t, p, e, c, n) {      // een zaagblad dat een tand verder springt
      g.rotate(t * 1.8 + p * .8); const N = 11;
      ijzer(g, Array.from({ length: N * 3 }, (_, i) => { const k = i / 3 | 0, u = (k + [0, .16, .62][i % 3]) / N * TAU, q = r * [.78, 1.14 + e * .15 + .07 * R2(k, n), .86][i % 3]; return [cos(u) * q, sin(u) * q]; }), c, r, rond((u, i) => r * (.2 + .03 * R2(i, n)), 8));
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .3; lijn(g, [[cos(a) * r * .34, sin(a) * r * .34], [cos(a + .5) * r * .62, sin(a + .5) * r * .62]], r * .09, '#0a0405'); }
    },
    akkoord(g, r, t, p, e, c, n) {   // een turbine die lucht hapt
      ijzer(g, rond((u, i) => r * (1.02 + (i % 3 ? 0 : .1) + .03 * R2(i, n)), 18), C.ijzer, r); hoekig(g, rond((u, i) => r * (.82 + .03 * R2(i, n + 1)), 16)); g.fillStyle = '#0a0304'; g.fill();
      g.save(); g.rotate(t * 3); for (let i = 0; i < 7; i++) { g.rotate(TAU / 7); ijzer(g, [[r * .12, -r * .05], [r * .76, -r * .27], [r * .8, r * .06], [r * .3, r * .15]], c, r * .6); } g.restore();
      hoekig(g, rond((u, i) => r * (.25 + .04 * R2(i, n) + p * .12), 9)); g.fillStyle = rgba(mixc(C.bloed, C.lemon, p * .8)); g.fill();
    },
    melodie(g, r, t, p, e, c, n) {   // een haak die slingert
      g.scale(1.2, 1.2); g.translate(0, -r * .95); g.rotate(sin(t * 1.6 + n) * .22 + p * .3); g.translate(0, r * .95); const P = [], Q = [];
      for (let i = 0; i <= 14; i++) { const a = -PI * .5 + i / 14 * PI * 1.42, w = r * (.23 * (1 - i / 14) + .02); P.push([r * .08 + cos(a) * (r * .52 + w), r * .4 + sin(a) * (r * .52 + w)]); Q.unshift([r * .08 + cos(a) * (r * .52 - w), r * .4 + sin(a) * (r * .52 - w)]); }
      ijzer(g, [[-r * .12, -r * .75], [r * .14, -r * .8], [r * .17, -r * .3], ...P, [P[14][0] - r * .16, P[14][1] - r * .24], ...Q, [-r * .14, -r * .05]], c, r);
      ijzer(g, rond((u, i) => r * (.28 + .03 * R2(i, n)), 10).map(q => [q[0], q[1] - r * .92]), C.ijzer, r * .4, rond(() => r * .12, 8).map(q => [q[0], q[1] - r * .92]));
    },
  };
  const alle = { hardstyle, breakcore, terror };

  function teken(g, genre, type, x, y, r, lv, o) {       // o: edge, n, col, raw, still, alpha
    const p = o.still ? 0 : lv.pulse, h = lv.hits || 0; g.save(); g.translate(x + (lv.stx || 0) * .45, y + (lv.sty || 0) * .45); g.globalAlpha *= o.alpha ?? 1; g.scale(1 + p * .16, 1 + p * .16);
    if (o.raw > .55 && p > .02) { const j = (o.raw - .55) * 22 * p; g.translate(sin(h * 12.9) * j, sin(h * 78.2) * j); }
    alle[genre][type](g, r, o.still ? 0 : lv.tt || 0, p, clamp(o.edge + (o.raw - .5), 0, 1), o.col, o.n || 0, h); g.restore();
  }

  /* ---------- de bellen zelf ---------- */
  const R = Math.sign, ei = (u, rx, ry) => [R(cos(u)) * Math.pow(abs(cos(u)), .86) * rx, R(sin(u)) * Math.pow(abs(sin(u)), .86) * ry];      // iets vierkanter dan een ei
  function cel(g, genre, v, ch, basis) {
    const rx = v.rx * (1 + (v.bump || 0) * .04), ry = v.ry * (1 + (v.bump || 0) * .04), licht = .35 + v.glow * .65;
    if (genre === 'hardstyle') {     // dik glas met een opgeblazen rand van chroom
      basis(); const K = u => 1 + .035 * sin(u * 2 + v.tt) + .03 * sin(u * 3 - v.tt * .7);
      for (const [w, c, d] of [[.17, [30, 0, 110], 0], [.12, C.roze, 0], [.05, C.ijs, .012], [.018, W3, .018]]) { g.beginPath(); for (let i = 0; i <= 48; i++) { const u = i / 48 * TAU, k = K(u) - d; g.lineTo(cos(u) * rx * k, sin(u) * ry * k); } g.closePath(); g.lineWidth = ry * w * (1 + ch * .5); g.strokeStyle = rgba(c, licht); g.stroke(); }
      g.save(); g.globalAlpha *= licht; for (let i = 0; i < 22; i++) { if (rnd(i, 5) < .55) continue; const u = i / 22 * TAU + sin(v.tt * .4 + i) * .04; parel(g, cos(u) * rx * K(u), sin(u) * ry * K(u), ry * (.045 + .055 * rnd(i, 9)), i % 3 ? C.ijs : C.goud, i, v.tt); } g.restore();
    } else if (genre === 'breakcore') {   // gescheurde vellen, scheef op elkaar
      const z = Math.floor(v.tt * 1.2), hoek = [[-.98, -.42], [-.55, -.97], [.1, -.83], [.62, -1], [1.02, -.5], [.9, .2], [1, .74], [.35, .88], [-.2, 1.02], [-.74, .84], [-1.04, .3]], vorm = (s, d) => scheur(hoek.map(([a, b], i) => [a * rx * s + R2(i, d) * rx * .03, b * ry * s + R2(i, d + 4) * ry * .05]), ry * .035, d, 5);
      for (const [dx, dy, c, d] of [[.045, .06, C.knalroze, 3], [-.04, -.03, C.cyaan, 6]]) { g.save(); g.translate(dx * ry * (1 + ch * 2), dy * ry); hoekig(g, vorm(1.02, d + z % 2)); g.lineWidth = ry * .07; g.strokeStyle = rgba(c, licht); g.lineJoin = 'miter'; g.stroke(); g.restore(); }
      hoekig(g, vorm(1, 1)); const l = g.createRadialGradient(0, 0, 0, 0, 0, rx); l.addColorStop(0, `rgba(34,44,0,${.62 + ch * .2})`); l.addColorStop(1, rgba([92, 110, 0], .5)); g.fillStyle = l; g.fill(); g.lineWidth = ry * .065; g.strokeStyle = rgba(C.papier, .3 + licht * .7); g.stroke(); g.lineWidth = ry * .016; g.strokeStyle = rgba(C.inkt, .8); g.stroke();
      [[-.8, -.74, -.7], [.86, -.8, .62], [.72, .86, -.35], [-.86, .68, .5]].forEach(([a, b, w], i) => {      // vastgeplakt met tape
        g.save(); g.translate(a * rx, b * ry); g.rotate(w); const L = ry * .24, q = ry * .07; hoekig(g, [[-L, -q], [-L * .4, -q * 1.1], [L, -q * .9], [L * .93, -q * .2], [L * 1.04, q * .3], [L * .96, q], [-L, q * 1.1], [-L * .92, q * .2], [-L * 1.06, -q * .4]]); g.fillStyle = rgba([C.lemon, C.knalroze, C.papier, C.cyaan][i], .55 + licht * .3); g.fill(); g.restore();
      });
    } else {                         // een gesmede plaat met punten naar buiten
      const rand = (s, uit) => Array.from({ length: 60 }, (_, i) => { const k = s * (1 + .05 * R2(i >> 1, 7)) * (i % 2 || !uit || rnd(i, 3) < .45 ? 1 : 1 + (.05 + .09 * rnd(i, 4)) * (1 + ch * .6)); return ei(i / 60 * TAU + R2(i, 2) * .012, rx * k, ry * k); });
      hoekig(g, rand(1, true)); const l = g.createRadialGradient(0, ry * .2, 0, 0, 0, rx * 1.05); l.addColorStop(0, rgba([72, 26, 12], .55 + ch * .3)); l.addColorStop(.75, 'rgba(14,7,8,.74)'); l.addColorStop(1, rgba([40, 34, 34], .9)); g.fillStyle = l; g.fill();
      g.lineJoin = 'miter'; g.miterLimit = 6; for (const [w, c] of [[.09, 'rgba(8,4,5,.95)'], [.045, rgba(mixc(C.ijzer, C.roest, .25 + .5 * ch), licht)], [.012, rgba(C.bot, licht * .8)]]) { g.lineWidth = ry * w; g.strokeStyle = c; g.stroke(); }
      hoekig(g, rand(.9, false)); g.lineWidth = ry * .018; g.strokeStyle = rgba(C.roest, licht * .6); g.stroke();
      for (let i = 0; i < 10; i++) { const [a, b] = ei(i / 10 * TAU + .3, rx * .945, ry * .94), q = ry * .035; hoekig(g, rond((w, j) => q * (1 + .2 * R2(j, i)), 6).map(m => [m[0] + a, m[1] + b])); g.fillStyle = rgba(mixc(C.ijzer, C.roest, rnd(i, 2)), licht); g.fill(); g.lineWidth = 1; g.strokeStyle = '#0a0405'; g.stroke(); }      // bouten
      [2.5, 5.6, .6].forEach((a0, i) => { const P = []; for (let j = 0; j < 6; j++) P.push([cos(a0) * rx * (.97 - j * .075) + R2(j, i) * ry * .05, sin(a0) * ry * (.97 - j * .05) + R2(j, i + 4) * ry * .09]); lijn(g, P, ry * .02, rgba(mixc(C.roest, C.lemon, ch), licht * (.6 + ch * .4))); });      // barsten
    }
  }
  return { teken, cel, heeft: (g, type) => !!(alle[g] && alle[g][type]), rond, hoekig, ijzer, rnd, R2 };
})();
