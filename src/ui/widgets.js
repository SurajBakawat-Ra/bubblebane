import Phaser from 'phaser';
import PixelText from './PixelText.js';
import { audio } from '../audio/audio.js';
import { UI_COL, slabTexture, bannerTexture } from '../art/ui.js';

export const COL = {
  bone: 0xf1e6cd,
  dim: 0x9d8d78,
  faint: 0x5e5168,
  gold: 0xf2c14e,
  goldDim: 0xa07d3e,
  rust: 0xc8593a,
  green: 0x8fd6a0,
  cool: 0x8fd8f0,
  violet: 0xb79ce8,
  ink: 0x0a0710,
};

/** 4,120 — the bitmap font has no locale separators, so do it by hand. */
export function num(n) {
  return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function text(scene, x, y, str, opts = {}) {
  return new PixelText(scene, x, y, str, opts);
}

/** A carved stone slab with gilded inlay. */
export function panel(scene, x, y, w, h, opts = {}) {
  const c = scene.add.container(0, 0);
  if (opts.shadow !== false) {
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.55);
    g.fillRect(x + 4, y + 5, w, h);
    c.add(g);
  }
  const key = slabTexture(scene, w, h, {
    accent: opts.accent ?? COL.gold,
    variant: opts.variant,
    inlay: opts.inlay,
  });
  c.add(scene.add.image(x, y, key).setOrigin(0));
  if (opts.alpha !== undefined) c.setAlpha(opts.alpha);
  return c;
}

/** A notched ribbon, with its label set into it. */
export function banner(scene, cx, y, w, label, opts = {}) {
  const h = opts.h ?? 16;
  const c = scene.add.container(0, 0);
  const key = bannerTexture(scene, w, h, { accent: opts.accent ?? COL.gold, body: opts.body });
  c.add(scene.add.image(Math.round(cx - w / 2), y, key).setOrigin(0));
  if (label) {
    c.add(text(scene, cx, y + Math.floor((h - 7) / 2), label, {
      align: 'center', color: opts.color ?? COL.gold, scale: opts.scale ?? 1,
      shadowColor: 0x140a10,
    }));
  }
  return c;
}

/** A small gilded tag for counters and stats. */
export function chip(scene, cx, y, label, opts = {}) {
  const scale = opts.scale ?? 1;
  const tw = Math.max(0, label.length * 7 - 1) * scale;
  const h = opts.h ?? 13;
  const w = opts.w ?? Math.round(tw + 18);
  const c = scene.add.container(0, 0);
  const key = slabTexture(scene, w, h, {
    accent: opts.accent ?? COL.gold, inlay: false, rivets: false, chamfer: 2, grain: 0.05,
  });
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.45);
  g.fillRect(Math.round(cx - w / 2) + 2, y + 2, w, h);
  c.add(g);
  c.add(scene.add.image(Math.round(cx - w / 2), y, key).setOrigin(0));
  if (label) {
    c.add(text(scene, cx, y + Math.round((h - 8) / 2) + 1, label, {
      align: 'center', color: opts.color ?? COL.bone, scale,
    }));
  }
  return c;
}

/** Gold hairline with a four-point star at the centre. */
export function divider(scene, x, y, w, color = 0x6a5a70) {
  const g = scene.add.graphics();
  g.lineStyle(1, color, 0.55);
  g.lineBetween(x, y, x + Math.floor(w / 2) - 9, y);
  g.lineBetween(x + Math.ceil(w / 2) + 9, y, x + w, y);
  g.fillStyle(color, 0.9);
  g.fillRect(x, y, 1, 1);
  g.fillRect(x + w - 1, y, 1, 1);
  const star = scene.add.image(x + Math.floor(w / 2), y, 'ui_star').setAlpha(0.9);
  return scene.add.container(0, 0, [g, star]);
}

export function stars(scene, x, y, count, max = 3, opts = {}) {
  const group = scene.add.container(x, y);
  for (let i = 0; i < max; i++) {
    const img = scene.add.image(i * 10, 0, 'icon_star').setScale(1);
    if (i >= count) {
      img.setTint(0x2c2436);
      img.setAlpha(opts.emptyAlpha ?? 0.9);
    } else {
      img.setTint(COL.gold);
    }
    group.add(img);
  }
  return group;
}

