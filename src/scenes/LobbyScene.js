import Phaser from 'phaser';
import { panel, banner, text, COL, divider, ornateBorder, keyLegend } from '../ui/widgets.js';
import { Net, normaliseCode } from '../net/net.js';
import { audio } from '../audio/audio.js';
import { stageName } from '../data/worlds.js';

export default class LobbyScene extends Phaser.Scene {
  constructor() {
    super('Lobby');
  }

  init(data) {
    this.incoming = data?.net || null;
  }

  create() {
    this.add.image(0, 0, 'title_bg').setOrigin(0);
    this.add.rectangle(240, 135, 480, 270, 0x07050c, 0.72);

    ornateBorder(this, { pad: 5, depth: 30, alpha: 0.8 });
    panel(this, 84, 30, 312, 212, { accent: COL.cool });
    banner(this, 240, 22, 226, 'ONLINE CO-OP', { h: 18, color: COL.cool, body: 0x142c38 });
    divider(this, 104, 60, 272, 0x4a6474);

    this.body = this.add.container(0, 0);
    this.unsubs = [];
    this.codeInput = '';
    this.status = '';
    this.state = 'choose';
    this.latency = null;
    this.remoteName = 'WANDERER';

    this.mode = 'choose';
    this.renderChoose();

    this.keys = this.input.keyboard.addKeys('ESC,ENTER,SPACE');
    this.input.keyboard.on('keydown', this.onKey, this);

    this.events.once('shutdown', () => this.cleanup());
    audio.playMusic('title');

    if (this.incoming) {
      this.net = this.incoming;
      this.bindNet();
    }
  }

  cleanup() {
    this.unsubs.forEach((fn) => fn());
    this.unsubs = [];
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.input.keyboard.off('keydown', this.onKey, this);
  }

  bindNet() {
    const net = this.net;
    this.unsubs.push(net.on('code', ({ code }) => {
      this.code = code;
      this.state = 'hosting';
      this.renderHosting();
      navigator.clipboard?.writeText(code).catch(() => {});
    }));
    this.unsubs.push(net.on('status', ({ text: t }) => {
      this.status = t;
      this.renderStatus();
    }));
    this.unsubs.push(net.on('error', ({ message }) => {
      this.error = message;
      audio.sfx('hit');
      if (this.state === 'joining') this.state = 'choose';
      this.render();
    }));
    this.unsubs.push(net.on('connected', ({ name }) => {
      this.state = 'linked';
      this.remoteName = name === 'WARDEN' ? 'WARDEN' : 'WANDERER';
      audio.sfx('pickup');
      this.render();
    }));
    this.unsubs.push(net.on('disconnected', () => {
      this.state = 'choose';
      this.error = 'THE LINK WENT COLD.';
      this.render();
    }));
    this.unsubs.push(net.on('msg:hello', (msg) => {
      this.remoteName = msg.name || 'WANDERER';
      this.render();
    }));
    this.unsubs.push(net.on('msg:start', (msg) => {
      this.scene.start('Game', {
        stage: msg.stage,
        mode: 'net',
        netRole: 'guest',
        net: this.net,
      });
    }));
    this.unsubs.push(net.on('msg:ping', (msg) => net.send({ t: 'pong', at: msg.at })));
    this.unsubs.push(net.on('msg:pong', (msg) => {
      this.latency = Math.max(1, Math.round(performance.now() - msg.at));
      this.renderStatus();
    }));
    this.pingTimer = setInterval(() => {
      if (this.net?.connected) net.send({ t: 'ping', at: performance.now() });
    }, 2000);
  }

  render() {
    if (this.state === 'choose') this.renderChoose();
    else if (this.state === 'joining') this.renderJoin();
    else if (this.state === 'hosting') this.renderHosting();
    else if (this.state === 'linked') this.renderLinked();
  }

  clearBody() {
    this.bodyButtons?.forEach((zone) => zone.destroy());
    this.bodyButtons = [];
    this.body.removeAll(true);
    if (this.promptText) this.promptText.destroy();
  }

