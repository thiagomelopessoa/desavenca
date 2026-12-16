import { createCanvas } from '../art/procedural/pixelTools.js';
import { AVATAR_SIZE as SIZE, STORAGE_KEYS } from '../config/constants.js';
import { readStorage, writeStorage } from '../core/storage.js';
import { toHex } from './imageProcessing.js';
import { createPixels } from './pixels.js';

const PNG_PREFIX = 'data:image/png;base64,';
// Um PNG de 32x32 nunca chega perto disto. Na Fase 3, o limite também protege
// contra alguém enviar um arquivo enorme como avatar.
const MAX_DATA_URL_LENGTH = 12000;

export function pixelsToCanvas(pixels) {
  const { canvas, ctx } = createCanvas(SIZE, SIZE);
  pixels.forEach((color, index) => {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(index % SIZE, Math.floor(index / SIZE), 1, 1);
  });
  return canvas;
}

export function canvasToPixels(canvas) {
  const { data } = canvas.getContext('2d').getImageData(0, 0, SIZE, SIZE);
  return createPixels().map((_, index) => {
    const [r, g, b, alpha] = data.subarray(index * 4, index * 4 + 4);
    return alpha < 128 ? null : toHex([r, g, b]);
  });
}

// Texto salvo → canvas. Lança erro se não for um PNG de 32x32.
export async function decodeAvatar(dataUrl) {
  if (!dataUrl.startsWith(PNG_PREFIX) || dataUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error('Avatar em formato inesperado');
  }
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  if (image.width !== SIZE || image.height !== SIZE) throw new Error('Avatar fora do tamanho');

  const { canvas, ctx } = createCanvas(SIZE, SIZE);
  ctx.drawImage(image, 0, 0);
  return canvas;
}

// Devolve o canvas do avatar salvo, ou null se não há um que preste.
export async function loadSavedAvatar() {
  const dataUrl = readStorage(STORAGE_KEYS.avatar);
  if (!dataUrl) return null;
  try {
    return await decodeAvatar(dataUrl);
  } catch (error) {
    console.warn('Avatar salvo ignorado:', error);
    return null;
  }
}

// Devolve false se o navegador não deixou guardar.
export function saveAvatar(canvas) {
  return writeStorage(STORAGE_KEYS.avatar, canvas.toDataURL('image/png'));
}
