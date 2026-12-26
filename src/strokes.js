// strokes.js: every drawing on paper is made of the same short strokes. Raw WebGL2, no libraries.
//
// The portrait: each stroke is one BB84 pulse in one of its four polarisations, at random; its weight carries the tone.
// Whoever listens in (the pointer) guesses a basis for every pulse it touches: half the guesses are wrong and turn the
// pulse by 45 degrees, half of those give the wrong bit later, so one touched pulse in four turns red.
//
// The figures, one for each paper: a laboratory seen inside a laboratory; key rounds and position checks in space and
// time; the copying network of Buzek, Braunstein, Hillery and Bruss; Kuramoto phases with their anomalies; and a
// Hamiltonian cycle on the graph of the dodecahedron. Then a fund of forty companies with outcomes drawn from real
// financings, and two shores that fall into step once enough bridges join them. Red marks the one that stands out.
import { COLS, ROWS, DATA } from './portrait.js';
const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt, floor, exp, random } = Math, F = 7, POOL = 760;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = t => (t = clamp(t), t * t * (3 - 2 * t)), mix = (a, b, t) => a + (b - a) * t;
const dice = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- the pencil: draws thousands of strokes at once -----------------------------------------------------------------
const VERT = `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 s; layout(location=2) in vec3 k; uniform vec3 res; out vec2 l; flat out vec3 h; flat out float red;
void main() { vec2 v = s.zw * res.z; float L = length(v), w = k.x * res.z; vec2 u = L > 1e-4 ? v / L : vec2(1, 0); l = q * (vec2(L, w) + 1.); h = vec3(L, w, k.z); red = k.y; vec2 p = (s.xy * res.z + u * l.x + vec2(-u.y, u.x) * l.y) / res.xy; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 l; flat in vec3 h; flat in float red; uniform vec3 ink, hot; out vec4 o;
vec2 over(vec2 x, vec2 r) { return clamp(min(x + .5, r) - max(x - .5, -r), 0., 1.); } // how much of the pixel the stroke covers, exact for thin ones too
void main() { float a; if (h.z > .5) a = clamp(.5 - (length(vec2(max(abs(l.x) - max(h.x - h.y, 0.), 0.), l.y)) - h.y), 0., 1.); else { vec2 c = over(l, h.xy); a = c.x * c.y; } o = vec4(mix(ink, hot, red), 1) * a; }`;
export function pencil(canvas, most) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p); const u = n => gl.getUniformLocation(p, n), uRes = u('res'), uInk = u('ink'), uHot = u('hot');
  const buf = new Float32Array(most * F); gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); for (const [i, n, o] of [[1, 4, 0], [2, 3, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, F * 4, o); gl.vertexAttribDivisor(i, 1); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const me = { buf, w: 0, h: 0, dpr: 1, most: 2.5, n: 0 };
  me.size = () => { me.w = canvas.clientWidth; me.h = canvas.clientHeight; me.dpr = min(devicePixelRatio || 1, me.most); const W = Math.round(me.w * me.dpr), H = Math.round(me.h * me.dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } gl.viewport(0, 0, W, H); gl.uniform3f(uRes, W, H, me.dpr); };
  me.colours = (ink, hot) => { gl.uniform3fv(uInk, ink); gl.uniform3fv(uHot, hot); };
  me.draw = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (me.n) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, me.n * F); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, me.n); } };
  me.size(); return me;
}

