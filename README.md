# Dossier M. Arts: web-app

A Dutch Murdoku app for the phone, with the same 25 cases as the booklet. It has no framework and no build step.

| File | What |
|---|---|
| `index.html` | The page |
| `app.css` | Layout (mobile first, light and dark) |
| `app.js` | All logic: case cabinet, puzzle screen, onboarding, rules, settings |
| `data.js` | **Generated** by `../maak_webapp.py` from `../puzzles.json` (do not edit by hand) |
| `../stijl_web.py` | The drawings for the app (floors, objects, walls, room names). Separate from `../stijl.py`, which belongs to the printed booklet |
| `sw.js`, `manifest.webmanifest`, `iconen/` | Installing on the home screen and working offline |
| `robots.txt` | Keeps search engines out |

Regenerate after changing the puzzles: `python3 ../maak_webapp.py`.
Test locally: `python3 -m http.server 8080` inside this folder.

Privacy: the app contains only first names, colours and letters of people, with no descriptions.
Progress is stored only in the browser of the phone (localStorage `dossier-marts-v1`).
