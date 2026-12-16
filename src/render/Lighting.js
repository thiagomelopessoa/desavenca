import { createCanvas } from '../art/procedural/pixelTools.js';
import { prefersReducedMotion } from '../core/reducedMotion.js';

const SPRITE_RADIUS = 64;
const BANDS = 12; // degraus visíveis combinam mais com pixel art que um degradê liso

// Círculo de luz desenhado uma única vez e depois só esticado.
function createLightSprite(color) {
  const { canvas, ctx } = createCanvas(SPRITE_RADIUS * 2, SPRITE_RADIUS * 2);
  ctx.fillStyle = color;
  ctx.globalCompositeOperation = 'lighter';
  for (let band = BANDS; band >= 1; band--) {
    ctx.globalAlpha = 1 / BANDS; // os círculos se somam: o centro fica mais forte
    ctx.beginPath();
    ctx.arc(SPRITE_RADIUS, SPRITE_RADIUS, (SPRITE_RADIUS * band) / BANDS, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

// Como funciona:
// 1. Um canvas separado é preenchido com escuridão.
// 2. Cada luz "apaga" um pedaço dela com destination-out.
// 3. O resultado vai por cima do mundo.
// 4. Um brilho colorido é somado com lighter, para o fogo tingir o chão.
export class Lighting {
  constructor() {
    this.surface = createCanvas(1, 1);
    this.sprites = new Map();
  }

  resize(width, height) {
    this.surface.canvas.width = width;
    this.surface.canvas.height = height;
    this.surface.ctx.imageSmoothingEnabled = false;
  }

  getSprite(color) {
    if (!this.sprites.has(color)) this.sprites.set(color, createLightSprite(color));
    return this.sprites.get(color);
  }

  // Duas ondas de ritmos diferentes: parece irregular, mas é barato.
  flickerRadius(light, time) {
    if (light.steady || prefersReducedMotion()) return light.radius;
    const phase = light.seed * 100;
    const wave = Math.sin(time * 7 + phase) * 0.025 + Math.sin(time * 17.3 + phase * 2) * 0.018;
    return light.radius * (1 + wave);
  }

  draw(ctx, { lights, ambience, camera, time }) {
    const { canvas, ctx: dark } = this.surface;
    const visible = [];
    for (const light of lights) {
      const radius = Math.round(this.flickerRadius(light, time));
      if (!camera.sees(light.x - radius, light.y - radius, radius * 2, radius * 2)) continue;
      visible.push({
        light,
        size: radius * 2,
        x: Math.round(light.x) - radius - camera.x,
        y: Math.round(light.y) - radius - camera.y,
      });
    }

    dark.globalCompositeOperation = 'source-over';
    dark.globalAlpha = 1;
    dark.clearRect(0, 0, canvas.width, canvas.height);
    dark.globalAlpha = ambience.darkness;
    dark.fillStyle = ambience.tint;
    dark.fillRect(0, 0, canvas.width, canvas.height);

    dark.globalCompositeOperation = 'destination-out';
    for (const { light, x, y, size } of visible) {
      dark.globalAlpha = light.strength;
      dark.drawImage(this.getSprite('#ffffff'), x, y, size, size);
    }
    ctx.drawImage(canvas, 0, 0);

    ctx.globalCompositeOperation = 'lighter';
    for (const { light, x, y, size } of visible) {
      if (!light.color) continue;
      ctx.globalAlpha = light.strength * 0.22;
      ctx.drawImage(this.getSprite(light.color), x, y, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
