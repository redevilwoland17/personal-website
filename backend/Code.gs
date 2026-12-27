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
 *   doGet      ?a=feed: new papers from arXiv and Crossref, and the talks he added with his form
 *   doPost     ask, state (visitors); decide, me, set, read, talk, renew (Marcel only, signed or keyed); lost (a new letter to his own inbox)
 */

const SITE = 'https://mordar.ski/';
const NAME = 'Marcel Mordarski';
const LINKS = [['LinkedIn', 'https://www.linkedin.com/in/marcel-mordarski/'], ['Google Scholar', 'https://scholar.google.com/citations?user=wEsiffcAAAAJ'], ['ORCID', 'https://orcid.org/0009-0003-1762-2260'], ['GitHub', 'https://github.com/redevilwoland17']]; // written on his card
const SINCE = '2026-12-01'; // papers older than this are in content/site.json, copied from his Google Scholar profile, which turns scripts away
const HOUR = 36e5, DAY = 24 * HOUR, WINDOW = 3e5; // the QR code changes every five minutes

const props_ = () => PropertiesService.getScriptProperties();
const get_ = k => props_().getProperty(k);
const put_ = (k, v) => props_().setProperty(k, v);
const json_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

// ---- run once ------------------------------------------------------------------------------------------------
function start() {
  if (!get_('OWNER')) return renew_();
  letter_();
}

function letter_() {
  const link = SITE + 'me/#k=' + get_('OWNER');
  MailApp.sendEmail({ to: me_(), name: 'mordar.ski', subject: 'Your private mordar.ski page',
    body: `Open this on your phone and add it to the Home Screen:\n${link}\n\nIt shows the QR code for swapping contacts face to face, and it is where your numbers and addresses go.\n\nTo put a talk, an article or a post on the site, open this on any device; it remembers you:\n${SITE}me/add/#k=${get_('OWNER')}\n\nAnyone with these links can act as you on the site, so keep them to yourself. The first page has a button that makes new ones.` });
}

/** Whoever asks, the letter goes to his own inbox and nowhere else, three times in six hours at most. */
function lost_() { const cache = CacheService.getScriptCache(), n = +(cache.get('lost') || 0); if (n < 3 && get_('OWNER')) { cache.put('lost', String(n + 1), 21600); letter_(); } return { ok: true, say: 'It is on its way to your inbox. Open it on this device.' }; }

const me_ = () => Session.getEffectiveUser().getEmail();

function check() {
  const tries = { contacts: () => { People.ContactGroups.list({ pageSize: 1 }); People.People.searchContacts({ query: '', readMask: 'emailAddresses', pageSize: 1 }); return 'reachable'; }, mail: () => MailApp.getRemainingDailyQuota() + ' messages left today', portrait: () => photo_() ? 'found' : 'missing', arXiv: () => arxiv_().length + ' new', Crossref: () => journals_().length + ' new', 'his page': () => get_('OWNER') && get_('VIP') && get_('SECRET') ? 'ready' : 'run start() first', 'contact file': () => lines_('PHONES', 'PHONE').length + ' phone numbers and ' + lines_('EMAILS', 'EMAIL').length + ' email addresses', telegram: () => get_('TG_CHAT') ? 'connected' : 'not connected' };
  for (const k in tries) { let out; try { out = tries[k](); } catch (x) { out = 'FAILED: ' + x.message; } console.log(k + ': ' + out); }
}

// ---- web -------------------------------------------------------------------------------------------------------
function doGet(e) {
  if (e && e.parameter && e.parameter.a === 'feed') return json_(feed_());
  return json_({ ok: true, site: SITE });
}

function doPost(e) {
  let b; try { b = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, say: 'That did not arrive in one piece. Try again.' }); }
  const run = { ask: ask_, state: state_, decide: decide_, lost: lost_, me: owner_(mine_), set: owner_(set_), read: owner_(read_), talk: owner_(talk_), renew: owner_(renew_) }[b.a];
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

  const give = vip_(b.vip); if (give) { const trouble = approve_(r, give); if (trouble) console.warn(trouble); save_(bare_(r)); return { ok: true, id: r.id, key: r.key, state: 'approved', vcf: vcf_(r), mailed: r.mailed }; }
  const old = load_(cache.get('m' + r.email)); if (old && same_(b.key, old.key)) return { ok: true, id: old.id, key: old.key, state: old.state === 'approved' ? 'approved' : 'pending', ...(old.state === 'approved' && { vcf: vcf_(old), mailed: !!old.mailed }) }; // the same page sending twice, never somebody else with the same address
  save_(r); cache.put('m' + r.email, r.id, 900); notify_(r); warm_();
  return { ok: true, id: r.id, key: r.key, state: 'pending' };
}

