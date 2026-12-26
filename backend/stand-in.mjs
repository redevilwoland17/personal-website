// stand-in.mjs: just enough of Google's services, in memory, to run Code.gs on a laptop.
import vm from 'node:vm'; import fs from 'node:fs'; import crypto from 'node:crypto'; import assert from 'node:assert/strict';
export function standIn({ now = null } = {}) {
const time = { at: now };
const store = new Map(), cache = new Map(), mails = [], contacts = [], groups = [], fetched = []; const clock = () => time.at ?? Date.now();
const bytes = b => Array.from(b, x => (x << 24) >> 24), buf = s => Buffer.isBuffer(s) ? s : Array.isArray(s) ? Buffer.from(s.map(x => x & 255)) : Buffer.from(String(s));
class Now extends Date { constructor(...a) { a.length ? super(...a) : super(clock()); } static now() { return clock(); } }
const ctx = { console, Date: Now, JSON, Math, Object, String, Error,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => store.get(k) ?? null, setProperty: (k, v) => { assert(v.length < 9000); store.set(k, String(v)); }, deleteProperty: k => store.delete(k), getProperties: () => Object.fromEntries(store) }) },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.org' }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => t }) },
  Utilities: { DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' }, getUuid: () => crypto.randomUUID(), computeDigest: (a, s) => bytes(crypto.createHash(a).update(s).digest()), computeHmacSha256Signature: (s, k) => bytes(crypto.createHmac('sha256', k).update(s).digest()), base64EncodeWebSafe: b => buf(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), base64Encode: b => buf(b).toString('base64'), base64DecodeWebSafe: s => bytes(Buffer.from(s, 'base64url')), newBlob: (d, type, name) => ({ getBytes: () => bytes(buf(d)), getDataAsString: () => buf(d).toString(), type, name, d }), formatDate: (d, z, f) => f === 'yyyy-MM-dd' ? d.toISOString().slice(0, 10) : d.toDateString() },
  MailApp: { sendEmail: m => mails.push(m) },
  People: { People: { searchContacts: ({ query }) => ({ results: contacts.filter(c => c.emailAddresses[0].value === query).map(person => ({ person })) }), createContact: c => { const p = { ...c, resourceName: 'people/' + contacts.length }; contacts.push(p); return p; } }, ContactGroups: { list: () => ({ contactGroups: groups }), create: ({ contactGroup }) => { const g = { ...contactGroup, groupType: 'USER_CONTACT_GROUP', resourceName: 'g/' + groups.length, members: [] }; groups.push(g); return g; }, Members: { modify: ({ resourceNamesToAdd }, g) => groups.find(x => x.resourceName === g).members.push(...resourceNamesToAdd) } } },
  UrlFetchApp: { fetch: (u, o) => { fetched.push([u, o]); return { getResponseCode: () => u.includes('arxiv') ? 503 : 200, getContent: () => bytes(crypto.createHash('sha512').update('portrait').digest()), getContentText: () => JSON.stringify({ result: [{ message: { chat: { id: 42 } } }] }) }; } }, XmlService: {} };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(new URL('./Code.gs', import.meta.url), 'utf8'), ctx);
return { ctx, store, cache, mails, contacts, groups, fetched, time };
}
