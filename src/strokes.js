// strokes.js: every drawing on paper is made of the same short strokes. Raw WebGL2, no libraries.
//
// The portrait is a photograph, an ordinary picture under the canvas, until somebody touches it: where the pointer moves it breaks up into
// strokes, and it closes again behind it. Each stroke is one BB84 pulse in one of its four polarisations, at random; its weight carries the tone.
// Whoever listens in (the pointer) guesses a basis for every pulse it touches: half the guesses are wrong and turn the
// pulse by 45 degrees, half of those give the wrong bit later, so one touched pulse in four turns red.
//
// The figures, one for each paper: four observers who borrow certainty from one another; a control that takes two operations in both
// orders at once; key rounds and position checks in space and time; the copying network of Buzek, Braunstein, Hillery and Bruss; Kuramoto
// phases with their anomalies; and so on. Then a fund of forty companies with outcomes drawn from real financings, and two shores that
// fall into step once enough bridges join them. Red marks the one that stands out.
import { DAY, NIGHT } from './portrait.js';
const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt, floor, round, sign, exp, random } = Math, F = 7, POOL = 760;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = t => (t = clamp(t), t * t * (3 - 2 * t)), mix = (a, b, t) => a + (b - a) * t;
const dice = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- the pencil: draws thousands of strokes at once -----------------------------------------------------------------
const VERT = `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 s; layout(location=2) in vec3 k; uniform vec3 res; out vec2 l; flat out vec3 h; flat out float red;
void main() { vec2 v = s.zw * res.z; float L = length(v), w = k.x * res.z; vec2 u = L > 1e-4 ? v / L : vec2(1, 0); l = q * (vec2(L, w) + 1.); h = vec3(L, w, k.z); red = k.y; vec2 p = (s.xy * res.z + u * l.x + vec2(-u.y, u.x) * l.y) / res.xy; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 l; flat in vec3 h; flat in float red; uniform vec3 ink, hot, paper; out vec4 o;
vec2 over(vec2 x, vec2 r) { return clamp(min(x + .5, r) - max(x - .5, -r), 0., 1.); } // how much of the pixel the stroke covers, exact for thin ones too
void main() { float a; if (h.z > .5) a = clamp(.5 - (length(vec2(max(abs(l.x) - max(h.x - h.y, 0.), 0.), l.y)) - h.y), 0., 1.); else { vec2 c = over(l, h.xy); a = c.x * c.y; } o = red < 0. ? vec4(paper, 1) * a * -red : vec4(mix(ink, hot, red), 1) * a; }`; // red below zero: the paper itself, which rubs out what lies under the canvas
export function pencil(canvas, most) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p); const u = n => gl.getUniformLocation(p, n), uRes = u('res'), uInk = u('ink'), uHot = u('hot'), uPaper = u('paper');
  const buf = new Float32Array(most * F); gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); for (const [i, n, o] of [[1, 4, 0], [2, 3, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, F * 4, o); gl.vertexAttribDivisor(i, 1); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const me = { buf, w: 0, h: 0, dpr: 1, most: 2.5, n: 0 };
  me.size = () => { me.w = canvas.clientWidth; me.h = canvas.clientHeight; me.dpr = min(devicePixelRatio || 1, me.most); const W = Math.round(me.w * me.dpr), H = Math.round(me.h * me.dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } gl.viewport(0, 0, W, H); gl.uniform3f(uRes, W, H, me.dpr); };
  me.colours = (ink, hot, paper) => { gl.uniform3fv(uInk, ink); gl.uniform3fv(uHot, hot); if (paper) gl.uniform3fv(uPaper, paper); };
  me.draw = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (me.n) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, me.n * F); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, me.n); } };
  me.size(); return me;
}

