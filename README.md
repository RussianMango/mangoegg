# MangoEgg

The MangoEgg website and its games, Night Owl and Phase Line, made by RussMango.

- `index.html`: the site. Add devlog entries at the top of the `LOG` list.
- `play/`: Night Owl. Patch notes are in `play/patch-notes.js`.
- `phase-line/`: Phase Line, a 3D strategy game with online co-op. It has its own README and tests.

- `dev-room/`: a library of games in progress, behind a password. `room.js` draws the room. `files/` and `lock.json` are encrypted and made by `dev-room/publish.mjs`, so don't edit them. Never commit the password or an unencrypted build.
- `download/NightOwl.exe`: the Windows app. Every time it opens, it gets the newest `play/` files from the `main` branch.
- `desktop/`: the source of the Windows app. Run `desktop/build.sh` only after changing something in `desktop/`.

The site itself has no build step. To run it locally: `python3 -m http.server`, then open http://localhost:8000

Keep this repository public and keep its name: installed copies look for updates here.
