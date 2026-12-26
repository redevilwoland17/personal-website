// site.js: ties the page to the plain. Reading order, links and the form work without it.
import { createWorld, ring } from './world.js';
import { exchange } from './exchange.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
const D = JSON.parse($('#data').textContent), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, card = root.classList.contains('card');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => (t = clamp(t), t * t * (3 - 2 * t)), mix = (a, b, t) => a + (b - a) * t;
let W = null; const ex = exchange(D); // the form; ex.open runs from 0 (nothing typed) to 1 (approved)

(async () => { // new preprints arrive by themselves; the built-in list stands in when the script behind the site cannot be reached
  const list = $('#papers'); if (!D.api || !list) return;
  try {
    const num = u => +(u.match(/abs\/(\d{4}\.\d{4,5})/)?.[1].replace('.', '') || 0), newest = Math.max(...$$('a', list).map(a => num(a.href)));
    const fresh = ((await (await fetch(D.api + '?a=feed')).json()).papers || []).filter(p => num(p.url) > newest && !/^sparsity for free/i.test(p.title)); // that one is the QKD paper under its other name
    for (const p of fresh.slice(0, 2).reverse()) { const li = document.createElement('li'), a = document.createElement('a'), m = document.createElement('small'); a.href = p.url; a.textContent = p.title; m.textContent = p.venue; li.append(a, m); list.prepend(li); if (list.children.length > 5) list.lastElementChild.remove(); }
  } catch { /* the snapshot stays */ }
})();
if ('serviceWorker' in navigator && !D.preview) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

// links within the page, done by hand so that they also work inside a preview frame
for (const a of $$('a[href^="#"]')) a.addEventListener('click', e => { const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); if (a.dataset.about) { ex.about(a.dataset.about); setTimeout(() => $('#f-name')?.focus({ preventScroll: true }), 900); } t.scrollIntoView(); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); if (!D.preview) history.pushState(null, '', a.getAttribute('href')); });

// ---- the walk --------------------------------------------------------------------------------------------------------
const secs = $$('section[data-hour]'), CAMS = [0, 35, 200, 400, 520], LAST = 4; let marks = [], vh = 1;
const who = $('.who'); let room = 0; // on the card: the height left above the name
const measure = () => { vh = innerHeight; if (who) room = who.getBoundingClientRect().top; marks = secs.map(s => ({ a: s.offsetTop, b: s.offsetTop + Math.max(0, s.offsetHeight - vh) })); };
const at = { k: 0, t: 0, p: 0 }; // section, progress of the crossing to the next one, progress within the section
function where() { const s = scrollY; let k = marks.length - 1; while (k > 0 && s < marks[k].a + .1 * vh) k--; const m = marks[k], n = marks[k + 1], a = k ? m.b - .2 * vh : .06 * vh; at.k = k; at.t = n ? clamp((s - a) / (n.a + .1 * vh - a)) : 0; at.p = clamp((s - m.a) / Math.max(1, m.b - m.a)); }
const ptr = { x: .5, y: .5, px: 0, py: 0, on: 0, mouse: false }, point = (x, y) => { ptr.px = x; ptr.py = y; ptr.x = x / innerWidth; ptr.y = y / innerHeight; ptr.on = 1; };
addEventListener('pointermove', e => { ptr.mouse = e.pointerType === 'mouse'; point(e.clientX, e.clientY); }, { passive: true }); addEventListener('pointerdown', e => point(e.clientX, e.clientY), { passive: true });
addEventListener('touchmove', e => { const t = e.touches[0]; ptr.px = t.clientX; ptr.py = t.clientY; ptr.on = 1; }, { passive: true });
document.addEventListener('pointerleave', () => { ptr.on = 0; }); for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => setTimeout(() => { ptr.on = 0; }, 1400), { passive: true });
const spot = () => { const cv = $('#world'); return [(ptr.px - cv.clientWidth * (.5 + W.state.shift)) / W.unit, (cv.clientHeight - ptr.py - W.hy(W.state.hour)) / W.unit]; };
// the plain answers a click: fireflies flash back, the fund is drawn again
addEventListener('click', e => { if (!W || card || e.target.closest('a, button, input, label, dialog')) return; point(e.clientX, e.clientY); if (at.k === 1) W.state.flash = spot(); if (at.k === 2) W.draw(); });

