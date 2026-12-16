import '@fontsource/press-start-2p';
import '@fontsource/pixelify-sans';
import './styles/base.css';
import './styles/controls.css';
import './styles/start-screen.css';
import './styles/hud.css';
import './styles/editor.css';

import { exportSheets } from './art/spriteSheetLoader.js';
import { Game } from './core/Game.js';
import { AvatarEditor } from './editor/AvatarEditor.js';
import { loadSavedAvatar, saveAvatar } from './editor/avatarImage.js';
import { Multiplayer } from './network/Multiplayer.js';
import { Hud } from './ui/Hud.js';
import { MESSAGES, showMessage } from './ui/messages.js';
import { StartScreen } from './ui/StartScreen.js';

let avatarCanvas = null; // desenho atual, ou null para o viajante padrão

function useAvatar(canvas) {
  avatarCanvas = canvas;
  game.setAvatar(canvas);
  startScreen.showAvatar(canvas);
}

function openEditor() {
  game.setPaused(true);
  editor.open({ current: avatarCanvas, template: game.getDefaultAvatarImage() });
}

const hud = new Hud({ onOpenEditor: openEditor });

const multiplayer = new Multiplayer({
  onStatusChange: (status, otherCount) => hud.showStatus(status, otherCount),
  onFailure: () => showMessage(MESSAGES.multiplayerFailed),
});

const game = new Game(document.querySelector('#game'), {
  multiplayer,
  onMapChange: (map) => hud.announceMap(map.name),
  onAssetProblem: () => showMessage(MESSAGES.artFailed),
  onTravelError: () => showMessage(MESSAGES.travelFailed),
});

const editor = new AvatarEditor({
  onSave: (canvas) => {
    useAvatar(canvas);
    if (!saveAvatar(canvas)) showMessage(MESSAGES.avatarNotStored);
  },
  onClose: () => game.setPaused(false),
});

const startScreen = new StartScreen({
  onOpenEditor: openEditor,
  onEnter: async (name) => {
    hud.show();
    await game.enter(name);
  },
});

try {
  const [savedAvatar] = await Promise.all([loadSavedAvatar(), game.load()]);
  if (savedAvatar) useAvatar(savedAvatar);
  else startScreen.showAvatar(game.getDefaultAvatarImage());
  startScreen.setReady();
} catch (error) {
  console.error('Falha ao carregar o mundo:', error);
  startScreen.setFailed();
  showMessage(MESSAGES.worldFailed, { isPermanent: true });
}

// Ferramentas de desenvolvimento no console. Não entram no build final.
if (import.meta.env.DEV) {
  window.desavenca = { game, editor, multiplayer, exportSheets };
}
