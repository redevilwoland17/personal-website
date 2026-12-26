// site.js: ties the page to its drawings. Reading order, links and the form work without it.
import { drawing } from './strokes.js';
import { COLS, ROWS } from './portrait.js';
import { exchange } from './exchange.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, D = JSON.parse($('#data').textContent), card = root.classList.contains('card');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, side = matchMedia('(min-width: 901px)'), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), box = e => e.getBoundingClientRect();
const ex = exchange(D); // the form; ex.open runs from 0 (nothing typed) to 1 (approved)

(async () => { // new preprints arrive by themselves; the built-in list stands in when the script behind the site cannot be reached
  const list = $('#papers'); if (!D.api || !list) return;
  try {
    const num = u => +(u.match(/abs\/(\d{4}\.\d{4,5})/)?.[1].replace('.', '') || 0), newest = Math.max(...$$('a', list).map(a => num(a.href)));
    const fresh = ((await (await fetch(D.api + '?a=feed')).json()).papers || []).filter(p => num(p.url) > newest && !/^sparsity for free/i.test(p.title)); // that one is the QKD paper under its other name
    for (const p of fresh.slice(0, 2).reverse()) { const li = document.createElement('li'), a = document.createElement('a'), m = document.createElement('small'); li.dataset.figure = 'pulses'; a.href = p.url; a.textContent = p.title; m.textContent = p.venue; li.append(a, m); list.prepend(li); if (list.children.length > 5) list.lastElementChild.remove(); }
  } catch { /* the built-in list stays */ }
})();
if ('serviceWorker' in navigator && !D.preview) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

// links within the page, done by hand so that they also work inside a preview frame
for (const a of $$('a[href^="#"]')) a.addEventListener('click', e => { const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); if (a.dataset.about) { ex.about(a.dataset.about); setTimeout(() => $('#f-name')?.focus({ preventScroll: true }), 900); } t.scrollIntoView(); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); if (!D.preview) history.pushState(null, '', a.getAttribute('href')); });

