// Synthesised chiptune. There are no audio files in this game: the soundtrack and
// every sound effect is made with oscillators at runtime.

const TRACKS = {
  title: { bpm: 84, root: 55, scale: [0, 3, 5, 7, 10, 12], arp: [0, 4, 2, 5, 1, 3, 2, 4], bass: [0, 0, -3, -3, -5, -5, -2, -2], mood: 1.6 },
  keep: { bpm: 104, root: 55, scale: [0, 2, 3, 7, 8, 12], arp: [0, 2, 4, 3, 1, 2, 5, 4], bass: [0, 0, -2, -2, -4, -4, -1, -1], mood: 1 },
  bog: { bpm: 92, root: 49, scale: [0, 3, 5, 6, 7, 10], arp: [0, 3, 1, 4, 2, 3, 5, 1], bass: [0, 0, -4, -4, -3, -3, -5, -5], mood: 0.9 },
  crypt: { bpm: 76, root: 52, scale: [0, 1, 5, 6, 8, 11], arp: [0, 2, 1, 4, 3, 2, 5, 1], bass: [0, 0, -5, -5, -3, -3, -1, -1], mood: 1.1 },
  forge: { bpm: 124, root: 45, scale: [0, 3, 5, 7, 10, 12], arp: [0, 2, 4, 2, 1, 3, 5, 3], bass: [0, 0, 0, -3, -5, -5, -3, -1], mood: 0.8 },
  spire: { bpm: 88, root: 57, scale: [0, 2, 3, 7, 10, 12], arp: [0, 4, 2, 5, 3, 1, 4, 2], bass: [0, 0, -2, -2, -5, -5, -3, -3], mood: 1.4 },
  boss: { bpm: 142, root: 43, scale: [0, 1, 3, 5, 7, 8], arp: [0, 3, 1, 4, 2, 5, 1, 3], bass: [0, 0, -1, -1, -6, -6, -2, -2], mood: 0.7 },
};

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.trackName = null;
    this.track = null;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.muted = false;
    this.musicLevel = 0.55;
    this.sfxLevel = 0.75;
  }

  init() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicLevel * 0.32;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxLevel;
    this.sfxGain.connect(this.master);
    this.timer = setInterval(() => this.pump(), 40);
    return this.ctx;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }

  setMusicLevel(v) {
    this.musicLevel = v;
    if (this.musicGain) this.musicGain.gain.value = v * 0.32;
  }

  setSfxLevel(v) {
    this.sfxLevel = v;
    if (this.sfxGain) this.sfxGain.gain.value = v;
  }

  playMusic(name) {
    if (!this.ctx || this.trackName === name) return;
    this.trackName = name;
    this.track = TRACKS[name] || TRACKS.keep;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
  }

  stopMusic() {
    this.track = null;
    this.trackName = null;
  }

  pump() {
    if (!this.ctx || !this.track || this.muted) return;
    const spb = 60 / this.track.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.18) {
      this.scheduleStep(this.step, this.nextTime);
      this.nextTime += spb;
      this.step++;
    }
  }

  scheduleStep(step, when) {
    const tr = this.track;
    const s = step % 32;
    const root = tr.root;

    if (s % 8 === 0 || s % 8 === 6) {
      const bassNote = root - 12 + tr.bass[(s / 2) % tr.bass.length];
      this.tone(midi(bassNote), 0.22, 'triangle', 0.5, when, this.musicGain, -4);
    }

    if (s % 2 === 0) {
      const deg = tr.arp[(s / 2) % tr.arp.length];
      const oct = s % 16 >= 8 ? 12 : 0;
      const n = root + 12 + tr.scale[deg % tr.scale.length] + oct;
      this.tone(midi(n), 0.12 * tr.mood, 'square', 0.1, when, this.musicGain, 0);
    }

    if (s % 8 === 0) this.kick(when);
    if (s % 8 === 4) this.noise(0.07, 0.12, when, 2200);
    if (s % 4 === 2) this.noise(0.03, 0.05, when, 5200);
  }

  tone(freq, dur, type, vol, when, dest, glide = 0) {
    if (!this.ctx) return;
    const t = when ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (glide) osc.frequency.linearRampToValueAtTime(Math.max(20, freq + glide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, when, cutoff = 3000) {
    if (!this.ctx) return;
    const t = when ?? this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
  }

  kick(when) {
    if (!this.ctx) return;
    const t = when ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.14);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /* ------------------------------------------------------------------ sfx -- */

  sfx(name, opt = {}) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    switch (name) {
      case 'shoot':
        this.tone(520, 0.09, 'square', 0.16, now, this.sfxGain, -320);
        this.noise(0.06, 0.08, now, 3200);
        break;
      case 'hit':
        this.tone(180, 0.12, 'square', 0.2, now, this.sfxGain, -90);
        this.tone(90, 0.18, 'triangle', 0.2, now + 0.02, this.sfxGain, -30);
        break;
      case 'pop': {
        const tier = opt.size ?? 0;
        // chains climb a semitone-ish per link so a run has a little melody
        const step = Math.min(6, opt.combo ?? 0) * 24;
        const base = 440 + (3 - tier) * 110 + step;
        this.tone(base, 0.1, 'square', 0.16, now, this.sfxGain, 260);
        this.tone(base * 1.5, 0.13, 'triangle', 0.12, now + 0.02, this.sfxGain, 180);
        this.noise(0.07, 0.08, now, 4200 + tier * 300);
        break;
      }
      case 'split':
        this.tone(700, 0.07, 'square', 0.09, now, this.sfxGain, 200);
        break;
      case 'hurt':
        this.tone(220, 0.35, 'sawtooth', 0.2, now, this.sfxGain, -170);
        this.noise(0.3, 0.16, now, 900);
        break;
      case 'pickup':
        this.tone(660, 0.08, 'square', 0.16, now, this.sfxGain, 0);
        this.tone(880, 0.1, 'square', 0.14, now + 0.07, this.sfxGain, 0);
        this.tone(1320, 0.12, 'triangle', 0.12, now + 0.14, this.sfxGain, 0);
        break;
      case 'clear': {
        const notes = [523, 659, 784, 1047, 1319];
        notes.forEach((n, i) => this.tone(n, 0.3, 'square', 0.16, now + i * 0.1, this.sfxGain, 0));
        break;
      }
      case 'fail': {
        const notes = [392, 349, 311, 233];
        notes.forEach((n, i) => this.tone(n, 0.4, 'triangle', 0.18, now + i * 0.16, this.sfxGain, -10));
        break;
      }
      case 'ui':
        this.tone(760, 0.04, 'square', 0.1, now, this.sfxGain, 0);
        break;
      case 'select':
        this.tone(520, 0.06, 'square', 0.13, now, this.sfxGain, 220);
        this.tone(780, 0.1, 'square', 0.1, now + 0.05, this.sfxGain, 0);
        break;
      case 'dash':
        this.noise(0.14, 0.12, now, 1600);
        break;
      case 'boss':
        this.tone(70, 0.9, 'sawtooth', 0.24, now, this.sfxGain, 30);
        this.tone(140, 0.7, 'square', 0.12, now + 0.1, this.sfxGain, -40);
        this.noise(0.6, 0.14, now, 400);
        break;
      case 'boom':
        this.noise(0.5, 0.3, now, 500);
        this.tone(60, 0.5, 'triangle', 0.3, now, this.sfxGain, -30);
        break;
      case 'shield':
        this.tone(980, 0.18, 'triangle', 0.16, now, this.sfxGain, 300);
        break;
      case 'tick':
        this.tone(1200, 0.03, 'square', 0.06, now, this.sfxGain, 0);
        break;
      default:
        break;
    }
  }
}

export const audio = new AudioEngine();