function state_(b) {
  const r = load_(b.id); if (!r || !same_(b.key, r.key)) return { state: 'gone' };
  return r.state === 'approved' ? { state: 'approved', vcf: vcf_(r), mailed: !!r.mailed } : { state: 'pending' }; // a decline is never announced
}

// ---- Marcel is told, and decides ----------------------------------------------------------------------------------------
const told_ = r => [r.email, r.phone, r.org, r.linkedin, r.social, r.met && 'Context: ' + r.met, r.note].filter(Boolean);
function notify_(r) {
  const link = d => SITE + 'me/#t=' + sign_({ id: r.id, d: d, x: Date.now() + 14 * DAY }), rows = told_(r), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const yes = link('yes'), no = link('no'), title = `${r.name} would like your contact`;
  const button = (u, t, solid) => `<a href="${u}" style="display:inline-block;padding:14px 22px;margin:0 8px 8px 0;border:1px solid #111214;text-decoration:none;${solid ? 'background:#111214;color:#f3f3f1' : 'color:#111214'}">${t}</a>`;
  MailApp.sendEmail({ to: me_(), name: 'mordar.ski', replyTo: r.email, subject: title + (r.met ? ` (${r.met})` : ''), body: [title, '', ...rows, '', 'Choose what to give: ' + yes, 'Decline: ' + no].join('\n'),
    htmlBody: `<div style="font:17px/1.5 Futura,'Century Gothic',sans-serif;color:#111214"><p style="font-size:21px;margin:0 0 10px">${esc(title)}</p><p style="margin:0 0 20px">${rows.map(s => /^https:\/\/\S+$/.test(s) ? `<a href="${esc(s)}" style="color:#111214">${esc(s)}</a>` : esc(s)).join('<br>')}</p>${button(yes, 'Choose what to give', true)}${button(no, 'Decline')}</div>` });
  if (get_('TG_TOKEN') && get_('TG_CHAT')) try { telegram_('sendMessage', { chat_id: get_('TG_CHAT'), text: [title, ...rows].join('\n'), reply_markup: { inline_keyboard: [[{ text: 'Choose what to give', url: yes }, { text: 'Decline', url: no }]] } }); } catch (x) { console.warn('Telegram: ' + x); }
}

/** A tap on Decline is enough. A tap on the other link first shows who is asking and his numbers and addresses; nothing leaves until he has ticked what this person gets. */
function decide_(b) {
  const t = open_(b.t); if (!t) return { ok: false, say: 'This link has expired.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const r = load_(t.id); if (!r) return { ok: false, say: 'This request is no longer here.' };
    if (r.state !== 'pending') return { ok: true, state: r.state, who: r.who || '', again: true };
    const no = t.d !== 'yes' || b.no === true; if (!no && !Array.isArray(b.give)) return { ok: true, state: 'choose', who: r.name, rows: told_(r), lines: menu_(), from: me_() };
    const who = r.name, email = r.email; let note = '';
    if (no) r.state = 'declined'; else note = approve_(r, b.give);
    save_(bare_(r)); // their details leave the script once decided
    return { ok: true, state: r.state, who: who, met: r.met, note: note, ...(!no && { gave: menu_().filter(l => r.give.includes(l.id)).map(l => l.name), mailed: r.mailed, email: email, pick: SITE + 'card/#c=' + r.id + '.' + r.key }) };
  } finally { lock.releaseLock(); }
}

/** Saves the person in Google Contacts and, if he wants that, sends them the card. Each half is tried even if the other fails. */
function approve_(r, give) {
  const trouble = []; r.give = mine_lines_().map(l => l.id).filter(i => give.includes(i));
  try { contact_(r); } catch (x) { trouble.push('Google Contacts did not accept it: ' + x.message); }
  r.mailed = false; if (give.includes('mail')) try { card_(r); r.mailed = true; } catch (x) { trouble.push('The email did not leave: ' + x.message); }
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
  const mail = mine_lines_().find(l => l.mail && r.give.includes(l.id));
  MailApp.sendEmail({ to: r.email, name: NAME, ...(mail && { replyTo: mail.v }), subject: `${NAME}: my contact card`, attachments: [file],
    body: `Hi ${first},\n\nGood to meet you${r.met ? ' (' + r.met + ')' : ''}. My card is attached; it opens straight into your address book. We can also connect on LinkedIn: ${LINKS[0][1]}\n\nIf something comes to mind, just reply here.\n\nMarcel\n${SITE}` });
}

