import { createCanvas } from '../art/procedural/pixelTools.js';
import { createRandom } from '../core/random.js';
import { prefersReducedMotion } from '../core/reducedMotion.js';

const SIZE = 256;
const LAYERS = [
  { speedX: 7, speedY: 2, parallax: 1, opacity: 0.6 },
  { speedX: -4, speedY: 3, parallax: 1.25, opacity: 0.4 }, // mais "perto" da câmera
];

const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

// Ruído de valor: sorteia uma grade de números e suaviza entre eles.
// O resto da divisão (%) faz a borda direita casar com a esquerda.
function createNoise(cells, seed) {
  const random = createRandom(seed);
  const values = Array.from({ length: cells * cells }, random.next);
  const valueAt = (x, y) => values[(y % cells) * cells + (x % cells)];

  return (pixelX, pixelY) => {
    const x = (pixelX / SIZE) * cells;
    const y = (pixelY / SIZE) * cells;
    const cellX = Math.floor(x);
    const cellY = Math.floor(y);
    const tx = smooth(x - cellX);
    const ty = smooth(y - cellY);
    return mix(
      mix(valueAt(cellX, cellY), valueAt(cellX + 1, cellY), tx),
      mix(valueAt(cellX, cellY + 1), valueAt(cellX + 1, cellY + 1), tx),
      ty,
    );
  };
}

function createFogTexture(color) {
  const { canvas, ctx } = createCanvas(SIZE, SIZE);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Soma ruídos de tamanhos diferentes: manchas grandes com detalhe fino.
  const octaves = [createNoise(4, 11), createNoise(8, 22), createNoise(16, 33)];
  const image = ctx.getImageData(0, 0, SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const value = octaves[0](x, y) * 0.55 + octaves[1](x, y) * 0.3 + octaves[2](x, y) * 0.15;
      const density = Math.max(0, (value - 0.38) / 0.5);
      // 10 níveis de transparência, para as manchas terem cara de pixel art.
      image.data[(y * SIZE + x) * 4 + 3] = Math.min(255, (Math.round(density * 10) / 10) * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export class Fog {
  constructor() {
    this.textures = new Map();
  }

  getTexture(color) {
    if (!this.textures.has(color)) this.textures.set(color, createFogTexture(color));
    return this.textures.get(color);
  }

  draw(ctx, { ambience, camera, time }) {
    if (!ambience.fog) return;
    const texture = this.getTexture(ambience.fogColor);
    const drift = prefersReducedMotion() ? 0 : time;

    for (const layer of LAYERS) {
      // Presa ao mundo: ao andar, o jogador atravessa a névoa.
      const offsetX = Math.round(camera.x * layer.parallax - drift * layer.speedX);
      const offsetY = Math.round(camera.y * layer.parallax - drift * layer.speedY);
      const startX = -(((offsetX % SIZE) + SIZE) % SIZE);
      const startY = -(((offsetY % SIZE) + SIZE) % SIZE);

      ctx.globalAlpha = ambience.fog * layer.opacity;
      for (let y = startY; y < camera.height; y += SIZE) {
        for (let x = startX; x < camera.width; x += SIZE) ctx.drawImage(texture, x, y);
      }
    }
    ctx.globalAlpha = 1;
  }
}
