import '@fontsource/press-start-2p';
import '@fontsource/pixelify-sans';
import './styles/base.css';
import './styles/controls.css';
import './styles/start-screen.css';
import './styles/hud.css';
import './styles/editor.css';
import './styles/voice.css';
import './styles/screen.css';
import './styles/gnome.css';

import { exportSheets } from './art/spriteSheetLoader.js';
import { Game } from './core/Game.js';
import { AvatarEditor } from './editor/AvatarEditor.js';
import { loadSavedAvatar, saveAvatar } from './editor/avatarImage.js';
import { MusicGnome } from './gnome/MusicGnome.js';
import { Multiplayer } from './network/Multiplayer.js';
import { ScreenShare } from './screen/ScreenShare.js';
import { GnomeOffer } from './ui/GnomeOffer.js';
import { GnomePanel } from './ui/GnomePanel.js';
import { GnomeScreen } from './ui/GnomeScreen.js';
import { Hud } from './ui/Hud.js';
import { MESSAGES, showMessage } from './ui/messages.js';
import { InstallButton } from './ui/InstallButton.js';
import { ScreenWindow } from './ui/ScreenWindow.js';
import { StartScreen } from './ui/StartScreen.js';
import { VoicePanel } from './ui/VoicePanel.js';
import { VoiceChat } from './voice/VoiceChat.js';
import { VoiceKeys } from './voice/VoiceKeys.js';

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

new InstallButton();

const hud = new Hud({
  onOpenEditor: openEditor,
  onToggleScreen: () => (screenShare.isSharing ? screenShare.stop() : screenShare.start()),
});

const multiplayer = new Multiplayer({
  onStatusChange: (status, otherCount) => {
    hud.showStatus(status, otherCount);
    gnomePanel.refresh(); // quem pode controlar depende de quem está aqui
  },
  onFailure: () => showMessage(MESSAGES.multiplayerFailed),
});

const gnome = new MusicGnome({
  multiplayer,
  callbacks: {
    onChange: () => gnomePanel.refresh(),
    // O painel aberto cobre os avisos comuns, então o erro aparece nele.
    onProblem: (name) => {
      if (gnomePanel.dialog.open) gnomePanel.showProblem(MESSAGES[name]);
      else showMessage(MESSAGES[name]);
    },
    offerView: new GnomeOffer({ onAnswer: (isAccepted) => gnome.answerOffer(isAccepted) }),
    createScreen: () => new GnomeScreen({
      onToggleSize: () => gnome.changeSettings({ isLarge: !gnome.settings.isLarge }),
      onToggleSilence: () => gnome.setSilenced(gnome.isListening),
    }),
  },
});

const gnomePanel = new GnomePanel({
  gnome,
  onOpen: () => game.setPaused(true),
  onClose: () => game.setPaused(false),
});

const canvas = document.querySelector('#game');
canvas.addEventListener('click', (event) => {
  if (gnome.isGnomeAt(game.getWorldPoint(event))) gnomePanel.open();
});
canvas.addEventListener('pointermove', (event) => {
  canvas.style.cursor = gnome.isGnomeAt(game.getWorldPoint(event)) ? 'pointer' : '';
});

const game = new Game(canvas, {
  multiplayer,
  gnome,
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

const voice = new VoiceChat({
  multiplayer,
  callbacks: {
    onChange: () => voicePanel.refresh(),
    // O painel aberto cobre os avisos comuns, então o erro aparece nele.
    onProblem: (message) => {
      if (voicePanel.dialog.open) voicePanel.showProblem(message);
      else showMessage(message);
    },
  },
});

const voicePanel = new VoicePanel({
  voice,
  onOpen: () => game.setPaused(true),
  onClose: () => game.setPaused(false),
});

new VoiceKeys({ voice, onToggleMute: () => voice.setMuted(!voice.isMuted) });

const screenShare = new ScreenShare({
  voice,
  callbacks: {
    onChange: () => hud.showSharing(screenShare.isSharing),
    onProblem: showMessage,
    createWindow: (name) => new ScreenWindow(name),
  },
});

const startScreen = new StartScreen({
  onOpenEditor: openEditor,
  onEnter: async (name) => {
    hud.show();
    await game.enter(name);
    voice.start(game.player);
    screenShare.activate(game.player);
    gnome.start(game.player);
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
  window.desavenca = { game, editor, multiplayer, voice, screenShare, gnome, exportSheets };
}
