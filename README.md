# MangoEgg

The MangoEgg website and its games, made by RussMango.

- `index.html`: the home page. `games/` has a page for each game, `site.css` the look of them all, and `img/` their pictures.
- `updates.js`: every game's updates. Add new ones at the top of the `LOG` list, and they show on the home page and the game's page.
- Pix Life isn't out yet: its page has screenshots and a "Coming soon" button. Don't link to a playable version.
- `music/`: the music from Pix Life, for anyone to listen to. `songs/` are recordings of the game's own tunes, `scene.js` has the list of songs, their covers and the picture, and `player.js` plays them. A new song needs its mp3 and a line in `SONGS`.
- `play/`: Night Owl. Patch notes are in `play/patch-notes.js`.
- `grand-prix/`: Grand Prix team boss, a racing management game. Plain scripts in `js/`, no build step. Its save (`gpboss2`) stays in the browser and is not in player accounts yet. The circuit outlines in `js/tracks.js` are from f1-circuits (MIT, licence in the file).
- `phase-line/`: Phase Line, a 3D strategy game with online co-op. It has its own README and tests.

- `account.js` and `account/`: player accounts, in the Supabase project "mangoegg". Every page and game loads `account.js`, which copies each game's saves to the player's account and back. `account/setup.sql` is the whole database. A new game needs its save keys in `GROUPS` in `account.js`, its slots in `setup.sql`, and `mangoSync.start('its name')` before it reads a save. The key in `account.js` is meant to be public; never commit the secret one.
  - `forum/`: the forum, for signed-in players, with `forum/setup.sql` for its part of the database. Moderators are the players with `is_mod` set in `profiles`; they can delete anything and block people.
  - Supabase's own email service only writes to the project's team, so "Confirm email" is off and there are no reset links. After adding an email service (SMTP) in Supabase, set `EMAILS` to true.
  - The Windows app doesn't have accounts: it only gets the files in `play/`.
- `dev-room/`: a library of games in progress, behind a password. `room.js` draws the room. `files/` and `lock.json` are encrypted and made by `dev-room/publish.mjs`, so don't edit them. Never commit the password or an unencrypted build.
- `download/NightOwl.exe`: the Windows app. Every time it opens, it gets the newest `play/` files from the `main` branch.
- `desktop/`: the source of the Windows app. Run `desktop/build.sh` only after changing something in `desktop/`.

The site itself has no build step. To run it locally: `python3 -m http.server`, then open http://localhost:8000

Keep this repository public and keep its name: installed copies look for updates here.