// ---- the portrait ----------------------------------------------------------------------------------------------------
const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', TURN = [0, PI / 2, PI / 4, -PI / 4]; // the states 0 and 1 in the straight basis, + and - in the diagonal one
export const RATIO = ROWS / COLS;
export function portrait(night = false) {
  const r = dice(84), cell = [], wt = []; for (let j = 0, i = 0; j < ROWS; j++) for (let x = 0; x < COLS; x++, i++) { const v = AB.indexOf(DATA[i]), a = (v >> 4) / 3, t = (v & 15) / 15, w = night ? a * (.05 + .95 * t ** 1.5) : a * max(1 - t, .08) ** 1.05; if (w > .02) { cell.push(x, j); wt.push(w); } }
  const n = wt.length, st = new Uint8Array(n), ang = new Float32Array(n), to = new Float32Array(n), red = new Float32Array(n), hot = new Uint8Array(n), back = new Float32Array(n), at = new Map(); let clock = 0;
  for (let i = 0; i < n; i++) { st[i] = floor(r() * 4); ang[i] = to[i] = TURN[st[i]]; at.set(cell[2 * i + 1] * COLS + cell[2 * i], i); }
  const aim = (i, a) => { let d = (a - ang[i]) % PI; if (d > PI / 2) d -= PI; if (d < -PI / 2) d += PI; to[i] = ang[i] + d; };
  const send = i => { st[i] = floor(random() * 4); hot[i] = 0; back[i] = 0; aim(i, TURN[st[i]]); };
  const me = { n, cell, wt, agree: 0,
    // the eavesdropper passes from one point to another, in cells
    listen(x0, y0, x1, y1, rad) { const steps = max(1, Math.ceil(hypot(x1 - x0, y1 - y0) / rad)); for (let s = 0; s < steps; s++) { const x = mix(x0, x1, (s + 1) / steps), y = mix(y0, y1, (s + 1) / steps); for (let j = Math.ceil(y - rad); j <= y + rad; j++) for (let k = Math.ceil(x - rad); k <= x + rad; k++) { if ((j - y) ** 2 + (k - x) ** 2 > rad * rad || k < 0 || k >= COLS) continue; const i = at.get(j * COLS + k); if (i === undefined || back[i] > clock) continue; const guess = random() < .5 ? 0 : 1; back[i] = clock + .7 + random() * 1.1; if (guess === st[i] >> 1) continue; st[i] = guess * 2 + (random() < .5 ? 0 : 1); hot[i] = random() < .5 ? 1 : 0; aim(i, TURN[st[i]]); } } },
    step(dt) { clock += dt; const k = 1 - exp(-dt * 13), q = 1 - exp(-dt * 7); for (let f = n * .035 * dt; f > 0; f--) if (f > 1 || random() < f) send(floor(random() * n)); for (let i = 0; i < n; i++) { if (back[i] && back[i] <= clock) hot[i] ? send(i) : (back[i] = 0); ang[i] += (to[i] - ang[i]) * k; red[i] += (hot[i] - red[i]) * (hot[i] ? k : q); } },
    // writes stroke i into the buffer; grow runs from 0 to 1
    put(b, o, i, x, y, p, grow) { const a = ang[i], l = p * (.3 + .19 * min(1, wt[i] * 2.6)), g = me.agree, c = mix(cos(a), .70711, g) , s = mix(sin(a), .70711, g); b[o] = x + (cell[2 * i] + .5) * p; b[o + 1] = y + (cell[2 * i + 1] + .5) * p; b[o + 2] = c * l; b[o + 3] = s * l; b[o + 4] = wt[i] * .33 * p * grow; b[o + 5] = red[i]; b[o + 6] = 0; } };
  return me;
}

// ---- the figures, in a square from -1 to 1 with y pointing up -----------------------------------------------------------
function sheet() { // a pen for one figure
  const b = new Float32Array(POOL * F), me = { b, n: 0, line(x0, y0, x1, y1, n, w = .75, red = 0) { const dx = (x1 - x0) / n / 2, dy = (y1 - y0) / n / 2; for (let i = 0; i < n; i++) me.put(x0 + dx * (2 * i + 1), y0 + dy * (2 * i + 1), dx * 1.03, dy * 1.03, w, red, 0); }, dot(x, y, r, red = 0) { me.put(x, y, 0, 0, -r, red, 1); }, ring(x, y, r, n, w = .75, red = 0) { const h = PI / n; for (let i = 0; i < n; i++) { const a = 2 * PI * i / n; me.put(x + r * cos(a) * cos(h), y + r * sin(a) * cos(h), -sin(a) * r * sin(h) * 1.04, cos(a) * r * sin(h) * 1.04, w, red, 0); } },
    put(x, y, hx, hy, w, red, round) { if (me.n >= POOL) return; const o = me.n++ * F; b[o] = x; b[o + 1] = y; b[o + 2] = hx; b[o + 3] = hy; b[o + 4] = w; b[o + 5] = red; b[o + 6] = round; } }; return me;
}
const turn = (p, a, b) => { const [x, y, z] = p, X = x * cos(a) + z * sin(a), Z = -x * sin(a) + z * cos(a); return [X, y * cos(b) - Z * sin(b), y * sin(b) + Z * cos(b)]; }, view = (p, d = 4.6) => { const k = d / (d + p[2]); return [p[0] * k, p[1] * k, p[2]]; };