function vcf_(r) {
  const x = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), rows = []; let n = 0;
  const item = (prop, value, label) => { n++; rows.push(`item${n}.${prop}:${value}`, `item${n}.X-ABLabel:${x(label)}`); }; // iPhones take the name from X-ABLabel, Android phones from TYPE=X-...
  const given = mine_lines_().filter(l => (r.give || []).includes(l.id)); // only what he ticked for this person
  for (const { label, v } of given.filter(l => !l.mail)) { const tel = v.replace(/[^\d+]/g, ''); /^(mobile|phone)?$/i.test(label) ? rows.push('TEL;TYPE=CELL:' + tel) : item('TEL;TYPE=X-' + label.replace(/[^\w-]+/g, '-'), tel, label); }
  given.filter(l => l.mail).forEach(({ label, v }, i) => rows.push(`EMAIL;TYPE=INTERNET;TYPE=${/work|imperial|office/i.test(label) || /\.ac\.uk$/i.test(v) ? 'WORK' : 'HOME'}${i ? '' : ';TYPE=PREF'}:${x(v)}`));
  rows.push('URL:' + SITE, 'X-SOCIALPROFILE;TYPE=linkedin:' + LINKS[0][1]); for (const [label, url] of LINKS.concat(places_(get_('SOCIAL')))) item('URL', url, label);
  return ['BEGIN:VCARD', 'VERSION:3.0', 'N:Mordarski;Marcel;;;', 'FN:' + NAME, 'ORG:Imperial College London', 'TITLE:Quantum Physicist', ...rows, r && r.met && 'NOTE:' + x('Met: ' + r.met), photo_(), 'END:VCARD'].filter(Boolean).join('\r\n') + '\r\n';
}

const mails_ = () => { const m = lines_('EMAILS', 'EMAIL'); return m.length ? m : [['', me_()]]; };
/** Every address and number of his with four characters that stand for it, so that a request can remember which ones it was given. They change with his keys and say nothing about the number. */
const mine_lines_ = () => [...mails_().map(l => [...l, true]), ...lines_('PHONES', 'PHONE')].map(([label, v, mail]) => ({ id: mac_('line ' + v).slice(0, 4), label: label, v: v, mail: !!mail }));
/** The same as he sees them when he chooses: addresses in full, numbers by their name and last digits. */
const menu_ = () => mine_lines_().map(l => ({ id: l.id, name: l.mail ? l.v : l.label || 'Phone', say: l.mail ? l.v : `${l.label || 'Phone'}, ends in ${l.v.replace(/\D/g, '').slice(-3)}` }));
/** His numbers and addresses, one to a line or with semicolons between them, and an optional name in front: "WhatsApp: +00 000". The second key is where a single one used to be kept. */
function lines_(key, old) { return String(get_(key) || get_(old) || '').split(/[\n;,]+/).map(l => l.trim()).filter(Boolean).slice(0, 6).map(l => { const m = l.match(/^([^:@+\d][^:@]{0,24}):\s*(.+)$/); return m ? [m[1].trim(), m[2].trim()] : ['', l]; }); }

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
function mine_() { warm_(); return { ok: true, seed: get_('VIP'), phones: get_('PHONES') || get_('PHONE') || '', emails: get_('EMAILS') || get_('EMAIL') || '', social: get_('SOCIAL') || '', lines: menu_(), from: me_(), telegram: !!(get_('TG_TOKEN') && get_('TG_CHAT')) }; }

function set_(b) {
  if (b.phones != null) put_('PHONES', String(b.phones).trim().slice(0, 400)); if (b.emails != null) put_('EMAILS', String(b.emails).trim().slice(0, 600)); if (b.social != null) put_('SOCIAL', String(b.social).trim().slice(0, 500)); let say = 'Saved.';
  if (b.bot) { put_('TG_TOKEN', String(b.bot).trim()); const u = telegram_('getUpdates', {}).result || [], m = u.map(q => q.message).filter(Boolean).pop(); if (m) { put_('TG_CHAT', String(m.chat.id)); say = 'Saved. Telegram will ping you too.'; } else say = 'Saved. Send your bot any message, then press Save again.'; }
  return Object.assign(mine_(), { say: say });
}

