// me.js: Marcel's private page. #k= his key (from the email), #t= somebody asks for his contact, nothing = the QR code.
import { encode } from './qr.js';
const $ = s => document.querySelector(s), D = JSON.parse($('#data').textContent), h = new URLSearchParams(location.hash.slice(1)), main = $('main');
const keep = { get(k) { try { return localStorage.getItem('me.' + k) || ''; } catch { return ''; } }, set(k, v) { try { localStorage.setItem('me.' + k, v); } catch { /* private mode */ } } };
const post = b => fetch(D.api, { method: 'POST', body: JSON.stringify(b) }).then(r => r.json());
const el = (tag, props = {}, ...inner) => { const e = Object.assign(document.createElement(tag), props); e.append(...inner); return e; }, page = (title, ...inner) => main.replaceChildren(el('h1', { textContent: title }), ...inner.filter(Boolean)), big = (...inner) => el('p', { className: 'big' }, ...inner);
const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0] || '';
/** One row with a tick for each number and address, and one for the copy by email. */
const ticks = (r, on) => [...r.lines, { id: 'mail', say: `Email the card too, from ${r.from}` }].map(l => el('label', { className: 'tick' }, el('input', { type: 'checkbox', name: l.id, checked: on(l.id) }), l.say)), ticked = f => [...f.querySelectorAll('.tick input:checked')].map(i => i.name);

