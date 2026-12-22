// Direct online play, for when the game runs on an ordinary website. It offers the same calls as claude.ai's room, so
// net.js cannot tell the difference. Every player connects straight to every other player. PeerJS's public server only
// introduces them: whoever holds the game's code keeps a "door" open there, and the door hands a newcomer the list of
// players to call. If the door's keeper leaves, another player opens it again.
const DOOR = 'phaseline-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MOST = 4, LIMIT = 8000, SILENT = 7000;
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => LETTERS[n % LETTERS.length]).join('');
export const tidyCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const okCode = s => /^[A-HJKMNP-Z2-9]{6}$/.test(s), okId = s => typeof s === 'string' && /^pl-[a-f0-9]{20}$/.test(s), fail = code => Object.assign(new Error(code), { code });
const newId = () => 'pl-' + Array.from(crypto.getRandomValues(new Uint8Array(10)), n => n.toString(16).padStart(2, '0')).join('');

let library; const load = () => library ??= globalThis.Peer ? Promise.resolve(globalThis.Peer) : new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../lib/peerjs.min.js', import.meta.url); s.onload = () => ok(globalThis.Peer); s.onerror = () => { library = null; no(fail('offline')); }; document.head.append(s); });
// Registers a name with the introduction server.
const register = (Peer, id, options) => new Promise((ok, no) => { const p = new Peer(id, options), t = setTimeout(() => { p.destroy(); no(fail('offline')); }, 12000); p.once('open', () => { clearTimeout(t); ok(p); }); p.once('error', e => { clearTimeout(t); p.destroy(); no(fail(e?.type === 'unavailable-id' ? 'taken' : 'offline')); }); });
const plain = o => o && typeof o === 'object' && !Array.isArray(o);

class Room {
  constructor(Peer, me, code, options, mine = {}) { Object.assign(this, { Peer, me, code, options, links: new Map(), mine, topics: [], watchers: [], door: null, left: false, queued: false });
    me.on('connection', c => { if (this.left || c.metadata?.code !== code || !okId(c.peer) || (!this.links.has(c.peer) && this.links.size >= MOST - 1)) { c.on('open', () => c.close()); return; } this.attach(c); });
    me.on('disconnected', () => setTimeout(() => { if (!this.left && me.disconnected && !me.destroyed) me.reconnect(); }, 2000)); me.on('error', () => {});
    this.beat = setInterval(() => this.pulse(), 1000); this.bye = () => this.leave(); addEventListener('pagehide', this.bye); }
  call(id) { if (!okId(id) || id === this.me.id || this.links.has(id) || this.links.size >= MOST - 1) return; const c = this.me.connect(id, { metadata: { code: this.code }, serialization: 'json', reliable: true }); if (c) this.attach(c, this.me.id); }
  // If two players call each other at once, both keep the call made by the higher id.
  attach(c, by = c.peer) { const old = this.links.get(c.peer); if (old && by < old.by && (this.here(old) || Date.now() - old.born < 8000)) { c.on('open', () => c.close()); return; } const L = { by, c, presence: null, seen: Date.now(), born: Date.now(), keeper: false }; this.links.set(c.peer, L); if (old) { L.presence = old.presence; L.text = old.text; old.c.close(); }
    c.on('open', () => { L.seen = Date.now(); this.write(L, this.hello()); }); c.on('data', m => { if (this.links.get(c.peer) === L) this.read(c.peer, L, m); }); const drop = () => { if (this.links.get(c.peer) !== L) return; this.links.delete(c.peer); this.changed(); }; c.on('close', drop); c.on('error', drop); }
  hello() { return { p: this.mine, k: this.door ? 1 : 0, l: [...this.links].filter(([, L]) => L.presence).map(([id]) => id) }; }
  write(L, m) { if (!L.c.open) return; if (m.t && L.c.dataChannel?.bufferedAmount > 150000) return; try { L.c.send(m); } catch { /* closing */ } } // a slow line skips frames instead of falling ever further behind
  read(id, L, m) { if (!plain(m)) return; const was = this.here(L); L.seen = Date.now(); if (m.bye) { L.c.close(); this.links.delete(id); this.changed(); return; }
    if (plain(m.p)) { if (JSON.stringify(m.p).length > LIMIT) return; const s = JSON.stringify(m.p); L.keeper = !!m.k; if (s !== L.text) { L.text = s; L.presence = Object.freeze(m.p); this.changed(); } else if (!was) this.changed(); if (Array.isArray(m.l)) for (const o of m.l.slice(0, 8)) if (okId(o) && this.me.id > o) this.call(o); } // fills in any missing link
    if (typeof m.t === 'string' && L.presence) for (const [t, f] of [...this.topics]) if (t === m.t) f({ topic: t, data: m.d, ...this.stamp(id) }); }
  here(L) { return !!L.presence && Date.now() - L.seen < SILENT; }
  stamp(id) { return { peer: id, by: null, isMe: id === this.me.id, sameTab: id === this.me.id, kind: 'viewer', guest: false }; }
  pulse() { if (this.left) return; let quiet = false; for (const [id, L] of this.links) { this.write(L, this.hello()); const h = this.here(L); if (L.was && !h) quiet = true; L.was = h; if (!h && Date.now() - Math.max(L.seen, L.born) > 25000) { this.links.delete(id); L.c.close(); quiet = true; } } if (quiet) this.changed(); this.keepDoor(); }
  // The lowest id among those present keeps the door when nobody else does.
  async keepDoor() { if (this.door || this.opening || this.left) return; const on = [...this.links].filter(([, L]) => this.here(L)); if (on.some(([, L]) => L.keeper) || on.some(([id]) => id < this.me.id)) { this.orphan = 0; return; } if ((this.orphan = (this.orphan || 0) + 1) < 3) return; this.orphan = 0; try { await this.openDoor(); } catch { /* the old name is still held; try again shortly */ } }
  async openDoor() { this.opening = true; try { const d = await register(this.Peer, DOOR + this.code, this.options); if (this.left) return d.destroy(); this.door = d; d.on('connection', c => c.on('open', () => { const on = [...this.links].filter(([, L]) => this.here(L)).map(([id]) => id); c.send(on.length >= MOST - 1 ? { full: 1 } : { l: [this.me.id, ...on] }); setTimeout(() => c.close(), 4000); })); d.on('disconnected', () => setTimeout(() => { if (!this.left && d.disconnected && !d.destroyed) d.reconnect(); }, 2000)); d.on('error', e => { if (e?.type === 'unavailable-id') { d.destroy(); if (this.door === d) this.door = null; } }); } finally { this.opening = false; } }
  changed() { if (this.queued || this.left) return; this.queued = true; setTimeout(() => { this.queued = false; if (this.left) return; const peers = this.peers(); for (const f of [...this.watchers]) f({ peers, joined: [], left: [], updated: [] }); }, 16); }

