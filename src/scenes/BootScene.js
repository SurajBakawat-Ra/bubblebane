import Phaser from 'phaser';
import { buildSprites } from '../art/sprites.js';
import { paintTitleBackdrop, paintVignette } from '../art/tiles.js';
import { buildUiKit } from '../art/ui.js';
import { paintFont, CHARSET, CELL_W, CELL_H, FONT_SHEET_W, FONT_SHEET_H } from '../art/font.js';
import * as P from '../art/paint.js';
import { audio } from '../audio/audio.js';
import { save } from '../systems/save.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    const canvas = P.mkCanvas(FONT_SHEET_W, FONT_SHEET_H);
    paintFont(P.ctxOf(canvas));
    const tex = P.addCanvasTexture(this, 'pixelfont', canvas);
    for (let i = 0; i < CHARSET.length; i++) {
      tex.add(i, 0, (i % 16) * CELL_W, Math.floor(i / 16) * CELL_H, CELL_W, CELL_H);
    }

    buildSprites(this);
    buildUiKit(this);
    P.addShaftTexture(this, 'shaft');
    paintTitleBackdrop(this, 'title_bg');
    paintVignette(this);

    audio.setMusicLevel(save.settings.music);
    audio.setSfxLevel(save.settings.sfx);
    audio.setMuted(save.settings.muted);

    const boot = document.getElementById('boot');
    if (boot) boot.classList.add('gone');

    this.scene.start('Title');
  }
}
