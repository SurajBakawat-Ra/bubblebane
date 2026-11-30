import Phaser from 'phaser';
import { Menu, panel, banner, divider, text, keyLegend, ornateBorder, COL } from '../ui/widgets.js';
import { audio } from '../audio/audio.js';
import { save } from '../systems/save.js';

export default class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  create() {
    this.add.image(0, 0, 'title_bg').setOrigin(0);
    this.add.rectangle(240, 135, 480, 270, 0x07050c, 0.8);
    this.add.image(0, 0, 'vignette').setOrigin(0).setDepth(1).setAlpha(0.9);

    panel(this, 104, 50, 272, 194, { accent: COL.gold });
    banner(this, 240, 34, 182, 'SETTINGS', { h: 18, color: COL.gold, body: 0x3d1620 });
    divider(this, 126, 68, 228, 0x6a5a70);

    this.confirmErase = false;
    this.noticeText = text(this, 240, 200, '', { align: 'center', color: COL.rust, scale: 1 });
    this.build();
    keyLegend(this, 240, 218, [['ARROWS', 'CHOOSE'], ['ESC', 'BACK']], { gap: 14 });
    ornateBorder(this, { pad: 5, depth: 30, alpha: 0.8 });

    this.keys = this.input.keyboard.addKeys('UP,DOWN,W,S,ENTER,SPACE,ESC,LEFT,RIGHT');
    this.input.keyboard.on('keydown-ESC', () => this.close());
  }

  build() {
    if (this.menu) this.menu.destroy();
    const s = save.settings;
    this.menu = new Menu(this, [
      {
        label: () => `MUSIC       ${s.music > 0.02 ? 'ON' : 'OFF'}`,
        hint: 'THE KEEP HAS ITS OWN BALLAD',
        onSelect: () => {
          const next = s.music > 0.02 ? 0 : 0.55;
          save.setSetting('music', next);
          audio.setMusicLevel(next);
          if (next > 0) audio.playMusic('title');
          this.build();
        },
      },
      {
        label: () => `SOUND       ${s.sfx > 0.02 ? 'ON' : 'OFF'}`,
        hint: 'CHAIN, BELL AND BONE',
        onSelect: () => {
          save.setSetting('sfx', s.sfx > 0.02 ? 0 : 0.75);
          audio.setSfxLevel(save.settings.sfx);
          audio.sfx('select');
          this.build();
        },
      },
      {
        label: () => `SHAKE       ${s.shake ? 'ON' : 'OFF'}`,
        hint: 'HOW HARD THE STONE TREMBLES',
        onSelect: () => {
          save.setSetting('shake', !s.shake);
          this.build();
        },
      },
      {
        label: () => (this.confirmErase ? 'ERASE PROGRESS?' : 'ERASE PROGRESS'),
        hint: 'FORGET ALL 40 TRIALS',
        onSelect: () => {
          if (!this.confirmErase) {
            this.confirmErase = true;
            this.build();
            this.noticeText?.setText('SELECT AGAIN TO ERASE EVERYTHING');
            return;
          }
          this.confirmErase = false;
          save.reset();
          this.build();
          this.noticeText?.setText('PROGRESS ERASED. THE KEEP FORGETS YOU.');
        },
      },
      { label: 'BACK', hint: 'RETURN TO THE GATE', onSelect: () => this.close() },
    ], { x: 240, y: 84, gap: 22, width: 224, hintY: 184 });
  }

  close() {
    this.scene.start('Title');
  }

  update() {
    const k = this.keys;
    if (Phaser.Input.Keyboard.JustDown(k.UP) || Phaser.Input.Keyboard.JustDown(k.W)) this.menu.move(-1);
    if (Phaser.Input.Keyboard.JustDown(k.DOWN) || Phaser.Input.Keyboard.JustDown(k.S)) this.menu.move(1);
    if (Phaser.Input.Keyboard.JustDown(k.ENTER) || Phaser.Input.Keyboard.JustDown(k.SPACE)) this.menu.activate();
  }
}