// What it costs quantum observers to disagree: an observer who describes another observer, laboratory and all.
function labs() {
  const C = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) C.push([x, y, z]); const E = []; C.forEach((a, i) => C.forEach((b, j) => { if (j > i && a.filter((v, k) => v !== b[k]).length === 1) E.push([i, j]); }));
  const size = [.6, .365, .215, .115], n = [22, 15, 10, 6]; let a = 0, b = 0;
  return (pen, t, dt, p) => { const k = 1 - exp(-dt * 4); a += ((p.on ? p.x * .75 : .42 + .16 * sin(t * .35)) - a) * k; b += ((p.on ? -p.y * .55 : -.3 + .08 * sin(t * .27)) - b) * k;
    size.forEach((s, i) => { const f = 1 - i * .16, V = C.map(c => view(turn(c.map(v => v * s), a * f, b * f), 3.4)); for (const [q, r] of E) pen.line(V[q][0], V[q][1], V[r][0], V[r][1], n[i], V[q][2] + V[r][2] > .3 * s ? .45 : .8); }); pen.dot(0, 0, .026 + .004 * sin(t * 2.4), 1); };
}

// Authenticating key distribution through random position checks: rounds in space (across) and time (upwards), light at 45 degrees.
function rounds() {
  const A = -.86, B = .86, P = .2, GAP = .27, r = dice(11), check = []; for (let i = 0, next = 3; i < 64; i++) { check[i] = i === next; if (check[i]) next += 5 + floor(r() * 4); } let off = 0;
  return (pen, t, dt, p) => { off += ((p.on ? clamp(p.x - P, -.7, .5) : 0) - off) * (1 - exp(-dt * 6)); if (abs(off) < .004) off = 0; const Q = P + off, s = t * .11, k0 = floor((s - 3.2) / GAP), clip = (x0, y0, x1, y1, n, w, red) => { if (y1 < -1 || y0 > 1) return pen.line(x0, 0, x0, 0, n, 0); const f = y => x0 + (x1 - x0) * (y - y0) / (y1 - y0), a = max(y0, -1), b = min(y1, 1); pen.line(f(a), a, f(b), b, n, w, red); };
    pen.line(A, -1, A, 1, 36, 1.1); pen.line(B, -1, B, 1, 36, 1.1); pen.line(Q, -1, Q, 1, 36, 1.1); pen.line(P, -1, P, 1, 36, off ? .35 : 0);
    for (let i = 0; i < 20; i++) { const k = k0 + i, T = k * GAP - s + 1, m = T + P - A; if (!check[((k % 64) + 64) % 64]) { clip(A, T, Q, T + Q - A, 15, .7); for (let j = 0; j < 14; j++) pen.put(Q, clamp(m, -1, 1), 0, 0, 0, 0, 0); continue; }
      const tb = m - (B - P), g = max(T + Q - A, tb + B - Q), ra = g + Q - A, rb = g + B - Q, la = ra - (m + P - A), lb = rb - (m + B - P); clip(A, T, Q, T + Q - A, 8, 1.3); clip(B, tb, Q, tb + B - Q, 7, 1.3); clip(Q, g, A, ra, 7, 1.3, la > .01 ? 1 : 0); clip(Q, g, B, rb, 7, 1.3, lb > .01 ? 1 : 0); } };
}

