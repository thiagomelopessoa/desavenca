import { createCanvas } from '../art/procedural/pixelTools.js';
import { AVATAR_SIZE } from '../config/constants.js';
import { downscale, findVisibleBounds, fitInside, quantize, toHex } from './imageProcessing.js';
import { createPixels, setPixel } from './pixels.js';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const WORK_SIZE = 256; // reduz fotos grandes antes de ler os pixels

// Erros que a pessoa pode resolver. A mensagem vai direto para a tela.
export class ImportError extends Error {}

async function decodeFile(file) {
  if (file.size > MAX_FILE_BYTES) {
    throw new ImportError('Esse retrato pesa demais para o altar. Use uma imagem de até 20 MB.');
  }
  try {
    return await createImageBitmap(file);
  } catch {
    throw new ImportError('As runas desse arquivo são ilegíveis. Use PNG, JPG, GIF ou WebP.');
  }
}

function readImageData(bitmap) {
  const scale = Math.min(1, WORK_SIZE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const { ctx } = createCanvas(width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return ctx.getImageData(0, 0, width, height);
}

// Arquivo → grade de 32x32 com no máximo maxColors cores.
// A imagem nunca sai do computador: tudo acontece no navegador.
export async function importImage(file, maxColors) {
  const image = readImageData(await decodeFile(file));
  const bounds = findVisibleBounds(image);
  if (!bounds) throw new ImportError('Só há névoa nessa imagem. Ela é toda transparente.');

  const size = fitInside(bounds, AVATAR_SIZE);
  const colors = quantize(downscale(image, bounds, size), maxColors);

  // Centraliza na horizontal e apoia no chão, porque é ali que ficam os pés.
  const pixels = createPixels();
  const offsetX = Math.floor((AVATAR_SIZE - size.width) / 2);
  const offsetY = AVATAR_SIZE - size.height;
  colors.forEach((color, index) => {
    if (!color) return;
    setPixel(pixels, offsetX + (index % size.width), offsetY + Math.floor(index / size.width), toHex(color));
  });
  return pixels;
}
