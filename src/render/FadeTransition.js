import { FADE_SECONDS } from '../config/constants.js';

// Escurece a tela, executa uma ação escondida e clareia de novo.
export class FadeTransition {
  constructor() {
    this.opacity = 0;
    this.target = 0;
    this.isActive = false;
    this.resolveStep = null;
  }

  // A ação pode ser assíncrona (baixar um mapa): a tela espera escura.
  async run(action) {
    this.isActive = true;
    try {
      await this.fadeTo(1);
      await action();
    } finally {
      // Clareia mesmo se a ação falhar, para nunca prender o jogador no escuro.
      await this.fadeTo(0);
      this.isActive = false;
    }
  }

  fadeTo(target) {
    this.target = target;
    return new Promise((resolve) => {
      this.resolveStep = resolve;
    });
  }

  update(dt) {
    if (!this.resolveStep) return;
    const step = dt / FADE_SECONDS;
    this.opacity = this.target > this.opacity
      ? Math.min(this.target, this.opacity + step)
      : Math.max(this.target, this.opacity - step);

    if (this.opacity === this.target) {
      const resolve = this.resolveStep;
      this.resolveStep = null;
      resolve();
    }
  }

  draw(ctx, width, height) {
    if (this.opacity <= 0) return;
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }
}
