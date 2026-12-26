// me.js: Marcel's private page. #k= his key (from the email), #t= a decision, nothing = the QR code.
import { encode } from './qr.js';
const $ = s => document.querySelector(s), D = JSON.parse($('#data').textContent), h = new URLSearchParams(location.hash.slice(1)), main = $('main');
const keep = { get(k) { try { return localStorage.getItem('me.' + k) || ''; } catch { return ''; } }, set(k, v) { try { localStorage.setItem('me.' + k, v); } catch { /* private mode */ } } };
const post = b => fetch(D.api, { method: 'POST', body: JSON.stringify(b) }).then(r => r.json());
const show = (title, text) => { main.innerHTML = '<h1></h1><p class="big"></p>'; $('h1').textContent = title; $('.big').textContent = text; };
if (h.get('t')) {
  show('One moment', ''); history.replaceState(null, '', location.pathname);
  post({ a: 'decide', t: h.get('t') }).then(r => { if (!r.ok) return show('Nothing to do', r.say); r.state === 'approved' ? show(r.again ? 'Already approved' : 'Approved', `${r.who} has your card${r.note ? '. ' + r.note : ` and is in your Google Contacts${r.met ? ` under ${r.met}` : ''}.`}`) : show(r.again ? 'Already declined' : 'Declined', `${r.who} is not told.`); }).catch(() => show('No signal', 'Open the link again when you are online.'));
} else {
  if (h.get('k')) keep.set('k', h.get('k')); const k = keep.get('k'), met = $('#met'), hint = t => { $('#hint').textContent = t; }; met.value = keep.get('met');
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function paint() { const seed = keep.get('seed'); if (!seed) return; const w = String(Math.floor(Date.now() / 3e5)), key = await crypto.subtle.importKey('raw', new TextEncoder().encode(seed), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), mac = b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(w))).slice(0, 16), tag = met.value.trim();
    const url = `${D.site}card/${tag ? '?met=' + encodeURIComponent(tag) : ''}#v=${w}.${mac}`, q = encode(url, { ecc: 'M', border: 0 }); $('#qr').dataset.url = url; $('#qr').innerHTML = `<svg viewBox="0 0 ${q.size} ${q.size}" shape-rendering="crispEdges"><path fill="#111214" d="${q.data.flatMap((r, y) => r.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : '')).join('')}"/></svg>`; }
  met.addEventListener('input', () => { keep.set('met', met.value); paint(); }); setInterval(paint, 2e4); document.addEventListener('visibilitychange', paint); paint();
  if (!k) hint('This page needs your private link, the one in your inbox.');
  else { hint('Scan to swap contacts. The code changes every five minutes and works without signal.'); post({ a: 'me', k }).then(r => { if (!r.ok) return hint(r.say); keep.set('seed', r.seed); paint(); settings(r); }).catch(() => {}); }
  function settings(r) { const d = document.createElement('details'); d.className = 'see'; d.innerHTML = `<summary>My details</summary><form><label>Phone on the card<input name="phone" type="tel" autocomplete="tel"></label><label>Email on the card<input name="email" type="email" autocomplete="email"></label><label>Other social media on the card<input name="social" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="instagram.com/you, x.com/you"></label><label>Telegram bot token, optional<input name="bot" autocomplete="off"></label><button class="go">Save</button> <button type="button" class="act">Make a new private link</button><p class="fine" role="status"></p></form>`;
    const f = d.querySelector('form'), say = t => { d.querySelector('.fine').textContent = t; }; f.phone.value = r.phone; f.email.value = r.email; f.social.value = r.social || ''; if (r.telegram) f.bot.placeholder = 'Connected'; if (!r.phone) d.open = true;
    f.onsubmit = e => { e.preventDefault(); say('Saving.'); post({ a: 'set', k, phone: f.phone.value, email: f.email.value, social: f.social.value, bot: f.bot.value }).then(x => { say(x.say); if (x.ok) f.bot.value = ''; }).catch(() => say('No signal. Try again.')); };
    d.querySelector('.act').onclick = () => post({ a: 'renew', k }).then(x => say(x.say)).catch(() => say('No signal. Try again.')); main.append(d); }
}
if ('serviceWorker' in navigator && !D.preview) navigator.serviceWorker.register('/sw.js').catch(() => {});
