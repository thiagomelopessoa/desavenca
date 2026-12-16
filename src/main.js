import '@fontsource/press-start-2p';
import '@fontsource/pixelify-sans';
import './styles/base.css';
import './styles/start-screen.css';
import './styles/hud.css';

import { exportSheets } from './art/spriteSheetLoader.js';
import { Game } from './core/Game.js';
import { Hud } from './ui/Hud.js';
import { MESSAGES, showMessage } from './ui/messages.js';
import { StartScreen } from './ui/StartScreen.js';

const hud = new Hud();

const game = new Game(document.querySelector('#game'), {
  onMapChange: (map) => hud.announceMap(map.name),
  onAssetProblem: () => showMessage(MESSAGES.artFailed),
  onTravelError: () => showMessage(MESSAGES.travelFailed),
});

const startScreen = new StartScreen({
  onEnter: async (name) => {
    hud.show();
    await game.enter(name);
  },
});

try {
  await game.load();
  startScreen.setReady();
} catch (error) {
  console.error('Falha ao carregar o mundo:', error);
  startScreen.setFailed();
  showMessage(MESSAGES.worldFailed, { isPermanent: true });
}

// Ferramentas de desenvolvimento no console. Não entram no build final.
if (import.meta.env.DEV) {
  window.desavenca = { game, exportSheets };
}