/** Five iron pips, each lighting with candle-orange as the trial hardens. */
export function threatPips(scene, x, y, value, max = 5) {
  const g = scene.add.graphics();
  for (let i = 0; i < max; i++) {
    const on = i < Math.round(value);
    g.fillStyle(0x000000, 0.45);
    g.fillRect(x + i * 7, y + 1, 6, 7);
    g.fillStyle(on ? COL.rust : 0x2a2335, 1);
    g.fillRect(x + i * 7, y + 1, 6, 6);
    if (on) {
      g.fillStyle(0xffb06b, 0.85);
      g.fillRect(x + i * 7, y + 1, 6, 1);
      g.fillStyle(0x8a3524, 1);
      g.fillRect(x + i * 7, y + 6, 6, 1);
    }
  }
  return g;
}

/** A hairline frame around the whole viewport: the gilded window of the keep. */
export function ornateBorder(scene, opts = {}) {
  const g = scene.add.graphics().setDepth(opts.depth ?? 40);
  const p = opts.pad ?? 5;
  const w = 480;
  const h = 270;
  const a = opts.alpha ?? 1;
  g.lineStyle(1, COL.goldDim, 0.35 * a);
  g.strokeRect(p + 0.5, p + 0.5, w - p * 2 - 1, h - p * 2 - 1);
  g.lineStyle(1, 0x000000, 0.5 * a);
  g.strokeRect(p + 1.5, p + 1.5, w - p * 2 - 3, h - p * 2 - 3);
  g.fillStyle(COL.gold, 0.8 * a);
  const arms = 10;
  for (const [cx, cy, sx, sy] of [
    [p, p, 1, 1], [w - p - 1, p, -1, 1], [p, h - p - 1, 1, -1], [w - p - 1, h - p - 1, -1, -1],
  ]) {
    g.fillRect(sx > 0 ? cx : cx - arms + 1, cy, arms, 1);
    g.fillRect(cx, sy > 0 ? cy : cy - arms + 1, 1, arms);
    g.fillRect(cx + sx * 3 - 1, cy + sy * 3 - 1, 3, 3);
  }
  // clasps at the waist of the frame
  for (const [cx, cy] of [[w / 2, p], [w / 2, h - p - 1], [p, h / 2], [w - p - 1, h / 2]]) {
    g.fillStyle(COL.gold, 0.55 * a);
    g.fillRect(Math.round(cx) - 2, Math.round(cy), 5, 1);
    g.fillRect(Math.round(cx), Math.round(cy) - 2, 1, 5);
  }
  return g;
}

/** A scalloped key cap, for control legends. */
export function keycap(scene, x, y, label) {
  const w = Math.max(17, label.length * 7 + 7);
  const h = 14;
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.5);
  g.fillRect(1, 2, w, h);
  g.fillStyle(0x1d1729, 1);
  g.fillRect(0, 0, w, h);
  g.fillStyle(0x4c4063, 1);
  g.fillRect(0, 0, w, 1);
  g.fillStyle(0x0a0710, 1);
  g.fillRect(0, h - 1, w, 1);
  g.lineStyle(1, 0x5b4c6e, 1);
  g.strokeRect(0.5, 0.5, w - 1, h - 1);
  g.fillStyle(COL.goldDim, 0.7);
  g.fillRect(2, 1, 1, 1);
  g.fillRect(w - 3, 1, 1, 1);
  c.add(g);
  c.add(new PixelText(scene, Math.floor(w / 2), 3, label, { align: 'center', color: COL.bone }));
  return { obj: c, width: w };
}

