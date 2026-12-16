import { STORAGE_KEYS } from '../config/constants.js';
import { readStorage, writeStorage } from '../core/storage.js';

// São só seus. isSuggesting liga o "próxima música?" quando seus pedidos acabam.
export const DEFAULT_MUSIC_SETTINGS = { volume: 0.5, isMuted: false, isLarge: false, isSuggesting: true };

export function sanitizeMusicSettings(saved) {
  const settings = { ...DEFAULT_MUSIC_SETTINGS };
  for (const key of Object.keys(settings)) {
    if (typeof saved?.[key] === typeof settings[key]) settings[key] = saved[key];
  }
  if (!(settings.volume >= 0 && settings.volume <= 1)) settings.volume = DEFAULT_MUSIC_SETTINGS.volume;
  return settings;
}

export function loadMusicSettings() {
  try {
    return sanitizeMusicSettings(JSON.parse(readStorage(STORAGE_KEYS.music)));
  } catch {
    return { ...DEFAULT_MUSIC_SETTINGS };
  }
}

export const saveMusicSettings = (settings) =>
  writeStorage(STORAGE_KEYS.music, JSON.stringify(settings));
