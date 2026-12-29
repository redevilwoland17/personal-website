// site.js: ties the page to its drawings. Reading order, links and the form work without it.
import { drawing } from './strokes.js';
import { exchange } from './exchange.js';
import { news, papers } from './news.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, D = JSON.parse($('#data').textContent), card = root.classList.contains('card');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, side = matchMedia('(min-width: 901px)'), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), box = e => e.getBoundingClientRect();
const ex = exchange(D); // the form; ex.open runs from 0 (nothing typed) to 1 (approved)

// the publications are a copy of his Google Scholar profile; what arXiv and the journals have published since then arrives through the script behind the site
const list = $('#papers'), root0 = D.preview ? '' : '/';
const headlines = more => { const e = $('#news'); if (!e || !D.talks) return; const own = u => D.talks.find(t => t.url === u), h = news([...more.filter(t => !t.gone).map(t => ({ picture: own(t.url)?.picture, ...t })), ...D.talks.filter(t => !more.some(m => m.url === t.url))], root0), t = document.createElement('template'); t.innerHTML = h; if (t.innerHTML !== e.innerHTML) e.innerHTML = h; }; // what he adds or changes with his form wins over the built-in list
headlines([]); (async () => { if (!D.api || !list) return; try { const f = await (await fetch(D.api + '?a=feed')).json(); papers(list, f.papers, f.names); if ((f.talks || []).length) headlines(f.talks); } catch { /* the built-in lists stay */ } })();
try { if (localStorage.getItem('me.k') && $('#talks .cards')) $('#talks .cards').insertAdjacentHTML('beforeend', '<li><a href="/me/add/">Add a link<small>Only you see this</small></a></li>'); } catch { /* private mode */ } // on his own devices
if ('serviceWorker' in navigator && !D.preview) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

// links within the page, done by hand so that they also work inside a preview frame
for (const a of $$('a[href^="#"]')) a.addEventListener('click', e => { const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); if (a.dataset.about) { ex.about(a.dataset.about); setTimeout(() => $('#f-name')?.focus({ preventScroll: true }), 900); } t.scrollIntoView(); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); if (!D.preview) history.pushState(null, '', a.getAttribute('href')); });

