# MangoEgg

The MangoEgg website and its game, Night Owl, made by RussMango.

- `index.html`: the site. Add devlog entries at the top of the `LOG` list.
- `play/`: the game. Patch notes are in `play/patch-notes.js`.

- `download/NightOwl.exe`: the Windows app. Every time it opens, it gets the newest `play/` files from the `main` branch.
- `desktop/`: the source of the Windows app. Run `desktop/build.sh` only after changing something in `desktop/`.

The site itself has no build step. To run it locally: `python3 -m http.server`, then open http://localhost:8000

Keep this repository public and keep its name: installed copies look for updates here.