/** Every key at once: his page, the QR code and the signature under approval links. */
function renew_() { for (const k of ['OWNER', 'VIP', 'SECRET']) put_(k, random_()); letter_(); return { ok: true, say: 'A new link is in your inbox. The old one has stopped working, and so have approval links you have not used yet.' }; }

/** The QR code on his phone carries the number of a five-minute window, what he gives with it (four characters each) and a signature over both; it is good for half an hour. Returns what he gives, or null. */
function vip_(v) {
  const p = String(v || '').split('.'), now = Math.floor(Date.now() / WINDOW), w = +p[0]; if (p.length !== 3 || !get_('VIP') || !(w <= now + 1 && w >= now - 6)) return null;
  return same_(p[2], web_(Utilities.computeHmacSha256Signature(p[0] + '.' + p[1], get_('VIP'))).slice(0, 16)) ? p[1].match(/.{4}/g) || [] : null;
}

// ---- what is new -----------------------------------------------------------------------------------------------------------------
/** New papers come from the two registries that have them first, arXiv for preprints and Crossref for journals and proceedings. They are read again every six hours when somebody visits; whatever does not answer keeps its last good list. */
function feed_() {
  const cache = CacheService.getScriptCache(); if (!cache.get('fresh')) { cache.put('fresh', '1', 900); if (papers_()) cache.put('fresh', '1', 21600); }
  const talks = talks_(), day = Utilities.formatDate(new Date(), 'Europe/London', 'yyyy-MM-dd'), shown = talks.filter(t => !t.gone).sort((a, b) => a.date < b.date ? 1 : -1), first = shown.filter(t => t.date >= day).pop() || shown[0]; if (first) { const p = picture_(first.url); if (p) first.picture = p; } // the one that may stand at the top of the section
  return { papers: JSON.parse(get_('PAPERS') || '[]'), names: JSON.parse(get_('NAMES') || '[]'), talks: talks };
}

function papers_() {
  const had = JSON.parse(get_('PAPERS') || '[]'), pre = p => /^arXiv/.test(p.venue), read = f => { try { return f(); } catch (x) { console.warn(x.message); return null; } }, all = read(arxiv_), a = all && all.filter(p => p.date >= SINCE), j = read(journals_), out = j || had.filter(p => !pre(p)); if (all) put_('NAMES', JSON.stringify(all.map(p => ({ title: p.title, url: p.url })))); // he may rename a paper, an old one too
  put_('PAPERS', JSON.stringify(out.concat((a || had.filter(pre)).filter(p => !out.some(q => alike_(p.title, q.title)))).sort((x, y) => x.date < y.date ? 1 : -1).slice(0, 30))); return !!(a && j); // a preprint makes way for its journal version
}

