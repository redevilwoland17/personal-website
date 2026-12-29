# mordar.ski

Marcel Mordarski's site: one sheet of paper and one pen. On the first page his photograph, in black and white, stands on the left and looks at his name on the right. Where the pointer moves over it, it breaks up into short strokes and closes again. As the page moves on, all of it does, and its strokes cross over and become the drawings on the right while the words pass on the left: a figure for each paper, a fund, two shores, a lecture theatre; then another portrait, on dark, beside the contact form. No framework, no dependencies, no paid service. The yardstick for restraint is ventu.tech.

## Rules
- British English everywhere: copy, comments, documentation.
- Clean before clever. Flat ground, one typeface, black and white, and red for the one thing that stands out. No glow, no gradients, no landscapes, nothing mystical.
- Very little text. No captions, read-outs or explanations on the drawings. A section gets a title (no numbers in front), its links and at most one line that asks the visitor to do something.
- Every drawing is something a physicist or an investor would draw, and is correct: standard notation, real models or real data, noted in the code. No stock quantum imagery (atoms, cats, Bloch spheres, chandeliers) and no quotations of Dalí. The only nod to him is the double image: a portrait from afar, nothing but strokes up close.
- Nothing that needs regular care: no diary, no "where I am". New papers arrive by themselves; a talk, an article or a post is a link he puts into his own form (mordar.ski/add) or shares to it from another app on his phone.
- LinkedIn belongs to the title page, not to venture capital. The venture section holds the Creator Fund profile and the invitation to founders, nothing else.
- Never in this repository or in any page: his phone numbers, private email addresses, tokens or keys. They live in the Apps Script's Script Properties, and a person gets only the ones he ticked for that person.
- Facts come from his CV or a page that can be linked. The publication list is his Google Scholar profile, in Scholar's order, nothing left out. Every talk links to a page that confirms it. TEDx and Milionerzy are in because he asked for them (27 December 2026).
- The header says "Marcel Mordar.ski". The big name on the first page keeps its proper spelling.
- Never scroll-jack. Respect `prefers-reduced-motion`; the page must read well without WebGL and without JavaScript (his photograph is there, the drawings are not).

## Where things are
- `content/site.json`: every fact, link and biography. Change words here and nowhere else. A profile with `"url": null` stays hidden; `"other": true` marks somebody else's page, which is linked but not claimed as his.
- `build.mjs`: turns it into `dist/` (`node build.mjs`) or a private preview in `preview/` (`--preview`).
- `src/strokes.js`: the pen (raw WebGL2), the portrait and all figures. `src/portrait.js`: the tones of the two portraits, written by `src/portrait.py`. `src/icon.py`: the icon. `src/site.js`: which drawing is shown, scroll and pointer. `src/news.js`: talks and press, shared by the build and the page. `src/exchange.js`: the contact form. `src/me.js`: his private page (who gets which number and address, the QR code, his details). `src/add.js`: his form for talks and press, at `/me/add/`; `/add/` leads there. Both know him by the key in his private link, kept in the browser. `src/imperial.js`: the page below. `src/style.css`: all styles. `src/sw.js`: offline.
- https://www.doc.ic.ac.uk/~mm5925/ is his page on the Department's server: a copy of `dist/imperial/index.html` in `~/public_html` on the DoC machines. On every visit the copy reads `imperial/page.js` from this site, and that script puts the page as it is here (styles, words, photograph) in the place of an older copy, so a change here shows there and no new copy is needed. Only the head of the copy stays as it was: its title, its icon and its security policy, which allows scripts and pictures from this site alone. Should it ever need a new copy: from a lab machine such as oak07, reached through Imperial's virtual desktop, `curl -fLo ~/public_html/index.html https://mordar.ski/imperial/`; he has to sign in for that. The Department's rules: a link back to its home page, nothing political, nothing commercial.
- `/llms.txt` and the `.md` pages are for AI agents, which look for them by themselves; people are not sent there.
- `api/card.js`: the only server code of the site, a Vercel function behind `/card/Marcel-Mordarski.vcf?c=<id>.<key>` (`rewrites` in `vercel.json`). iPhone browsers ignore a file that is made inside the page, so there the button "Save contact" opens the card at this address; other browsers get the file straight from the page. It asks the script for the card of an approved request, passes it on and keeps nothing.
- `backend/Code.gs`: the Google Apps Script behind the form and the approvals. `node backend/test.mjs` tests it; `node backend/dev.mjs` runs the whole site at localhost:8200 with stand-ins for Google.

