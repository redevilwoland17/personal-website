# mordar.ski

Marcel Mordarski's site: one sheet of paper and one pen. A portrait made of short strokes stays in view on the right and redraws itself as the words pass on the left: a figure for each paper, a fund, two shores; then his portrait again, light on dark, beside the contact form. No framework, no dependencies, no paid service. The yardstick for restraint is ventu.tech.

## Rules
- British English everywhere: copy, comments, documentation.
- Clean before clever. Flat ground, one typeface, black and white, and red for the one thing that stands out. No glow, no gradients, no landscapes, nothing mystical.
- Very little text. No captions, read-outs or explanations on the drawings. A section gets a title, its links and at most one line that asks the visitor to do something.
- Every drawing is something a physicist or an investor would draw, and is correct: standard notation, real models or real data, noted in the code. No stock quantum imagery (atoms, cats, Bloch spheres, chandeliers) and no quotations of Dalí. The only nod to him is the double image: a portrait from afar, nothing but strokes up close.
- Nothing that needs regular care: no diary, no "where I am", no news.
- LinkedIn belongs to the title page, not to venture capital. The venture section holds the Creator Fund profile and the invitation to founders, nothing else.
- Never in this repository or in any page: his phone number, private email address, tokens or keys. They live in the Apps Script's Script Properties.
- Facts come from his CV or a page that can be linked. "Sparsity for Free" (NeurIPS) and "Learnt Attacks on Quantum Key Distribution" (arXiv) are one piece of work: list it once.
- Never scroll-jack. Respect `prefers-reduced-motion`; the page must read well without WebGL and without JavaScript (his photograph stands in for the drawing).

## Where things are
- `content/site.json`: every fact, link and biography. Change words here and nowhere else. A profile with `"url": null` stays hidden. Imperial waits under `later`: on 26 December 2026 its page was not visible to the public (404); move it to `url` once it opens without signing in.
- `build.mjs`: turns it into `dist/` (`node build.mjs`) or a private preview in `preview/` (`--preview`).
- `src/strokes.js`: the pen (raw WebGL2), the portrait and all figures. `src/portrait.js`: the portrait's tones, written by `src/portrait.py`. `src/site.js`: which drawing is shown, scroll and pointer. `src/exchange.js`: the contact form. `src/me.js`: his private QR page. `src/style.css`: all styles. `src/sw.js`: offline.
- `/llms.txt` and the `.md` pages are for AI agents, which look for them by themselves; people are not sent there.
- `backend/Code.gs`: the Google Apps Script behind the form and the approvals. `node backend/test.mjs` tests it; `node backend/dev.mjs` runs the whole site at localhost:8200 with stand-ins for Google.

## The drawings
- Portrait: each stroke is a BB84 pulse in one of its four polarisations, drawn by lot; its weight carries the tone. The pointer is the eavesdropper: it guesses a basis for every pulse it touches, half the guesses turn the pulse by 45 degrees, and half of those are errors, in red.
- Research, one figure per paper (`figure` in `site.json`, scroll or point at a title): `labs` a laboratory inside a laboratory; `rounds` key rounds and position checks in space and time, where a prover in the wrong place answers late; `attack` the copying network of Bužek, Braunstein, Hillery and Bruß; `crowd` Kuramoto phases and their anomalies; `icosian` a Hamiltonian cycle on the graph of the dodecahedron (a click gives another). A paper without a figure, such as one that arrives by itself from arXiv, gets `pulses`.
- Venture: `fund`, forty companies with outcomes drawn from real financings on a linear scale; the thin line is money back. A click deals another fund.
- Diplomacy: `shores`, two shores that turn at their own pace and lock from the third bridge on (Adler).
- Contact: the portrait again; its strokes fall into line as the form fills, and fully once he has said yes.

## Design tokens
- `--paper #f3f3f1`, `--ink #111214`, `--red #d4213d`; inside `.dark` paper and ink change places and red is `#ea3a52`.
- Type: Jost, 500 for names, titles and links, 400 for the rest. Nothing below 15px on a laptop. Sizes follow the window through the root font size.
- Square corners, one-pixel rules, no shadows. Words left, drawing right; on phones the drawing stays on top and the words pass beneath it. Buttons 44px or taller.

## Pictures
- `static/portrait-cut.webp`: the cut-out photograph in grey, the source of the portrait and its stand-in. After changing it, run `python3 src/portrait.py`.
- `static/card-photo.jpg` (inside the contact card, keep under 10 kB), `static/portrait-night.jpg` and `static/portrait-stage.jpg` (press downloads, listed under `press` in `site.json`), `static/og.jpg` (link preview, 1200 by 630). The face is never retouched; only the background was replaced.
- `static/icon.svg`: the four polarisations, one of them red. The PNG icons come from it.

## Data
- paper: `{ title, venue, url, figure }`; bridge: `{ label, when }`; profile: `{ label, what, url }`.
- API (`api` in `site.json`): GET `?a=feed` gives `{ papers }`. POST JSON as text/plain: `ask`, `state`, `decide`, `me`, `set`, `renew`; answers carry `ok` or `state`, and `say` for a message to show.