/** `[[ 'ESC', 'BACK' ], …]` laid out centred on `cx`. Returns a container. */
export function keyLegend(scene, cx, y, pairs, opts = {}) {
  const gap = opts.gap ?? 12;
  const items = pairs.map(([key, label]) => {
    const cap = keycap(scene, 0, y, key);
    const lab = text(scene, cap.width + 6, y + 3, label, { color: opts.color ?? 0x9a8a96 });
    return { cap, lab, w: cap.width + 6 + (label.length * 7 - 1) };
  });
  const total = items.reduce((a, b) => a + b.w, 0) + gap * (items.length - 1);
  let x = Math.round(cx - total / 2);
  const c = scene.add.container(0, 0);
  for (const it of items) {
    it.cap.obj.setX(x);
    it.lab.setX(x + it.cap.width + 6);
    c.add([it.cap.obj, it.lab]);
    x += it.w + gap;
  }
  return c;
}

/** Vertical keyboard menu with pointer support. */
export class Menu {
  constructor(scene, items, opts = {}) {
    this.scene = scene;
    this.items = items;
    this.index = 0;
    this.x = opts.x ?? 240;
    this.y = opts.y ?? 150;
    this.gap = opts.gap ?? 14;
    this.scale = opts.scale ?? 1;
    this.width = opts.width ?? 176;
    this.enabled = true;
    this.onChange = opts.onChange;
    this.texts = [];
    this.zones = [];

    this.glow = scene.add.image(this.x, this.y, 'glow_soft')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xf2c14e)
      .setAlpha(0.05)
      .setScale(2.6, 0.55)
      .setDepth((opts.depth ?? 10) - 2);

    this.plate = scene.add.graphics().setDepth((opts.depth ?? 10) - 1);

    if (opts.hintY !== undefined) {
      this.hintText = new PixelText(scene, this.x, opts.hintY, '', {
        scale: 1, align: 'center', color: opts.hintColor ?? 0x8a7a92,
      }).setDepth(opts.depth ?? 10);
    }

    items.forEach((item, i) => {
      const t = new PixelText(scene, this.x, this.y + i * this.gap - 4, '', {
        scale: this.scale, align: 'center', color: COL.dim,
      }).setDepth(opts.depth ?? 10);
      this.texts.push(t);
      const hitHeight = this.gap - 4;
      const zone = scene.add.zone(
        this.x - this.width / 2,
        this.y + i * this.gap - hitHeight / 2,
        this.width,
        hitHeight,
      )
        .setOrigin(0, 0)
        .setInteractive({ useHandCursor: true })
        .setDepth(opts.depth ?? 10);
      zone.on('pointerover', () => {
        if (!this.enabled) return;
        if (this.items[i].disabled) return;
        this.setIndex(i);
      });
      zone.on('pointerdown', () => {
        if (!this.enabled) return;
        if (this.items[i].disabled) return;
        this.setIndex(i);
        this.activate();
      });
      this.zones.push(zone);
    });

