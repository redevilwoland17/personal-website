# mordar.ski

Marcel Mordarski's site: one plain, one horizon, one walk from night to night. Every scene stands on the same mirror-like plain; scrolling moves the camera and the hour. No framework, no dependencies, no paid service.

## Rules
- British English everywhere: copy, comments, documentation.
- Very little text. No captions, read-outs or explanations on the pictures: they speak for themselves. A section gets a title, its links and at most one line that asks the visitor to do something.
- Nothing that needs regular care: no diary, no "where I am", no news.
- LinkedIn belongs to the title page, not to venture capital. The venture section holds the Creator Fund profile and the invitation to founders, nothing else.
- Never in this repository or in any page: his phone number, private email address, tokens or keys. They live in the Apps Script's Script Properties.
- Every picture is computed from real physics or real data (noted in the code). No stock quantum imagery (atoms, cats, Bloch spheres, chandeliers), no melting clocks, no copies of Dalí's works.
- Facts come from his CV or a page that can be linked. "Sparsity for Free" (NeurIPS) and "Learnt Attacks on Quantum Key Distribution" (arXiv) are one piece of work: list it once.
- Never scroll-jack. Respect `prefers-reduced-motion`; the page must read well without WebGL and without JavaScript.

## Where things are
- `content/site.json`: every fact, link and biography. Change words here and nowhere else. A profile with `"url": null` stays hidden. Imperial waits under `later`: on 26 December 2026 its page was not visible to the public (404); move it to `url` once it opens without signing in.
- `build.mjs`: turns it into `dist/` (`node build.mjs`) or a private preview in `preview/` (`--preview`).
- `src/world.js`: the scenes, raw WebGL2. `src/site.js`: scroll and pointer. `src/exchange.js`: the contact form. `src/me.js`: his private QR page. `src/style.css`: all styles. `src/sw.js`: offline.
- `/llms.txt` and the `.md` pages are for AI agents, which look for them by themselves; people are not sent there.
- `backend/Code.gs`: the Google Apps Script behind the form and the approvals. `node backend/test.mjs` tests it; `node backend/dev.mjs` runs the whole site at localhost:8200 with stand-ins for Google.

## What answers the visitor
- Opening: the pointer is an eavesdropper; it scatters the photon pairs it touches and their twins across the pupil. The letters step aside.
- Research: walking raises the coupling until the fireflies fall into step (Kuramoto). A click is a flash they answer, near ones first.
- Venture: a click draws another fund of forty from real outcomes.
- Diplomacy: each item is a bridge; four of them lock the two shores (Adler).
- Contact and card: his portrait is the pupil; the two rings open into an eye as the form fills, and fully once he has said yes.

## Design tokens
- `--night #04060d`, `--amber #ffab57`, `--ink` (bone 246 232 207 at night, umber 34 22 13 by day), `--shade` (the hour's own shadow behind words).
- Type: Gloock for names, titles and the one question; Jost for everything else. Nothing below 13px.
- `HOURS` in `world.js` holds the five skies: zenith, middle, horizon, sun, ground, mirror and sun position, bloom.
- Titles top left, content bottom left, credentials bottom right. On phones one column, buttons 44px or taller.

## Portraits
- `static/iris.jpg` (pupil), `static/card-photo.jpg` (inside the contact card, keep under 10 kB), `static/portrait-night.jpg` and `static/portrait-stage.jpg` (press downloads, listed under `press` in `site.json`). The face is never retouched; only the background was replaced.

## Data
- paper: `{ title, venue, url }`; bridge: `{ label, when }`; profile: `{ label, what, url }`.
- API (`api` in `site.json`): GET `?a=feed` gives `{ papers }`. POST JSON as text/plain: `ask`, `state`, `decide`, `me`, `set`, `renew`; answers carry `ok` or `state`, and `say` for a message to show.
