import { createCanvas, outline } from '../art/procedural/pixelTools.js';
import { AVATAR_SIZE } from '../config/constants.js';
import { PALETTE } from '../config/palette.js';

const FONT = '8px "Press Start 2P", monospace';
const TEXT_HEIGHT = 14;

// Canvas não espera a fonte carregar: desenharia com a fonte padrão.
// O nome vai junto porque acentos e outros alfabetos ficam em arquivos à parte.
export async function loadNameFont(sampleText) {
  try {
    await document.fonts.load(FONT, sampleText);
  } catch (error) {
    console.warn('Fonte pixelada indisponível, usando a padrão:', error);
  }
}

function renderText(text) {
  const measure = createCanvas(1, 1).ctx;
  measure.font = FONT;
  const width = Math.ceil(measure.measureText(text).width) + 4;

  const { canvas, ctx } = createCanvas(width, TEXT_HEIGHT);
  ctx.font = FONT;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.bone;
  ctx.fillText(text, 2, 11);

  // O navegador suaviza as letras. Deixamos cada pixel aceso ou apagado.
  const image = ctx.getImageData(0, 0, width, TEXT_HEIGHT);
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i] > 110 ? 255 : 0;
  ctx.putImageData(image, 0, 0);

  outline(canvas, PALETTE.black);
  return canvas;
}

// Desenhar texto é caro, então cada nome é desenhado uma vez e reaproveitado.
export class NameTagRenderer {
  constructor() {
    this.cache = new Map();
  }

  draw(ctx, camera, actor) {
    if (!actor.name || !camera.sees(actor.x - 80, actor.y - 48, 160, 48)) return;
    if (!this.cache.has(actor.name)) this.cache.set(actor.name, renderText(actor.name));
    const label = this.cache.get(actor.name);
    const x = Math.round(actor.x) - camera.x - Math.floor(label.width / 2);
    const y = Math.round(actor.y) - camera.y - AVATAR_SIZE - TEXT_HEIGHT + 2;
    ctx.drawImage(label, x, y);
  }
}
