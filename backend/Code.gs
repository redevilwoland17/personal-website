/**
 * mordar.ski: everything that moves behind the site, in one script under Marcel's own Google account.
 *
 * It uses only what a free Google account already has: Contacts for the people he says yes to, and mail for the
 * rest. No server, no database, no key that expires.
 *
 * The phone number, the private address and the bot token live in Script Properties, never in this file,
 * never in the repository and never in the page.
 *
 *   start()    run once by hand: emails Marcel his private link
 *   check()    run by hand when something seems wrong: tries every service, changes nothing, writes to the log
 *   doGet      ?a=feed: latest papers, for the site
 *   doPost     ask, state (visitors); decide, me, set, renew (Marcel only, signed or keyed)
 */

const SITE = 'https://mordar.ski/';
const NAME = 'Marcel Mordarski';
const REPLY_TO = 'marcel@mordar.ski';
const LINKS = [['LinkedIn', 'https://www.linkedin.com/in/marcel-mordarski/'], ['Google Scholar', 'https://scholar.google.com/citations?user=wEsiffcAAAAJ'], ['ORCID', 'https://orcid.org/0009-0003-1762-2260'], ['GitHub', 'https://github.com/redevilwoland17']]; // written on his card
const HOUR = 36e5, DAY = 24 * HOUR, WINDOW = 3e5; // the QR code changes every five minutes

const props_ = () => PropertiesService.getScriptProperties();
const get_ = k => props_().getProperty(k);
const put_ = (k, v) => props_().setProperty(k, v);
const json_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

// ---- run once ------------------------------------------------------------------------------------------------
function start() {
  if (!get_('SECRET')) put_('SECRET', random_());
  if (!get_('OWNER')) return renew_();
  letter_();
}

function letter_() {
  const link = SITE + 'me/#k=' + get_('OWNER');
  MailApp.sendEmail({ to: me_(), name: 'mordar.ski', subject: 'Your private mordar.ski page',
    body: `Open this on your phone and add it to the Home Screen:\n${link}\n\nIt shows the QR code for swapping contacts face to face, and it is where your phone number goes. Anyone with this link can act as you on the site, so keep it to yourself. The page has a button that makes a new one.` });
}

const me_ = () => Session.getEffectiveUser().getEmail();

function check() {
  const tries = { contacts: () => { People.ContactGroups.list({ pageSize: 1 }); People.People.searchContacts({ query: '', readMask: 'emailAddresses', pageSize: 1 }); return 'reachable'; }, mail: () => MailApp.getRemainingDailyQuota() + ' messages left today', portrait: () => photo_() ? 'found' : 'missing', papers: () => papers_().length + ' found', 'his page': () => get_('OWNER') && get_('VIP') && get_('SECRET') ? 'ready' : 'run start() first', 'phone number': () => get_('PHONE') ? 'set' : 'not set yet', telegram: () => get_('TG_CHAT') ? 'connected' : 'not connected' };
  for (const k in tries) { let out; try { out = tries[k](); } catch (x) { out = 'FAILED: ' + x.message; } console.log(k + ': ' + out); }
}

// ---- web -------------------------------------------------------------------------------------------------------
function doGet(e) {
  if (e && e.parameter && e.parameter.a === 'feed') return json_(feed_());
  return json_({ ok: true, site: SITE });
}

function doPost(e) {
  let b; try { b = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, say: 'That did not arrive in one piece. Try again.' }); }
  const run = { ask: ask_, state: state_, decide: decide_, me: owner_(mine_), set: owner_(set_), renew: owner_(renew_) }[b.a];
  if (!run) return json_({ ok: false });
  try { return json_(run(b)); } catch (x) { console.error(x && x.stack || x); return json_({ ok: false, say: 'Something went wrong on this side. Try again in a minute.' }); }
}

const owner_ = f => b => same_(b.k, get_('OWNER')) ? f(b) : { ok: false, say: 'This link no longer works.' };