// Learnt attacks on key distribution: the copying network the search arrives at. Its gates run on the wires like beads and find their places again.
function attack() {
  const W = [.5, 0, -.5], N = [['R', 1], ['X', 1, 2], ['R', 2], ['X', 2, 1], ['R', 1], ['X', 0, 1], ['X', 0, 2], ['X', 1, 0], ['X', 2, 0]].map((g, i) => ({ g, home: -.8 + i * .2, x: (random() * 2 - 1) * .85, v: 0, a: random() * 6, b: [1.1, .35, 1.9][i / 2] || 0 }));
  return (pen, t, dt, p) => { for (const q of N) { const f = p.on ? clamp(1 - abs(q.x - p.x) / .34) * (q.x < p.x ? -1 : 1) * 26 : 0; q.v += ((q.home - q.x) * 30 + f - q.v * 7.5) * dt; q.x = clamp(q.x + q.v * dt, -.97, .97); }
    W.forEach((y, w) => { const boxes = N.filter(q => q.g[0] === 'R' && q.g[1] === w), last = max(...N.filter(q => q.g[1] === w || q.g[2] === w).map(q => q.x)); for (let i = 0; i < 74; i++) { const x = -1 + (i + .5) / 37, hid = boxes.some(q => abs(x - q.x) < .088), out = w === 1 && x > last; pen.put(x, y, .0142, 0, hid ? 0 : out ? 1.3 : .75, out ? 1 : 0, 0); } });
    for (const q of N) { const [k, c, d] = q.g, x = q.x, y = W[c]; if (k === 'R') { const s = .082; pen.line(x - s, y - s, x + s, y - s, 4, .8); pen.line(x + s, y - s, x + s, y + s, 4, .8); pen.line(x + s, y + s, x - s, y + s, 4, .8); pen.line(x - s, y + s, x - s, y - s, 4, .8); const a = q.b + .35 * sin(t * .5 + q.a); pen.put(x, y, cos(a) * .05, sin(a) * .05, 1.1, 0, 0); } else { const v = W[d], s = Math.sign(v - y); pen.line(x, y, x, v + s * .052, 14, .8); pen.dot(x, y, .021); pen.ring(x, v, .052, 14, .8); pen.line(x - .052, v, x + .052, v, 3, .8); } } };
}

// Physical synchronisation for anomaly detection: every stroke turns at its own pace, the crowd pulls it into step, and whoever stays out of step shows.
function crowd() {
  const Q = []; for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) if (abs(i + j) <= 8) Q.push({ x: (i + j / 2) * .117, y: j * .117 * sqrt(3) / 2, f: (random() - .5) * 3.6, w: 0, odd: 0, red: 0 }); const r = dice(3); Q.forEach(q => { q.w = clamp(.16 * Math.tan(PI * (r() - .5)), -.5, .5); }); for (const k of [17, 61, 104, 139, 190]) { Q[k].odd = 1; Q[k].w = k % 2 ? 2.3 : -2.6; }
  return (pen, t, dt, p) => { let c = 0, s = 0; for (const q of Q) { c += cos(q.f); s += sin(q.f); } const R = hypot(c, s) / Q.length, m = atan2(s, c); for (const q of Q) { const near = p.on ? clamp(1.2 - hypot(q.x - p.x, q.y - p.y) / .3) : 0; q.f += (.9 + q.w + 2.6 * R * sin(m - q.f) * (q.odd ? .5 : 1) * (1 - near)) * dt + near * (random() - .5) * 26 * dt; const d = abs(atan2(sin(q.f - m), cos(q.f - m))); q.red += ((R > .6 && d > .8 ? 1 : 0) - q.red) * min(1, dt * 6); pen.put(q.x, q.y, cos(q.f / 2) * .046, sin(q.f / 2) * .046, 1.15 + q.red * .5, q.red, 0); } };
}