const alike_ = (a, b) => { const k = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 30); return k(a) === k(b); };
const plain_ = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&#(x?)([\da-f]+);/gi, (m, h, n) => String.fromCodePoint(parseInt(n, h ? 16 : 10))).replace(/&(quot|lt|gt|nbsp);/g, (m, k) => ({ quot: '"', lt: '<', gt: '>', nbsp: ' ' }[k])).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/** Every journal writes its titles its own way; the site writes them all alike. */
const title_ = t => t.replace(/[^\s\u2013\u2014-]+/g, (w, at) => /[A-Z]/.test(w) || at && /^(a|an|and|as|at|but|by|for|from|in|nor|of|on|or|per|the|to|via|vs|with)$/.test(w) ? w : w.replace(/^([("\u201c]?)([a-z])/, (m, q, c) => q + c.toUpperCase()));

function arxiv_() {
  const r = UrlFetchApp.fetch('https://export.arxiv.org/api/query?search_query=au:%22Marcel+Mordarski%22&sortBy=submittedDate&sortOrder=descending&max_results=40', { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) throw Error('arXiv answered ' + r.getResponseCode());
  const ns = XmlService.getNamespace('http://www.w3.org/2005/Atom'); return XmlService.parse(r.getContentText()).getRootElement().getChildren('entry', ns).map(e => { const date = e.getChildText('published', ns).slice(0, 10); return { title: title_(plain_(e.getChildText('title', ns))), venue: 'arXiv, ' + date.slice(0, 4), url: e.getChildText('id', ns).replace(/^http:/, 'https:').replace(/v\d+$/, ''), date: date }; });
}

function journals_() {
  const r = UrlFetchApp.fetch('https://api.crossref.org/works?query.author=Marcel+Mordarski&filter=from-created-date:' + SINCE + '&rows=100&select=DOI,title,author,container-title,type,created', { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) throw Error('Crossref answered ' + r.getResponseCode());
  return JSON.parse(r.getContentText()).message.items.filter(w => /^(journal-article|proceedings-article|book-chapter)$/.test(w.type) && w.title && !/^(\w+ )?(correction|erratum|corrigendum)\b/i.test(w.title[0]) && (w.author || []).some(a => /^mordarski$/i.test(a.family || '') && /^marcel\b/i.test(a.given || ''))).map(w => { const at = plain_((w['container-title'] || [])[0]), date = w.created['date-time'].slice(0, 10); return { title: title_(plain_(w.title[0])), venue: ((at.match(/\(([A-Z][\w&-]{2,9})\)$/) || [])[1] || at) + ', ' + date.slice(0, 4), url: 'https://doi.org/' + w.DOI, date: date }; });
}

/** Talks and press. He pastes a link into his form; read_ finds out what it can about the page, he corrects it, talk_ keeps it. One property for each link, so the list can grow for years. A link of the built-in list can be changed or taken off in the same way. */
const talks_ = () => { const all = props_().getProperties(); return Object.keys(all).filter(k => k.indexOf('t_') === 0).map(k => JSON.parse(all[k])); };
const slot_ = url => 't_' + web_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, url)).slice(0, 24);
const line_ = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const link_ = s => { const u = String(s || '').trim(); return /^https?:\/\/[^\s"<>]+\.[^\s"<>]+$/i.test(u) && u.length < 600 ? u : ''; };

function talk_(b) {
  if (b.url == null) return { ok: true, talks: talks_() };
  const url = link_(b.url); if (!url) return { ok: false, say: 'That is not a link.' };
  const off = u => b.built === true ? put_(slot_(u), JSON.stringify({ url: u, gone: true })) : props_().deleteProperty(slot_(u)); if (b.drop) { off(url); return { ok: true, talks: talks_(), say: 'Taken off the site.' }; }
  const t = { date: line_(b.date, 10), where: line_(b.where, 80), kind: line_(b.kind, 40), what: line_(b.what, 160), url: url }; if (!t.where) return { ok: false, say: 'Say where: a place, a newspaper, a network.' }; if (!/^\d{4}-\d\d(-\d\d)?$/.test(t.date)) return { ok: false, say: 'Add the date.' }; if (!t.what) t.what = t.where;
  if (link_(b.old) && b.old !== url) off(b.old); put_(slot_(url), JSON.stringify(t)); return { ok: true, talks: talks_(), say: 'It is on the site.' };
}

function read_(b) {
  const url = link_(b.url); if (!url) return { ok: false, say: 'That is not a link.' };
  const host = url.split('/')[2].toLowerCase().replace(/^(www|m|mobile|[a-z]{2})\./, ''), post = { 'linkedin.com': 'LinkedIn', 'instagram.com': 'Instagram', 'x.com': 'X', 'twitter.com': 'X', 'facebook.com': 'Facebook', 'tiktok.com': 'TikTok', 'threads.net': 'Threads', 'bsky.app': 'Bluesky' }[host], page = page_(url), type = (page.html.match(/"@type"\s*:\s*"(\w+)"/g) || []).join(' ');
  let what = page.meta('og:title') || page.title, where = page.meta('og:site_name'), date = [(page.html.match(/"startDate"\s*:\s*"(\d{4}-\d\d-\d\d)/) || [])[1], page.meta('article:published_time'), page.meta('datePublished'), page.meta('uploadDate'), (page.html.match(/"(?:datePublished|uploadDate)"\s*:\s*"(\d{4}-\d\d-\d\d)/) || [])[1], (page.html.match(/<time[^>]+datetime=["'](\d{4}-\d\d-\d\d)/i) || [])[1]].map(d => String(d || '').slice(0, 10)).find(d => /^\d{4}-\d\d-\d\d$/.test(d)) || '';
  if (/^(youtube\.com|youtu\.be)$/.test(host)) try { const v = JSON.parse(UrlFetchApp.fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url), { muteHttpExceptions: true }).getContentText()); what = v.title; where = v.author_name; } catch (x) { /* whatever the page said */ }
  if (post) { where = post; date = when_(url); const said = url.match(/linkedin\.com\/posts\/[^_/]+_(.+?)-(?:activity|ugcpost|share)-/i); what = said ? decodeURIComponent(said[1]).replace(/-+/g, ' ').replace(/^./, c => c.toUpperCase()) : /log ?in|sign ?up|instagram$|facebook$|^x$/i.test(what) ? '' : what; }
  const kind = post ? 'Post' : /Podcast|RadioEpisode/.test(type) || /spotify\.com$|podcast/.test(host) ? 'Podcast' : /Event/.test(type) ? 'Talk' : /VideoObject/.test(type) || /^youtu/.test(host) ? 'Video' : /Article|BlogPosting/.test(type) ? 'Article' : '';
  return { ok: true, url: url, where: line_(where || host, 80), kind: kind, what: line_(what, 160), date: date, say: !page.html ? 'That page does not let anyone read it. Fill in what is missing.' : date && what ? 'Is this right?' : 'Fill in what is missing.' };
}

/** A post on LinkedIn, X, Instagram or TikTok carries its time inside its own number, so the date is known even when the page is closed to strangers. */
function when_(url) {
  const n = re => +(url.match(re) || [])[1] || 0, li = n(/(?:activity|ugcpost|share)[-:](\d{15,})/i), x = n(/\/status(?:es)?\/(\d{15,})/), tt = n(/\/video\/(\d{15,})/), ig = (url.match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]{9,12})/) || [])[1];
  const code = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', at = li ? li / 4194304 : x ? x / 4194304 + 1288834974657 : tt ? tt / 4294967.296 : ig ? ig.split('').reduce((a, c) => a * 64 + code.indexOf(c), 0) / 8388608 + 1314220021721 : 0;
  return at > 1.2e12 && at < Date.now() + DAY ? Utilities.formatDate(new Date(at), 'Europe/London', 'yyyy-MM-dd') : '';
}

function page_(url) {
  let html = ''; try { const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true }); if (r.getResponseCode() < 400) html = r.getContentText().slice(0, 6e5); } catch (x) { console.warn('Page: ' + x); }
  return { html: html, title: plain_((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]), meta: k => plain_((html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${k}["'][^>]*?content=(?:"([^"]*)"|'([^']*)')`, 'i')) || html.match(new RegExp(`<meta[^>]+content=(?:"([^"]*)"|'([^']*)')[^>]*?(?:property|name|itemprop)=["']${k}["']`, 'i')) || []).slice(1).find(Boolean)) };
}

/** The picture a page shows when it is shared, cut to the shape of the preview by a free image service. Read again every six hours, like the papers; without one the preview is words alone. */
function picture_(url) {
  const cache = CacheService.getScriptCache(), key = 'pic' + slot_(url), had = cache.get(key); if (had != null) return had; let out = '';
  try { const src = page_(url).meta('og:image').replace(/^\/\//, 'https://').replace(/^\/(?!\/)/, url.split('/').slice(0, 3).join('/') + '/'); if (/^https?:/.test(src)) { const r = UrlFetchApp.fetch('https://images.weserv.nl/?w=800&h=450&fit=cover&output=webp&q=55&url=' + encodeURIComponent(src), { muteHttpExceptions: true }), b = r.getContent(); if (r.getResponseCode() === 200 && b.length > 500 && b.length < 7e4) out = 'data:image/webp;base64,' + Utilities.base64Encode(b); } } catch (x) { console.warn('Picture: ' + x); }
  cache.put(key, out, 21600); return out;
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
const bare_ = r => ({ id: r.id, key: r.key, at: r.at, state: r.state, met: r.met, who: r.who || r.name, give: r.give, mailed: r.mailed });
const save_ = r => put_('r_' + r.id, JSON.stringify(r));
const load_ = id => { const s = /^[\w-]{10,40}$/.test(String(id)) && get_('r_' + id); return s ? JSON.parse(s) : null; };
function tidy_() { const all = props_().getProperties(), old = Date.now() - 15 * DAY; for (const k in all) if (k.indexOf('r_') === 0 && JSON.parse(all[k]).at < old) props_().deleteProperty(k); }
function telegram_(method, body) { return JSON.parse(UrlFetchApp.fetch(`https://api.telegram.org/bot${get_('TG_TOKEN')}/${method}`, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true }).getContentText()); }
