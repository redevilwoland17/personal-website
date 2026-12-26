# mordar.ski

`content/site.json` holds the words. Push to `main` and Vercel rebuilds https://mordar.ski/ (free Hobby plan, no dependencies, settings in `vercel.json`).

- New papers arrive by themselves from arXiv and Crossref. To add a talk or an article, open the private page (its link is in Marcel's inbox), then Talks and press, and paste the link. His phone numbers and email addresses for the contact card are on the same page.
- Try it locally: `node backend/dev.mjs`, then open http://localhost:8200/
- Test the exchange: `node backend/test.mjs`
- A new portrait: replace the pictures described in `CLAUDE.md` under Pictures, keeping their names, then run `python3 src/portrait.py`.
- The script behind the exchange lives in Marcel's Google account (script.google.com, project "mordar.ski"). After changing `backend/Code.gs`, paste it there and choose Deploy, Manage deployments, Edit, New version; the address stays the same.
- If the exchange ever seems stuck, run `check` in that project (function menu, then Run). It tries contacts, mail, arXiv, Crossref and the rest without changing anything and writes what it found to the log.