// ---- what the reader is at ---------------------------------------------------------------------------------------------
const ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, on: false }, S = { bridges: [0, 0, 0, 0, 0, 0], hot: -1 }, sec = Object.fromEntries(['research', 'venture', 'diplomacy', 'contact'].map(i => [i, $('#' + i)])), bar = $('#bar'), tint = $('meta[name=theme-color]'), spans = $$('[data-bridge]'); let picked = null, last = -1, byHand = false;
const papers = () => $$('#papers li');
let aim = 0; $('#papers')?.addEventListener('pointerover', e => { const li = e.target.closest('li'); if (e.pointerType !== 'mouse' || !li) return; clearTimeout(aim); aim = setTimeout(() => { picked = li; }, ptr.vx > Math.abs(ptr.vy) ? 280 : 50); }); // a pointer on its way to the drawing does not change it
$('#papers')?.addEventListener('pointerleave', () => clearTimeout(aim)); $('#papers')?.addEventListener('focusin', e => { picked = e.target.closest('li'); });
spans.forEach((b, i) => { b.addEventListener('click', () => { byHand = true; S.bridges[i] = S.bridges[i] ? 0 : 1; S.hot = S.bridges[i] ? i : -1; mark(); }); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') S.hot = i; }); b.addEventListener('pointerleave', () => { S.hot = -1; }); });
const mark = () => spans.forEach((b, i) => b.setAttribute('aria-pressed', !!S.bridges[i]));
function reading() { // t: how far the portrait has turned into figures; name: which figure
  if (card) return { t: 0 }; const vh = innerHeight, wide = side.matches, edge = wide ? 0 : .54 * vh, top = Object.fromEntries(Object.entries(sec).map(([k, e]) => [k, box(e).top])), a = sec.research.offsetTop - .06 * vh, b = wide ? .42 * vh : .62 * vh, t = clamp((a - top.research) / (a - b)), line = wide ? .55 * vh : .78 * vh;
  const night = top.contact < (bar.offsetHeight || 60) * .6; if (bar.classList.contains('dark') !== night) { bar.classList.toggle('dark', night); tint.content = night ? '#111214' : '#f3f3f1'; }
  const li = papers(); let k; if (wide) k = Math.min(li.length - 1, Math.floor(clamp(-top.research / (sec.research.offsetHeight - vh)) * 1.02 * li.length)); else k = Math.min(li.length - 1, Math.floor(clamp((edge + .04 * vh - top.research) / (sec.research.offsetHeight * .72)) * li.length));
  if (k !== last) { last = k; picked = null; } const on = picked && picked.isConnected ? picked : li[k]; for (const e of li) e.classList.toggle('on', e === on);
  if (top.diplomacy > line) { if (byHand || S.bridges[0]) { byHand = false; S.bridges.fill(0); mark(); } } else if (!byHand) { const n = wide ? Math.floor(1 + clamp((.3 * vh - top.diplomacy) / (sec.diplomacy.offsetHeight - .9 * vh)) * 6.4) : Math.floor(1 + clamp((edge + .02 * vh - top.diplomacy) / (sec.diplomacy.offsetHeight * .5)) * 5.99); let changed = false; S.bridges.forEach((v, i) => { const w = i < n ? 1 : 0; if (w !== v) { S.bridges[i] = w; changed = true; } }); if (changed) mark(); }
  return { t, name: top.diplomacy <= line ? 'shores' : top.venture <= line ? 'fund' : on?.dataset.figure || 'pulses' };
}

// ---- the drawings ---------------------------------------------------------------------------------------------------------
const FIGS = ['labs', 'rounds', 'attack', 'crowd', 'icosian', 'pulses', 'fund', 'shores'], sheets = [];
for (const [id, o] of [['sheet', { figures: card ? [] : FIGS, state: S }], ['night', { night: true }]]) { const cv = $('#' + id); if (!cv) continue; let d = null; try { d = drawing(cv, o); } catch (e) { console.error(e); }
  if (!d) { const i = new Image(); i.src = new URL((D.preview ? (card ? '../' : './') : '/') + D.photo, location.href); i.alt = cv.getAttribute('aria-label') || ''; cv.replaceWith(i); continue; } sheets.push({ cv, d, id, was: null }); new ResizeObserver(() => d.resize()).observe(cv); }
function places(cv) { // where the portrait and the figures stand on their sheet
  const w = cv.clientWidth, h = cv.clientHeight, wide = side.matches && !card, head = card ? 16 : wide ? 82 : 50, p = Math.min((h - head) / (ROWS - 3), (wide ? innerWidth * .52 : w * .97) / COLS), s = wide ? Math.min(h * .37, w * .41) : Math.min((h - head) * .46, w * .43);
  return { P: { p, x: wide ? w - clamp(innerWidth * .042, 20, 64) - 114.5 * p : w / 2 - 57 * p, y: h - p * (ROWS - 3) }, G: { s, x: wide ? w * .53 : w / 2, y: wide ? h * .54 : head + (h - head) * .51 } };
}
let now = { t: 0 };
function move(x, y) { if (ptr.on) { ptr.vx = ptr.vx * .6 + (x - ptr.x) * .4; ptr.vy = ptr.vy * .6 + (y - ptr.y) * .4; } ptr.x = x; ptr.y = y; ptr.on = true; for (const s of sheets) { if (s.id === 'sheet' && now.t > .12) { s.was = null; continue; } const r = box(s.cv); if (y < r.top || y > r.bottom || x < r.left) { s.was = null; continue; } const { P } = places(s.cv), a = [(x - r.left - P.x) / P.p - .5, (y - r.top - P.y) / P.p - .5]; s.d.face.listen(...(s.was || a), ...a, (side.matches ? 30 : 24) / P.p); s.was = a; } }
if (!calm) { addEventListener('pointermove', e => move(e.clientX, e.clientY), { passive: true }); addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true }); addEventListener('pointerdown', e => move(e.clientX, e.clientY), { passive: true }); document.addEventListener('pointerleave', () => { ptr.on = false; for (const s of sheets) s.was = null; }); for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => setTimeout(() => { ptr.on = false; }, 1200), { passive: true }); }
const over = s => { const r = box(s.cv), { G } = places(s.cv), q = { x: (ptr.x - r.left - G.x) / G.s, y: -(ptr.y - r.top - G.y) / G.s }; q.on = ptr.on && Math.abs(q.x) < 1.25 && Math.abs(q.y) < 1.25; if (!q.on) { q.x = clamp(q.x, -1, 1); q.y = clamp(q.y, -1, 1); } return q; };
addEventListener('click', e => { const s = sheets[0]; if (!s || card || now.t < 1 || e.target.closest('a, button, input, label, dialog, #contact')) return; ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; if (over(s).on) s.d.click(); }); // another fund, another Hamiltonian cycle

function draw(dt) {
  now = reading(); if (sheets[0] && !card) { const { G } = places(sheets[0].cv); S.roof = (G.y - (bar.offsetHeight || 60)) / G.s; } for (const s of sheets) { const r = box(s.cv); if (r.bottom < 0 || r.top > innerHeight) { if (s.id === 'night') s.d.grow = 0; continue; } const q = over(s); if (s.id === 'night') s.d.face.agree += ((ex.open < .05 ? 0 : ex.open) - s.d.face.agree) * Math.min(1, dt * 2.5); s.d.frame(dt, { ...places(s.cv), q, ...(s.id === 'sheet' ? now : { t: 0 }) }); if (s.id === 'sheet' && !card) document.body.style.cursor = q.on && now.t === 1 && /fund|icosian/.test(now.name) ? 'pointer' : ''; }
}
if (calm) { let q = 0; const once = () => { if (!q) q = requestAnimationFrame(() => { q = 0; for (const s of sheets) { s.d.resize(); s.d.grow = 1; } for (let i = 0; i < 40; i++) draw(.05); }); }; for (const n of ['scroll', 'click', 'input', 'resize']) addEventListener(n, once, { passive: true }); once(); }
else { let was = performance.now(), gaps = []; requestAnimationFrame(function tick(at) { requestAnimationFrame(tick); const gap = at - was; was = at; if (gap > 400) return; draw(clamp(gap / 1000, 0, .05)); gaps.push(gap); if (gaps.length === 60) { if (gaps.sort((a, b) => a - b)[30] > 24) for (const s of sheets) s.d.lighter(); gaps = []; } }); } // slow machines draw with fewer pixels
root.classList.add('ready');
