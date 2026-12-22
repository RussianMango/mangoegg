// The way round for players whose networks block direct connections. Messages travel over ordinary secure web sockets
// through free public MQTT services. Their topic and their encryption key both come from the game code, so
// the services, and anyone listening there, see only scrambled bytes.
const HOSTS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], BIG = 60000;
const enc = new TextEncoder(), dec = new TextDecoder(), hex = b => Array.from(b, n => n.toString(16).padStart(2, '0')).join('');

// ---- just enough MQTT 3.1.1: connect, subscribe to one topic, publish without receipts, stay awake
const text = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (head, ...parts) => { const n = parts.reduce((s, p) => s + p.length, 0), size = []; let left = n; do { size.push(left % 128 | (left > 127 ? 128 : 0)); left = left >> 7; } while (left); const out = new Uint8Array(1 + size.length + n); out[0] = head; out.set(size, 1); let i = 1 + size.length; for (const p of parts) { out.set(p, i); i += p.length; } return out; };
export function* packets(state, chunk) { let b = state.rest?.length ? new Uint8Array([...state.rest, ...chunk]) : chunk; for (;;) { let n = 0, i = 1, more = true; while (more && i < b.length && i < 5) { n += (b[i] & 127) << 7 * (i - 1); more = b[i++] > 127; } if (more || b.length < i + n) break; yield { kind: b[0] >> 4, body: b.subarray(i, i + n) }; b = b.subarray(i + n); } state.rest = b.slice(); }

class Wire { // one service
  constructor(url, topic, heard) { Object.assign(this, { url, topic, heard, up: false, closed: false, tries: 0 }); this.open(); }
  open() { if (this.closed) return; let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return; } ws.binaryType = 'arraybuffer'; const state = {};
    ws.onopen = () => ws.send(packet(0x10, text('MQTT'), [4, 2, 0, 45], text('phaseline' + hex(crypto.getRandomValues(new Uint8Array(6))))));
    ws.onmessage = e => { for (const { kind, body } of packets(state, new Uint8Array(e.data))) { if (kind === 2) { if (body[1] !== 0) return ws.close(); ws.send(packet(0x82, [0, 1], text(this.topic), [0])); } else if (kind === 9) { this.up = body[2] < 128; this.tries = 0; } else if (kind === 3) { const n = body[0] << 8 | body[1]; this.heard(body.slice(2 + n), this); } } };
    ws.onclose = () => { this.up = false; clearInterval(this.beat); if (!this.closed) setTimeout(() => this.open(), Math.min(30000, 2000 * 2 ** this.tries++)); }; ws.onerror = () => {}; clearInterval(this.beat); this.beat = setInterval(() => { if (ws.readyState === 1) ws.send(packet(0xc0)); }, 30000); }
  send(bytes) { if (this.up && this.ws.readyState === 1) this.ws.send(packet(0x30, text(this.topic), bytes)); }
  close() { this.closed = true; clearInterval(this.beat); if (this.ws?.readyState === 1) this.ws.send(packet(0xe0)); this.ws?.close(); }
}

// Looks like a PeerJS connection, so the room treats both kinds alike.
class Line { constructor(relay, peer, wire) { Object.assign(this, { relay, peer, wire, open: false, ears: {} }); this.dataChannel = { get bufferedAmount() { return wireOf(this)?.ws.bufferedAmount || 0; } }; const wireOf = () => this.wire; }
  on(k, f) { (this.ears[k] ??= []).push(f); } tell(k, v) { for (const f of this.ears[k] || []) f(v); }
  ready() { if (this.open || this.shut) return; this.open = true; this.tell('open'); }
  send(m) { this.relay.post(this, m); }
  close() { if (this.shut) return; this.shut = true; this.open = false; if (this.relay.lines.get(this.peer) === this) this.relay.lines.delete(this.peer); } }

export class Relay {
  // hooks: who() lists the players present, or says { full }; call(line) is a player asking to come in.
  constructor(code, me, hooks) { Object.assign(this, { me, hooks, wires: [], lines: new Map(), out: new Map(), chain: Promise.resolve(), inbox: Promise.resolve(), closed: false }); this.made = this.start(code).catch(() => {}); }
  async start(code) { const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('phase-line-relay-1'), iterations: 150000 }, base, 384)); this.key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']); if (this.closed) return; const topic = 'phaseline/' + hex(bits.slice(32)); this.wires = HOSTS.map(u => new Wire(u, topic, (b, w) => { this.inbox = this.inbox.then(() => this.hear(b, w)).catch(() => {}); })); }
  get up() { return this.wires.some(w => w.up); }
  // `to` is a list of players, or 0 for everyone. Sent on one wire, or on all of them while two players are still finding each other.
  put(to, m, wire) { this.chain = this.chain.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(JSON.stringify({ f: this.me, to, m })))), all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12); for (const w of wire ? [wire] : this.wires) w.send(all); }).catch(() => {}); }
  // The same message for several players goes out once.
  post(line, m) { let e = this.out.get(m); if (!e) { this.out.set(m, e = new Map()); if (this.out.size === 1) queueMicrotask(() => { for (const [msg, by] of this.out) for (const [w, ids] of by) this.put(ids, { x: msg }, w); this.out.clear(); }); } const ids = e.get(line.wire) || []; ids.push(line.peer); e.set(line.wire, ids); }
  async hear(b, wire) { if (this.closed || b.length < 29 || b.length > BIG) return; let e; try { e = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)))); } catch { return; } const { f, to, m } = e; if (typeof f !== 'string' || !/^pl-[a-f0-9]{20}$/.test(f) || f === this.me || !m || typeof m !== 'object' || (to !== 0 && !(Array.isArray(to) && to.includes(this.me)))) return; const line = this.lines.get(f);
    if (m.who) { const l = this.hooks.who(); if (l) this.put([f], { l }, wire); } else if (m.l) this.answer?.(m.l);
    else if (m.open) { if (line?.call === m.open) return this.put([f], { ok: m.open }, line.wire); if (line) line.close(); const L = new Line(this, f, wire); L.call = m.open; this.lines.set(f, L); if (this.hooks.call(L) === false) return L.close(); this.put([f], { ok: m.open }, wire); L.ready(); }
    else if (m.ok) { if (line && line.call === m.ok && !line.open) { line.wire = wire; line.ready(); } } else if (m.x && line?.open) line.tell('data', m.x); }
  // Calls a player, asking again until they answer.
  dial(id) { this.lines.get(id)?.close(); const L = new Line(this, id, null); L.call = hex(crypto.getRandomValues(new Uint8Array(6))); this.lines.set(id, L); const ask = n => { if (L.open || L.shut || this.closed || n > 14) return; if (this.up) this.put([id], { open: L.call }); setTimeout(() => ask(n + 1), 1200); }; ask(0); return L; }
  ask() { return new Promise((ok, no) => { const late = setTimeout(() => { clearInterval(t); no(new Error('no answer')); }, 25000); this.answer = l => { this.answer = null; clearInterval(t); clearTimeout(late); ok(l); }; const go = () => { if (this.closed) clearInterval(t); else if (this.up) this.put(0, { who: 1 }); }, t = setInterval(go, 1000); go(); }); }
  close() { this.closed = true; setTimeout(() => { for (const w of this.wires) w.close(); }, 300); }
}