if (h.get('t')) { // from the link in his inbox
  const t = h.get('t'), decide = (more = {}) => post({ a: 'decide', t, ...more }).then(done).catch(() => page('No signal', big('Open the link again when you are online.'))); page('One moment'); history.replaceState(null, '', location.pathname); decide();
  function done(r) {
    if (!r.ok) return page('Nothing to do', big(r.say)); if (r.state === 'choose') return choose(r); if (r.state === 'declined') return page(r.again ? 'Already declined' : 'Declined', big(`${r.who} is not told.`)); if (r.again) return page('Already approved', big(`${r.who} has your card.`));
    const first = r.who.split(' ')[0], mail = `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent('Marcel Mordarski: my contact card')}&body=${encodeURIComponent(`Hi ${first},\n\nHere is my contact card: ${r.pick}\n\nMarcel\n${D.site}`)}`;
    page('Approved', big(`${r.who} gets ${r.gave.length ? list(r.gave) : 'your LinkedIn and this website, no number and no address'}.`), r.note ? big(r.note) : big(`Saved in your Google Contacts${r.met ? ` under ${r.met}` : ''}.`), !r.mailed && big('No email went out. The card waits on the page where the request was made. ', el('a', { href: mail, textContent: `Write to ${first} yourself` })));
  }
  function choose(r) {
    const say = el('p', { className: 'fine' }), f = el('form', { className: 'give' }, ...ticks(r, id => id === r.lines[0]?.id || id === 'mail'), el('div', { className: 'two' }, el('button', { className: 'go', textContent: 'Send the card' }), el('button', { type: 'button', className: 'act', textContent: 'Decline', onclick: () => go({ no: true }) })), say); say.setAttribute('role', 'status');
    const go = more => { for (const b of f.querySelectorAll('button')) b.disabled = true; say.textContent = 'One moment.'; decide(more); }; f.onsubmit = e => { e.preventDefault(); go({ give: ticked(f) }); }; page(r.who, big(...r.rows.flatMap((s, i) => [i ? el('br') : '', /^https:\/\/\S+$/.test(s) ? el('a', { href: s, textContent: s.replace(/^https:\/\/(www\.)?/, ''), rel: 'noopener', target: '_blank' }) : s])), f);
  }
} else {
  if (h.get('k')) { keep.set('k', h.get('k')); history.replaceState(null, '', location.pathname); } const k = keep.get('k'), met = $('#met'), hint = t => { $('#hint').textContent = t; }; met.value = keep.get('met');
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  // the code: a five-minute window, what it gives, and a signature over both; made on the phone, so it needs no signal
  async function paint() { const seed = keep.get('seed'); if (!seed) return; const w = Math.floor(Date.now() / 3e5) + '.' + keep.get('give'), key = await crypto.subtle.importKey('raw', new TextEncoder().encode(seed), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), mac = b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(w))).slice(0, 16), tag = met.value.trim();
    const url = `${D.site}card/${tag ? '?met=' + encodeURIComponent(tag) : ''}#v=${w}.${mac}`, q = encode(url, { ecc: 'M', border: 0 }); $('#qr').dataset.url = url; $('#qr').innerHTML = `<svg viewBox="0 0 ${q.size} ${q.size}" shape-rendering="crispEdges"><path fill="#111214" d="${q.data.flatMap((r, y) => r.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : '')).join('')}"/></svg>`; }
  met.addEventListener('input', () => { keep.set('met', met.value); paint(); }); setInterval(paint, 2e4); document.addEventListener('visibilitychange', paint); paint();
  if (!k) { hint('This page needs your private link, once on each device.'); const b = el('button', { className: 'go', textContent: 'Send me the link', onclick: () => { b.disabled = true; post({ a: 'lost' }).then(r => hint(r.say)).catch(() => { b.disabled = false; hint('No signal. Try again.'); }); } }); $('#qr').hidden = true; met.parentNode.hidden = true; main.append(b); }
  else { hint('Scan to swap contacts. The code changes every five minutes and works without signal.'); post({ a: 'me', k }).then(r => { if (!r.ok) return hint(r.say); keep.set('seed', r.seed); settings(r); }).catch(() => {}); }
  const fold = (title, inner) => { const d = document.createElement('details'); d.className = 'see'; d.innerHTML = `<summary>${title}</summary><form>${inner}<p class="fine" role="status"></p></form>`; main.append(d); return [d, d.querySelector('form'), t => { d.querySelector('.fine').textContent = t; }]; };
  function settings(r) {
    main.querySelectorAll('.see, .on').forEach(e => e.remove());
    const [c, g] = fold('', ''), ids = [...r.lines.map(l => l.id), 'mail']; let on = keep.get('every') === 'no' ? keep.get('give').match(/.{4}/g) || [] : ids; // everything, new numbers included, until he takes something out
    const count = () => { on = ticked(g); keep.set('give', on.join('') || 'none'); keep.set('every', on.length === ids.length ? 'yes' : 'no'); const n = r.lines.filter(l => on.includes(l.id)).length; c.querySelector('summary').textContent = `This code gives ${n === r.lines.length ? 'all your numbers and addresses' : n ? list(r.lines.filter(l => on.includes(l.id)).map(l => l.name)) : 'LinkedIn and this website only'}`; paint(); }; g.prepend(...ticks(r, i => on.includes(i))); g.classList.add('give'); g.addEventListener('change', count); count();
    main.append(el('a', { className: 'act on', href: '/me/add/', textContent: 'Add a talk or a link' }));
    const [d, f, say] = fold('My details', `<label>Phone numbers, one to a line<textarea name="phones" rows="3" autocomplete="off" placeholder="WhatsApp: +44 ..."></textarea></label><label>Email addresses, the main one first<textarea name="emails" rows="3" autocomplete="off" autocapitalize="none" spellcheck="false"></textarea></label><label>Other social media<input name="social" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="instagram.com/you, x.com/you"></label><label>Telegram bot token, optional<input name="bot" autocomplete="off"></label><button class="go">Save</button> <button type="button" class="act">Make a new private link</button>`);
    f.phones.value = r.phones || ''; f.emails.value = r.emails || ''; f.social.value = r.social || ''; if (r.telegram) f.bot.placeholder = 'Connected'; if (!r.phones) d.open = true; if (r.say) { d.open = true; say(r.say); }
    f.onsubmit = e => { e.preventDefault(); say('Saving.'); post({ a: 'set', k, phones: f.phones.value, emails: f.emails.value, social: f.social.value, bot: f.bot.value }).then(x => x.ok ? settings(x) : say(x.say)).catch(() => say('No signal. Try again.')); };
    d.querySelector('.act').onclick = () => post({ a: 'renew', k }).then(x => say(x.say)).catch(() => say('No signal. Try again.'));
  }
}
addEventListener('hashchange', () => location.reload()); // a link from his inbox while this page is open
if ('serviceWorker' in navigator && !D.preview) navigator.serviceWorker.register('/sw.js').catch(() => {});
