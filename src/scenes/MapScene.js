import Phaser from 'phaser';
import { panel, text, stars, threatPips, divider, num, COL, chip, keyLegend, ornateBorder } from '../ui/widgets.js';
import { medallionTexture } from '../art/ui.js';
import { WORLDS, STAGES_PER_WORLD } from '../data/worlds.js';
import { STAGES, stageThreat } from '../data/levels.js';
import { save } from '../systems/save.js';
import { audio } from '../audio/audio.js';
import * as P from '../art/paint.js';

const NODE_X = [78, 186, 294, 402];
const NODE_Y = [80, 134];

export default class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  init(data) {
    this.mode = data.mode || 'solo';
    this.netRole = data.netRole || null;
    this.net = data.net || null;
    this.world = 0;
    this.slot = 0;
    const focus = data.focus;
    if (typeof focus === 'number') {
      this.world = Math.floor(focus / STAGES_PER_WORLD);
      this.slot = focus % STAGES_PER_WORLD;
    } else if (save.data.lastPlayed) {
      this.world = Math.floor(save.data.lastPlayed / STAGES_PER_WORLD);
      this.slot = save.data.lastPlayed % STAGES_PER_WORLD;
    }
    // never open on a world that is not reachable
    const maxWorld = Math.min(WORLDS.length - 1, Math.floor((save.unlockedCount() - 1) / STAGES_PER_WORLD));
    if (this.world > maxWorld) this.world = maxWorld;
  }

  create() {
    this.cameras.main.setBackgroundColor('#07050c');
    this.bg = this.add.graphics();
    this.drawBackdrop();
    this.add.image(0, 0, 'vignette').setOrigin(0).setDepth(-5).setAlpha(0.75);

    text(this, 14, 8, 'THE TRIALS OF HOLLOWMOOR', { color: COL.gold, scale: 1 });
    chip(this, 430, 5, '', { w: 96, h: 14 });
    this.starCount = text(this, 430, 8, '', { align: 'center', color: COL.bone, scale: 1 });

    this.tabObjects = [];
    this.drawTabs();

    this.nodeObjects = [];
    this.selGfx = this.add.graphics().setDepth(2);
    this.nextRing = this.add.graphics().setDepth(1);
    this.tweens.add({ targets: this.nextRing, alpha: 0.15, duration: 950, yoyo: true, repeat: -1 });
    this.drawNodes();

    panel(this, 20, 170, 440, 76, { accent: WORLDS[this.world].pal.accent, variant: 'ledger' });
    this.info = this.add.container(0, 0);
    divider(this, 34, 190, 412, 0x6a5a70);

    keyLegend(this, 240, 252, [
      ['ENTER', 'DESCEND'],
      ['Q E', 'HALLS'],
      ['ESC', this.mode === 'net' ? 'LEAVE' : 'BACK'],
    ], { gap: 16 });

    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,Q,E,ENTER,SPACE,ESC');
    this.input.keyboard.on('keydown-ESC', () => this.back());

    this.refresh();
    ornateBorder(this, { pad: 5, depth: 30, alpha: 0.8 });
    audio.playMusic('title');
  }

  drawBackdrop() {
    const pal = WORLDS[this.world].pal;
    const g = this.bg;
    g.clear();
    const top = P.mix(pal.deep, 0x1a1020, 0.5);
    g.fillGradientStyle(top, top, pal.deep, pal.deep, 1);
    g.fillRect(0, 0, 480, 270);

    // faint architecture: pillars, with the hall's banners hanging from them
    for (let i = 0; i < 6; i++) {
      const x = 18 + i * 84;
      g.fillStyle(P.mix(pal.stoneDk, pal.deep, 0.5), 0.5);
      g.fillRect(x, 46, 26, 152);
      g.fillRect(x - 4, 42, 34, 5);
      g.fillStyle(P.mix(pal.stoneDk, pal.deep, 0.25), 0.45);
      g.fillRect(x, 46, 1, 152);
      g.fillStyle(pal.banner, 0.42);
      g.fillPoints([
        new Phaser.Geom.Point(x + 4, 56),
        new Phaser.Geom.Point(x + 22, 56),
        new Phaser.Geom.Point(x + 22, 98),
        new Phaser.Geom.Point(x + 13, 108),
        new Phaser.Geom.Point(x + 4, 98),
      ], true);
      g.fillStyle(pal.prop, 0.5);
      g.fillRect(x + 12, 74, 2, 2);
      g.fillRect(x + 11, 77, 4, 1);
    }
    // floor sheen
    g.fillStyle(pal.accent, 0.05);
    g.fillRect(0, 190, 480, 80);
    this.bg.setDepth(-10);
  }

  drawTabs() {
    this.tabObjects.forEach((o) => o.destroy());
    this.tabObjects = [];
    WORLDS.forEach((w, i) => {
      const x = 8 + i * 94;
      const y = 28;
      const wdt = 90;
      const hgt = 24;
      const c = this.add.container(0, 0);
      const g = this.add.graphics();
      const active = i === this.world;
      const open = this.worldUnlocked(i);
      g.fillStyle(0x000000, 0.45);
      g.fillRect(x + 2, y + 2, wdt, hgt);
      g.fillStyle(active ? 0x241a30 : open ? 0x171120 : 0x0e0a14, 1);
      g.fillRect(x, y, wdt, hgt);
      g.fillStyle(active ? 0x443455 : open ? 0x2a2335 : 0x201b29, 1);
      g.fillRect(x, y, wdt, 1);
      g.lineStyle(1, active ? w.pal.accent : open ? 0x3c3249 : 0x241e2d, 1);
      g.strokeRect(x + 0.5, y + 0.5, wdt - 1, hgt - 1);
      if (active) {
        g.fillStyle(w.pal.accent, 0.95);
        g.fillRect(x, y + hgt - 2, wdt, 2);
        g.fillStyle(COL.gold, 0.9);
        g.fillRect(x + Math.floor(wdt / 2) - 1, y - 1, 2, 1);
      }

      const label = this.add.container(0, 0);
      label.add(text(this, x + 6, y + 5, `${w.roman}`, {
        color: active ? COL.gold : open ? COL.dim : COL.faint, scale: 1,
      }));
      label.add(text(this, x + 6 + w.roman.length * 6 + 6, y + 5, w.short ?? w.name.split(' ')[0], {
        color: open ? (active ? COL.bone : COL.dim) : COL.faint, scale: 1,
      }));
      let worldStars = 0;
      for (let st = i * STAGES_PER_WORLD; st < (i + 1) * STAGES_PER_WORLD; st += 1) worldStars += save.stars(st);
      if (!open) {
        label.add(this.add.image(x + wdt - 13, y + 15, 'icon_lock').setScale(1).setTint(0x8a7a92));
        label.add(text(this, x + 6, y + 14, 'SEALED', { color: 0x4e4256, scale: 1 }));
      } else {
        label.add(text(this, x + 6, y + 14, `★ ${worldStars}/24`, {
          color: active ? COL.gold : 0x7d6f86, scale: 1,
        }));
      }
      const hit = this.add.zone(x, y, wdt, hgt).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        if (!this.worldUnlocked(i)) {
          audio.sfx('hit');
          return;
        }
        if (this.world === i) return;
        this.world = i;
        this.slot = 0;
        this.drawBackdrop();
        this.drawTabs();
        this.drawNodes();
        this.refresh();
        audio.sfx('select');
      });
      c.add([g, label]);
      this.tabObjects.push(c, hit);
    });
  }

  drawNodes() {
    this.nodeObjects.forEach((o) => o.destroy());
    this.nodeObjects = [];
    this.markNextTrial();

    const pal = WORLDS[this.world].pal;
    const g = this.add.graphics();
    // a worn trail of stones between the trials
    for (let i = 0; i < STAGES_PER_WORLD - 1; i++) {
      const p = this.nodePos(i);
      const q = this.nodePos(i + 1);
      for (let step = 0; step <= 10; step++) {
        const t = step / 10;
        if (t < 0.18 || t > 0.82) continue;
        const x = Math.round(P.lerp(p.x, q.x, t));
        const y = Math.round(P.lerp(p.y, q.y, t));
        g.fillStyle(step % 2 ? 0x4a4058 : 0x342c42, 1);
        g.fillRect(x, y, 2, 1);
      }
    }
    this.nodeObjects.push(g);

    for (let i = 0; i < STAGES_PER_WORLD; i++) {
      const stage = this.world * STAGES_PER_WORLD + i;
      const pos = this.nodePos(i);
      const unlocked = save.isUnlocked(stage);
      const cleared = save.stars(stage);
      const boss = i === STAGES_PER_WORLD - 1;
      const kind = !unlocked ? 'locked' : boss ? 'boss' : 'open';

      const c = this.add.container(pos.x, pos.y);
      // shadow under the medallion
      const sh = this.add.image(1, 2, medallionTexture(this, kind, pal.accent)).setTint(0x000000).setAlpha(0.5);
      c.add(sh);
      c.add(this.add.image(0, 0, medallionTexture(this, kind, pal.accent)));

      if (boss && unlocked) {
        const crown = this.add.graphics();
        crown.fillStyle(pal.prop, 1);
        crown.fillRect(-6, -17, 13, 2);
        for (let k = 0; k < 3; k++) crown.fillRect(-6 + k * 5, -20, 2, 3);
        crown.fillStyle(COL.goldHi, 0.9);
        crown.fillRect(-6, -17, 13, 1);
        c.add(crown);
      }

      if (unlocked) {
        c.add(text(this, 0, -3, String(stage + 1).padStart(2, '0'), {
          align: 'center', color: boss ? 0x2a1a20 : cleared ? COL.gold : COL.bone, scale: 1,
        }));
      } else {
        c.add(this.add.image(0, -1, 'icon_lock').setScale(1).setTint(0x8a7a92).setAlpha(0.95));
      }

      if (unlocked && cleared > 0) {
        c.add(stars(this, -9, 20, cleared, 3, { emptyAlpha: 0.35 }));
      }

      // hovering must never rebuild this zone: the click that follows would land on
      // a destroyed object and be swallowed.
      const hit = this.add.zone(pos.x - 15, pos.y - 15, 30, 30).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => this.select(i));
      hit.on('pointerdown', () => {
        this.select(i, true);
        if (unlocked) this.launch();
        else audio.sfx('hit');
      });
      this.nodeObjects.push(c, hit);
    }
    this.drawSelection();
  }

  /** Highlights the chosen trial without touching the hit zones. */
  select(i, silent = false) {
    if (this.slot === i) return;
    this.slot = i;
    this.drawSelection();
    this.refresh();
    if (!silent) audio.sfx('ui');
  }

  drawSelection() {
    if (!this.selGfx) return;
    const pos = this.nodePos(this.slot);
    const unlocked = save.isUnlocked(this.world * STAGES_PER_WORLD + this.slot);
    const accent = unlocked ? COL.gold : COL.rust;
    const g = this.selGfx;
    g.clear();
    g.lineStyle(1, accent, 0.95);
    g.strokeRect(pos.x - 17.5, pos.y - 17.5, 35, 35);
    g.lineStyle(1, accent, 0.32);
    g.strokeRect(pos.x - 20.5, pos.y - 20.5, 41, 41);
    g.fillStyle(accent, 0.9);
    for (const [dx, dy] of [[-21, -21], [18, -21], [-21, 18], [18, 18]]) {
      g.fillRect(pos.x + dx, pos.y + dy, 3, 3);
    }
  }

  nodePos(i) {
    return { x: NODE_X[i % 4], y: NODE_Y[Math.floor(i / 4)] };
  }

  /** Gold ring around the trial the warden should attempt next. */
  markNextTrial() {
    if (!this.nextRing) return;
    const next = Math.min(save.unlockedCount() - 1, WORLDS.length * STAGES_PER_WORLD - 1);
    this.nextRing.clear();
    if (Math.floor(next / STAGES_PER_WORLD) !== this.world) {
      this.nextRing.setVisible(false);
      return;
    }
    const pos = this.nodePos(next % STAGES_PER_WORLD);
    this.nextRing.lineStyle(1, COL.gold, 0.7);
    this.nextRing.strokeCircle(pos.x, pos.y, 21);
    this.nextRing.setVisible(true);
  }

  worldUnlocked(i) {
    return i * STAGES_PER_WORLD < save.unlockedCount();
  }

  refresh() {
    const stage = this.world * STAGES_PER_WORLD + this.slot;
    const def = STAGES[stage];
    const pal = WORLDS[this.world].pal;
    const unlocked = save.isUnlocked(stage);

    this.info.removeAll(true);
    this.info.add(text(this, 34, 178, `${WORLDS[this.world].roman} · TRIAL ${stage + 1}/${WORLDS.length * STAGES_PER_WORLD}`, {
      color: pal.prop ?? COL.gold, scale: 1,
    }));
    this.info.add(text(this, 34, 194, def.name, { color: unlocked ? COL.bone : COL.faint, scale: 2 }));

    const threat = Math.min(5, Math.ceil(stageThreat(stage) / 2.6));
    this.info.add(threatPips(this, 34, 214, threat));

    const cleared = save.stars(stage);
    if (!unlocked) {
      this.info.add(text(this, 34, 230, 'SEALED BY THE KEEP', { color: COL.rust, scale: 1 }));
    } else {
      this.info.add(stars(this, 36, 230, cleared, 3));
      if (cleared) {
        const bestTime = save.data.cleared[stage]?.time;
        this.info.add(text(this, 68, 230, `BEST ${num(save.best(stage))}${bestTime ? ` · ${bestTime}S` : ''}`, {
          color: COL.dim, scale: 1,
        }));
      }
    }

    this.info.add(text(this, 446, 178, `${def.bubbles.length} ORBS`, { align: 'right', color: COL.bone, scale: 1 }));
    this.info.add(text(this, 446, 194, `PAR ${def.par}S`, { align: 'right', color: COL.dim, scale: 1 }));
    if (def.boss) {
      this.info.add(text(this, 446, 208, 'WARDEN', { align: 'right', color: COL.rust, scale: 1 }));
    } else if (this.mode === 'net') {
      this.info.add(text(this, 446, 208, 'LINKED', { align: 'right', color: COL.cool, scale: 1 }));
    }
    // the one the warden should attempt next, called out in the ledger
    const next = Math.min(Math.max(0, save.unlockedCount() - 1), WORLDS.length * STAGES_PER_WORLD - 1);
    if (unlocked && !cleared && stage === next) {
      this.info.add(text(this, 446, 228, 'YOUR NEXT TRIAL', { align: 'right', color: COL.gold, scale: 1 }));
    }

    this.starCount.setText(`★ ${save.totalStars()}/${WORLDS.length * STAGES_PER_WORLD * 3}`);
  }

  launch() {
    const stage = this.world * STAGES_PER_WORLD + this.slot;
    if (!save.isUnlocked(stage)) return;
    audio.sfx('select');
    if (this.mode === 'net' && this.netRole === 'host' && this.net?.connected) {
      this.net.send({ t: 'start', stage });
    }
    this.scene.start('Game', {
      stage,
      mode: this.mode === 'local' ? 'local' : this.mode === 'net' ? 'net' : 'solo',
      netRole: this.mode === 'net' ? this.netRole : null,
      net: this.net,
    });
  }

  back() {
    if (this.mode === 'net') {
      this.net?.destroy();
    }
    this.scene.start('Title');
  }

  update() {
    const k = this.keys;
    const just = Phaser.Input.Keyboard.JustDown;
    let changed = false;

    if (just(k.LEFT) || just(k.A)) {
      if (this.slot % 4 === 0) {
        if (this.slot === 4) this.slot = 3;
        else this.stepWorld(-1);
      } else this.slot -= 1;
      changed = true;
    }
    if (just(k.RIGHT) || just(k.D)) {
      if (this.slot % 4 === 3) {
        if (this.slot === 3) this.slot = 4;
        else this.stepWorld(1);
      } else this.slot += 1;
      changed = true;
    }
    if (just(k.UP) || just(k.W)) {
      if (this.slot >= 4) this.slot -= 4;
      changed = true;
    }
    if (just(k.DOWN) || just(k.S)) {
      if (this.slot < 4) this.slot += 4;
      changed = true;
    }
    if (just(k.Q)) this.stepWorld(-1);
    if (just(k.E)) this.stepWorld(1);

    if (changed) {
      changed = false;
      this.drawSelection();
      this.refresh();
      audio.sfx('ui');
    }

    if (just(k.ENTER) || just(k.SPACE)) this.launch();
  }

  stepWorld(dir) {
    let w = this.world;
    for (let i = 0; i < WORLDS.length; i++) {
      w = Phaser.Math.Wrap(w + dir, 0, WORLDS.length);
      if (this.worldUnlocked(w)) break;
    }
    if (w === this.world) {
      audio.sfx('hit');
      return;
    }
    this.world = w;
    this.drawBackdrop();
    this.drawTabs();
    this.drawNodes();
    this.refresh();
    audio.sfx('ui');
  }
}
