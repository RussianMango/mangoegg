// Accounts: signing in, and keeping each game's progress in the player's account. Loaded by every page and by the games.
// The games keep saving in the browser as before. This copies those saves to the account and brings them back on other devices,
// so a game still works signed out or offline. The database side is in account/setup.sql.
(() => {
  // From Supabase: Project Settings > API keys. Both are meant to be public. Never put the secret key here.
  // If these are empty, accounts are off and the Sign in link stays hidden.
  const PROJECT = { url: 'https://qjmcnlxodpeunmhsiijb.supabase.co', key: 'sb_publishable_so6XcfDOIC742XgHyqmysA_J9SwNZMH' };
  // Turn on once Supabase has an email service (Authentication > Emails > SMTP). Until then nobody can be sent a reset link.
  const EMAILS = false;

  // What is saved, by slot. Keys that belong together travel together. A new game needs its slots here and in setup.sql.
  const owl = n => ({ game: 'owl', name: `Night Owl, slot ${n}`, keys: ['night-owl-save-v2' + (n > 1 ? '-s' + n : '')], about: v => { const d = JSON.parse(v[0]); return `Wave ${d.wave || 1}, ${d.chips || 0} chips`; } });
  const GROUPS = {
    'owl-1': owl(1), 'owl-2': owl(2), 'owl-3': owl(3),
    line: { game: 'line', name: 'Phase Line campaign', keys: ['phaseline-campaign', 'phaseline-battle'], about: v => `Week ${JSON.parse(v[0]).turn}` },
  };
  const SESSION = 'mangoegg-session', SEEN = 'mangoegg-sync', on = !!(PROJECT.url && PROJECT.key);

  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch { return false; } };
  const parse = t => { try { return JSON.parse(t); } catch { return null; } };
  const session = () => on ? parse(read(SESSION)) : null;
  const locked = (name, fn) => navigator.locks ? navigator.locks.request('mangoegg-' + name, fn) : fn();

  // ---- talking to Supabase
  async function call(path, { method = 'POST', body, token, keepalive, wait = 15000 } = {}) {
    let r;
    try {
      r = await fetch(PROJECT.url + path, { method, keepalive, signal: AbortSignal.timeout?.(wait), body: body && JSON.stringify(body),
        headers: { apikey: PROJECT.key, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) } });
    } catch { throw Object.assign(new Error('offline'), { code: 'offline' }); }
    const out = parse(await r.text());
    if (!r.ok) throw Object.assign(new Error(out?.msg || out?.message || String(r.status)), { status: r.status, code: out?.error_code || out?.code });
    return out;
  }
  const keep = s => { const old = session(); write(SESSION, JSON.stringify({ access: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000, id: s.user.id, name: s.user.user_metadata?.name || old?.name || 'Player' })); };
  // Passes last an hour. One tab at a time renews, because each renewal cancels the pass before it.
  async function pass() {
    const fresh = () => { const s = session(); return s && s.until - Date.now() > 60000 ? s.access : null; };
    return fresh() || locked('pass', async () => {
      const s = session();
      if (!s) throw Object.assign(new Error('signed out'), { code: 'signed_out' });
      if (fresh()) return s.access;
      try { keep(await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refresh } })); }
      catch (e) {
        if (e.status !== 400 && e.status !== 401 && e.status !== 403) throw e;
        write(SESSION, null); show();
        throw Object.assign(new Error('signed out'), { code: 'signed_out' });
      }
      return session().access;
    });
  }
  const mine = async (path, o) => call(path, { ...o, token: await pass() });

  // ---- keeping saves in step
  // SEEN remembers, for each slot, the number of the account's copy this device last had and a fingerprint of it,
  // plus a fingerprint of the last save sent, in case it arrived without this device hearing back.
  // That tells apart "changed here", "changed on another device" and "both", and only "both" needs the player to choose.
  const seen = () => { const s = parse(read(SEEN)); return s?.slots ? s : { user: null, slots: {} }; };
  const mark = (id, slot, rev, print) => { const s = seen(); if (s.user !== id) return; s.slots[slot] = { rev, print, sent: print }; write(SEEN, JSON.stringify(s)); };
  const sending = (id, slot, print) => { const s = seen(); if (s.user !== id) return; s.slots[slot] = { rev: 0, ...s.slots[slot], sent: print }; write(SEEN, JSON.stringify(s)); };
  const local = slot => GROUPS[slot].keys.map(read);
  const pack = (slot, v) => Object.fromEntries(GROUPS[slot].keys.map((k, i) => [k, v[i]]));
  const unpack = (slot, data) => GROUPS[slot].keys.map(k => data[k] ?? null);
  const empty = v => v.every(x => x == null);
  function print(v) {
    const t = JSON.stringify(v); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36) + t.length.toString(36);
  }
  const changed = slot => { const v = local(slot), m = seen().slots[slot]; return m?.rev ? m.print !== print(v) : !empty(v); };
  // Brings a save from the account to this device. Puts the old one back if the browser has no room.
  function put(slot, v) {
    const keys = GROUPS[slot].keys, old = local(slot);
    if (keys.every((k, i) => write(k, v[i]))) return true;
    keys.forEach(k => write(k, null)); keys.forEach((k, i) => write(k, old[i])); return false;
  }
  // Sends one slot. False means another device has saved since, so the account's copy was left alone.
  async function send(slot, rev = seen().slots[slot]?.rev || 0, quick) {
    const id = session()?.id, v = local(slot), body = { p_slot: slot, p_data: pack(slot, v), p_rev: rev };
    const token = await pass(), before = seen().slots[slot]?.sent;
    sending(id, slot, print(v));
    const next = await call('/rest/v1/rpc/save_progress', { token, body, keepalive: quick && JSON.stringify(body).length < 60000 });
    if (next == null) { sending(id, slot, before); return false; }
    mark(id, slot, next, print(v)); return true;
  }
  const fetchSaves = (slots, wait) => mine(`/rest/v1/saves?select=slot,data,rev,saved_at&slot=in.(${slots})`, { method: 'GET', wait });
  const ours = (slot, row) => print(unpack(slot, row.data)) === seen().slots[slot]?.sent;
  const stuck = new Set();   // slots waiting for the player to choose, the next time the game starts

  async function push(slots, quick, small) {
    if (!session()) return;
    for (const slot of slots) {
      if (stuck.has(slot) || !changed(slot) || small && local(slot).join('').length > 30000) continue;
      try {
        if (await send(slot, undefined, quick)) continue;
        // The last send may have arrived without this device hearing back.
        const [row] = await fetchSaves([slot]);
        if (!(row && ours(slot, row) && await send(slot, row.rev))) stuck.add(slot);
      } catch (e) { if (e.code === 'offline' || e.code === 'signed_out') return; console.warn('Not saved to the account:', slot, e.message); }
    }
  }

  // Before a game starts: fetch what other devices saved, then hand over. Never holds the game up for long.
  async function pull(slots) {
    const id = session().id, rows = await fetchSaves(slots, 6000), asks = [];
    for (const slot of slots) {
      const row = rows.find(r => r.slot === slot), m = seen().slots[slot], here = local(slot);
      if (!row) { if (m) { const s = seen(); delete s.slots[slot]; write(SEEN, JSON.stringify(s)); } continue; }   // nothing there yet: push sends ours
      const there = unpack(slot, row.data);
      if (print(there) === print(here)) mark(id, slot, row.rev, print(here));
      else if (m?.rev === row.rev) continue;   // only this device changed
      else if (ours(slot, row)) mark(id, slot, row.rev, m.sent);   // the account has this device's last send
      else if (!changed(slot)) { if (put(slot, there)) mark(id, slot, row.rev, print(there)); }   // only another device changed
      else asks.push({ slot, row, here, there });
    }
    return asks;
  }
  async function settle({ slot, row, here, there }) {
    const id = session()?.id;
    if (await choose(GROUPS[slot], here, there, row.saved_at) === 'there') { if (put(slot, there)) mark(id, slot, row.rev, print(there)); }
    else if (!await send(slot, row.rev).catch(() => false)) stuck.add(slot);
  }
  let going = false;
  async function start(game) {
    if (going || !on) return;
    going = true;
    const slots = Object.keys(GROUPS).filter(s => GROUPS[s].game === game);
    let ready = false;
    if (session()) try { for (const a of await pull(slots)) await settle(a); ready = true; } catch (e) { console.warn('Playing from this device\u2019s saves:', e.message); }
    let busy = Promise.resolve();
    const tick = (quick, small) => { busy = busy.then(() => push(slots, quick, small)).catch(() => {}); };
    if (ready) tick();
    let beat = 0; setInterval(() => tick(false, ++beat % 3), 10000);   // big saves, such as a battle, go every half minute
    document.addEventListener('visibilitychange', () => { if (document.hidden) setTimeout(() => tick(true)); });
    addEventListener('pagehide', () => { for (const s of slots) if (session() && !stuck.has(s) && changed(s)) send(s, undefined, true).catch(() => {}); });
  }

  // Two different saves: the player picks. Drawn here so it looks the same in every game.
  function choose(group, here, there, when) {
    const about = v => { try { return empty(v) ? 'No save' : group.about(v); } catch { return 'A saved game'; } };
    return new Promise(done => {
      const host = document.createElement('div'), root = host.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>
dialog{width:min(520px,calc(100vw - 32px));box-sizing:border-box;padding:28px;border:0;border-radius:6px;background:#4b1d9c;color:#fff6e6;font:17px/1.5 Inter,system-ui,sans-serif}
dialog::backdrop{background:#120725e0}h2{margin:0 0 8px;font:700 30px/1.1 "Pixelify Sans",Inter,sans-serif}p{margin:0 0 20px}
button{display:block;width:100%;min-height:64px;margin-top:12px;padding:10px 18px;border:2px solid #b79be8;border-radius:4px;background:#2d1163;color:inherit;font:inherit;text-align:left;cursor:pointer}
button:hover{background:#3a1880}button:focus-visible{outline:3px solid #ffd98a;outline-offset:2px}b,span{display:block}span{color:#d9caf2}</style>
<dialog aria-labelledby="t"><h2 id="t">Which save do you want?</h2><p></p><button value="there"><b>From your account</b><span></span></button><button value="here"><b>From this device</b><span></span></button></dialog>`;
      const box = root.querySelector('dialog'), [a, b] = root.querySelectorAll('span');
      root.querySelector('p').textContent = `${group.name} was played on this device and on another one. The save you don\u2019t pick is replaced.`;
      a.textContent = `${about(there)}. Saved ${new Date(when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`;
      b.textContent = about(here);
      for (const type of ['keydown', 'keyup', 'pointerdown', 'mousedown', 'touchstart', 'click']) host.addEventListener(type, e => e.stopPropagation());
      box.addEventListener('cancel', e => e.preventDefault());
      box.addEventListener('close', () => { if (host.isConnected && !box.returnValue) box.showModal(); });   // Esc twice can close a dialog anyway
      for (const el of root.querySelectorAll('button')) el.onclick = () => { host.remove(); done(el.value); };
      document.body.append(host); box.showModal();
    });
  }

  // ---- the account itself
  // On signing in, this device's progress goes up where the account has none. Saves another player left in their own account come off.
  async function begin(s) {
    keep(s);
    const old = seen();
    if (old.user !== s.user.id) {
      if (old.user) for (const slot in old.slots) if (GROUPS[slot] && !changed(slot)) GROUPS[slot].keys.forEach(k => write(k, null));
      write(SEEN, JSON.stringify({ user: s.user.id, slots: {} }));
    }
    show(); await push(Object.keys(GROUPS)); stuck.clear();
  }
  const account = {
    on, emails: EMAILS, groups: GROUPS, session,
    async create(name, email, password) {
      if (!await call('/rest/v1/rpc/name_free', { body: { p_name: name } })) throw Object.assign(new Error('taken'), { code: 'name_taken' });
      const s = await call('/auth/v1/signup', { body: { email, password, data: { name } } });
      if (!s.access_token) return false;   // Supabase wants the email confirmed first
      await begin(s); return true;
    },
    signIn: async (email, password) => begin(await call('/auth/v1/token?grant_type=password', { body: { email, password } })),
    // Saves that are safely in the account leave this device, so the next player starts clean. Returns the ones that stayed.
    async signOut() {
      const all = Object.keys(GROUPS); await push(all); stuck.clear();
      const left = all.filter(changed);
      try { await mine('/auth/v1/logout?scope=local', {}); } catch {}
      for (const slot of all) if (!left.includes(slot)) GROUPS[slot].keys.forEach(k => write(k, null));
      write(SESSION, null); write(SEEN, null); show();
      return left.map(s => GROUPS[s].name);
    },
    // One of the forum's functions, in forum/setup.sql. Reading works signed out.
    rpc: (name, body = {}) => (session() ? mine : call)('/rest/v1/rpc/' + name, { body }),
    async saves() { await push(Object.keys(GROUPS)); return mine('/rest/v1/saves?select=slot,saved_at', { method: 'GET' }); },
    waiting: () => Object.keys(GROUPS).filter(changed),
    password: password => mine('/auth/v1/user', { method: 'PUT', body: { password } }),
    forgot: email => call('/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { body: { email } }),
    // The link in a reset email opens the account page with a pass in the address.
    async fromLink() {
      const h = new URLSearchParams(location.hash.slice(1)), access_token = h.get('access_token');
      if (!access_token) return null;
      history.replaceState(null, '', location.pathname);
      const user = await call('/auth/v1/user', { method: 'GET', token: access_token });
      await begin({ access_token, refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600, user });
      return h.get('type');
    },
    async remove() { await mine('/rest/v1/rpc/delete_account', { body: {} }); write(SESSION, null); write(SEEN, null); show(); },
  };
  // The link in the site's header: Sign in, or the player's name.
  function show() { for (const a of document.querySelectorAll('[data-account]')) { a.hidden = !on; a.textContent = session()?.name || 'Sign in'; } }
  addEventListener('storage', e => { if (e.key === SESSION) show(); });
  // The browser may drop what a game sends as its page closes, so the site's own pages send what is left. That never replaces a newer save.
  document.addEventListener('DOMContentLoaded', () => { show(); if (document.querySelector('[data-account]') && !document.getElementById('saves')) push(Object.keys(GROUPS)); });
  globalThis.mangoAccount = account; globalThis.mangoSync = { start };
})();