// Quantum switch on graph states: the graph of the dodecahedron and a cycle that visits every vertex once (Hamilton's Icosian game).
function icosian() {
  const g = (1 + sqrt(5)) / 2, V = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const c of [-1, 1]) V.push([a, b, c]); V.push([0, a / g, b * g], [a / g, b * g, 0], [a * g, 0, b / g]); }
  const next = V.map(v => V.map((w, j) => [hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]), j]).filter(d => abs(d[0] - 2 / g) < .01).map(d => d[1])), tours = [];
  (function walk(path) { const e = path[path.length - 1]; if (path.length === 20) { if (next[e].includes(0) && path[1] < e) tours.push([...path]); return; } for (const k of next[e]) if (!path.includes(k)) { path.push(k); walk(path); path.pop(); } })([0]);
  let c = 7, a = .4, b = .3, va = 0, last = 0; const key = (i, j) => min(i, j) * 20 + max(i, j);
  const fig = (pen, t, dt, p) => { const k = 1 - exp(-dt * 3.5); va += ((p.on ? (p.x - last) * 7 : 0) - va) * k; last = p.x; a += (.16 + va) * dt; b += ((p.on ? -p.y * .5 : .3) - b) * k; const T = tours[c % tours.length], on = new Set(T.map((v, i) => key(v, T[(i + 1) % 20]))), Q = V.map(v => view(turn(v.map(x => x * .5), a, b), 4)), run = (t * 1.6) % 20;
    for (let i = 0; i < 20; i++) for (const j of next[i]) if (j > i) { const z = clamp(.75 - (Q[i][2] + Q[j][2]) * .3, .4, 1.1), h = on.has(key(i, j)); pen.line(Q[i][0], Q[i][1], Q[j][0], Q[j][1], 14, h ? 1.5 * z : .55 * z); }
    for (const v of Q) pen.dot(v[0], v[1], .017 * clamp(1 - v[2] * .3, .6, 1.3)); for (let i = 0; i < 16; i++) { const u = (run + i * .05) % 20, j = floor(u), f = u - j, A = Q[T[j]], B = Q[T[(j + 1) % 20]]; pen.put(mix(A[0], B[0], f), mix(A[1], B[1], f), (B[0] - A[0]) * .027, (B[1] - A[1]) * .027, 1.9, 1, 0); } };
  fig.click = () => { c += 1 + floor(random() * (tours.length - 1)); }; return fig;
}
// A fund of forty. Outcomes follow more than 21,000 US financings, 2004 to 2013 (Correlation Ventures): 65% return less than was
// put in, 25% one to five times, 6% five to ten, 2.5% ten to twenty, 1.1% twenty to fifty, 0.4% more. The scale is linear; the thin line is money back.
function fund(S) {
  const outcome = () => { const u = random(), v = random(); return u < .648 ? v ** 1.4 : u < .901 ? exp(v * Math.log(5)) : u < .96 ? 5 + 5 * v : u < .985 ? 10 * 2 ** v : u < .996 ? 20 * 2.5 ** v : 50 * (1 - v * .96) ** -.5; }, N = 40, Q = Array.from({ length: N }, () => ({ h: 0, v: 0, goal: 0, wait: 0 })); let best = 0, held = 0;
  const deal = () => { held = 0; let m; do m = Q.map(outcome); while (max(...m) > 62); best = m.indexOf(max(...m)); m.forEach((x, i) => { Q[i].goal = x; Q[i].wait = i * .012; }); }; deal();
  const fig = (pen, t, dt, p) => { if ((held += dt) > 6.5) deal(); const y0 = -.82, unit = .046, x = i => -.96 + 1.92 * i / (N - 1); pen.line(-1, y0, 1, y0, 24, .75); pen.line(-1, y0 + unit, 1, y0 + unit, 24, .3);
    Q.forEach((q, i) => { if ((q.wait -= dt) < 0) { q.v += ((q.goal - q.h) * 60 - q.v * 11) * dt; q.h += q.v * dt; } const near = p.on && abs(p.x - x(i)) < .025, r = i === best ? 1 : 0, roof = S.roof || 1.1, high = y0 + max(.004, q.h * unit), top = min(high, roof); pen.line(x(i), y0, x(i), top, 10, near ? 1.8 : r ? 1.4 : .8, r); pen.dot(x(i), top, high > roof ? 0 : near ? .018 : .0125, r); }); }; // the rare one that goes off the chart is cut at the top of the sheet and shows no head
  fig.click = deal; return fig;
}