// ---- what the reader is at ---------------------------------------------------------------------------------------------
const ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, on: false }, S = { bridges: [0, 0, 0, 0, 0, 0], hot: -1 }, sec = Object.fromEntries(['research', 'venture', 'diplomacy', 'talks', 'contact'].map(i => [i, $('#' + i)])), bar = $('#bar'), tint = $('meta[name=theme-color]'), spans = $$('[data-bridge]'); let picked = null, last = -1, byHand = false;
const slim = h => clamp(h / .46 * .28, 150, 236); // on phones: how much of the sheet stays in view, from its height, as in style.css
let aim = 0, want = null; list?.addEventListener('pointermove', e => { const li = e.target.closest('li'); if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY) || !li || li === want) return; want = li; clearTimeout(aim); aim = setTimeout(() => { picked = li; }, ptr.vx > Math.abs(ptr.vy) ? 280 : 50); }); // a pointer on its way to the drawing does not change it, nor does a list that scrolls under a pointer at rest
list?.addEventListener('pointerleave', () => { clearTimeout(aim); want = null; }); list?.addEventListener('focusin', e => { picked = e.target.closest('li'); });
spans.forEach((b, i) => { b.addEventListener('click', () => { byHand = true; S.bridges[i] = S.bridges[i] ? 0 : 1; S.hot = S.bridges[i] ? i : -1; mark(); }); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') S.hot = i; }); b.addEventListener('pointerleave', () => { S.hot = -1; }); });
const mark = () => spans.forEach((b, i) => b.setAttribute('aria-pressed', !!S.bridges[i]));
function reading() { // t: how far the portrait has turned into figures; name: which figure
  if (card) return { t: 0 }; const vh = innerHeight, wide = side.matches, edge = wide ? 0 : slim($('#sheet')?.clientHeight || .46 * vh), top = Object.fromEntries(Object.entries(sec).map(([k, e]) => [k, box(e).top])), a = sec.research.offsetTop - (wide ? .12 : .06) * vh, b = wide ? .65 * vh : edge + .3 * vh, t = clamp((a - top.research) / (a - b)), line = wide ? .55 * vh : edge;
  const night = top.contact < (bar.offsetHeight || 60) * .6; if (bar.classList.contains('dark') !== night) { bar.classList.toggle('dark', night); tint.content = night ? '#111214' : '#f3f3f1'; }
  const li = [...list.children], at = wide ? .47 * vh : edge + Math.min(84, .13 * (vh - edge)); let k = 0; li.forEach((e, i) => { if (box(e).top < at) k = i; });
  if (k !== last) { last = k; picked = $('#papers a:focus-visible')?.closest('li') || null; } const on = picked && picked.isConnected ? picked : li[k]; for (const e of li) e.classList.toggle('on', e === on);
  if (top.diplomacy > line) { if (byHand || S.bridges[0]) { byHand = false; S.bridges.fill(0); mark(); } } else if (!byHand) { const n = wide ? Math.floor(1 + clamp((.3 * vh - top.diplomacy) / (sec.diplomacy.offsetHeight - .9 * vh)) * 6.4) : Math.floor(1 + clamp((edge + .02 * vh - top.diplomacy) / (sec.diplomacy.offsetHeight * .5)) * 5.99); let changed = false; S.bridges.forEach((v, i) => { const w = i < n ? 1 : 0; if (w !== v) { S.bridges[i] = w; changed = true; } }); if (changed) mark(); }
  return { t, name: top.talks <= line ? 'hall' : top.diplomacy <= line ? 'shores' : top.venture <= line ? 'fund' : on?.dataset.figure || 'pulses' };
}

// ---- the drawings ---------------------------------------------------------------------------------------------------------
const sheets = [];
for (const [id, o] of [['sheet', { state: S, still: card }], ['night', { night: true }]]) { const cv = $('#' + id); if (!cv) continue; let d = null; try { d = drawing(cv, o); } catch (e) { console.error(e); }
  if (!d) { const i = new Image(); i.src = new URL((D.preview ? (card ? '../' : './') : '/') + (id === 'night' ? D.photo2 : D.photo), location.href); i.alt = cv.getAttribute('aria-label') || ''; cv.replaceWith(i); continue; } sheets.push({ cv, d, id, was: null }); new ResizeObserver(() => d.resize()).observe(cv); }
function places({ cv, id, d }) { // where the portrait and the figures stand on their sheet: on the front page he sits at the left and looks at his name, beside the form he stands at the right
  const w = cv.clientWidth, h = cv.clientHeight, gap = clamp(innerWidth * .042, 20, 64), { cols, rows } = d.face, night = id === 'night';
  if (side.matches && !card) { const p = Math.min((h - 82) / rows, w * (night ? .52 : .6) / cols), s = Math.min(h * .37, w * .238); return { P: { p, x: night ? w - gap - cols * p : 0, y: h - rows * p }, G: { s, x: w * .727, y: h * .54, roof: (h * .54 - (bar?.offsetHeight || 60)) / s } }; }
  const p = night ? w * .99 / cols : Math.min((h - (card ? 16 : 62)) / rows, w / cols), zone = slim(h) - 60, s = Math.min(zone * .5 - 9, innerWidth * .19, 84); // a phone: the portrait fills the sheet, the figures its lowest, right-hand part
  return { P: { p, x: 0, y: night ? 62 : h - rows * p }, G: { s, x: w - gap - s, y: h - zone / 2, k: .72, roof: (zone / 2 - 4) / s } };
}
let now = { t: 0 };
function move(x, y) { if (ptr.on) { ptr.vx = ptr.vx * .6 + (x - ptr.x) * .4; ptr.vy = ptr.vy * .6 + (y - ptr.y) * .4; } ptr.x = x; ptr.y = y; ptr.on = true; for (const s of sheets) { if (s.id === 'sheet' && now.t > .12) { s.was = null; continue; } const r = box(s.cv); if (y < r.top || y > r.bottom || x < r.left) { s.was = null; continue; } const { P } = places(s), a = [(x - r.left - P.x) / P.p - .5, (y - r.top - P.y) / P.p - .5]; s.d.face.listen(...(s.was || a), ...a, (side.matches ? 30 : 24) / P.p); s.was = a; } }
if (!calm) { addEventListener('pointermove', e => move(e.clientX, e.clientY), { passive: true }); addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true }); addEventListener('pointerdown', e => move(e.clientX, e.clientY), { passive: true }); document.addEventListener('pointerleave', () => { ptr.on = false; for (const s of sheets) s.was = null; }); for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => setTimeout(() => { ptr.on = false; }, 1200), { passive: true }); }
const over = s => { const r = box(s.cv), { G } = places(s), q = { x: (ptr.x - r.left - G.x) / G.s, y: -(ptr.y - r.top - G.y) / G.s }; q.on = ptr.on && Math.abs(q.x) < 1.25 && Math.abs(q.y) < 1.25; if (!q.on) { q.x = clamp(q.x, -1, 1); q.y = clamp(q.y, -1, 1); } return q; };
addEventListener('click', e => { const s = sheets[0]; if (!s || card || now.t < 1 || e.target.closest('a, button, input, label, dialog, #contact')) return; ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; if (over(s).on) s.d.click(); }); // another fund, another Hamiltonian cycle

function draw(dt) {
  now = reading(); if (sheets[0] && !card) { S.roof = places(sheets[0]).G.roof; sheets[0].cv.parentNode.style.setProperty('--pin', now.t); } for (const s of sheets) { const r = box(s.cv); if (r.bottom < 0 || r.top > innerHeight) { if (s.id === 'night') s.d.grow = 0; continue; } const q = over(s); if (s.id === 'night') s.d.face.agree += ((ex.open < .05 ? 0 : ex.open) - s.d.face.agree) * Math.min(1, dt * 2.5); s.d.frame(dt, { ...places(s), q, ...(s.id === 'sheet' ? now : { t: 0 }) }); if (s.id === 'sheet' && !card) document.body.style.cursor = q.on && now.t === 1 && /fund|orders|prune|price/.test(now.name) ? 'pointer' : ''; }
}
if (calm) { let q = 0; const once = () => { if (!q) q = requestAnimationFrame(() => { q = 0; for (const s of sheets) { s.d.resize(); s.d.grow = 1; } for (let i = 0; i < 40; i++) draw(.05); }); }; for (const n of ['scroll', 'click', 'input', 'resize']) addEventListener(n, once, { passive: true }); once(); }
else { let was = performance.now(), gaps = []; requestAnimationFrame(function tick(at) { requestAnimationFrame(tick); const gap = at - was; was = at; if (gap > 400) return; draw(clamp(gap / 1000, 0, .05)); gaps.push(gap); if (gaps.length === 60) { if (gaps.sort((a, b) => a - b)[30] > 24) for (const s of sheets) s.d.lighter(); gaps = []; } }); } // slow machines draw with fewer pixels
root.classList.add('ready');