// ---- the portrait ----------------------------------------------------------------------------------------------------
const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', TURN = [0, PI / 2, PI / 4, -PI / 4]; // the states 0 and 1 in the straight basis, + and - in the diagonal one
export function portrait(night = false) {
  const { cols, rows, data } = night ? NIGHT : DAY, r = dice(84), cell = [], wt = []; for (let j = 0, i = 0; j < rows; j++) for (let x = 0; x < cols; x++, i++) { const w = AB.indexOf(data[i]) / 50; if (w > .02) { cell.push(x, j); wt.push(w); } }
  const n = wt.length, st = new Uint8Array(n), ang = new Float32Array(n), to = new Float32Array(n), red = new Float32Array(n), hot = new Uint8Array(n), back = new Float32Array(n), N = cols * rows, at = new Int32Array(N).fill(-1); let clock = 0;
  const open = new Float32Array(N), due = new Float32Array(N), till = new Float32Array(N), rag = Float32Array.from({ length: N }, r); // for every cell: 0 is the photograph, 1 the stroke; when it opens, when it closes, and how ragged the edge is
  for (let i = 0; i < n; i++) { st[i] = floor(r() * 4); ang[i] = to[i] = TURN[st[i]]; at[cell[2 * i + 1] * cols + cell[2 * i]] = i; }
  const aim = (i, a) => { let d = (a - ang[i]) % PI; if (d > PI / 2) d -= PI; if (d < -PI / 2) d += PI; to[i] = ang[i] + d; };
  const send = i => { st[i] = floor(random() * 4); hot[i] = 0; back[i] = 0; aim(i, TURN[st[i]]); };
  const me = { n, cell, wt, cols, rows, open, rag, agree: 0, any: false,
    // the eavesdropper passes from one point to another, in cells: within R the photograph breaks up, within rad the pulses are read
    listen(x0, y0, x1, y1, rad, R) { const steps = max(1, Math.ceil(hypot(x1 - x0, y1 - y0) / rad)); for (let s = 0; s < steps; s++) { const x = mix(x0, x1, (s + 1) / steps), y = mix(y0, y1, (s + 1) / steps); for (let j = max(0, Math.ceil(y - R)); j <= min(rows - 1, y + R); j++) for (let k = max(0, Math.ceil(x - R)); k <= min(cols - 1, x + R); k++) { const c = j * cols + k, d = (j - y) ** 2 + (k - x) ** 2; if (d < (R * (.66 + .34 * rag[c])) ** 2) { due[c] = 0; till[c] = clock + .7 + 1.5 * rag[c * 7 % N]; me.any = true; } if (d > rad * rad) continue; const i = at[c]; if (i < 0 || back[i] > clock) continue; const guess = random() < .5 ? 0 : 1; back[i] = clock + .7 + random() * 1.1; if (guess === st[i] >> 1) continue; st[i] = guess * 2 + (random() < .5 ? 0 : 1); hot[i] = random() < .5 ? 1 : 0; aim(i, TURN[st[i]]); } } },
    // once he has said yes: the strokes, all in line, pass over the photograph once
    sweep() { for (let c = 0; c < N; c++) { due[c] = clock + ((c % cols) / cols * .5 + floor(c / cols) / rows * .7) * 1.8 + rag[c] * .3; till[c] = due[c] + 1.1; } me.any = true; },
    step(dt) { clock += dt; if (me.any) { const a = 1 - exp(-dt * 15), z = 1 - exp(-dt * 5); me.any = false; for (let c = 0; c < N; c++) { if (till[c] <= clock && !open[c]) continue; const w = till[c] > clock && due[c] <= clock ? 1 : 0; open[c] += (w - open[c]) * (w ? a : z); if (!w && open[c] < .01) open[c] = 0; me.any = true; } } const k = 1 - exp(-dt * 13), q = 1 - exp(-dt * 7); for (let f = n * .035 * dt; f > 0; f--) if (f > 1 || random() < f) send(floor(random() * n)); for (let i = 0; i < n; i++) { if (back[i] && back[i] <= clock) hot[i] ? send(i) : (back[i] = 0); ang[i] += (to[i] - ang[i]) * k; red[i] += (hot[i] - red[i]) * (hot[i] ? k : q); } },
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

// What it costs quantum observers to disagree: the four agents of Frauchiger and Renner, each drawn as the two directions it measures along.
// Two friends in closed laboratories read along the straight ones; two observers outside measure a whole laboratory each, along the diagonals.
// The first friend is certain how the last measurement will end (strokes at 45 degrees) and hands that certainty on, outwards. The first
// hand-over crosses the second friend's own reading and loses half of it (red); the later ones lose nothing. The pointer turns that reading:
// at an angle c from the prediction the loss is sin(2c)^2 / 2.
function friends() {
  const H = .27, X = .35, O = X + 2 * H, R = .16, m = (X + R + O) / 2, L1 = 2 * X, L2 = L1 + R * PI / 2, L3 = L2 + m * PI, L4 = L3 + R, L5 = L4 + O * PI, N = 98, K = 6, W = .046;
  const way = s => { if (s < L1) return [-X + s, 0, 1, 0]; let a, x = 0, y = 0, r = O; if (s < L2) { a = (s - L1) / R - PI / 2; x = X; y = r = R; } else if (s < L3) { a = (s - L2) / m; x = X + R - m; y = R; r = m; } else if (s < L4) return [-O, R - s + L3, 0, -1]; else a = PI + (s - L4) / O; return [x + r * cos(a), y + r * sin(a), -sin(a), cos(a)]; };
  const near = (a, b, q) => a + ((((b - a) / q + .5) % 1 + 1) % 1 - .5) * q, S = Array.from({ length: N * K }, (_, i) => ({ s: (floor(i / K) + .5) / N * L5, j: i % K })), cross = (pen, x, y, a) => { for (const b of [a, a + PI / 2]) pen.line(x - .1 * cos(b), y - .1 * sin(b), x + .1 * cos(b), y + .1 * sin(b), 2, 2); }; let f = 0;
  const read = q => { const c = cos(f - PI / 4) ** 2; q.lost = (q.j + random()) / K < 2 * c * (1 - c); q.o = near(PI / 4, f + (random() < (q.lost ? .5 : c * c / (c * c + (1 - c) * (1 - c))) ? 0 : PI / 2), PI); q.e = near(q.o, q.lost ? -PI / 4 : PI / 4, PI) }; S.forEach(read);
  return (pen, t, dt, p) => { f = mix(f, near(f, p.on ? atan2(p.y, p.x - X) : 0, PI / 2), 1 - exp(-dt * 5));
    for (const x of [-X, X]) for (const k of [-1, 1]) { pen.line(x - H, k * H, x + H, k * H, 7, .8); pen.line(x + k * H, -H, x + k * H, H, 7, .8); } for (const x of [-1, 1]) for (const y of [-1, 1]) pen.line(x * O, 0, x * (X + H), y * H, 5, .5);
    for (const q of S) { const was = q.s; q.s += dt * .3; if (was < L1 - .2 && q.s >= L1 - .2) read(q); if (q.s > L5) q.s -= L5; const s = q.s, off = q.lost && s > L1, a = s < L1 ? mix(PI / 4, q.o, ease((s - L1 + .2) / .15)) : mix(q.o, q.e, ease((s - L1 - .02) / .14)), d = ((off ? 5 - q.j : q.j) - 2.5 - 1.5 * ease((s - L1) / .4)) * W; let w = way(s), x = w[0] - w[3] * d, y = w[1] + w[2] * d, z = min(1, s / .1, (L5 - s) / .12), red = 0;
      if (off) { const u = s - L2; if (u > 0) { x = X + R - d; y = R + u + 1.2 * u * u; z = clamp(1.25 - u / .32); } y = -y; red = ease((s - L1) / .16); } pen.put(x, y, cos(a) * .022 * z, sin(a) * .022 * z, 1.05 * z, red, 0); }
    cross(pen, -X, 0, 0); cross(pen, X, 0, f); cross(pen, -O, 0, PI / 4); cross(pen, O, 0, PI / 4); };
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

// Quantum switch on graph states: two operations in both orders at once. A flips every vertex of a graph, B acts on every edge of a cycle in it
// (drawn bold in turn). The control enters as strokes at 45 degrees; their horizontal part meets A first, their vertical part B first, and
// every edge puts a minus sign between the two orders. So the parts join again at 45 degrees if the cycle is even, and at -45 degrees (red) if
// it is odd, when one edge is left without a partner (red). A click adds a vertex. The pointer on one of the two arms on the left finds out the
// order: the other order is gone, and the control answers at random.
function orders() {
  const Y = .57, R = .29, N = 8, K = 3, bez = (a, b, c, d, n) => Array.from({ length: n }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
  const P = [[-1, 0], ...bez([-.74, 0], [-.42, 0], [-.85, Y], [-.3, Y], 40), ...bez([.3, Y], [1.1, Y], [-1.1, -Y], [-.3, -Y], 80), ...bez([.3, -Y], [.85, -Y], [.42, 0], [.74, 0], 40), [.74, 0], [1, 0]], D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = D[D.length - 1], tie = L - 2 * (D[41] - .3), gap = tie / round(tie / .055), M = floor(L / gap), E = M * gap;
  const way = s => { let a = 0, b = P.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (D[c] > s) b = c; else a = c; } const l = D[b] - D[a], f = (s - D[a]) / l; return [mix(P[a][0], P[b][0], f), mix(P[a][1], P[b][1], f), (P[b][0] - P[a][0]) / l, (P[b][1] - P[a][1]) / l]; };
  const S = Array.from({ length: M * K }, (_, i) => ({ s: (floor(i / K) + .5) * gap, d: (i % K - 1) * .052, odd: 1, out: 1, r: random() })), V = Array.from({ length: N + 1 }, (_, i) => min(i, 5) / 5); let n = 5, wait = 0, up = 1, spin = PI / 2, know = 0;
  const fig = (pen, t, dt, p) => { const k = 1 - exp(-dt * 4); if ((wait += dt) > 7) fig.click(); know += ((p.on && p.x < -.3 && abs(p.y) > .1 ? sign(p.y) : 0) - know) * k; spin += dt * .1; for (let i = 0; i <= N; i++) V[i] += (min(i, n) / n - V[i]) * k;
    const at = (i, y) => { const a = spin + V[i] * 2 * PI; return [R * cos(a), y + R * sin(a)]; }; for (const o of [1, -1]) for (let i = 0; i < N; i++) { const a = at(i, o * Y), b = at(i + 1, o * Y); pen.line(a[0], a[1], b[0], b[1], 4, o > 0 ? .45 : 1.8, o < 0 && n % 2 && i === n - 1 ? 1 : 0); pen.dot(a[0], a[1], o > 0 ? .034 : .012); }
    for (const q of S) { q.s += dt * .42; if (q.s > E) { q.s -= E; q.r = random(); } if (q.s < L * .7) q.odd = n % 2; if (q.s < L - .5) q.out = abs(know) > .5 ? q.r > .5 : q.odd; const s = q.s, w = way(s), split = ease((s - .16) / .3), join = ease((s - L + .5) / .3), z = min(1, s / .1, (E - s) / .1);
      for (const o of [1, -1]) { const a = join > 0 ? mix(o > 0 ? 0 : PI / 2, q.out ? (o > 0 ? -PI / 4 : PI * .75) : PI / 4, join) : mix(PI / 4, o > 0 ? 0 : PI / 2, split), g = mix(1, clamp(1 + know * o), split) * z * (1 + .35 * (1 - split + join)); pen.put(w[0] - w[3] * q.d, (w[1] + w[2] * q.d) * o, cos(a) * .021 * g, sin(a) * .021 * g, 1.05 * g, q.out ? join : 0, 0); } } };
  fig.click = () => { up = n === N ? -1 : n === 4 ? 1 : up; n += up; wait = 0; }; return fig;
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

// Sparsity for free: a dense network whose parts are tried one at a time (red). A part that earns nothing makes the search slower, so
// selection lets it go, and the density settles near 0.09, as in the paper's teacher and student benchmark. The pointer puts parts back.
function prune() {
  const X = [-.93, -.31, .31, .93], L = [6, 8, 8, 6], y = (l, i) => (i - (L[l] - 1) / 2) * (l % 3 ? .235 : .27), E = [], r = dice(21); for (let l = 0; l < 3; l++) for (let i = 0; i < L[l]; i++) for (let j = 0; j < L[l + 1]; j++) E.push({ x0: X[l], y0: y(l, i), x1: X[l + 1], y1: y(l + 1, j), k: [l, i, j], need: 0, on: 1, a: 1, w: .35 + .75 * r(), red: 0, until: 0 });
  for (const [a, b, c, d] of [[1, 2, 5, 3], [1, 5, 5, 1], [4, 5, 2, 3], [4, 1, 2, 1]]) for (const k of [[0, a, b], [1, b, c], [2, c, d]]) { const e = E.find(q => q.k.join() === k.join()); if (e) { e.need = 1; e.w = 1.3; } } // the teacher: the parts that matter
  let was = -9, due = 0; const dense = () => { for (const e of E) { e.on = 1; e.red = e.until = 0; } };
  const fig = (pen, t, dt, p) => { if (t - was > .5) dense(); was = t; for (due += dt * 46; due > 1; due--) { const e = E[floor(random() * E.length)], near = p.on && hypot((e.x0 + e.x1) / 2 - p.x, (e.y0 + e.y1) / 2 - p.y) < .34; if (e.until) continue; if (near) e.on = 1; else if (e.on) e.on = e.need; else if (random() < .16) { e.on = 1; e.until = t + .5; } }
    for (const e of E) { if (e.until && t > e.until) { e.until = 0; e.on = random() < .12 ? 1 : 0; } e.a += (e.on - e.a) * min(1, dt * 7); e.red += ((e.until ? 1 : 0) - e.red) * min(1, dt * 12); const s = .035 / hypot(e.x1 - e.x0, e.y1 - e.y0), dx = e.x1 - e.x0, dy = e.y1 - e.y0; pen.line(e.x0 + dx * s, e.y0 + dy * s, e.x1 - dx * s, e.y1 - dy * s, 4, e.a < .02 ? 0 : e.a * (e.w + e.red * .5), e.red); }
    L.forEach((n, l) => { for (let i = 0; i < n; i++) pen.dot(X[l], y(l, i), .022); }); };
  fig.click = dense; return fig;
}

// Homomorphic federated learning in the unit-quaternion representation: a weight is a rotation, a rotation is a point on the sphere of unit quaternions, and there one
// rotation after another is bilinear. Seventeen Hopf fibres of that sphere in stereographic projection, linked circles on one torus; one
// weight is red. The pointer applies a rotation to all of them.
function fibres() {
  const H = .5, N = 44, M = 17, g = sqrt((1 - sin(H)) / (1 + sin(H))); let u = 0, v = 0, a = 0;
  return (pen, t, dt, p) => { const e = 1 - exp(-dt * 4); u += ((p.on ? p.x * .2 : .04 * sin(t * .23)) - u) * e; v += ((p.on ? p.y * .2 : .04 * cos(t * .19)) - v) * e; a += dt * .11; const n = hypot(u, v) || 1e-9, c = cos(n), sx = sin(n) * u / n, sy = sin(n) * v / n;
    for (let k = 0; k < M; k++) { let was = null; for (let i = 0; i <= N; i++) { const w = PI * i / N, f = PI / 2 + 2 * atan2(sin(w) * g, cos(w)), h = f + 2 * PI * k / M + 2 * a, x1 = cos(H) * cos(h), y1 = cos(H) * sin(h), x2 = sin(H) * cos(f), y2 = sin(H) * sin(f); // a fibre in equal steps
        const X = c * x1 - sx * x2 - sy * y2, Y = c * y1 - sx * y2 + sy * x2, Z = c * x2 + sx * x1 - sy * y1, W = c * y2 + sx * y1 + sy * x1, m = .555 / max(1 - W, .06), P = view(turn([X * m, Z * m, Y * m], 0, -.9), 5); if (was) pen.line(was[0], was[1], P[0], P[1], 1, max(abs(P[0]), abs(P[1])) > 1.2 ? 0 : k ? clamp(.8 - P[2] * .6, .3, 1.35) : 1.5, k ? 0 : 1); was = P; } } };
}

// Universal approximation for noisy quantum neural networks: the Black-Scholes price of a European put (ink) and what a network of random
// cosine blocks makes of it (red), one block more at a time. The error falls as one over the root of their number, down to what
// depolarising noise leaves of it. Pointer: across for the number of blocks, down for the noise.
function price() {
  const cdf = z => { const k = 1 / (1 + .2316419 * abs(z)), d = .39894228 * exp(-z * z / 2) * k * (.31938153 + k * (-.356563782 + k * (1.781477937 + k * (-1.821255978 + k * 1.330274429)))); return z > 0 ? 1 - d : d; }, put = s => { const v = .34, d = (Math.log(s) + v * v / 2) / v; return cdf(v - d) - s * cdf(-d); }, N = 64, at = i => .4 + 1.45 * i / N, V = Array.from({ length: N + 1 }, (_, i) => put(at(i))), K = 36, A = []; let a0 = 0;
  for (let k = 0; k <= K; k++) { let c = 0; for (let i = 0; i < N; i++) c += (V[i] + V[i + 1]) / 2 * cos(k * PI * (i + .5) / N); if (k) A.push(2 * c / N); else a0 = c / N; } const total = A.reduce((a, b) => a + abs(b), 0), sum = new Float32Array(N + 1); let n = 0, due = 0, keep = .93, rest = 0;
  const more = () => { let u = random() * total, k = 0; while (k < K - 1 && (u -= abs(A[k])) > 0) k++; for (let i = 0; i <= N; i++) sum[i] += Math.sign(A[k]) * total * cos((k + 1) * PI * i / N); n++; }, again = () => { sum.fill(0); n = 0; rest = 0; }, x = i => -.93 + 1.88 * i / N, y = v => -.72 + v * 2.35, now = new Float32Array(N + 1).fill(a0);
  const fig = (pen, t, dt, p) => { const goal = p.on ? Math.round(2 ** ((clamp(p.x, -1, 1) + 1) * 4.6)) : 600; keep += ((p.on ? mix(.97, .45, clamp(.5 - p.y / 2)) : .93) - keep) * min(1, dt * 5); if (p.on && n > goal * 1.6) again(); if (n < goal) { due += dt * (3 + n * .75); for (; due > 1 && n < goal; due--) more(); } else if (!p.on && (rest += dt) > 4) again();
    pen.line(-.99, -.8, -.99, .86, 14, .5); pen.line(-.99, -.8, .99, -.8, 16, .5); for (let i = 0; i <= N; i++) now[i] += (a0 + (n ? keep * sum[i] / n : 0) - now[i]) * min(1, dt * 9);
    for (let i = 2; i < N; i += 2) { const a = y(V[i]), b = clamp(y(now[i]), -.8, .95); pen.line(x(i), a, x(i), b, 1, abs(a - b) < .012 ? 0 : .4); } for (let i = 0; i < N; i++) { pen.line(x(i), y(V[i]), x(i + 1), y(V[i + 1]), 1, 1.1); pen.line(x(i), clamp(y(now[i]), -.8, .95), x(i + 1), clamp(y(now[i + 1]), -.8, .95), 1, 1, 1); } };
  fig.click = again; return fig;
}

// Magnetic hair sensor: a carpet of magnetised hairs bends under a stream of air (beams held at one end), and the field sensors below
// feel which way. The strongest reading is red. The pointer is the stream.
function hairs() {
  const at = (u, v, z) => [u * .68 + v * .2, v * .28 + z], H = []; for (let j = 5; j >= 0; j--) for (let i = 0; i < 15; i++) H.push({ u: -1 + i / 7 + (j % 2 ? .07 : 0) - .035, v: -1 + j * .4, x: 0, y: 0, vx: 0, vy: 0 }); const S = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) S.push({ u: -.8 + i * .4, v: -.7 + j * .7, x: 0, y: 0 }); let lx = 0, ly = 0, gx = 0, gy = 0;
  return (pen, t, dt, p) => { gx += (clamp((p.x - lx) / max(dt, .004), -5, 5) - gx) * min(1, dt * 7); gy += (clamp((p.y - ly) / max(dt, .004), -5, 5) - gy) * min(1, dt * 7); lx = p.x; ly = p.y; const pv = clamp((p.y - .34) / .28, -1.2, 1.2), pu = (p.x - pv * .2) / .68;
    for (const h of H) { let fx, fy; if (p.on) { const dx = h.u - pu, dy = h.v - pv, d = hypot(dx, dy) + .05, f = exp(-d * d / .32); fx = f * (dx / d * 1.1 + gx * .3); fy = f * (dy / d * 1.1 + gy * .3); } else { const w = sin(h.u * 1.7 - h.v * .8 - t * 1.25), g = max(0, w) ** 2, b = .35 * sin(t * .31); fx = g * cos(b); fy = g * sin(b); } h.vx += ((fx - h.x) * 90 - h.vx * 9) * dt; h.vy += ((fy - h.y) * 90 - h.vy * 9) * dt; h.x = clamp(h.x + h.vx * dt, -1.1, 1.1); h.y = clamp(h.y + h.vy * dt, -1.1, 1.1);
      let was = null; for (let k = 0; k <= 4; k++) { const z = k / 4, b = z * z * (3 - z) / 2, m = hypot(h.x, h.y), P = at(h.u + h.x * b * .2, h.v + h.y * b * .34, .24 + .3 * z * (1 - .22 * m * m * z)); if (was) pen.line(was[0], was[1], P[0], P[1], 1, 1.15 - .16 * k); was = P; } }
    const plate = (z, w) => { const c = [[-1.1, -1.2], [1.1, -1.2], [1.1, 1.2], [-1.1, 1.2]].map(([u, v]) => at(u, v, z)); c.forEach((a, i) => { const b = c[(i + 1) % 4]; pen.line(a[0], a[1], b[0], b[1], i % 2 ? 6 : 14, w); }); }; plate(.24, .6); plate(-.5, .6); let best = 0;
    for (const s of S) { let x = 0, y = 0, W = 0; for (const h of H) { const w = 1 / (.05 + (h.u - s.u) ** 2 + (h.v - s.v) ** 2) ** 1.5; x += w * h.x; y += w * h.y; W += w; } s.x += (x / W - s.x) * min(1, dt * 10); s.y += (y / W - s.y) * min(1, dt * 10); s.m = hypot(s.x, s.y); if (s.m > S[best].m) best = S.indexOf(s); }
    S.forEach((s, i) => { const a = at(s.u, s.v, -.5), b = at(s.u + s.x * .32, s.v + s.y * .6, -.5), r = i === best && s.m > .06 ? 1 : 0; pen.dot(a[0], a[1], .016, r); pen.line(a[0], a[1], b[0], b[1], 3, s.m < .03 ? 0 : 1.2, r); }); };
}

// The theatre of spin glass: Edwards and Anderson's lattice. Spins point up or lie down, bonds want neighbours equal (solid) or opposite (dashed),
// and some bonds can never be pleased (red), whatever the spins do. They follow the Metropolis rule at low temperature; the pointer heats.
function glass() {
  const L = 12, d = 1.86 / (L - 1), at = i => -.93 + i * d, r = dice(9), s = Array.from({ length: L * L }, () => ({ v: r() < .5 ? 1 : -1, a: 0 })), B = []; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { if (i < L - 1) B.push([j * L + i, j * L + i + 1, r() < .5 ? 1 : -1, 0]); if (j < L - 1) B.push([j * L + i, (j + 1) * L + i, r() < .5 ? 1 : -1, 0]); } const near = s.map((_, k) => B.filter(b => b[0] === k || b[1] === k)); let due = 0; for (const q of s) q.a = q.v > 0 ? PI / 2 : 0;
  return (pen, t, dt, p) => { for (due += dt * s.length * 2.2; due > 1; due--) { const k = floor(random() * s.length), h = near[k].reduce((n, b) => n + b[2] * s[b[0] === k ? b[1] : b[0]].v, 0), hot = p.on && hypot(at(k % L) - p.x, at(floor(k / L)) - p.y) < .34, E = 2 * s[k].v * h; if (E < 0 || random() < exp(-E / (hot ? 5 : .42)) * (E ? 1 : .12)) s[k].v = -s[k].v; }
    for (const b of B) { const x0 = at(b[0] % L), y0 = at(floor(b[0] / L)), x1 = at(b[1] % L), y1 = at(floor(b[1] / L)), bad = b[2] * s[b[0]].v * s[b[1]].v < 0 ? 1 : 0; b[3] += (bad - b[3]) * min(1, dt * 8); const w = mix(.4, 1.1, b[3]), P = f => [mix(x0, x1, f), mix(y0, y1, f)], go = (f, g) => { const [a, c] = P(f), [e, h] = P(g); pen.line(a, c, e, h, 1, w, b[3]); }; if (b[2] > 0) go(.35, .65); else { go(.35, .46); go(.54, .65); } }
    s.forEach((q, k) => { q.a += ((q.v > 0 ? PI / 2 : 0) - q.a) * min(1, dt * 11); pen.put(at(k % L), at(floor(k / L)), cos(q.a) * .036, sin(q.a) * .036, 1.35, 0, 0); }); };
}

// Talks: a lecture theatre from above. Everybody turns towards the speaker (red), but news travels at a finite speed: each row faces the place
// where the speaker stood a moment ago, the back rows the longest. The pointer is the speaker.
function hall() {
  const Q = [], LAG = 90, past = Array.from({ length: LAG }, () => [0, -.62]); for (let k = 0; k < 9; k++) { const r = .44 + k * .118, n = Math.round(2.5 * r / .103); for (let i = 0; i < n; i++) { const a = PI / 2 + ((i + .5) / n - .5) * 2.5; Q.push([r * cos(a) * .8, -.62 + r * sin(a) * .98, k]); } } let x = 0, y = -.62, head = 0, due = 0;
  return (pen, t, dt, p) => { const k = 1 - exp(-dt * 5); x += ((p.on ? clamp(p.x, -.95, .95) : .34 * sin(t * .55)) - x) * k; y += ((p.on ? clamp(p.y, -.95, .9) : -.66 + .05 * sin(t * 1.1)) - y) * k; for (due += dt * 60; due > 1; due--) { head = (head + 1) % LAG; past[head] = [x, y]; }
    for (const [a, b] of Q) { let s = past[head]; for (let i = 0; i < LAG - 1; i += 2) { s = past[(head - i + LAG) % LAG]; if (hypot(a - s[0], b - s[1]) <= i / 60 * 1.5) break; } const dx = s[0] - a, dy = s[1] - b, d = hypot(dx, dy) || 1, f = clamp((d - .05) / .1); pen.put(a, b, -dy / d * .037 * f, dx / d * .037 * f, 1.35, 0, 0); } pen.dot(x, y, .036, 1); };
}

// For a paper that has no figure of its own yet: a page of pulses.
function pulses() {
  const Q = []; for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) Q.push({ x: i * .125, y: j * .125, a: 0, to: TURN[floor(random() * 4)], red: 0, wait: 0 });
  return (pen, t, dt, p) => { for (const q of Q) { q.wait -= dt; if (p.on && q.wait < 0 && hypot(q.x - p.x, q.y - p.y) < .2) { q.wait = 1 + random(); if (random() < .5) { q.to += PI / 4 * (random() < .5 ? -1 : 1); q.red = random() < .5 ? 1 : 0; } } if (q.wait < 0 && random() < dt * .12 + (q.red > .5 ? 1 : 0)) { q.red = 0; q.to = TURN[floor(random() * 4)]; } q.a += (q.to - q.a) * min(1, dt * 12); pen.put(q.x, q.y, cos(q.a) * .05, sin(q.a) * .05, 1.15, q.red, 0); } };
}
export const FIGURES = { friends, rounds, attack, crowd, orders, prune, fibres, price, hairs, glass, hall, fund, shores, pulses };

// ---- one sheet of paper: a portrait that turns into the figures, and one figure into the next -----------------------------------
export function drawing(canvas, { night = false, still = false, state = {}, photo = null } = {}) {
  const face = portrait(night), { cols, rows, open, rag } = face, pen = pencil(canvas, face.n + POOL + cols * rows); if (!pen) return null; const made = {}, live = sheet(), from = new Float32Array(POOL * F), now = new Float32Array(POOL * F), pick = new Int32Array(POOL), chosen = new Uint8Array(face.n);
  { // the strokes of the portrait that go on to draw the figures, spread evenly over it
    const heavy = [...Array(face.n).keys()].filter(i => face.wt[i] > .12), r = dice(5); for (let i = heavy.length - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [heavy[i], heavy[j]] = [heavy[j], heavy[i]]; } heavy.slice(0, POOL).forEach((v, i) => { pick[i] = v; chosen[v] = 1; }); }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); pen.colours(rgb(night ? '#f3f3f1' : '#111214'), rgb(night ? '#ea3a52' : '#d4213d'), rgb(night ? '#111214' : '#f3f3f1'));
  const rank = (n, x, y) => [...Array(n).keys()].sort((a, b) => y(a) - y(b) + (x(a) - x(b)) * .2); let shown = null, T = 1, clock = 0, map = null;
  let x, y, hx, hy, w, red, round; const blend = (b, o, e) => { // from the stroke at b[o] towards the one in hand, turning the short way round
    const l0 = hypot(b[o + 2], b[o + 3]), l1 = hypot(hx, hy), a0 = atan2(b[o + 3], b[o + 2]); let d = (atan2(hy, hx) - a0) % PI; if (d > PI / 2) d -= PI; if (d < -PI / 2) d += PI; const a = a0 + d * e, l = mix(l0, l1, e); x = mix(b[o], x, e); y = mix(b[o + 1], y, e); hx = cos(a) * l; hy = sin(a) * l; w = mix(b[o + 4], w, e); red = mix(b[o + 5], red, e); if (e < .97) round = 0; };
  const me = { face, pen, resize: () => { pen.size(); map = null; T = 1; }, lighter: () => { if (pen.dpr > 1) { pen.most = max(1, pen.dpr * .75); pen.size(); } }, click: () => made[shown]?.click?.(),
    // P: the portrait's place { x, y, p }; G: the figure's { x, y, s }, both in CSS pixels; t: 0 is the portrait, 1 the figure called name; q: the pointer in the figure's units
    frame(dt, { P, G, t = 0, name = null, q }) {
      dt = max(0, dt); clock += dt; const b = pen.buf; let o = 0; if (still || !FIGURES[name]) t = 0; if (t < 1 && (t > 0 || face.any)) face.step(dt); if (photo) photo.style.visibility = t < .47 ? '' : 'hidden';
      // how far each cell has turned from photograph to stroke: where it was touched, and from the lower left corner on once the page moves
      const late = (u, v) => (1 - v) * .6 + u * .3, wide = (c, q) => t > 0 ? max(open[c], ease((t * 8 - q * 3) * 2.2 - rag[c] * 1.2)) : open[c];
      if (photo && t < .47 && (t > 0 || face.any)) { const rub = (j, k0, k1, a) => { b[o] = P.x + (k0 + k1) / 2 * P.p; b[o + 1] = P.y + (j + .5) * P.p + .25; b[o + 2] = (k1 - k0) * P.p / 2; b[o + 3] = 0; b[o + 4] = P.p / 2 + .25; b[o + 5] = -a; b[o + 6] = 0; o += F; }; for (let j = 0; j < rows; j++) { let run = -1; for (let k = 0; k <= cols; k++) { const a = k < cols ? wide(j * cols + k, late(k / cols, j / rows)) : 0; if (a > .99) { if (run < 0) run = k; continue; } if (run >= 0) { rub(j, run, k, 1); run = -1; } if (a > .01) rub(j, k, k + 1, a); } } }
      if (t > 0) { const f = made[name] ||= FIGURES[name](state); if (name !== shown) { if (shown) { from.set(now); T = 0; } shown = name; map = null; } live.n = 0; f(live, clock, dt, q); T = min(1, T + dt / .75);
        if (!map) { const B = live.b, a = T < 1 ? rank(POOL, i => from[i * F], i => from[i * F + 1]) : rank(POOL, i => P.x + face.cell[2 * pick[i]] * P.p, i => P.y + face.cell[2 * pick[i] + 1] * P.p), c = rank(live.n, i => B[i * F], i => -B[i * F + 1]); map = new Int32Array(POOL); a.forEach((v, i) => { const u = floor(i * live.n / POOL), first = i === 0 || floor((i - 1) * live.n / POOL) !== u; map[v] = first ? c[u] : ~c[u]; }); } }
      else { shown = null; T = 1; }
      if (t > 0 && t < 1 || face.any) for (let i = 0; i < face.n; i++) { if (t > 0 && chosen[i]) continue; const k = face.cell[2 * i], j = face.cell[2 * i + 1], q = late(k / cols, j / rows), g = wide(j * cols + k, q) * (1 - ease(t * 2 - q)); if (g <= 0) continue; face.put(b, o, i, P.x, P.y, P.p, g); o += F; }
      if (t > 0) for (let j = 0; j < POOL; j++) { const m = map[j], B = live.b, s = (m < 0 ? ~m : m) * F, f = j * F; x = G.x + B[s] * G.s; y = G.y - B[s + 1] * G.s; hx = B[s + 2] * G.s; hy = -B[s + 3] * G.s; w = B[s + 4] < 0 ? -B[s + 4] * G.s : B[s + 4] * (G.k || 1); red = B[s + 5]; round = B[s + 6]; if (round) { hx = w; hy = 0; } if (m < 0 || s >= live.n * F) w = 0;
        if (T < 1) blend(from, f, ease(T * 1.4 - .4 * (j % 97) / 97)); now[f] = x; now[f + 1] = y; now[f + 2] = hx; now[f + 3] = hy; now[f + 4] = w; now[f + 5] = red;
        if (t < 1) { const i = pick[j], k = face.cell[2 * i], r = face.cell[2 * i + 1], q = late(k / cols, r / rows), go = (.8 + q * 3) / 8; face.put(b, o, i, P.x, P.y, P.p, wide(r * cols + k, q)); blend(b, o, ease((t - go) / (1 - go) * 1.3 - .3 * (j % 89) / 89)); } // a stroke leaves once its piece of the photograph has broken up
        b[o] = x; b[o + 1] = y; b[o + 2] = hx; b[o + 3] = hy; b[o + 4] = w; b[o + 5] = red; b[o + 6] = round; o += F; }
      if (o || pen.n) { pen.n = o / F; pen.draw(); } // an untouched photograph costs nothing
    } };
  return me;
}