let byHand = false, goal = [0, 0, 0, 0, 0, 0], day0 = -1, drawn = false;
const papers = $('#papers'), works = $('.bridges'), spans = $$('[data-bridge]'); spans.forEach((b, i) => b.addEventListener('click', () => { byHand = true; goal[i] = goal[i] ? 0 : 1; b.setAttribute('aria-pressed', !!goal[i]); }));

// the portrait sits in the pupil, wherever the pupil is and however wide it is open
const face = $('#iris'), seat = { w: 0, o: -1 };
function place(o) { const st = W.state, u = W.unit, h = $('#world').clientHeight, w = Math.round(2 * st.pupil * st.zoom * u * .99), x = $('#world').clientWidth * (.5 + st.shift) + st.look[0] * .020 * u, y = h - (st.horizon == null ? W.hy(st.hour) : h * st.horizon) - st.look[1] * .013 * u; if (o !== seat.o) face.style.opacity = seat.o = o; if (o <= 0) return; if (w !== seat.w) face.style.width = (seat.w = w) + 'px'; face.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - w / 2).toFixed(1)}px)`; }

function step(dt) {
  const st = W.state, k = Math.min(1, dt * 5); st.sway += ((ptr.x - .5) * 1.5 - st.sway) * k; st.look[0] += ((ptr.x * 2 - 1) - st.look[0]) * k; st.look[1] += ((1 - ptr.y * 2) - st.look[1]) * k;
  if (card) { const h = $('#world').clientHeight, u = W.unit; st.hour = 0; st.pupil = .125; st.zoom = clamp((room - 40) / (.25 * u), .45, 1); st.horizon = 1 - Math.min(.31 * h, room - 22 - .125 * st.zoom * u) / h; if (face) place(1); st.angle += (49.6 + 1.3 * ex.open - st.angle) * k; return; }
  const from = at.k; where(); const T = ease(at.t), wide = innerWidth > 1000, end = at.k === LAST; st.hour = Math.min(LAST, at.k + T); st.cam = mix(CAMS[at.k] + (at.k ? (at.p - .5) * 10 : 0), (CAMS[at.k + 1] ?? CAMS[at.k]) - (at.k < LAST - 1 ? 5 : 0), end ? 0 : T);
  if (at.k === 0) { st.ring = 1 - ease((at.t - .34) / .36); st.angle = 50.9 + 13 * at.t * at.t; st.shift = 0; }
  else if (at.k >= LAST - 1) { const hidden = st.ring < .02 || from < LAST - 1, want = 48.45 + 2.45 * ex.open; st.ring = end ? 1 : ease((at.t - .5) / .45); st.angle += (want - st.angle) * Math.min(1, dt * 2.2); if (hidden) st.angle = want; st.shift = wide ? .19 * (end ? 1 : ease((at.t - .4) / .5)) : 0; }
  else { st.ring = 0; st.shift = 0; }
  st.zoom = innerWidth < innerHeight && st.hour > LAST - .5 ? .62 : 1;
  if (face) { const near = ease((st.hour - LAST + .45) / .4); st.pupil = mix(.034, .112, near); place(near * (end ? 1 - ease((scrollY - marks[LAST].a) / (.35 * vh)) : 1)); }
  // At the opening the pointer is an eavesdropper: the pairs it touches, and their twins across the pupil, lose their agreement.
  const q = spot(), listening = ptr.on && at.k === 0 && st.ring > .4, h = $('#world').clientHeight; st.eve = listening ? q : null; st.poke = listening && ptr.mouse ? [ptr.px, h - ptr.py] : null;
  const blow = ptr.on && st.hour > .5 && st.hour < 3.6 ? 1 : 0; st.wind[0] += (q[0] - st.wind[0]) * k * 1.4; st.wind[1] += (q[1] - st.wind[1]) * k * 1.4; st.wind[2] += (blow - st.wind[2]) * k * .6;
  st.coupling = mix(.3, 2.3, ease(at.k === 1 ? at.p * 1.25 : at.k > 1 ? 1 : 0)); // walking through the field brings the fireflies into step
  const words = st.hour > .4 && st.hour < 1.7 ? papers : st.hour > 2.4 && st.hour < 3.7 ? works : null; if (words) { const b = words.getBoundingClientRect(); st.hush = [b.left - 14, h - b.bottom - 12, b.right + 8, h - b.top + 12]; } else st.hush = [-9, -9, -8, -8];
  if (at.k === 2) drawn = false; else if (!drawn && at.k !== 2) { drawn = true; W.draw(); }
  if (!byHand) { const n = at.k === 3 ? Math.floor(at.p * 7.6) : at.k > 3 ? 6 : 0; goal = goal.map((_, i) => i < n ? 1 : 0); spans.forEach((b, i) => b.setAttribute('aria-pressed', !!goal[i])); } else if (at.k < 2) byHand = false;
  st.bridges = st.bridges.map((v, i) => { const w = v + (goal[i] - v) * Math.min(1, dt * 2.4); return Math.abs(goal[i] - w) < .004 ? goal[i] : w; });
  const dl = ease((st.hour - 1.63) / .05) * (1 - ease((st.hour - 2.27) / .05)); if (Math.abs(dl - day0) > .004) { day0 = dl; root.style.setProperty('--ink', `${Math.round(mix(246, 34, dl))} ${Math.round(mix(232, 22, dl))} ${Math.round(mix(207, 13, dl))}`); root.style.setProperty('--shade', `${Math.round(mix(4, 226, dl))} ${Math.round(mix(6, 178, dl))} ${Math.round(mix(13, 116, dl))}`); root.classList.toggle('day', dl > .5); }
}

(async () => {
  try { await Promise.race([Promise.all([document.fonts.load('400 40px Gloock'), document.fonts.ready]), new Promise(r => setTimeout(r, 3000))]); W = await createWorld($('#world'), { light: card, still: new URLSearchParams(location.search).has('still') }); } catch (e) { console.error(e); }
  if (!W) { root.classList.add('flat'); return; }
  $('#world').addEventListener('webglcontextlost', () => { root.classList.add('flat'); W = null; });
  measure(); W.settle(120); let size = innerWidth + 'x' + $('#world').clientHeight; const frame = (dt, n) => { step(dt); W.render(dt, n); };
  addEventListener('resize', () => { const now = innerWidth + 'x' + $('#world').clientHeight; measure(); if (now !== size) { size = now; W.resize(); if (calm) frame(1 / 60, 40); } }); const ro = new ResizeObserver(measure); ro.observe(document.body); if (who) ro.observe(who);
  step(1); frame(1 / 60, 30); root.classList.add('ready'); window.plain = W;
  if (calm) { let q = 0; const once = () => { if (!q) q = requestAnimationFrame(() => { q = 0; for (let i = 0; i < 12; i++) step(.1); W.settle(40); W.render(1 / 60, W.state.ring > 0 ? 40 : 0); }); }; for (const n of ['scroll', 'click', 'input']) addEventListener(n, once, { passive: true }); once(); return; }
  let last = performance.now(), gaps = [], skip = 50, slow = 0, quick = 0; const cap = W.scale, trouble = {}, level = x => Math.round(Math.log(cap / x) / Math.log(1.2));
  requestAnimationFrame(function tick(now) {
    if (!W) return; requestAnimationFrame(tick); const gap = now - last; last = now; if (gap > 400) return; frame(Math.min(gap / 1000, .05));
    // Stay smooth on small machines and sharp on quick ones. Forty frames at a time, by the median: two slow batches lower
    // the resolution, three quick ones raise it again, and a level that proved slow twice is not tried a third time.
    if (skip-- > 0) return; gaps.push(gap); if (gaps.length < 40) return; const m = gaps.sort((a, b) => a - b)[20]; gaps = [];
    if (m > 22) { slow++; quick = 0; } else if (m < 17.5) { quick++; slow = 0; } else slow = quick = 0;
    if (slow > 1 && W.scale > .5) { const l = level(W.scale); trouble[l] = (trouble[l] || 0) + 1; W.scale = Math.max(.5, W.scale / 1.2); slow = 0; skip = 12; }
    else if (quick > 2 && W.scale < cap * .99) { const next = Math.min(cap, W.scale * 1.2); if ((trouble[level(next)] || 0) < 2) { W.scale = next; skip = 12; } quick = 0; }
  });
})();
