/**
 * mordar.ski: everything that moves behind the site, in one script under Marcel's own Google account.
 *
 * It uses only what a free Google account already has: Contacts for the people he says yes to, and mail for the
 * rest. No server, no database, no key that expires.
 *
 * His phone numbers, email addresses and the bot token live in Script Properties, never in this file,
 * never in the repository and never in the page.
 *
 *   start()    run once by hand: emails Marcel his private link
 *   check()    run by hand when something seems wrong: tries every service, changes nothing, writes to the log
 *   doGet      ?a=feed: his publications from Google Scholar, and talks added on his own page
 *   doPost     ask, state (visitors); decide, me, set, talk, renew (Marcel only, signed or keyed)
 */

const SITE = 'https://mordar.ski/';
const NAME = 'Marcel Mordarski';
const LINKS = [['LinkedIn', 'https://www.linkedin.com/in/marcel-mordarski/'], ['Google Scholar', 'https://scholar.google.com/citations?user=wEsiffcAAAAJ'], ['ORCID', 'https://orcid.org/0009-0003-1762-2260'], ['GitHub', 'https://github.com/redevilwoland17']]; // written on his card
const SCHOLAR = 'https://scholar.google.com/citations?user=wEsiffcAAAAJ&hl=en&sortby=pubdate&pagesize=100';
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
  const tries = { contacts: () => { People.ContactGroups.list({ pageSize: 1 }); People.People.searchContacts({ query: '', readMask: 'emailAddresses', pageSize: 1 }); return 'reachable'; }, mail: () => MailApp.getRemainingDailyQuota() + ' messages left today', portrait: () => photo_() ? 'found' : 'missing', 'Google Scholar': () => scholar_().length + ' publications', arXiv: () => papers_().length + ' papers', 'his page': () => get_('OWNER') && get_('VIP') && get_('SECRET') ? 'ready' : 'run start() first', 'contact file': () => lines_('PHONES', 'PHONE').length + ' phone numbers and ' + lines_('EMAILS', 'EMAIL').length + ' email addresses', telegram: () => get_('TG_CHAT') ? 'connected' : 'not connected' };
  for (const k in tries) { let out; try { out = tries[k](); } catch (x) { out = 'FAILED: ' + x.message; } console.log(k + ': ' + out); }
}

// ---- web -------------------------------------------------------------------------------------------------------
function doGet(e) {
  if (e && e.parameter && e.parameter.a === 'feed') return json_(feed_());
  return json_({ ok: true, site: SITE });
}

function doPost(e) {
  let b; try { b = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, say: 'That did not arrive in one piece. Try again.' }); }
  const run = { ask: ask_, state: state_, decide: decide_, me: owner_(mine_), set: owner_(set_), talk: owner_(talk_), renew: owner_(renew_) }[b.a];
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
  MailApp.sendEmail({ to: r.email, name: NAME, replyTo: mails_()[0][1], subject: `${NAME}: my contact card`, attachments: [file],
    body: `Hi ${first},\n\nGood to meet you${r.met ? ' (' + r.met + ')' : ''}. My card is attached; it opens straight into your address book. We can also connect on LinkedIn: ${LINKS[0][1]}\n\nIf something comes to mind, just reply here.\n\nMarcel\n${SITE}` });
}

function vcf_(r) {
  const x = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), rows = []; let n = 0;
  const item = (prop, value, label) => { n++; rows.push(`item${n}.${prop}:${value}`, `item${n}.X-ABLabel:${x(label)}`); }; // iPhones take the name from X-ABLabel, Android phones from TYPE=X-...
  for (const [label, v] of lines_('PHONES', 'PHONE')) { const tel = v.replace(/[^\d+]/g, ''); /^(mobile|phone)?$/i.test(label) ? rows.push('TEL;TYPE=CELL:' + tel) : item('TEL;TYPE=X-' + label.replace(/[^\w-]+/g, '-'), tel, label); }
  mails_().forEach(([label, v], i) => rows.push(`EMAIL;TYPE=INTERNET;TYPE=${/work|imperial|office/i.test(label) || /\.ac\.uk$/i.test(v) ? 'WORK' : 'HOME'}${i ? '' : ';TYPE=PREF'}:${x(v)}`));
  rows.push('URL:' + SITE, 'X-SOCIALPROFILE;TYPE=linkedin:' + LINKS[0][1]); for (const [label, url] of LINKS.concat(places_(get_('SOCIAL')))) item('URL', url, label);
  return ['BEGIN:VCARD', 'VERSION:3.0', 'N:Mordarski;Marcel;;;', 'FN:' + NAME, 'ORG:Imperial College London', 'TITLE:Quantum physicist', ...rows, r && r.met && 'NOTE:' + x('Met: ' + r.met), photo_(), 'END:VCARD'].filter(Boolean).join('\r\n') + '\r\n';
}