// ---- a visitor asks ------------------------------------------------------------------------------------------------
function ask_(b) {
  if (b.trap || !(b.t > 1200)) return { ok: true, id: 'none', key: 'none', state: 'pending' }; // robots get a polite nothing
  const line = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]+/g, ' ').trim().slice(0, n);
  const r = { id: random_().slice(0, 22), key: /^[\w-]{22,40}$/.test(b.key || '') ? b.key : random_().slice(0, 22), at: Date.now(), state: 'pending', name: line(b.name, 80), email: line(b.email, 120).toLowerCase(), phone: line(b.phone, 40), org: line(b.org, 100), linkedin: linkedin_(line(b.linkedin, 160)), social: line(b.social, 200), note: line(b.note, 400), met: line(b.met, 80) };
  if (!r.name) return { ok: false, say: 'Add your name so he knows who is asking.' };
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(r.email)) return { ok: false, say: 'Check the email address; the card goes there.' };

  const cache = CacheService.getScriptCache(), hour = 'n' + Math.floor(Date.now() / HOUR), count = +(cache.get(hour) || 0) + 1;
  if (count > 40) return { ok: false, say: 'Too many requests just now. Try again in an hour.' };
  cache.put(hour, String(count), 3700);
  tidy_();

  if (vip_(b.vip)) { const done = approve_(r); save_(bare_(r)); return { ok: true, id: r.id, key: r.key, state: 'approved', vcf: vcf_(r), note: done }; }
  const old = load_(cache.get('m' + r.email)); if (old && same_(b.key, old.key)) return { ok: true, id: old.id, key: old.key, state: old.state === 'approved' ? 'approved' : 'pending', ...(old.state === 'approved' && { vcf: vcf_(old) }) }; // the same page sending twice, never somebody else with the same address
  save_(r); cache.put('m' + r.email, r.id, 900); notify_(r); warm_();
  return { ok: true, id: r.id, key: r.key, state: 'pending' };
}

function state_(b) {
  const r = load_(b.id); if (!r || !same_(b.key, r.key)) return { state: 'gone' };
  return r.state === 'approved' ? { state: 'approved', vcf: vcf_(r) } : { state: 'pending' }; // a decline is never announced
}

// ---- Marcel is told, and decides ----------------------------------------------------------------------------------------
function notify_(r) {
  const link = d => SITE + 'me/#t=' + sign_({ id: r.id, d: d, x: Date.now() + 14 * DAY }), rows = [r.email, r.phone, r.org, r.linkedin, r.social, r.met && 'Context: ' + r.met, r.note].filter(Boolean), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const yes = link('yes'), no = link('no'), title = `${r.name} would like your contact`;
  const button = (u, t, solid) => `<a href="${u}" style="display:inline-block;padding:14px 22px;margin:0 8px 8px 0;border-radius:99px;border:1px solid #221a12;text-decoration:none;${solid ? 'background:#221a12;color:#f7f2e8' : 'color:#221a12'}">${t}</a>`;
  MailApp.sendEmail({ to: me_(), name: 'mordar.ski', replyTo: r.email, subject: title + (r.met ? ` (${r.met})` : ''), body: [title, '', ...rows, '', 'Approve and sync: ' + yes, 'Decline: ' + no].join('\n'),
    htmlBody: `<div style="font:17px/1.5 Georgia,serif;color:#221a12"><p style="font-size:21px;margin:0 0 10px">${esc(title)}</p><p style="margin:0 0 20px">${rows.map(s => /^https:\/\/\S+$/.test(s) ? `<a href="${esc(s)}" style="color:#221a12">${esc(s)}</a>` : esc(s)).join('<br>')}</p>${button(yes, 'Approve and sync', true)}${button(no, 'Decline')}</div>` });
  if (get_('TG_TOKEN') && get_('TG_CHAT')) try { telegram_('sendMessage', { chat_id: get_('TG_CHAT'), text: [title, ...rows].join('\n'), reply_markup: { inline_keyboard: [[{ text: 'Approve and sync', url: yes }, { text: 'Decline', url: no }]] } }); } catch (x) { console.warn('Telegram: ' + x); }
}

