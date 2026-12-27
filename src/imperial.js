// imperial.js: his page on the Department's own server, one file with everything in it (build.mjs puts it together). It takes its words from
// mordar.ski on every visit, so a change there shows here and nobody has to sign in at Imperial; without a connection the words it came with stay.
import { drawing } from './strokes.js';
import { COLS, ROWS } from './portrait.js';
import { papers } from './news.js';
const D = JSON.parse(document.querySelector('#data').textContent), canvas = document.querySelector('canvas'), words = () => document.querySelector('#words'), wide = matchMedia('(min-width: 901px)'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
(async () => {
  try { const now = new DOMParser().parseFromString(await (await fetch(D.site + 'imperial/words.html')).text(), 'text/html').querySelector('#words'); if (now && now.innerHTML !== words().innerHTML) words().replaceWith(now); } catch { /* stays as it came */ }
  try { const f = await (await fetch(D.api + '?a=feed')).json(); papers(document.querySelector('#papers'), f.papers, f.names); } catch { /* likewise */ }
})();
let pen = null; try { pen = drawing(canvas, { still: true }); } catch (e) { console.error(e); }
if (!pen) { const i = new Image(); i.src = D.site + D.photo; i.alt = canvas.getAttribute('aria-label'); canvas.replaceWith(i); } else {
  const G = { x: 0, y: 0, s: 1 }, q = { x: 0, y: 0, on: false }; let P = null, last = null, before = performance.now(), slow = 0;
  const stand = () => { const w = canvas.clientWidth, h = canvas.clientHeight, p = wide.matches ? Math.min((h - 60) / (ROWS - 3), innerWidth * .52 / COLS) : Math.min((h - 16) / (ROWS - 3), w * .97 / COLS); P = { p, x: wide.matches ? w - Math.min(64, Math.max(20, innerWidth * .042)) - 114.5 * p : w / 2 - 57 * p, y: h - p * (ROWS - 3) }; };
  const still = () => { pen.resize(); stand(); if (calm) { pen.grow = 1; for (let i = 0; i < 3; i++) pen.frame(.05, { P, G, q }); } }; new ResizeObserver(still).observe(canvas); still();
  const touch = (x, y) => { const r = canvas.getBoundingClientRect(), a = [(x - r.left - P.x) / P.p - .5, (y - r.top - P.y) / P.p - .5]; pen.face.listen(...(last || a), ...a, (wide.matches ? 30 : 24) / P.p); last = a; };
  if (!calm) {
    addEventListener('pointermove', e => touch(e.clientX, e.clientY), { passive: true }); addEventListener('touchmove', e => touch(e.touches[0].clientX, e.touches[0].clientY), { passive: true }); addEventListener('touchend', () => { last = null; }, { passive: true }); document.addEventListener('pointerleave', () => { last = null; });
    requestAnimationFrame(function tick(at) { requestAnimationFrame(tick); const gap = at - before; before = at; if (gap > 400 || canvas.getBoundingClientRect().bottom < 0) return; pen.frame(Math.min(.05, Math.max(0, gap / 1000)), { P, G, q }); slow = gap > 24 ? slow + 1 : 0; if (slow === 40) { slow = 0; pen.lighter(); } });
  }
}