// Two shores, each turning at its own pace. Every bridge adds coupling (Adler: gap' = dw - 2 m e sin gap), and from the third on they lock.
function shores(S) {
  const COL = 6, ROW = 8, DW = 1.15, E = .274, at = i => .46 + i * .092; let gap = 1.4, f = 0; const on = new Float32Array(COL);
  return (pen, t, dt) => { const m = on.reduce((a, b) => a + b, 0); for (let i = 0; i < 4; i++) gap += (DW - 2 * m * E * sin(gap)) * dt / 4; f += .7 * dt;
    for (const side of [-1, 1]) { const a = (f + side * gap / 2) / 2; for (let i = 0; i < COL; i++) for (let j = 0; j < ROW; j++) pen.put(side * at(i), -.16 - j * .1, cos(a) * .037, sin(a) * .037, 1.15, 0, 0); }
    for (let i = 0; i < COL; i++) { const want = S.bridges[i] || 0; on[i] += (want - on[i]) * min(1, dt * 5); const rx = at(i), ry = .30 + i * .112, hot = S.hot === i ? 1 : 0; for (let j = 0; j < 40; j++) { const u = PI * (j + .5) / 40, shown = clamp(on[i] * 40 - j), c = cos(u), s = sin(u), h = PI / 80 * 1.05; pen.put(-rx * c, -.06 + ry * s, rx * s * h, ry * c * h, mix(.28, hot ? 1.7 : 1, shown), hot * shown, 0); } } };
}

// For a paper that has no figure of its own yet: a page of pulses.
function pulses() {
  const Q = []; for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) Q.push({ x: i * .125, y: j * .125, a: 0, to: TURN[floor(random() * 4)], red: 0, wait: 0 });
  return (pen, t, dt, p) => { for (const q of Q) { q.wait -= dt; if (p.on && q.wait < 0 && hypot(q.x - p.x, q.y - p.y) < .2) { q.wait = 1 + random(); if (random() < .5) { q.to += PI / 4 * (random() < .5 ? -1 : 1); q.red = random() < .5 ? 1 : 0; } } if (q.wait < 0 && random() < dt * .12 + (q.red > .5 ? 1 : 0)) { q.red = 0; q.to = TURN[floor(random() * 4)]; } q.a += (q.to - q.a) * min(1, dt * 12); pen.put(q.x, q.y, cos(q.a) * .05, sin(q.a) * .05, 1.15, q.red, 0); } };
}
export const FIGURES = { labs, rounds, attack, crowd, icosian, fund, shores, pulses };

