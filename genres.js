/* Drie soorten geweld: hardstyle, breakcore en terror. Alles wordt hier uitgerekend, er zit geen bestaande muziek in. */
'use strict';
(() => {
  const { DIRS, DIR_ORDER, STYLE, SWEET, FILLS, C } = BOUWER.kit;
  DIR_ORDER.splice(0, 9, 'hardstyle', 'breakcore', 'terror');
  for (const g of DIR_ORDER) DIRS[g] = JSON.parse(JSON.stringify(DIRS.schranz));
  Object.assign(C, { goud: [255, 196, 30], roze: [255, 40, 190], ijs: [120, 215, 255], zuur: [206, 255, 0], papier: [255, 246, 222], inkt: [24, 10, 34], cyaan: [0, 220, 235], knalroze: [255, 0, 120], bot: [232, 220, 196], roest: [214, 78, 18], bloed: [232, 0, 22], ijzer: [150, 158, 172] });
  const zet = (g, o, pat) => { Object.assign(DIRS[g], o); for (const k in pat) DIRS[g].pat[k] = [pat[k], pat[k], pat[k]]; };

  // hardstyle: een stamp met een lange zingende staart, en de omgekeerde bas die er telkens tussen aanzwelt
  zet('hardstyle', { name: 'Hardstyle', bpms: [150, 155, 160], bpm: 150, root: 31, prog: [0, 0, -4, -2], swing: 0, kick: { kind: 'staart', f0: 820, f1: 49, hold: .27, drive: 16, mid: 950 }, bass: 'omgekeerd', snare: 'clap', hatKind: 'crack', hatF: 9000, hatG: .75, perc: 'P', pad: 'stab', stab: 'super', lead: 'gil', scale: [0, 2, 3, 5, 7, 8, 10], chord: [0, 3, 7, 12] }, {
    kick: 'x...x...x...x...', klap: '....x.......x...', tik: '..O...O...O...O.', bas: '..x...x...x...x.', perc: 'P.....P...P..P..', akkoord: 's..s..s...s..s..' });
  DIRS.hardstyle.mel = ['0-.0-.2-3-.2-.0.', '0-.0-.2-3-.2-.0.', '0-.0-.2-3-.2-.0.']; SWEET.hardstyle = [0, 3, 7, 12]; FILLS.hardstyle = ['roll', 'gap', 'tom', 'gap'];

  // breakcore: een drumstel door de versnipperaar, een grommende bas en een muziekdoosje dat nergens van weet
  zet('breakcore', { name: 'Breakcore', bpms: [170, 175, 180], bpm: 175, root: 33, prog: [0, 0, 3, -2], swing: 0, kick: { f0: 210, f1: 54, sw: .028, dec: .2, drive: .55 }, bass: 'reese', snare: 'amen', hatKind: 'trash', hatF: 7600, hatG: .8, perc: 'S', pad: 'stab', stab: 'stab', lead: 'bell', scale: [0, 2, 3, 7, 8], chord: [0, 3, 7, 10] }, {
    kick: 'x.x.......xx....', klap: '....x..o.o..x..o', tik: 'x.x.xxx.x.xxx.xO', bas: 'X-----..x--.X---', perc: 'K.HKS.HSKHSKS.RS', akkoord: '...s......s..s..' });
  DIRS.breakcore.mel = ['0.2.4.7.4.2.1...', '0.2.4.7.4.2.1...', '0.2.4.7.4.2.1...']; SWEET.breakcore = [0, 3, 7, 14]; FILLS.breakcore = ['roll', 'hatroll', 'gap', 'roll'];

  // terror: gabber op topsnelheid. De stamp is een muur, de rest is sloopwerk
  zet('terror', { name: 'Terror', bpms: [190, 200, 210], bpm: 200, root: 29, prog: [0, 0, 0, 1], swing: 0, kick: { kind: 'staart', f0: 520, f1: 55, hold: .19, drive: 38, mid: 1900 }, bass: 'muur', snare: 'blik', hatKind: 'metal', hatF: 8800, hatG: .8, perc: 'Z', pad: 'dark', stab: 'stab', lead: 'hoover', scale: [0, 1, 3, 6, 7], chord: [0, 1, 6] }, {
    kick: 'x...x...x...x...', klap: '....x.......x.oo', tik: '..X...X...X...X.', bas: '..xx..xx..xx..xx', perc: 'Z..Z..Z..Z..Z.Z.', akkoord: 's.....s.....s...' });
  DIRS.terror.mel = ['0---3-1-0---6-4-', '0---3-1-0---6-4-', '0---3-1-0---6-4-']; SWEET.terror = [0, 6, 12]; FILLS.terror = ['roll', 'gap', 'roll', 'tom'];

  // hoe de vormen binnen één bel tegen elkaar staan
  DIRS.hardstyle.mix = { kick: .82, bas: .68, klap: 1.9, tik: 1.5, perc: 1.5, akkoord: 1.35 };
  DIRS.breakcore.mix = { kick: 1.7, knal: 1.3, bas: .72, klap: 1.2, perc: 1.15, tik: 1.1, akkoord: 1.4 };
  DIRS.terror.mix = { kick: 1.25, knal: 1.1, bas: 1.25, klap: 1.15, tik: 1.5, akkoord: 1.6 };

  // drie werelden: elektrisch blauw met roze en goud · gifgroen papier met roze en cyaan · roetzwart met roest, bot en bloed
  STYLE.hardstyle = { spine: 'chroom', rims: [C.ijs, C.roze, C.goud, C.ijs], bolt: C.goud, glow: C.roze, bg: [[10, 40, 220], [8, 10, 96], [4, 0, 26]], neb: [C.cobalt, C.roze, C.ijs],
    col: { kick: C.roze, knal: C.goud, bas: C.ijs, tik: C.milk, klap: C.goud, perc: C.ijs, akkoord: C.roze, textuur: C.ijs, spanning: C.goud, diepte: C.cobalt, melodie: C.goud, stem: C.roze } };
  STYLE.breakcore = { spine: 'snipper', rims: [C.zuur, C.knalroze, C.cyaan, C.zuur], bolt: C.knalroze, glow: C.zuur, bg: [[98, 122, 0], [44, 62, 4], [10, 18, 4]], neb: [C.zuur, C.knalroze, C.cyaan],
    col: { kick: C.knalroze, knal: C.cyaan, bas: C.zuur, tik: C.papier, klap: C.lemon, perc: C.cyaan, akkoord: C.papier, textuur: C.zuur, spanning: C.knalroze, diepte: C.cyaan, melodie: C.knalroze, stem: C.knalroze } };
  STYLE.terror = { spine: 'draad', rims: [C.ijzer, C.roest, C.bloed, C.ijzer], bolt: C.bot, glow: C.roest, bg: [[58, 22, 10], [22, 9, 8], [3, 2, 3]], neb: [C.roest, C.bloed, C.ijzer],
    col: { kick: C.ijzer, knal: C.roest, bas: C.ijzer, tik: C.bot, klap: C.bot, perc: C.ijzer, akkoord: C.roest, textuur: C.ijzer, spanning: C.roest, diepte: C.bloed, melodie: [255, 60, 40], stem: C.bot } };
})();