  renderChoose() {
    this.clearBody();
    this.state = 'choose';
    this.body.add(text(this, 240, 80, 'TWO WARDENS, TWO DEVICES', { align: 'center', color: COL.dim, scale: 1 }));

    this.body.add(this.makeBigButton(240, 106, 'HOST A GAME', () => this.startHost()));
    this.body.add(this.makeBigButton(240, 140, 'ENTER A SIGIL', () => {
      this.state = 'joining';
      this.codeInput = '';
      this.renderJoin();
      audio.sfx('select');
    }));
    this.body.add(text(this, 240, 172, 'THE LINK IS PEER TO PEER.', { align: 'center', color: 0x6d5b78, scale: 1 }));
    this.body.add(text(this, 240, 184, 'NO SERVER HOLDS YOUR GAME.', { align: 'center', color: 0x6d5b78, scale: 1 }));

    if (this.error) {
      this.body.add(text(this, 240, 208, this.error, { align: 'center', color: COL.rust, scale: 1 }));
    }

    this.body.add(keyLegend(this, 240, 214, [['ESC', 'BACK']], { gap: 12 }));
  }

  makeBigButton(x, y, label, onClick) {
    const w = 168, h = 24;
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    const draw = (hover) => {
      g.clear();
      g.fillStyle(0x000000, 0.5);
      g.fillRect(-w / 2 + 2, -h / 2 + 2, w, h);
      g.fillStyle(hover ? 0x22343f : 0x111a22, 1);
      g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle(hover ? 0x3f6272 : 0x314a58, 1);
      g.fillRect(-w / 2, -h / 2, w, 1);
      g.fillStyle(0x060a0e, 1);
      g.fillRect(-w / 2, h / 2 - 1, w, 1);
      g.lineStyle(1, hover ? COL.cool : 0x3a4a56, 1);
      g.strokeRect(-w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1);
      g.fillStyle(hover ? COL.cool : 0x4e6470, hover ? 1 : 0.8);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = sx < 0 ? -w / 2 : w / 2 - 4;
        const cy = sy < 0 ? -h / 2 : h / 2 - 1;
        g.fillRect(cx, cy, 4, 1);
        g.fillRect(sx < 0 ? cx : cx + 3, sy < 0 ? -h / 2 : h / 2 - 4, 1, 4);
      }
    };
    draw(false);
    const t = text(this, 0, -4, label, { align: 'center', color: COL.bone });
    c.add([g, t]);
    const zone = this.add.zone(x - w / 2, y - h / 2, w, h)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => { draw(true); t.setColor(COL.cool); audio.sfx('ui'); });
    zone.on('pointerout', () => { draw(false); t.setColor(COL.bone); });
    zone.on('pointerdown', () => { audio.sfx('select'); onClick(); });
    (this.bodyButtons ||= []).push(zone);
    return c;
  }

  startHost() {
    if (this.net) this.net.destroy();
    this.net = new Net();
    this.bindNet();
    this.state = 'hosting';
    this.code = null;
    this.renderHosting();
    this.net.host();
  }

  startJoin() {
    if (this.net) this.net.destroy();
    this.net = new Net();
    this.bindNet();
    this.state = 'joining';
    this.renderJoin();
    this.net.join(this.codeInput);
  }

  renderJoin() {
    this.clearBody();
    this.state = 'joining';
    this.body.add(text(this, 240, 82, 'TYPE THE FIVE-SIGIL CODE', { align: 'center', color: COL.dim, scale: 1 }));
    const code = this.codeInput.padEnd(5, '·');
    this.body.add(text(this, 240, 106, code, { align: 'center', color: COL.gold, scale: 3 }));
    this.body.add(text(this, 240, 136, 'FROM THE HOSTING WARDEN', { align: 'center', color: 0x6d5b78, scale: 1 }));
    this.body.add(text(this, 240, 164, 'ENTER TO FORGE THE LINK', { align: 'center', color: COL.bone, scale: 1 }));
    if (this.status) this.body.add(text(this, 240, 184, this.status, { align: 'center', color: COL.cool, scale: 1 }));
    if (this.error) this.body.add(text(this, 240, 196, this.error, { align: 'center', color: COL.rust, scale: 1 }));
    this.body.add(keyLegend(this, 240, 216, [['ESC', 'BACK']], { gap: 12 }));
  }

  renderHosting() {
    this.clearBody();
    this.state = 'hosting';
    this.body.add(text(this, 240, 82, 'YOUR SIGIL', { align: 'center', color: COL.dim, scale: 1 }));
    this.body.add(text(this, 240, 104, this.code || '·····', { align: 'center', color: COL.gold, scale: 3 }));

    if (this.net?.connected) {
      this.body.add(text(this, 240, 136, 'LINK FORGED', { align: 'center', color: COL.green, scale: 1 }));
      this.body.add(text(this, 240, 148, 'PRESS ENTER TO CHOOSE A TRIAL', { align: 'center', color: COL.bone, scale: 1 }));
    } else {
      this.body.add(text(this, 240, 136, 'WAITING FOR A WANDERER…', { align: 'center', color: COL.cool, scale: 1 }));
      this.body.add(text(this, 240, 148, 'SHARE THE CODE. KEEP THIS TAB OPEN.', { align: 'center', color: 0x6d5b78, scale: 1 }));
    }

    if (this.status) this.body.add(text(this, 240, 168, this.status, { align: 'center', color: COL.cool, scale: 1 }));
    if (this.error) this.body.add(text(this, 240, 182, this.error, { align: 'center', color: COL.rust, scale: 1 }));

    const copy = this.makeSmallButton(240, 202, 'COPY CODE', () => {
      if (!this.code) return;
      navigator.clipboard?.writeText(this.code).catch(() => {});
      this.copied = true;
      this.renderHosting();
    });
    this.body.add(copy);
    if (this.copied) this.body.add(text(this, 240, 216, 'COPIED', { align: 'center', color: COL.green, scale: 1 }));
    this.body.add(keyLegend(this, 240, 222, [['ESC', 'CANCEL']], { gap: 12 }));
  }

  renderLinked() {
    this.clearBody();
    this.state = 'linked';
    this.body.add(text(this, 240, 88, 'LINK FORGED', { align: 'center', color: COL.green, scale: 2 }));
    this.body.add(text(this, 240, 114, `${this.net.peerName || 'WARDEN'}  ↔  ${this.remoteName}`, {
      align: 'center', color: COL.bone, scale: 1,
    }));
    if (this.latency != null) {
      this.body.add(text(this, 240, 128, `LATENCY ${this.latency}MS`, { align: 'center', color: COL.dim, scale: 1 }));
    }
    if (this.net.role === 'host') {
      this.body.add(text(this, 240, 160, 'PRESS ENTER TO CHOOSE A TRIAL', { align: 'center', color: COL.cool, scale: 1 }));
    } else {
      this.body.add(text(this, 240, 160, 'WAITING FOR THE WARDEN…', { align: 'center', color: COL.cool, scale: 1 }));
    }
    this.body.add(keyLegend(this, 240, 196, [['ESC', 'SEVER THE LINK']], { gap: 12 }));
  }

  makeSmallButton(x, y, label, onClick) {
    const w = 96, h = 18;
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.45);
    g.fillRect(-w / 2 + 2, -h / 2 + 2, w, h);
    g.fillStyle(0x111a22, 1);
    g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle(0x314a58, 1);
    g.fillRect(-w / 2, -h / 2, w, 1);
    g.lineStyle(1, 0x3a4a56, 1);
    g.strokeRect(-w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1);
    const t = text(this, 0, -4, label, { align: 'center', color: COL.bone });
    c.add([g, t]);
    const zone = this.add.zone(x - w / 2, y - h / 2, w, h)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => { audio.sfx('select'); onClick(); });
    (this.bodyButtons ||= []).push(zone);
    return c;
  }

  renderStatus() {
    // lightweight status refresh is enough; full rerender covers the rest
    if (this.state === 'hosting') this.renderHosting();
    else if (this.state === 'joining') this.renderJoin();
    else if (this.state === 'linked') this.renderLinked();
  }

  onKey(e) {
    if (e.key === 'Escape') {
      this.leave();
      return;
    }
    if (this.state === 'choose') {
      if (e.key === 'Enter' || e.key === ' ') {
        // enter hosts by default
        this.startHost();
      }
      return;
    }
    if (this.state === 'joining') {
      if (e.key === 'Enter') {
        if (this.codeInput.length >= 4) this.startJoin();
        return;
      }
      if (e.key === 'Backspace') {
        this.codeInput = this.codeInput.slice(0, -1);
        this.renderJoin();
        return;
      }
      const ch = normaliseCode(e.key);
      if (ch && ch.length === 1 && this.codeInput.length < 5) {
        this.codeInput += ch;
        audio.sfx('ui');
        this.renderJoin();
      }
      return;
    }
    if (this.state === 'linked' && this.net?.role === 'host' && e.key === 'Enter') {
      this.openMap();
    }
  }

  openMap() {
    if (!this.net?.connected) return;
    audio.sfx('select');
    this.scene.start('Map', { mode: 'net', netRole: 'host', net: this.net });
  }

  leave() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.net?.destroy();
    this.net = null;
    audio.sfx('ui');
    this.scene.start('Title');
  }
}

void stageName;
