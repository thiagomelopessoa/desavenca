import { STORAGE_KEYS } from '../config/constants.js';
import { readStorage, writeStorage } from '../core/storage.js';

export const DEFAULT_VOICE_SETTINGS = {
  microphoneId: '', // vazio = padrão do sistema
  speakerId: '',
  volume: 1,
  mode: 'open', // 'open' (voz contínua) ou 'push' (aperte para falar)
  pushKey: 'KeyV',
  noiseSuppression: true,
  echoCancellation: true,
};

// Teclas que o jogo já usa, ou que não fazem sentido segurar.
const RESERVED_KEYS = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyM',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Escape', 'Tab', 'Enter', 'MetaLeft', 'MetaRight',
];

export const isAllowedPushKey = (code) =>
  typeof code === 'string' && code !== '' && !RESERVED_KEYS.includes(code);

// Junta o que foi salvo com os padrões, descartando o que estiver estranho.
export function sanitizeVoiceSettings(saved) {
  const settings = { ...DEFAULT_VOICE_SETTINGS };
  for (const key of Object.keys(settings)) {
    if (typeof saved?.[key] === typeof settings[key]) settings[key] = saved[key];
  }
  if (!(settings.volume >= 0 && settings.volume <= 1)) settings.volume = 1;
  if (!['open', 'push'].includes(settings.mode)) settings.mode = 'open';
  if (!isAllowedPushKey(settings.pushKey)) settings.pushKey = DEFAULT_VOICE_SETTINGS.pushKey;
  return settings;
}

export function loadVoiceSettings() {
  try {
    return sanitizeVoiceSettings(JSON.parse(readStorage(STORAGE_KEYS.voice)));
  } catch {
    return { ...DEFAULT_VOICE_SETTINGS };
  }
}

export const saveVoiceSettings = (settings) =>
  writeStorage(STORAGE_KEYS.voice, JSON.stringify(settings));

// O que pedimos ao navegador ao abrir o microfone.
export function createConstraints({ microphoneId, noiseSuppression, echoCancellation }) {
  return {
    audio: {
      ...(microphoneId && { deviceId: { exact: microphoneId } }),
      noiseSuppression,
      echoCancellation,
      autoGainControl: true,
    },
  };
}

const KEY_NAMES = {
  Space: 'Espaço',
  ShiftLeft: 'Shift esquerdo',
  ShiftRight: 'Shift direito',
  ControlLeft: 'Ctrl esquerdo',
  ControlRight: 'Ctrl direito',
  AltLeft: 'Alt esquerdo',
  AltRight: 'Alt direito',
  CapsLock: 'Caps Lock',
};

export const getKeyName = (code) => KEY_NAMES[code] ?? code.replace(/^(Key|Digit)/, '');