## The drawings
- Portrait: the photograph is an ordinary picture under the canvas (`.sheet img`), and `style.css` alone decides where it stands; the strokes read their place from it. A cell that opens is rubbed out with the colour of the paper and shows its stroke (`open` in `portrait()`), so the ground under a portrait must stay flat. He asked for this on 29 December 2026: the first look is the photograph, and only the pointer, a finger or scrolling breaks it up. Each stroke is a BB84 pulse in one of its four polarisations, drawn by lot; its weight carries the tone. The pointer is the eavesdropper: it guesses a basis for every pulse it touches, half the guesses turn the pulse by 45 degrees, and half of those are errors, in red.
- Research, one figure per paper (`figure` in `site.json`, scroll or point at a title). A paper without one, such as a new arrival, gets `pulses`.
  - `friends` the four agents of Frauchiger and Renner: two friends in closed laboratories (they read along +), two observers outside who measure a laboratory whole (along ×). The first friend's certainty is handed on outwards; the second friend's own reading takes half of it (red), the later hand-overs nothing. The pointer turns that reading: the loss is sin²(2γ)/2
  - `orders` the quantum switch: the control's horizontal part meets A (a flip on every vertex) before B (a controlled-Z on every edge of a cycle), its vertical part B before A; they join at 45 degrees for an even cycle and at -45 degrees, in red, for an odd one. A click changes the cycle by one vertex; the pointer on an arm at the left finds out the order, and the answer becomes random
  - `prune` a dense network whose parts are tried one by one until its density settles near 0.09 (a click starts again)
  - `rounds` key rounds and position checks in space and time, where a prover in the wrong place answers late
  - `attack` the copying network of Bužek, Braunstein, Hillery and Bruß
  - `fibres` Hopf fibres of the unit quaternions in stereographic projection; the pointer applies a rotation
  - `crowd` Kuramoto phases and their anomalies
  - `price` a Black-Scholes put and what a noisy network of random cosine blocks makes of it (across: blocks, down: noise)
  - `hairs` a carpet of magnetised hairs in a stream of air, with the field sensors below it
  - `glass` the Edwards-Anderson spin glass, frustrated bonds in red; the pointer heats it
- Venture: `fund`, forty companies with outcomes drawn from real financings on a linear scale; the thin line is money back. A click deals another fund.
- Diplomacy: `shores`, two shores that turn at their own pace and lock from the third bridge on (Adler).
- Talks and press: `hall`, a lecture theatre from above. Everybody faces the place where the speaker (red, the pointer) stood a moment ago, the back rows the longest.
- Contact: his second portrait, a photograph as well; the strokes under it fall into line as the form fills, and once he has said yes they pass over it a single time, all parallel.

## Design tokens
- `--paper #f3f3f1`, `--ink #111214`, `--red #d4213d`; inside `.dark` paper and ink change places and red is `#ea3a52`.
- Type: Jost, 500 for names, titles and links, 400 for the rest. Nothing below 15px on a laptop. Sizes follow the window through the root font size.
- Square corners, one-pixel rules, no shadows. Portrait left and name right on the first page, then words left, drawing right. Research and talks scroll past under their title, so the lists can grow. On phones only a slim band stays on top, the section's title on its left and the drawing, about 130px, on its right; never give a drawing more of a phone than that. Buttons 44px or taller.

## Pictures
- All portraits are by Grzegorz Rajter, 29 December 2026 (his numbers: 8597, 8352, 8394, 8605). The press page names him, and his name stays in the files. The face and the body are never retouched; only the background goes. Whatever Marcel leans on stays in a cut-out: the table, the balustrade.
- `static/portrait-cut.webp` (front page, 8597) and `static/portrait-contact.webp` (contact section, 8352): cut-outs in colour at the full size of the originals, shown in black and white by `style.css`, and the sources of the strokes. After changing one, run `python3 src/portrait.py`; its settings even out the light on the skin and keep eyes and mouth clear.
- `static/press/marcel-mordarski-1` to `-4`: the press pack, listed under `press` in `site.json`. Each comes as `.jpg` (original), `-cut-out.png` (background removed) and two small `.webp` for the page.
- `static/card-photo.jpg` (8605, inside the contact card, keep under 10 kB), `static/og.jpg` (link preview, 1200 by 630, a picture of the front page just after the pointer has passed over his shoulder).
- `static/icon.svg`: his profile picture (8605) in 32 by 32 strokes, made by `src/icon.py`; in a browser tab the dark strokes grow. An icon has to be original: no characters from films, comics or other artists' pictures, however they are recoloured. The PNG icons and `favicon.ico` come from it. Browsers, phones above all, keep an icon for as long as its address stays the same: after changing it, change `ICON` in `build.mjs`, which every icon link carries.
- `static/talk-*.webp`: a picture of the page behind a talk (800 by 450), shown in grey beside the talk that comes first. Optional.

## Data
- paper: `{ title, venue, url, figure }`, title in full, the page shows what stands before the colon; talk: `{ date, where, kind, what, url, picture }`, the next one or else the newest comes first, the date may be a month alone (`2021-03`); bridge: `{ label, when }`; profile: `{ label, what, url }`; bios: `{ label, text }`.
- Google Scholar turns scripts away (it answers 403, tried on 27 December 2026), so `site.json` holds a copy of the profile, and the script adds what arXiv and Crossref have published since `SINCE` in `Code.gs`. To take a new paper into the copy, with a figure of its own, add it to `site.json`; the page matches titles and shows it once. A paper that is renamed on arXiv takes its new title by itself (`names` in the feed, matched by its arXiv address).
- API (`api` in `site.json`): GET `?a=feed` gives `{ papers, talks }`: new papers, read again every six hours when somebody visits, and what he added or changed with his form. An entry wins over the built-in one with the same link, `gone: true` takes a built-in one off, and the one that may come first carries a small picture of its page. POST JSON as text/plain: `ask`, `state`, `decide`, `lost`, `me`, `set`, `read`, `talk`, `renew`; answers carry `ok` or `state`, and `say` for a message to show.
- Who gets what: each number and address has a four-character id (keyed, so it says nothing about the number). `decide` without `give` only shows the request and the list; with `give: [ids, 'mail']` it approves, and the card, the email and the open tab are all made from that list. The QR code carries such a list under its signature. No list means no number and no address.
