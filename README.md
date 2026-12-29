# mordar.ski

`content/site.json` holds the words. Push to `main` and Vercel rebuilds https://mordar.ski/ (free Hobby plan, no dependencies, settings in `vercel.json`). The domain is at Porkbun, which also forwards https://marcel.mordar.ski/ here, page by page (URL forwarding). https://leszek.mordar.ski/ is his father's: a DNS record there leads to the repository `leszek`, hosted by GitHub Pages.

- New papers arrive by themselves from arXiv and Crossref. To add a talk, an article or a post, open https://mordar.ski/add/ and paste the link; it asks for Marcel's private link once on each device. His phone numbers and email addresses are on his private page, https://mordar.ski/me/.
- His page at Imperial (https://www.doc.ic.ac.uk/~mm5925/) takes its words from this site by itself.
- Try it locally: `node backend/dev.mjs`, then open http://localhost:8200/
- Test the exchange: `node backend/test.mjs`
- New portraits: replace the pictures described in `CLAUDE.md` under Pictures, keeping their names, then run `python3 src/portrait.py` and `python3 src/icon.py`.
- The script behind the exchange lives in Marcel's Google account (script.google.com, project "mordar.ski"). After changing `backend/Code.gs`, paste it there and choose Deploy, Manage deployments, Edit, New version; the address stays the same.
- If the exchange ever seems stuck, run `check` in that project (function menu, then Run). It tries contacts, mail, arXiv, Crossref and the rest without changing anything and writes what it found to the log.
