import Phaser from 'phaser';
import { CHARSET, CELL_W, CELL_H } from '../art/font.js';

/**
 * Bitmap text built from the procedural font sheet. Renders one image per glyph
 * so it stays razor sharp at integer scales and can be tinted and shadowed.
 */
export default class PixelText extends Phaser.GameObjects.Container {
  constructor(scene, x, y, text = '', opts = {}) {
    super(scene, x, y);
    this.fontScale = opts.scale ?? 1;
    this.color = opts.color ?? 0xf3e8cf;
    this.align = opts.align ?? 'left';
    this.shadow = opts.shadow ?? true;
    this.shadowColor = opts.shadowColor ?? 0x07050c;
    this.lineGap = opts.lineGap ?? 2;
    this.letterGap = opts.letterGap ?? 1;
    this.glyphs = [];
    this.shadows = [];
    this.value = null;
    this.setText(text);
    scene.add.existing(this);
  }

  setColor(color) {
    this.color = color;
    for (const g of this.glyphs) g.setTint(color);
    return this;
  }

  setText(text) {
    const str = String(text);
    if (str === this.value) return this;
    this.value = str;

    const lines = str.split('\n');
    let widest = 0;
    for (const l of lines) widest = Math.max(widest, this.measure(l));

    let need = 0;
    for (const l of lines) need += l.length;
    while (this.glyphs.length < need) {
      // origin 0 so `y` is the top of the letter, not its centre
      const sh = this.scene.add.image(0, 0, 'pixelfont', 0).setVisible(false).setOrigin(0);
      const gl = this.scene.add.image(0, 0, 'pixelfont', 0).setOrigin(0);
      if (this.shadow) sh.setTint(this.shadowColor);
      this.add(sh);
      this.add(gl);
      this.shadows.push(sh);
      this.glyphs.push(gl);
    }

    let i = 0;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const lw = this.measure(line);
      let x = 0;
      if (this.align === 'center') x = -Math.floor(lw / 2);
      else if (this.align === 'right') x = -lw;
      const y = li * (CELL_H + this.lineGap) * this.fontScale;
      for (const ch of line) {
        const idx = CHARSET.indexOf(ch);
        const frame = idx >= 0 ? idx : CHARSET.indexOf('?');
        const g = this.glyphs[i];
        const s = this.shadows[i];
        g.setFrame(frame).setVisible(true).setTint(this.color);
        g.setPosition(x, y).setScale(this.fontScale);
        if (this.shadow) {
          s.setFrame(frame).setVisible(true);
          s.setPosition(x + this.fontScale, y + this.fontScale).setScale(this.fontScale);
        }
        x += (CELL_W + this.letterGap) * this.fontScale;
        i++;
      }
    }
    for (; i < this.glyphs.length; i++) {
      this.glyphs[i].setVisible(false);
      if (this.shadow) this.shadows[i].setVisible(false);
    }
    this.textWidth = widest;
    this.textHeight = lines.length * (CELL_H + this.lineGap) * this.fontScale;
    return this;
  }

  measure(line) {
    if (!line.length) return 0;
    return (line.length * (CELL_W + this.letterGap) - this.letterGap) * this.fontScale;
  }
}