function decide_(b) {
  const t = open_(b.t); if (!t) return { ok: false, say: 'This link has expired.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const r = load_(t.id); if (!r) return { ok: false, say: 'This request is no longer here.' };
    if (r.state !== 'pending') return { ok: true, state: r.state, who: r.who || '', again: true };
    const who = r.name; let note = '';
    if (t.d === 'yes') note = approve_(r); else r.state = 'declined';
    save_(bare_(r)); // their details leave the script once decided
    return { ok: true, state: r.state, who: who, met: r.met, note: note };
  } finally { lock.releaseLock(); }
}

/** Saves the person in Google Contacts and sends them the card. Each half is tried even if the other fails. */
function approve_(r) {
  const trouble = [];
  try { contact_(r); } catch (x) { trouble.push('Google Contacts did not accept it: ' + x.message); }
  try { card_(r); } catch (x) { trouble.push('The email did not leave: ' + x.message); }
  r.state = 'approved'; return trouble.join(' ');
}

function contact_(r) {
  const web = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i, urls = [r.linkedin && { value: r.linkedin, type: 'LinkedIn' }, r.social && web.test(r.social) && { value: r.social.replace(/^(?!https?:)/i, 'https://'), type: 'Social media' }].filter(Boolean);
  const when = Utilities.formatDate(new Date(), 'Europe/London', 'd MMMM yyyy'), label = r.met ? r.met : 'mordar.ski', notes = [(r.met ? 'Met: ' + r.met + ', ' : 'Through mordar.ski, ') + when, r.social && !web.test(r.social) && 'Social media: ' + r.social, r.note].filter(Boolean).join('\n');
  let person = null, note = '';
  try { const hit = (People.People.searchContacts({ query: r.email, readMask: 'emailAddresses', pageSize: 5 }).results || []).find(x => (x.person.emailAddresses || []).some(m => (m.value || '').toLowerCase() === r.email)); person = hit && hit.person; } catch (x) { /* a new contact is the safe answer */ }
  if (person) try { fill_(person.resourceName, r, urls, notes); } catch (x) { note = 'the new details could not be added to the contact you already have (' + x.message + ')'; }
  else person = People.People.createContact({ names: [{ unstructuredName: r.name }], emailAddresses: [{ value: r.email }], ...(r.phone && { phoneNumbers: [{ value: r.phone }] }), ...(r.org && { organizations: [{ name: r.org }] }), ...(urls.length && { urls: urls }), biographies: [{ value: notes, contentType: 'TEXT_PLAIN' }] });
  const groups = People.ContactGroups.list({ pageSize: 200 }).contactGroups || [], group = groups.find(g => g.name === label && g.groupType === 'USER_CONTACT_GROUP') || People.ContactGroups.create({ contactGroup: { name: label } });
  People.ContactGroups.Members.modify({ resourceNamesToAdd: [person.resourceName] }, group.resourceName);
  if (note) throw Error(note);
}

/** Somebody he already has: adds what is missing. Nothing already there is changed or removed. */
function fill_(name, r, urls, notes) {
  const had = People.People.get(name, { personFields: 'metadata,phoneNumbers,urls,organizations,biographies', sources: ['READ_SOURCE_TYPE_CONTACT'] }), digits = s => String(s || '').replace(/\D/g, '').slice(-9), plain = u => String(u || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, ''), old = (had.biographies || [])[0];
  const put = { biographies: [{ value: (old && old.value ? old.value + '\n\n' : '') + notes, contentType: old && old.contentType || 'TEXT_PLAIN' }] }, fresh = urls.filter(u => !(had.urls || []).some(o => plain(o.value) === plain(u.value)));
  if (fresh.length) put.urls = (had.urls || []).concat(fresh);
  if (r.phone && !(had.phoneNumbers || []).some(p => digits(p.value) === digits(r.phone))) put.phoneNumbers = (had.phoneNumbers || []).concat({ value: r.phone });
  if (r.org && !(had.organizations || []).length) put.organizations = [{ name: r.org }];
  People.People.updateContact({ resourceName: name, etag: had.etag, metadata: had.metadata, ...put }, name, { updatePersonFields: Object.keys(put).join(',') });
}

