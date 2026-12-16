import { createCanvas } from '../art/procedural/pixelTools.js';
import { AVATAR_SIZE as SIZE, STORAGE_KEYS } from '../config/constants.js';
import { readStorage, writeStorage } from '../core/storage.js';
import { isValidAvatarUrl } from './avatarFormat.js';
import { toHex } from './imageProcessing.js';
import { createPixels } from './pixels.js';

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

export const canvasToUrl = (canvas) => canvas.toDataURL('image/png');

// Texto (salvo ou recebido pela rede) → canvas. Lança erro se não servir.
export async function decodeAvatar(dataUrl) {
  if (!isValidAvatarUrl(dataUrl)) throw new Error('Avatar em formato inesperado');
  const image = new Image();
  image.src = dataUrl;
  await image.decode();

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
  return writeStorage(STORAGE_KEYS.avatar, canvasToUrl(canvas));
}
