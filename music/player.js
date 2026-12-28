// Plays the songs in songs/, and keeps the page, the picture and the phone's lock screen in step with them.
{
  const $ = id => document.getElementById(id), audio = $('audio'), seek = $('seek'), vol = $('vol'), g = $('scene').getContext('2d');
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const KEY = 'mango-music', still = matchMedia('(prefers-reduced-motion: reduce)');
  let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  const keep = what => { Object.assign(kept, what); try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { } };
  let now = null, held = false, played = [], turn = 0, beat = 0;   // held = the seek bar is being dragged. played = songs shuffle has had

  const rows = SONGS.map(song => {
    const li = document.createElement('li'), b = document.createElement('button'), pic = document.createElement('canvas'), words = document.createElement('span'), name = document.createElement('b'), about = document.createElement('small'), time = document.createElement('time');
    pic.width = pic.height = 24; pic.getContext('2d').drawImage(sleeveOf(song), 0, 0); pic.setAttribute('aria-hidden', 'true');
    name.textContent = song.name; about.textContent = song.about; time.textContent = clock(song.time);
    b.type = 'button'; b.onclick = () => { if (song !== now) choose(song, true); else toggle(); };
    words.append(name, about); b.append(pic, words, time); li.append(b); $('list').append(li); return b;
  });

  const length = () => Number.isFinite(audio.duration) ? audio.duration : now.time;
  const fill = input => input.style.setProperty('--p', `${(input.value - input.min) / (input.max - input.min) * 100}%`);
  function showTime(at = audio.currentTime) {
    $('at').textContent = clock(at); $('long').textContent = clock(length());
    if (!held) seek.value = at / length() * 1000; fill(seek); seek.setAttribute('aria-valuetext', `${clock(at)} of ${clock(length())}`);
  }
  function paint() { const at = audio.currentTime / length(); paintScene(g, now, turn, audio.paused && !audio.currentTime ? null : Math.min(1, at), beat); }

  function start() {
    $('oops').hidden = true;
    audio.play().catch(e => { if (e.name !== 'AbortError' && e.name !== 'NotAllowedError') $('oops').hidden = false; });
  }
  const toggle = () => { if (audio.paused) { if (audio.error) audio.load(); start(); } else audio.pause(); };
  function choose(song, go) {
    now = song; audio.src = `songs/${song.id}.mp3`; keep({ song: song.id }); history.replaceState(null, '', `#${song.id}`);
    $('name').textContent = song.name; $('about').textContent = song.about; $('oops').hidden = true;
    rows.forEach((b, i) => { if (SONGS[i] === song) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    if ('mediaSession' in navigator) {
      const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = c.height = 480; k.imageSmoothingEnabled = false; k.drawImage(sleeveOf(song), 0, 0, 480, 480);
      navigator.mediaSession.metadata = new MediaMetadata({ title: song.name, artist: 'Pix Life', album: 'MangoEgg', artwork: [{ src: c.toDataURL(), sizes: '480x480', type: 'image/png' }] });
    }
    showTime(0); paint(); if (go) start();
  }
  function step(by) {
    let to = SONGS[(SONGS.indexOf(now) + by + SONGS.length) % SONGS.length];
    if (kept.shuffle) {
      if (by < 0) { if (played.length) to = played.pop(); }
      else { played.push(now); let left = SONGS.filter(s => s !== now && !played.includes(s)); if (!left.length) { played = [now]; left = SONGS.filter(s => s !== now); } to = left[Math.floor(Math.random() * left.length)]; }
    }
    choose(to, true);
  }
  const back = () => { if (audio.currentTime > 3) { audio.currentTime = 0; start(); } else step(-1); };

  $('play').onclick = toggle; $('next').onclick = () => step(1); $('back').onclick = back;
  for (const id of ['shuffle', 'again']) {
    const show = () => { $(id).setAttribute('aria-pressed', String(!!kept[id])); audio.loop = !!kept.again; };
    $(id).onclick = () => { keep({ [id]: !kept[id] }); played = []; show(); }; show();
  }
  seek.oninput = () => { held = true; showTime(seek.value / 1000 * length()); };
  seek.onchange = () => { audio.currentTime = seek.value / 1000 * length(); held = false; showTime(); paint(); };
  audio.volume = .5; if (audio.volume !== .5) $('volbox').hidden = true;   // iPhones only have their own volume buttons
  vol.value = kept.volume ?? 80; vol.oninput = () => { audio.volume = (vol.value / 100) ** 1.6; fill(vol); keep({ volume: +vol.value }); }; vol.oninput();

  const state = () => {
    document.body.classList.toggle('playing', !audio.paused); $('play').setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing'; paint();
  };
  audio.onplay = audio.onpause = state; audio.ontimeupdate = audio.onloadedmetadata = () => { if (!held) showTime(); };
  audio.onended = () => step(1);
  audio.onerror = () => { $('oops').hidden = false; state(); };
  if ('mediaSession' in navigator) for (const [what, does] of [['play', start], ['pause', () => audio.pause()], ['previoustrack', back], ['nexttrack', () => step(1)], ['seekto', d => { audio.currentTime = d.seekTime; }]]) try { navigator.mediaSession.setActionHandler(what, does); } catch { }
  addEventListener('keydown', e => { if (e.key === ' ' && !e.target.closest('button, a, input')) { e.preventDefault(); toggle(); } });
  addEventListener('hashchange', () => { const s = SONGS.find(s => `#${s.id}` === location.hash); if (s && s !== now) choose(s, !audio.paused); });

  choose(SONGS.find(s => `#${s.id}` === location.hash) ?? SONGS.find(s => s.id === kept.song) ?? SONGS[0], false);
  let last = 0;
  requestAnimationFrame(function frame(t) {
    requestAnimationFrame(frame); if (t - last < 80 || audio.paused || still.matches) return;
    const dt = Math.min(.2, (t - last) / 1000); last = t; turn += dt * 3.5; beat += dt * 2.4; paint();
  });
}