const mails_ = () => { const m = lines_('EMAILS', 'EMAIL'); return m.length ? m : [['', me_()]]; };
/** His numbers and addresses, one to a line, with an optional name in front: "WhatsApp: +00 000". The second key is where a single one used to be kept. */
function lines_(key, old) { return String(get_(key) || get_(old) || '').split(/\n+/).map(l => l.trim()).filter(Boolean).slice(0, 6).map(l => { const m = l.match(/^([^:@+\d][^:@]{0,24}):\s*(.+)$/); return m ? [m[1].trim(), m[2].trim()] : ['', l]; }); }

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
function mine_() { warm_(); return { ok: true, seed: get_('VIP'), phones: get_('PHONES') || get_('PHONE') || '', emails: get_('EMAILS') || get_('EMAIL') || '', social: get_('SOCIAL') || '', talks: talks_(), telegram: !!(get_('TG_TOKEN') && get_('TG_CHAT')) }; }

function set_(b) {
  if (b.phones != null) put_('PHONES', String(b.phones).trim().slice(0, 400)); if (b.emails != null) put_('EMAILS', String(b.emails).trim().slice(0, 600)); if (b.social != null) put_('SOCIAL', String(b.social).trim().slice(0, 500)); let say = 'Saved.';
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
/** The publications are his Google Scholar profile, read again twice a day when somebody visits. If Scholar does not answer, the last good copy stays. */
function feed_() {
  const cache = CacheService.getScriptCache(); if (!cache.get('fresh')) { cache.put('fresh', '1', 900); try { const s = scholar_(); if (s.length > 4) { put_('PAPERS', JSON.stringify(ahead_(homes_(s)).slice(0, 30))); cache.put('fresh', '1', 21600); } } catch (x) { console.warn('Google Scholar: ' + x); } }
  return { papers: JSON.parse(get_('PAPERS') || '[]'), talks: talks_() };
}

const plain_ = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&#(x?)([\da-f]+);/gi, (m, h, n) => String.fromCodePoint(parseInt(n, h ? 16 : 10))).replace(/&(quot|lt|gt|nbsp);/g, (m, k) => ({ quot: '"', lt: '<', gt: '>', nbsp: ' ' }[k])).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const same3_ = (a, b) => { const k = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 30); return k(a) === k(b); };
/** Scholar keeps a title as each journal wrote it; the site writes them all alike. */
const title_ = t => t.replace(/[^\s\u2013\u2014-]+/g, (w, at) => /[A-Z]/.test(w) || at && /^(a|an|and|as|at|but|by|for|from|in|nor|of|on|or|per|the|to|via|vs|with)$/.test(w) ? w : w.replace(/^([("\u201c]?)([a-z])/, (m, q, c) => q + c.toUpperCase()));

function scholar_() {
  const r = UrlFetchApp.fetch(SCHOLAR, { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) throw Error('answered ' + r.getResponseCode());
  return r.getContentText().split(/<tr[^>]*class="gsc_a_tr"/).slice(1).map(h => {
    const title = plain_((h.match(/class="gsc_a_at"[^>]*>([\s\S]*?)<\/a>/) || [])[1]), grey = [...h.matchAll(/class="gs_gray"[^>]*>([\s\S]*?)<\/div>/g)].map(m => plain_(m[1])), year = (h.match(/class="gsc_a_h[^"]*"[^>]*>(\d{4})</) || [])[1] || '', at = grey[1] || '', arxiv = (at.match(/arXiv:(\d{4}\.\d{4,5})/i) || [])[1], id = (h.match(/citation_for_view=([\w-]+:[\w-]+)/) || [])[1];
    const venue = arxiv ? 'arXiv' : /neural information processing/i.test(at) ? 'NeurIPS' : at.replace(/,?\s*\d{4}$/, '').replace(/\s+\d[\d\s(),:.\u2013-]*$/, '').trim();
    return { title: title_(title), venue: [venue, year].filter(Boolean).join(', '), url: arxiv ? 'https://arxiv.org/abs/' + arxiv : 'https://scholar.google.com/citations?view_op=view_citation&hl=en&citation_for_view=' + id };
  }).filter(p => p.title);
}

/** Where Scholar names no arXiv number, Crossref may know the paper's own address. It counts only if the whole title agrees. */
function homes_(list) {
  const had = JSON.parse(get_('PAPERS') || '[]'), flat = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ''), away = p => /scholar\.google/.test(p.url); let asked = 0;
  for (const p of list.filter(away)) { const old = had.find(q => q.title === p.title && !away(q)); if (old) p.url = old.url; else if (asked++ < 5) try { const m = (JSON.parse(UrlFetchApp.fetch('https://api.crossref.org/works?rows=1&select=DOI,title&query.bibliographic=' + encodeURIComponent(p.title), { muteHttpExceptions: true }).getContentText()).message.items || [])[0]; if (m && flat(m.title[0]) === flat(p.title)) p.url = 'https://doi.org/' + m.DOI; } catch (x) { /* the Scholar entry will do */ } }
  return list;
}

/** A preprint can be on arXiv for days before Scholar lists it: until then it goes on top. */
function ahead_(list) {
  try { const num = p => +((p.url.match(/abs\/(\d{4}\.\d+)/) || [])[1] || 0), newest = Math.max(0, ...list.map(num)); return papers_().filter(p => num(p) > newest && !list.some(q => same3_(p.title, q.title))).map(p => ({ title: title_(p.title), venue: p.venue, url: p.url })).concat(list); } catch (x) { console.warn('arXiv: ' + x); return list; }
}

function papers_() {
  const x = UrlFetchApp.fetch('https://export.arxiv.org/api/query?search_query=au:%22Marcel+Mordarski%22&sortBy=submittedDate&sortOrder=descending&max_results=5', { muteHttpExceptions: true }); if (x.getResponseCode() !== 200) return [];
  const ns = XmlService.getNamespace('http://www.w3.org/2005/Atom'); return XmlService.parse(x.getContentText()).getRootElement().getChildren('entry', ns).map(e => ({ title: e.getChildText('title', ns).replace(/\s+/g, ' ').trim(), url: e.getChildText('id', ns).replace(/^http:/, 'https:').replace(/v\d+$/, ''), venue: 'arXiv, ' + e.getChildText('published', ns).slice(0, 4) }));
}

/** Talks and press: he pastes a link on his own page, and the title, the place and the date are read from it. What he types himself wins. */
const talks_ = () => JSON.parse(get_('TALKS') || '[]');
function talk_(b) {
  const list = talks_(), url = String(b.url || '').trim(); if (!/^https?:\/\/[^\s"<>]+\.[^\s"<>]+$/i.test(url)) return { ok: false, say: 'That is not a link.' };
  if (b.drop) { put_('TALKS', JSON.stringify(list.filter(t => t.url !== url))); return Object.assign(mine_(), { say: 'Removed.' }); }
  let html = ''; try { html = UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText().slice(0, 4e5); } catch (x) { /* he can type it instead */ }
  const meta = k => plain_((html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*?content=["']([^"']*)`, 'i')) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*?(?:property|name)=["']${k}["']`, 'i')) || [])[1]), pick = re => (html.match(re) || [])[1] || '', cut = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]+/g, ' ').trim().slice(0, n);
  const date = [b.date, pick(/"startDate"\s*:\s*"(\d{4}-\d\d-\d\d)/), meta('article:published_time'), pick(/"datePublished"\s*:\s*"(\d{4}-\d\d-\d\d)/), pick(/<time[^>]+datetime=["'](\d{4}-\d\d-\d\d)/i)].map(d => String(d || '').slice(0, 10)).find(d => /^\d{4}-\d\d-\d\d$/.test(d)), what = cut(b.what || meta('og:title') || plain_(pick(/<title[^>]*>([\s\S]*?)<\/title>/i)), 160), where = cut(b.where || meta('og:site_name') || url.split('/')[2].replace(/^www\./, ''), 80);
  if (!what) return { ok: false, say: 'That page does not give its title. Type it in.' }; if (!date) return { ok: false, say: 'That page does not give a date. Type it in.' };
  put_('TALKS', JSON.stringify([{ date: date, where: where, kind: cut(b.kind, 40), what: what, url: url }].concat(list.filter(t => t.url !== url)).slice(0, 25))); return Object.assign(mine_(), { say: `Added: ${what}, ${where}, ${date}.` });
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
