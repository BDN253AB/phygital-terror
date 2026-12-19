/* De lens: het getekende beeld gaat als geheel door deze laag. Niets blijft zo kaarsrecht of passer-rond.
   kaart (klein plaatje): rood = onscherp, groen = ruis, blauw = extra vervorming, per plek op het scherm. */
window.LENS = (cv, scene, map) => {
  const VS = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
varying vec2 v; uniform sampler2D sc, mp, gl; uniform vec2 res, mid, shk, fp; uniform vec3 k1, k2; uniform float rol, gloed, fk, fa, t, grain, disp, chop, chroma, zoom, far;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec2 p = v * res; vec3 m = texture2D(mp, v).rgb; p = mid + mat2(cos(rol), sin(rol), -sin(rol), cos(rol)) * (p - mid) + shk;   // schudden
  vec2 d = vec2(sin(p.y / 33. + t * .7 + 1.3 * sin(p.x / 49. + t * .4)) + .55 * sin(p.y / 13. - t * .9 + p.x / 27.),
                sin(p.x / 37. - t * .6 + 1.3 * sin(p.y / 43. + t * .5)) + .55 * sin(p.x / 14. + t * .8 - p.y / 25.)) * disp * (1. + 3. * m.b);
  float k = floor(t * 14.);
  // hakken: het beeld scheurt in golvende repen
  d.x += chop * 26. * smoothstep(.2, .9, sin(p.y / 27. + k * 2.4 + sin(p.x / 90.))) * (h(vec2(k, 3.)) - .5) * 2.;
  p += d; vec2 dir = p - mid; float R = m.r * far, Z = zoom * length(dir); vec3 c;
  if (R + Z > .7) {
    float a = h(gl_FragCoord.xy + k) * 6.283, w, s = 0.; c = vec3(0.);
    for (int i = 0; i < TAPS; i++) { float f = (float(i) + .5) / float(TAPS), g = a + float(i) * 2.39996;
      vec3 q = texture2D(sc, (p + vec2(cos(g), sin(g)) * sqrt(f) * R - dir * zoom * f) / res).rgb; w = 1. + dot(q, q) * 1.2; c += q * w; s += w; }
    c /= s;
  } else c = texture2D(sc, p / res).rgb;
  if (chroma > .05) { vec2 o = (dir / res.x) * chroma * 5. + vec2(chroma, 0.); c.r = mix(c.r, texture2D(sc, (p + o) / res).r, .75); c.b = mix(c.b, texture2D(sc, (p - o) / res).b, .75); }
  // neongloed: een klein wazig kopietje erbij opgeteld, minder waar het al licht is
  vec3 b = texture2D(gl, p / res).rgb * 2.; for (int i = 0; i < GLOED; i++) { float a = float(i) * 2.39996, r = 5. + float(i) * 32. / float(GLOED); b += texture2D(gl, (p + vec2(cos(a), sin(a)) * r) / res).rgb; }
  c += max(b / float(GLOED + 2) - .1, 0.) * gloed * (1. - .65 * smoothstep(.45, 1., max(c.r, max(c.g, c.b))));
  if (fk > .5) { vec2 u = (p - res * .5) / min(res.x, res.y); float r = length(u - fp), x; vec3 k = k1;
    if (fk < 1.5) { x = step(0., sin(atan(u.y - fp.y, u.x - fp.x) * 9. + r * 9. - t * 5.)); k = mix(k1, k2, step(.5, fract(r * 2. - t * .6))); }
    else if (fk < 2.5) { x = step(0., sin(u.y * 26. + 3. * sin(u.x * 5. + t * 6.))); k = k2; }
    else if (fk < 3.5) { vec2 f = fract(u * 5. + vec2(0., t * .3) + .15 * sin(u.yx * 7.)) - .5; x = step(length(f), .3); }
    else x = smoothstep(.3, 0., abs(fract(r * 2.2 - t * .9) - .5));
    c += k * x * fa * (1. - smoothstep(.12, .42, max(c.r, max(c.g, c.b)) - .25 * max(k1.r, max(k1.g, k1.b)))); }
  float L = dot(c, vec3(.33)), n = h(floor(v * res * 1.25) + floor(t * 22.) * 17.) - .5;
  c += n * (grain + m.g * .9) * (.3 + L * 1.3);
  vec2 e = v - .5; c *= 1. - dot(e, e) * .55;
  gl_FragColor = vec4(c, 1.);
}`;
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const klein = document.createElement('canvas'), kg = klein.getContext('2d');
  let nT = 18, nG = 10, U = {}, tx = [], ok = false;
  const init = () => {
    ok = false; const pr = gl.createProgram();
    for (const [ty, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(ty); gl.shaderSource(s, ty === gl.FRAGMENT_SHADER ? `#define TAPS ${nT}\n#define GLOED ${nG}\n` + src : src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return; } gl.attachShader(pr, s); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const n of ['sc', 'mp', 'gl', 'shk', 'fp', 'k1', 'k2', 'rol', 'gloed', 'fk', 'fa', 'res', 'mid', 't', 'grain', 'disp', 'chop', 'chroma', 'zoom', 'far']) U[n] = gl.getUniformLocation(pr, n);
    tx = [0, 1, 2].map(i => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, q] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[q]); return x; });
    gl.uniform1i(U.sc, 0); gl.uniform1i(U.mp, 1); gl.uniform1i(U.gl, 2); ok = true;
  };
  init(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; }); cv.addEventListener('webglcontextrestored', init);
  const teken = (u, zelfde) => { if (!ok) return;
    gl.viewport(0, 0, cv.width, cv.height);
    if (!zelfde) {      // alleen een nieuw getekend beeld hoeft opnieuw naar de videokaart
    const kw = Math.max(8, scene.width / 7 | 0), kh = Math.max(8, scene.height / 7 | 0); if (klein.width !== kw || klein.height !== kh) { klein.width = kw; klein.height = kh; } kg.drawImage(scene, 0, 0, kw, kh);
    [scene, map, klein].forEach((c, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); });
    }
    for (const k in u) Array.isArray(u[k]) ? (u[k].length === 3 ? gl.uniform3f(U[k], ...u[k]) : gl.uniform2f(U[k], ...u[k])) : gl.uniform1f(U[k], u[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); };
  teken.stand = (n, g2) => { if (n === nT && g2 === nG) return; nT = n; nG = g2; tx.forEach(x => gl.deleteTexture(x)); init(); };
  return teken;
};
