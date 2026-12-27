// news.js: talks and papers, written once for the build, for the page and for his page at Imperial, so that the right item comes first on any day.
export const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const brief = t => t.split(/:\s/)[0]; // a title without its subtitle
export const day = (d, full, month = 'long') => new Date((d + '-01').slice(0, 10) + 'T12:00Z').toLocaleDateString('en-GB', { ...(full && d.length > 7 && { day: 'numeric' }), month, year: 'numeric', timeZone: 'UTC' }); // a date may be a month alone
// the next one, or else the newest, comes first with a preview of its page; the rest follow by date
export function news(all, root = '', today = new Date().toISOString().slice(0, 10)) {
  const t = all.filter(x => /^https?:\/\//.test(x.url) && /^\d{4}-\d\d(-\d\d)?$/.test(x.date)).sort((a, b) => a.date < b.date ? 1 : -1), first = t.filter(x => x.date >= today).pop() || t[0]; if (!first) return '';
  return `<a class="next" href="${esc(first.url)}" rel="noopener">${first.picture ? `<img src="${/^data:image\/webp;base64,/.test(first.picture) ? '' : root}${esc(first.picture)}" alt="" width="800" height="450" loading="lazy">` : ''}<span><b>${esc(first.what)}</b>${esc([first.kind, first.where].filter(Boolean).join(', '))}<time datetime="${first.date}">${day(first.date, true)}</time></span></a>
<ul class="talks">${t.filter(x => x !== first).map(x => `<li><a href="${esc(x.url)}" rel="noopener" title="${esc(x.what)}">${esc(x.where || x.what)}</a><small>${x.kind ? esc(x.kind) + ', ' : ''}<time datetime="${x.date}">${day(x.date)}</time></small></li>`).join('')}</ul>`;
}
/** Papers that came out after the built-in list go to its top; a preprint takes the name of the journal that prints it, and a paper that is renamed on arXiv takes its new title. */
export function papers(list, more, names) {
  const plain = t => brief(t).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), key = t => plain(t).slice(0, 30);
  for (const a of list.querySelectorAll('a')) { const n = (names || []).find(n => n.url === a.href); if (n && plain(n.title) !== plain(a.textContent)) a.textContent = brief(n.title); }
  const had = new Map([...list.children].map(li => [key(li.querySelector('a').textContent), li]));
  for (const p of (more || []).filter(p => /^https:/.test(p.url)).sort((a, b) => a.date < b.date ? -1 : 1)) {
    let li = had.get(key(p.title)); const fresh = !li; if (fresh) { li = document.createElement('li'); li.dataset.figure = 'pulses'; li.innerHTML = '<a rel="noopener"></a><small></small>'; li.querySelector('a').textContent = brief(p.title); had.set(key(p.title), li); list.prepend(li); }
    const a = li.querySelector('a'), at = li.querySelector('small'); if (fresh || /^arXiv/.test(at.textContent) && !/^arXiv/.test(p.venue)) { a.href = p.url; at.textContent = p.venue; }
  }
}