    this.setIndex(this.firstEnabled(), true);
  }

  firstEnabled() {
    const i = this.items.findIndex((it) => !it.disabled);
    return i < 0 ? 0 : i;
  }

  labelOf(item) {
    return typeof item.label === 'function' ? item.label() : item.label;
  }

  setIndex(i, silent = false) {
    const prev = this.index;
    this.index = Phaser.Math.Wrap(i, 0, this.items.length);
    this.refresh();
    if (!silent && prev !== this.index) audio.sfx('ui');
    this.onChange?.(this.index);
  }

  move(delta) {
    let i = this.index;
    for (let guard = 0; guard < this.items.length; guard++) {
      i = Phaser.Math.Wrap(i + delta, 0, this.items.length);
      if (!this.items[i].disabled) break;
    }
    this.setIndex(i);
  }

  activate() {
    const item = this.items[this.index];
    if (!item || item.disabled) {
      audio.sfx('hit');
      return;
    }
    audio.sfx('select');
    item.onSelect?.();
  }

  drawPlate() {
    const g = this.plate;
    if (!g) return;
    const item = this.items[this.index];
    const y = this.y + this.index * this.gap;
    const w = this.width;
    const h = this.gap - 4;
    const left = Math.round(this.x - w / 2);
    const top = Math.round(y - h / 2);
    const accent = item?.disabled ? 0x54465f : COL.gold;
    g.clear();
    // softly lit stone under the chosen line
    g.fillStyle(0x000000, 0.5);
    g.fillRect(left + 2, top + 2, w, h);
    g.fillStyle(0x1b1426, 1);
    g.fillRect(left, top, w, h);
    g.fillStyle(0x2c2340, 0.55);
    g.fillRect(left + 1, top + 1, w - 2, 1);
    g.fillStyle(0x0a0710, 0.6);
    g.fillRect(left + 1, top + h - 2, w - 2, 1);
    g.lineStyle(1, 0x3c3249, 1);
    g.strokeRect(left + 0.5, top + 0.5, w - 1, h - 1);
    // gilded end caps
    g.fillStyle(accent, 0.95);
    g.fillRect(left, top + 1, 2, h - 2);
    g.fillRect(left + w - 2, top + 1, 2, h - 2);
    g.fillRect(left + 2, top, 2, 1);
    g.fillRect(left + w - 4, top, 2, 1);
    g.fillRect(left + 2, top + h - 1, 2, 1);
    g.fillRect(left + w - 4, top + h - 1, 2, 1);
    // a clasp on the top edge
    g.fillStyle(COL.goldHi, 0.8);
    g.fillRect(left + Math.floor(w / 2) - 1, top - 1, 2, 1);
    this.glow?.setPosition(this.x, y);
  }

  refresh() {
    this.drawPlate();
    this.items.forEach((item, i) => {
      const selected = i === this.index;
      const label = this.labelOf(item);
      const prefix = selected ? '▶ ' : '  ';
      this.texts[i].setText(prefix + label);
      this.texts[i].setColor(item.disabled ? COL.faint : selected ? COL.gold : COL.dim);
      this.texts[i].setScale(item.disabled ? 1 : selected ? 1.04 : 1);
    });
    if (this.hintText) this.hintText.setText(this.items[this.index]?.hint || '');
  }

  setEnabled(v) {
    this.enabled = v;
    this.zones.forEach((z) => z.setVisible(v));
    if (v) this.refresh();
  }

  destroy() {
    this.texts.forEach((t) => t.destroy());
    this.zones.forEach((z) => z.destroy());
    this.plate?.destroy();
    this.glow?.destroy();
    this.hintText?.destroy();
    this.plate = null;
    this.glow = null;
    this.hintText = null;
    this.texts = [];
    this.zones = [];
  }
}

/** A carved button with gilded corners. */
export function button(scene, x, y, label, onClick, opts = {}) {
  const w = opts.width ?? 120;
  const h = opts.height ?? 18;
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (hover) => {
    g.clear();
    g.fillStyle(0x000000, 0.5);
    g.fillRect(-w / 2 + 2, -h / 2 + 2, w, h);
    g.fillStyle(hover ? 0x2b2137 : 0x191322, 1);
    g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle(hover ? 0x4b3d60 : 0x3a3150, 1);
    g.fillRect(-w / 2, -h / 2, w, 1);
    g.fillStyle(0x0a0710, 1);
    g.fillRect(-w / 2, h / 2 - 1, w, 1);
    g.lineStyle(1, hover ? COL.gold : 0x54465f, 1);
    g.strokeRect(-w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1);
    const tick = hover ? COL.gold : 0x6a5b7d;
    g.fillStyle(tick, hover ? 1 : 0.75);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const cx = sx < 0 ? -w / 2 : w / 2 - 4;
      const cy = sy < 0 ? -h / 2 : h / 2 - 1;
      g.fillRect(cx, cy, 4, 1);
      g.fillRect(sx < 0 ? cx : cx + 3, sy < 0 ? -h / 2 : h / 2 - 4, 1, 4);
    }
  };
  draw(false);
  const t = new PixelText(scene, 0, -4, label, { align: 'center', color: opts.color ?? COL.bone });
  c.add([g, t]);
  const zone = scene.add.zone(x - w / 2, y - h / 2, w, h)
    .setOrigin(0, 0)
    .setInteractive({ useHandCursor: true });
  zone.on('pointerover', () => { draw(true); t.setColor(COL.gold); audio.sfx('ui'); });
  zone.on('pointerout', () => { draw(false); t.setColor(opts.color ?? COL.bone); });
  zone.on('pointerdown', () => { audio.sfx('select'); onClick?.(); });
  c.once('destroy', () => zone.destroy());
  return c;
}
