/* maakt tijdens het spelen al mp3, in een eigen draad */
importScripts('lamejs.js');
let enc = null, out = [];
const i16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const v = f[i]; o[i] = v >= 1 ? 32767 : v <= -1 ? -32768 : v * 32767; } return o; };
onmessage = e => {
  const m = e.data;
  if (m.start) { enc = new lamejs.Mp3Encoder(2, m.start, 192); out = []; }
  else if (m.L && enc) { const b = enc.encodeBuffer(i16(m.L), i16(m.R)); if (b.length) out.push(new Uint8Array(b)); }
  else if (m.klaar && enc) { const b = enc.flush(); if (b.length) out.push(new Uint8Array(b)); postMessage({ blob: new Blob(out, { type: 'audio/mpeg' }) }); enc = null; out = []; }
  else if (m.ping) postMessage({ pong: 1 });
};
