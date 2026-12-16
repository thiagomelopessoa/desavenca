import { AVATAR_SIZE } from '../config/constants.js';
import { DrawnAvatarSprite } from '../render/DrawnAvatarSprite.js';

// Roteiro que se repete: mostra parado e andando para cada lado.
const SCRIPT = [
  { direction: 'down', isMoving: false, seconds: 1 },
  { direction: 'right', isMoving: true, seconds: 1.5 },
  { direction: 'left', isMoving: true, seconds: 1.5 },
  { direction: 'down', isMoving: true, seconds: 1.5 },
];
const SCRIPT_SECONDS = SCRIPT.reduce((total, scene) => total + scene.seconds, 0);

// Prévia animada com a mesma classe usada no mundo, então o que aparece aqui é
// exatamente o que aparece no jogo.
export class AvatarPreview {
  constructor(canvases) {
    this.contexts = canvases.map((canvas) => canvas.getContext('2d'));
    this.sprite = null;
    this.isRunning = false;
    this.startTime = 0;
  }

  setImage(canvas) {
    this.sprite = new DrawnAvatarSprite(canvas);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.startTime = performance.now();
    const tick = () => {
      if (!this.isRunning) return;
      this.draw((performance.now() - this.startTime) / 1000);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  stop() {
    this.isRunning = false;
  }

  draw(seconds) {
    if (!this.sprite) return;
    let walkTime = seconds % SCRIPT_SECONDS;
    let scene = SCRIPT[0];
    for (scene of SCRIPT) {
      if (walkTime < scene.seconds) break;
      walkTime -= scene.seconds;
    }

    for (const ctx of this.contexts) {
      const { width, height } = ctx.canvas;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(width / 2 - 8, height - 5, 16, 3);
      this.sprite.draw(ctx, width / 2, height - 4, { ...scene, walkTime });
    }
  }
}

// Folga em volta do desenho para o pulo e a inclinação não serem cortados.
export const PREVIEW_SIZE = AVATAR_SIZE + 8;