  // ---- the same calls as claude.ai's room
  peers() { return [{ ...this.stamp(this.me.id), presence: this.mine }, ...[...this.links].filter(([, L]) => this.here(L)).map(([id, L]) => ({ ...this.stamp(id), presence: L.presence }))]; }
  presence(patch) { const next = { ...this.mine }; for (const k in patch) patch[k] === null ? delete next[k] : next[k] = patch[k]; this.mine = next; if (!this.telling) { this.telling = true; setTimeout(() => { this.telling = false; for (const L of this.links.values()) this.write(L, this.hello()); }, 30); } this.changed(); return Promise.resolve(); }
  emit(t, d) { for (const L of this.links.values()) this.write(L, { t, d }); return Promise.resolve(); }
  on(t, f) { const e = [t, f]; this.topics.push(e); return () => { this.topics = this.topics.filter(q => q !== e); }; }
  onPeers(f) { this.watchers.push(f); this.changed(); return () => { this.watchers = this.watchers.filter(q => q !== f); }; }
  leave() { if (this.left) return Promise.resolve(); for (const L of this.links.values()) this.write(L, { bye: 1 }); this.left = true; clearInterval(this.beat); removeEventListener('pagehide', this.bye); this.door?.destroy(); setTimeout(() => this.me.destroy(), 400); return Promise.resolve(); }
}

// Asks the door who is playing.
const knock = (me, code) => new Promise((ok, no) => { let done = false; const c = me.connect(DOOR + code, { serialization: 'json', reliable: true }), end = (f, v) => { if (done) return; done = true; clearTimeout(t); me.off('error', bad); f(v); setTimeout(() => c.close(), 200); }, bad = e => end(no, fail(e?.type === 'peer-unavailable' ? 'not_found' : 'failed')), t = setTimeout(() => end(no, fail('failed')), 20000); me.on('error', bad); c.on('error', () => end(no, fail('failed'))); c.on('data', m => m?.full ? end(no, fail('full')) : end(ok, Array.isArray(m?.l) ? m.l.filter(okId).slice(0, MOST - 1) : [])); });

export function direct(options) { let room = null; return { direct: true, get code() { return room?.code; }, connected: () => navigator.onLine !== false, peers: () => room && !room.left ? room.peers() : [], presence: async () => {}, onPeers() {}, onConnection() {},
  async join(text, host, mine) { const code = tidyCode(text); if (!okCode(code)) throw fail('not_found'); const Peer = await load(), me = await register(Peer, newId(), options); let r = null;
    try { if (host) { r = new Room(Peer, me, code, options, mine); await r.openDoor(); } else { const ids = await knock(me, code); if (!ids.length) throw fail('not_found'); r = new Room(Peer, me, code, options, mine); for (const id of ids) r.call(id); const until = Date.now() + 20000; while (![...r.links.values()].some(L => r.here(L))) { if (Date.now() > until || !r.links.size) throw fail('failed'); await new Promise(f => setTimeout(f, 60)); } } } catch (e) { if (r) r.leave(); else me.destroy(); throw e; }
    return room = r; } }; }