/** Google asks for an empty search first, so that the real one knows the latest contacts. */
function warm_() { try { People.People.searchContacts({ query: '', readMask: 'emailAddresses', pageSize: 1 }); } catch (x) { console.warn('Contacts: ' + x); } }

function card_(r) {
  const first = r.name.split(' ')[0], file = Utilities.newBlob(vcf_(r), 'text/vcard', NAME + '.vcf');
  MailApp.sendEmail({ to: r.email, name: NAME, replyTo: REPLY_TO, subject: `${NAME}: my contact card`, attachments: [file],
    body: `Hi ${first},\n\nGood to meet you${r.met ? ' (' + r.met + ')' : ''}. My card is attached; it opens straight into your address book. We can also connect on LinkedIn: ${LINKS[0][1]}\n\nIf something comes to mind, just reply here.\n\nMarcel\n${SITE}` });
}

function vcf_(r) {
  const x = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), phone = get_('PHONE'), mail = get_('EMAIL') || REPLY_TO;
  return ['BEGIN:VCARD', 'VERSION:3.0', 'N:Mordarski;Marcel;;;', 'FN:' + NAME, 'ORG:Imperial College London', 'TITLE:Quantum physicist', phone && 'TEL;TYPE=CELL:' + x(phone), 'EMAIL;TYPE=INTERNET:' + x(mail), 'URL:' + SITE, 'X-SOCIALPROFILE;TYPE=linkedin:' + LINKS[0][1], ...LINKS.concat(places_(get_('SOCIAL'))).reduce((a, l, i) => a.concat(`item${i + 1}.URL:${l[1]}`, `item${i + 1}.X-ABLabel:${l[0]}`), []), r && r.met && 'NOTE:' + x('Met: ' + r.met), photo_(), 'END:VCARD'].filter(Boolean).join('\r\n') + '\r\n';
}

/** "instagram.com/me, x.com/me" becomes links that carry the name of each place. */
function places_(s) {
  const names = { 'x.com': 'X', 'twitter.com': 'X', 'wa.me': 'WhatsApp', 't.me': 'Telegram', 'bsky.app': 'Bluesky', 'youtube.com': 'YouTube', 'tiktok.com': 'TikTok' };
  return String(s || '').split(/[\s,;]+/).filter(u => /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}\/\S+$/i.test(u)).slice(0, 8).map(u => { const full = u.replace(/^(?!https?:)/i, 'https://'), host = full.split('/')[2].toLowerCase().replace(/^(www|m)\./, ''); return [names[host] || host.split('.')[0].replace(/^./, c => c.toUpperCase()), full]; });
}

/** The small portrait, so that his face shows when he calls. Folded as address books expect; left out if it cannot be read. */
function photo_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('photo'); if (hit) return hit;
  try { const p = UrlFetchApp.fetch(SITE + 'card-photo.jpg', { muteHttpExceptions: true }); if (p.getResponseCode() !== 200) return ''; const s = ('PHOTO;ENCODING=b;TYPE=JPEG:' + Utilities.base64Encode(p.getContent())).match(/.{1,74}/g).join('\r\n '); cache.put('photo', s, 21600); return s; } catch (x) { console.warn('Portrait: ' + x); return ''; }
}

// ---- Marcel's own page -----------------------------------------------------------------------------------------------------
function mine_() { warm_(); return { ok: true, seed: get_('VIP'), phone: get_('PHONE') || '', email: get_('EMAIL') || '', social: get_('SOCIAL') || '', telegram: !!(get_('TG_TOKEN') && get_('TG_CHAT')) }; }

function set_(b) {
  if (b.phone != null) put_('PHONE', String(b.phone).replace(/[^\d+ ()-]/g, '').slice(0, 30)); if (b.email != null) put_('EMAIL', String(b.email).trim().slice(0, 120)); if (b.social != null) put_('SOCIAL', String(b.social).trim().slice(0, 500)); let say = 'Saved.';
  if (b.bot) { put_('TG_TOKEN', String(b.bot).trim()); const u = telegram_('getUpdates', {}).result || [], m = u.map(q => q.message).filter(Boolean).pop(); if (m) { put_('TG_CHAT', String(m.chat.id)); say = 'Saved. Telegram will ping you too.'; } else say = 'Saved. Send your bot any message, then press Save again.'; }
  return Object.assign(mine_(), { say: say });
}

