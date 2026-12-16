import { createCanvas } from '../art/procedural/pixelTools.js';

// Bordas escuras. Só é redesenhada quando a janela muda de tamanho.
export class Vignette {
  constructor() {
    this.surface = createCanvas(1, 1);
  }

  resize(width, height) {
    const { canvas, ctx } = this.surface;
    canvas.width = width;
    canvas.height = height;

    const outerRadius = Math.hypot(width, height) / 2;
    const gradient = ctx.createRadialGradient(
      width / 2, height / 2, outerRadius * 0.45,
      width / 2, height / 2, outerRadius,
    );
    gradient.addColorStop(0, 'rgba(4, 2, 8, 0)');
    gradient.addColorStop(0.6, 'rgba(4, 2, 8, 0.4)');
    gradient.addColorStop(1, 'rgba(4, 2, 8, 0.88)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  draw(ctx) {
    ctx.drawImage(this.surface.canvas, 0, 0);
  }
}
