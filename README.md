# MangoEgg

The MangoEgg website and its games, made by RussMango.

- `index.html`: the home page. `games/` has a page for each game, `site.css` the look of them all, and `img/` their pictures.
- `updates.js`: every game's updates. Add new ones at the top of the `LOG` list, and they show on the home page and the game's page.
- Pix Life isn't out yet: its page has screenshots and a "Coming soon" button. Don't link to a playable version.
- `play/`: Night Owl. Patch notes are in `play/patch-notes.js`.
- `phase-line/`: Phase Line, a 3D strategy game with online co-op. It has its own README and tests.

- `dev-room/`: a library of games in progress, behind a password. `room.js` draws the room. `files/` and `lock.json` are encrypted and made by `dev-room/publish.mjs`, so don't edit them. Never commit the password or an unencrypted build.
- `download/NightOwl.exe`: the Windows app. Every time it opens, it gets the newest `play/` files from the `main` branch.
- `desktop/`: the source of the Windows app. Run `desktop/build.sh` only after changing something in `desktop/`.

The site itself has no build step. To run it locally: `python3 -m http.server`, then open http://localhost:8000

Keep this repository public and keep its name: installed copies look for updates here.