function renew_() { put_('OWNER', random_()); put_('VIP', random_()); letter_(); return { ok: true, say: 'A new link is in your inbox. The old one has stopped working.' }; }

/** The QR code on his phone carries the number of a five-minute window and its signature; it is good for half an hour. */
function vip_(v) {
  const p = String(v || '').split('.'), now = Math.floor(Date.now() / WINDOW), w = +p[0]; if (p.length !== 2 || !get_('VIP') || !(w <= now + 1 && w >= now - 6)) return false;
  return same_(p[1], web_(Utilities.computeHmacSha256Signature(p[0], get_('VIP'))).slice(0, 16));
}

// ---- what is new -----------------------------------------------------------------------------------------------------------------
function feed_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('feed'); if (hit) return JSON.parse(hit);
  const out = { papers: [] }; try { out.papers = papers_(); } catch (x) { console.warn('arXiv: ' + x); }
  cache.put('feed', JSON.stringify(out), out.papers.length ? 21600 : 900); return out;
}

function papers_() {
  const x = UrlFetchApp.fetch('https://export.arxiv.org/api/query?search_query=au:%22Marcel+Mordarski%22&sortBy=submittedDate&sortOrder=descending&max_results=5', { muteHttpExceptions: true }); if (x.getResponseCode() !== 200) return [];
  const ns = XmlService.getNamespace('http://www.w3.org/2005/Atom'); return XmlService.parse(x.getContentText()).getRootElement().getChildren('entry', ns).map(e => ({ title: e.getChildText('title', ns).replace(/\s+/g, ' ').trim(), url: e.getChildText('id', ns).replace(/^http:/, 'https:').replace(/v\d+$/, ''), venue: 'arXiv, ' + e.getChildText('published', ns).slice(0, 4) }));
}

// ---- small tools -----------------------------------------------------------------------------------------------------------------
const web_ = bytes => Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
const random_ = () => web_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid() + Date.now()));
const mac_ = s => web_(Utilities.computeHmacSha256Signature(s, get_('SECRET')));
const sign_ = o => { const s = web_(Utilities.newBlob(JSON.stringify(o)).getBytes()); return s + '.' + mac_(s); };
function open_(t) { const p = String(t || '').split('.'); if (p.length !== 2 || !same_(p[1], mac_(p[0]))) return null; const o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p[0])).getDataAsString()); return o.x > Date.now() ? o : null; }
function same_(a, b) { a = String(a || ''); b = String(b || ''); if (!b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
/** Whatever was typed, a full address or just a name, becomes a LinkedIn address. */
function linkedin_(s) { if (!s) return ''; const m = s.match(/linkedin\.com\/([^\s?#]+)/i), h = s.replace(/^@/, '').trim(); return m ? 'https://www.linkedin.com/' + m[1].replace(/\/+$/, '') : /^[\p{L}\p{N}_-]{3,100}$/u.test(h) ? 'https://www.linkedin.com/in/' + h : ''; }
const bare_ = r => ({ id: r.id, key: r.key, at: r.at, state: r.state, met: r.met, who: r.who || r.name });
const save_ = r => put_('r_' + r.id, JSON.stringify(r));
const load_ = id => { const s = /^[\w-]{10,40}$/.test(String(id)) && get_('r_' + id); return s ? JSON.parse(s) : null; };
function tidy_() { const all = props_().getProperties(), old = Date.now() - 15 * DAY; for (const k in all) if (k.indexOf('r_') === 0 && JSON.parse(all[k]).at < old) props_().deleteProperty(k); }
function telegram_(method, body) { return JSON.parse(UrlFetchApp.fetch(`https://api.telegram.org/bot${get_('TG_TOKEN')}/${method}`, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true }).getContentText()); }
