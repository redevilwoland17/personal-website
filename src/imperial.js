// imperial.js: his page on the Department's own server. The copy there holds his words and his photograph; this script stays at mordar.ski and is
// read afresh on every visit. If the page has changed since the copy was made, it puts the new one in its place, icon included, so nobody has to sign
// in at Imperial. The copy keeps itself hidden until this script has looked at it (build.mjs), so an older version never shows, not even for a moment.
import { drawing } from './strokes.js';
import { papers } from './news.js';
const $ = s => document.querySelector(s), from = new URL('./', import.meta.url), wide = matchMedia('(min-width: 901px)'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement, icons = d => d.querySelectorAll('link[rel=icon]');
if (root.dataset.v !== '__V__') try {
  const now = new DOMParser().parseFromString(await (await fetch(from)).text(), 'text/html'); for (const s of ['style', 'main', '#data']) $(s).replaceWith(now.querySelector(s));
  const fresh = [...icons(now)]; if (fresh.length) { icons(document).forEach(i => i.remove()); document.head.append(...fresh); } document.title = now.title;
} catch { /* stays as it came */ }
(async () => { try { const f = await (await fetch(JSON.parse($('#data').textContent).api + '?a=feed')).json(); papers($('#papers'), f.papers, f.names); } catch { /* the list stays */ } })();
const canvas = $('canvas'), photo = $('.sheet img'); Promise.race([photo.decode().catch(() => {}), new Promise(r => setTimeout(r, 600))]).then(() => root.classList.add('on')); // words and photograph appear together
let pen = null; try { pen = calm ? null : drawing(canvas, { still: true, photo }); } catch (e) { console.error(e); }
if (pen) {
  const G = { x: 0, y: 0, s: 1 }, q = { x: 0, y: 0, on: false }; let last = null, before = performance.now(), slow = 0; new ResizeObserver(() => pen.resize()).observe(canvas);
  const stand = () => { const c = canvas.getBoundingClientRect(), i = photo.getBoundingClientRect(), p = i.width / pen.face.cols; return { p, x: i.left - c.left, y: i.bottom - c.top - pen.face.rows * p }; };
  const touch = (x, y) => { const r = canvas.getBoundingClientRect(), P = stand(), a = [(x - r.left - P.x) / P.p - .5, (y - r.top - P.y) / P.p - .5]; pen.face.listen(...(last || a), ...a, (wide.matches ? 30 : 24) / P.p, pen.face.cols * .13); last = a; };
  addEventListener('pointermove', e => touch(e.clientX, e.clientY), { passive: true }); addEventListener('touchmove', e => touch(e.touches[0].clientX, e.touches[0].clientY), { passive: true }); addEventListener('touchend', () => { last = null; }, { passive: true }); document.addEventListener('pointerleave', () => { last = null; });
  requestAnimationFrame(function tick(at) { requestAnimationFrame(tick); const gap = at - before; before = at; if (gap > 400 || canvas.getBoundingClientRect().bottom < 0) return; pen.frame(Math.min(.05, Math.max(0, gap / 1000)), { P: stand(), G, q }); slow = gap > 24 ? slow + 1 : 0; if (slow === 40) { slow = 0; pen.lighter(); } });
}
