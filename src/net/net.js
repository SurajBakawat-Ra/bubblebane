// Serverless co-op: WebRTC data channels, rendezvous by short room code through
// the public PeerJS broker. No game server, no accounts, no database.
import Peer from 'peerjs';

const ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ],
};

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode(len = 5) {
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export class Net {
  constructor() {
    this.handlers = new Map();
    this.peer = null;
    this.conn = null;
    this.role = null;
    this.code = null;
    this.connected = false;
    this.peerName = null;
    this.lastError = null;
  }

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event).add(fn);
    return () => this.handlers.get(event)?.delete(fn);
  }

  emit(event, payload) {
    const set = this.handlers.get(event);
    if (set) for (const fn of set) fn(payload);
  }

  clearHandlers() {
    this.handlers.clear();
  }

  host() {
    this.role = 'host';
    this.code = makeCode();
    this.peerName = 'WARDEN';
    try {
      this.peer = new Peer('hollowmoor-' + this.code, { config: ICE, debug: 0 });
    } catch (err) {
      this.emit('error', { message: 'WebRTC is unavailable in this browser.' });
      return;
    }
    let announced = false;
    this.peer.on('open', () => {
      announced = true;
      this.emit('code', { code: this.code });
    });
    this.peer.on('error', (err) => this.handleError(err, announced));
    this.peer.on('connection', (conn) => {
      if (this.conn && this.conn.open) {
        conn.close();
        return;
      }
      this.bind(conn, false);
    });
    this.peer.on('disconnected', () => {
      this.emit('status', { text: 'LINK LOST - RECONNECTING…' });
      try { this.peer.reconnect(); } catch { /* ignore */ }
    });
  }

  join(code) {
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (clean.length < 4) {
      this.emit('error', { message: 'That sigil is too short.' });
      return;
    }
    this.role = 'guest';
    this.code = clean;
    this.peerName = 'WANDERER';
    try {
      this.peer = new Peer({ config: ICE, debug: 0 });
    } catch {
      this.emit('error', { message: 'WebRTC is unavailable in this browser.' });
      return;
    }
    let announced = false;
    this.peer.on('open', () => {
      announced = true;
      this.emit('status', { text: 'REACHING THE GATE…' });
      const conn = this.peer.connect('hollowmoor-' + clean, { reliable: true, serialization: 'json' });
      if (!conn) {
        this.emit('error', { message: 'Could not open a channel.' });
        return;
      }
      this.bind(conn, true);
    });
    this.peer.on('error', (err) => this.handleError(err, announced));
  }

  bind(conn, isGuest) {
    this.conn = conn;
    conn.on('open', () => {
      this.connected = true;
      this.emit('connected', { code: this.code, name: this.peerName, guest: isGuest });
      this.send({ t: 'hello', name: this.peerName, v: 1 });
    });
    conn.on('data', (raw) => {
      const msg = typeof raw === 'string' ? safeParse(raw) : raw;
      if (!msg || !msg.t) return;
      this.emit('message', msg);
      this.emit('msg:' + msg.t, msg);
    });
    conn.on('close', () => {
      this.connected = false;
      this.emit('disconnected');
    });
    conn.on('error', (err) => {
      this.emit('error', { message: err?.type === 'peer-unavailable' ? 'No gate answers to that sigil.' : 'The link broke.' });
    });
  }

  handleError(err, announced) {
    this.lastError = err;
    const type = err?.type || '';
    let message = 'The link could not be forged.';
    if (type === 'peer-unavailable') message = 'No warden answers to that sigil.';
    else if (type === 'unavailable-id') message = 'That sigil is already in use. Try again.';
    else if (type === 'browser-incompatible') message = 'This browser cannot open a peer link.';
    else if (type === 'network' || type === 'server-error' || type === 'socket-error') {
      message = 'The signalling relay is unreachable. Check your connection.';
    } else if (!announced) message = 'Could not reach the relay. Check your connection.';
    this.emit('error', { message, type });
  }

  send(obj) {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(obj);
      } catch {
        /* channel closed mid-send */
      }
    }
  }

  destroy() {
    this.clearHandlers();
    try { this.conn?.close(); } catch { /* ignore */ }
    try { this.peer?.destroy(); } catch { /* ignore */ }
    this.conn = null;
    this.peer = null;
    this.connected = false;
  }
}

function safeParse(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

export function normaliseCode(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}
