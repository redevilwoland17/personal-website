# mordar.ski

`content/site.json` holds the words. Push to `main` and Vercel rebuilds https://mordar.ski/ (free Hobby plan, no dependencies, settings in `vercel.json`).

- Try it locally: `node backend/dev.mjs`, then open http://localhost:8200/
- Test the exchange: `node backend/test.mjs`
- A portrait: put `portrait.jpg` (square, 1200px or more) in `static/` and set `"portrait": "portrait.jpg"` in `content/site.json`. It appears in the pupil on the card and as a download on the press page.
- The script behind the exchange lives in Marcel's Google account (script.google.com, project "mordar.ski"). After changing `backend/Code.gs`, paste it there and choose Deploy, Manage deployments, Edit, New version; the address stays the same.