// ---- one sheet of paper: a portrait that turns into the figures, and one figure into the next -----------------------------------
export function drawing(canvas, { night = false, figures = [], state = {} } = {}) {
  const face = portrait(night), pen = pencil(canvas, face.n + POOL); if (!pen) return null; const made = {}, live = sheet(), from = new Float32Array(POOL * F), now = new Float32Array(POOL * F), pick = new Int32Array(POOL), chosen = new Uint8Array(face.n);
  { // the strokes of the portrait that go on to draw the figures, spread evenly over it
    const heavy = [...Array(face.n).keys()].filter(i => face.wt[i] > .12), r = dice(5); for (let i = heavy.length - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [heavy[i], heavy[j]] = [heavy[j], heavy[i]]; } heavy.slice(0, POOL).forEach((v, i) => { pick[i] = v; chosen[v] = 1; }); }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); pen.colours(rgb(night ? '#f3f3f1' : '#111214'), rgb(night ? '#ea3a52' : '#d4213d'));
  const rank = (n, x, y) => [...Array(n).keys()].sort((a, b) => y(a) - y(b) + (x(a) - x(b)) * .2); let shown = null, T = 1, clock = 0, map = null;
  let x, y, hx, hy, w, red, round; const blend = (b, o, e) => { // from the stroke at b[o] towards the one in hand, turning the short way round
    const l0 = hypot(b[o + 2], b[o + 3]), l1 = hypot(hx, hy), a0 = atan2(b[o + 3], b[o + 2]); let d = (atan2(hy, hx) - a0) % PI; if (d > PI / 2) d -= PI; if (d < -PI / 2) d += PI; const a = a0 + d * e, l = mix(l0, l1, e); x = mix(b[o], x, e); y = mix(b[o + 1], y, e); hx = cos(a) * l; hy = sin(a) * l; w = mix(b[o + 4], w, e); red = mix(b[o + 5], red, e); if (e < .97) round = 0; };
  const me = { face, pen, grow: 0, resize: () => { pen.size(); map = null; T = 1; }, lighter: () => { if (pen.dpr > 1) { pen.most = max(1, pen.dpr * .75); pen.size(); } }, click: () => made[shown]?.click?.(),
    // P: the portrait's place { x, y, p }; G: the figure's { x, y, s }, both in CSS pixels; t: 0 is the portrait, 1 the figure called name; q: the pointer in the figure's units
    frame(dt, { P, G, t = 0, name = null, q }) {
      dt = max(0, dt); clock += dt; me.grow = min(1, me.grow + dt / 1.1); const b = pen.buf; let o = 0; if (t < 1) face.step(dt); if (!FIGURES[name] || !figures.includes(name)) t = 0;
      if (t > 0) { const f = made[name] ||= FIGURES[name](state); if (name !== shown) { if (shown) { from.set(now); T = 0; } shown = name; map = null; } live.n = 0; f(live, clock, dt, q); T = min(1, T + dt / .75);
        if (!map) { const B = live.b, a = T < 1 ? rank(POOL, i => from[i * F], i => from[i * F + 1]) : rank(POOL, i => P.x + face.cell[2 * pick[i]] * P.p, i => P.y + face.cell[2 * pick[i] + 1] * P.p), c = rank(live.n, i => B[i * F], i => -B[i * F + 1]); map = new Int32Array(POOL); a.forEach((v, i) => { const u = floor(i * live.n / POOL), first = i === 0 || floor((i - 1) * live.n / POOL) !== u; map[v] = first ? c[u] : ~c[u]; }); } }
      else { shown = null; T = 1; }
      if (t < 1) for (let i = 0; i < face.n; i++) { if (t > 0 && chosen[i]) continue; const v = face.cell[2 * i + 1] / ROWS, u = face.cell[2 * i] / COLS, g = ease(me.grow * 2.2 - (u * .5 + v * .7)) * (1 - ease(t * 2 - (1 - v) * .6 - u * .3)); if (g <= 0) continue; face.put(b, o, i, P.x, P.y, P.p, g); o += F; }
      if (t > 0) for (let j = 0; j < POOL; j++) { const m = map[j], B = live.b, s = (m < 0 ? ~m : m) * F, f = j * F; x = G.x + B[s] * G.s; y = G.y - B[s + 1] * G.s; hx = B[s + 2] * G.s; hy = -B[s + 3] * G.s; w = B[s + 4] < 0 ? -B[s + 4] * G.s : B[s + 4]; red = B[s + 5]; round = B[s + 6]; if (round) { hx = w; hy = 0; } if (m < 0 || s >= live.n * F) w = 0;
        if (T < 1) blend(from, f, ease(T * 1.4 - .4 * (j % 97) / 97)); now[f] = x; now[f + 1] = y; now[f + 2] = hx; now[f + 3] = hy; now[f + 4] = w; now[f + 5] = red;
        if (t < 1) { face.put(b, o, pick[j], P.x, P.y, P.p, ease(me.grow * 2)); blend(b, o, ease(t * 1.5 - .5 * (j % 89) / 89)); }
        b[o] = x; b[o + 1] = y; b[o + 2] = hx; b[o + 3] = hy; b[o + 4] = w; b[o + 5] = red; b[o + 6] = round; o += F; }
      pen.n = o / F; pen.draw();
    } };
  return me;
}
