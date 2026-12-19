import { AVATAR_SIZE } from '../config/constants.js';

const PNG_PREFIX = 'data:image/png;base64,';
const PNG_SIGNATURE = '\x89PNG\r\n\x1a\n';
// Um PNG de 32x32 nunca chega perto disto.
const MAX_DATA_URL_LENGTH = 12000;

// Confere o texto do avatar SEM abrir a imagem. O avatar dos outros vem da
// internet, e um PNG minúsculo pode declarar 20000x20000 pixels e travar o
// navegador ao ser aberto. O tamanho fica nos primeiros 24 bytes do arquivo.
export function isValidAvatarUrl(value) {
  if (typeof value !== 'string' || value.length > MAX_DATA_URL_LENGTH) return false;
  if (!value.startsWith(PNG_PREFIX)) return false;

  let header;
  try {
    header = atob(value.slice(PNG_PREFIX.length, PNG_PREFIX.length + 32));
  } catch {
    return false;
  }
  if (header.length < 24 || !header.startsWith(PNG_SIGNATURE)) return false;

  const readNumber = (offset) =>
    [0, 1, 2, 3].reduce((total, i) => total * 256 + header.charCodeAt(offset + i), 0);
  return readNumber(16) === AVATAR_SIZE && readNumber(20) === AVATAR_SIZE;
}

// Texto salvo → lista com `count` espaços. O que não servir vira null.
export function parseSlots(text, count) {
  let saved = null;
  try {
    saved = JSON.parse(text);
  } catch {
    // Texto estragado: começa com todos vazios.
  }
  return Array.from({ length: count }, (_, index) => {
    const url = Array.isArray(saved) ? saved[index] : null;
    return isValidAvatarUrl(url) ? url : null;
  });
}
