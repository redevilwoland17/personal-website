// news.js: talks and press, written once for the build and for the page, so that the right item comes first on any day.
export const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const brief = t => t.split(/:\s/)[0]; // a title without its subtitle
const day = (d, full) => new Date(d + 'T12:00Z').toLocaleDateString('en-GB', { ...(full && { day: 'numeric' }), month: 'long', year: 'numeric', timeZone: 'UTC' });
// the next one, or else the newest, comes first with a preview of its page; the rest follow by date
export function news(all, root = '', today = new Date().toISOString().slice(0, 10)) {
  const t = all.filter(x => /^https?:\/\//.test(x.url) && /^\d{4}-\d\d-\d\d$/.test(x.date)).sort((a, b) => a.date < b.date ? 1 : -1), first = t.filter(x => x.date >= today).pop() || t[0]; if (!first) return '';
  return `<a class="next" href="${esc(first.url)}" rel="noopener">${first.picture ? `<img src="${root}${esc(first.picture)}" alt="" width="800" height="450" loading="lazy">` : ''}<span><b>${esc(first.what)}</b>${esc([first.kind, first.where].filter(Boolean).join(', '))}<time datetime="${first.date}">${day(first.date, true)}</time></span></a>
<ul class="talks">${t.filter(x => x !== first).map(x => `<li><a href="${esc(x.url)}" rel="noopener" title="${esc(x.what)}">${esc(x.where || x.what)}</a><small>${x.kind ? esc(x.kind) + ', ' : ''}<time datetime="${x.date}">${day(x.date)}</time></small></li>`).join('')}</ul>`;
}
