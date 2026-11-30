import Phaser from 'phaser';
import './style.css';
import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import MapScene from './scenes/MapScene.js';
import GameScene from './game/GameScene.js';
import LobbyScene from './scenes/LobbyScene.js';
import SettingsScene from './scenes/SettingsScene.js';
import { audio } from './audio/audio.js';
import { loadBalance } from './systems/balance.js';

export const GAME_W = 480;
export const GAME_H = 270;

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#07050c',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_W,
    height: GAME_H,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 0 }, debug: false },
  },
  audio: { noAudio: true },
  banner: false,
  scene: [BootScene, TitleScene, MapScene, LobbyScene, SettingsScene, GameScene],
};

export let game = null;

async function start() {
  // public/balance.json first, so the first stage already plays with tuned numbers
  await loadBalance();

  game = new Phaser.Game(config);
  window.__game = game;

  // Unlock the synth on the first real gesture, as browsers insist.
  const unlock = () => {
    audio.init();
    audio.resume();
    if (!game.scene.isActive('Boot')) audio.playMusic('title');
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
  window.addEventListener('touchstart', unlock, { once: true });

  document.addEventListener('contextmenu', (e) => e.preventDefault());
}

start();

export default game;
