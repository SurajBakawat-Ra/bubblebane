import Phaser from 'phaser';
import { Menu, panel, text, num, COL, chip, banner, keyLegend, ornateBorder } from '../ui/widgets.js';
import { audio } from '../audio/audio.js';
import { save } from '../systems/save.js';
import { Net } from '../net/net.js';
import { WORLDS, STAGES_PER_WORLD, isBossStage } from '../data/worlds.js';
import { STAGES } from '../data/levels.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.cameras.main.setBackgroundColor('#07050c');
    this.add.image(0, 0, 'title_bg').setOrigin(0);

    // the gate breathes warm light from behind
    const halo = this.add.image(240, 104, 'glow')
      .setBlendMode(Phaser.BlendModes.ADD).setTint(0xffb066)
      .setScale(3.6, 2.4).setAlpha(0.1);
    this.tweens.add({ targets: halo, alpha: 0.05, duration: 3000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // drifting wisps behind the lockup
    this.bubbles = [];
    const texes = ['orb0', 'orb1', 'gilded1', 'wraith0', 'orb2'];
    for (let i = 0; i < 9; i++) {
      const t = texes[i % texes.length];
      const b = this.add.image(40 + Math.random() * 400, 30 + Math.random() * 190, t)
        .setAlpha(0.1 + Math.random() * 0.16)
        .setScale(0.7 + Math.random() * 0.7)
        .setTint(i % 3 === 0 ? 0x8fd8f0 : 0xffffff);
      b.drift = { sx: 4 + Math.random() * 10, sy: 6 + Math.random() * 10, ph: Math.random() * 6.28 };
      this.bubbles.push(b);
    }

    // gate torches, flanking the menu
    for (const x of [82, 398]) {
      const glow = this.add.image(x, 150, 'glow').setBlendMode(Phaser.BlendModes.ADD).setScale(0.9).setAlpha(0.45);
      this.tweens.add({ targets: glow, alpha: 0.24, scale: 0.78, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1 });
      this.add.image(x, 150, 'torch').setOrigin(0.5, 0.62);
      const flame = this.add.image(x, 143, 'flame').setOrigin(0.5, 1);
      this.tweens.add({ targets: flame, scaleY: 1.12, scaleX: 0.9, duration: 260, yoyo: true, repeat: -1 });
    }

    ornateBorder(this, { pad: 5, depth: 30 });

    // ---- lockup -----------------------------------------------------------
    text(this, 240, 9, '· THE CURSED KEEP ·', { align: 'center', color: 0x9a7a52, scale: 1 });
    const logo = text(this, 240, 22, 'BUBBLEBANE', {
      scale: 4, align: 'center', color: COL.gold, shadowColor: 0x1a0d06,
    });
    this.tweens.add({ targets: logo, y: 24, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    banner(this, 240, 58, 258, 'TRIALS OF HOLLOWMOOR', { h: 16, color: COL.bone, body: 0x3d1620 });

    // ---- menu -------------------------------------------------------------
    panel(this, 110, 86, 260, 130, { accent: COL.gold });

    const next = Math.min(Math.max(0, save.unlockedCount() - 1), 39);
    const fresh = save.unlockedCount() <= 1;
    const resumed = STAGES[next];
    this.menu = new Menu(this, [
      {
        label: fresh ? 'BEGIN CAMPAIGN' : 'CONTINUE',
        hint: fresh ? `TRIAL 01 · ${STAGES[0].name}` : `TRIAL ${String(next + 1).padStart(2, '0')} · ${resumed.name}`,
        onSelect: () => this.startSolo(),
      },
      {
        label: 'ENDLESS',
        hint: save.endlessWave() > 0
          ? `BEST WAVE ${save.endlessWave()} · SCORE ${num(save.endlessBest())}`
          : 'ONE ARENA · NO END',
        onSelect: () => this.startEndless(),
      },
      { label: 'LOCAL CO-OP', hint: 'TWO WARDENS · ONE KEYBOARD', onSelect: () => this.scene.start('Map', { mode: 'local' }) },
      { label: 'ONLINE CO-OP', hint: 'LINK A FRIEND BY ROOM CODE', onSelect: () => this.scene.start('Lobby') },
      { label: 'SETTINGS', hint: 'SOUND · SHAKE · ERASE', onSelect: () => this.scene.start('Settings') },
    ], { x: 240, y: 104, gap: 17, width: 216, hintY: 190 });

    // ---- ledger of deeds --------------------------------------------------
    const progress = Math.min(save.unlockedCount(), 40);
    const stars = save.totalStars();
    chip(this, 240, 220, `${progress}/40 TRIALS   ·   ★ ${stars}/${WORLDS.length * STAGES_PER_WORLD * 3}`, {
      h: 14, color: COL.dim,
    });
    keyLegend(this, 240, 243, [['ARROWS', 'SELECT'], ['ENTER', 'CONFIRM'], ['M', 'MUTE']], { gap: 14 });

    this.keys = this.input.keyboard.addKeys('UP,DOWN,W,S,ENTER,SPACE,ESC');

    this.input.keyboard.on('keydown-M', () => {
      save.setSetting('muted', !save.settings.muted);
      audio.setMuted(save.settings.muted);
    });
    audio.init();
    audio.resume();
    audio.playMusic('title');
  }

  startSolo() {
    const last = Math.min(save.unlockedCount() - 1, 39);
    this.scene.start('Map', { mode: 'solo', focus: Math.max(0, last) });
  }

  startEndless() {
    const pool = [];
    for (let i = 0; i < 40; i += 1) {
      if (!isBossStage(i) && save.isUnlocked(i)) pool.push(i);
    }
    const stage = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 0;
    this.scene.start('Game', { stage, mode: 'endless' });
  }

  update(time, delta) {
    const k = this.keys;
    if (Phaser.Input.Keyboard.JustDown(k.UP) || Phaser.Input.Keyboard.JustDown(k.W)) this.menu.move(-1);
    if (Phaser.Input.Keyboard.JustDown(k.DOWN) || Phaser.Input.Keyboard.JustDown(k.S)) this.menu.move(1);
    if (Phaser.Input.Keyboard.JustDown(k.ENTER) || Phaser.Input.Keyboard.JustDown(k.SPACE)) this.menu.activate();

    for (const b of this.bubbles) {
      const d = b.drift;
      b.x += Math.sin(time / 2600 + d.ph) * d.sx * (delta / 1000);
      b.y += Math.cos(time / 3100 + d.ph) * d.sy * (delta / 1000);
      if (b.x < -20) b.x = 500;
      if (b.x > 500) b.x = -20;
      if (b.y < -20) b.y = 290;
      if (b.y > 290) b.y = -20;
    }
  }
}

// keep Net referenced so bundlers retain the module for the lobby
void Net;
