import { TILE_SIZE } from '../config/constants.js';

const COLORS = ['#e8423f', '#e2c26a', '#d8324a'];
const HIDE_DISTANCE = 52; // some quando o jogador chega perto
const SHOW_DISTANCE = 80;

// Pares de olhos no escuro. São desenhados por cima da iluminação, então
// brilham mesmo onde tudo está preto.
export class GlowingEyes {
  constructor(positions) {
    this.pairs = positions.map(({ x, y }, index) => ({
      x: (x + 0.5) * TILE_SIZE,
      y: (y + 0.2) * TILE_SIZE,
      color: COLORS[index % COLORS.length],
      opacity: 0,
      isHidden: false,
      isOpen: true,
      timer: 1 + Math.random() * 4,
    }));
  }

  update(dt, observer) {
    for (const pair of this.pairs) {
      pair.timer -= dt;
      if (pair.timer <= 0) {
        pair.isOpen = !pair.isOpen;
        pair.timer = pair.isOpen ? 1.5 + Math.random() * 5 : 0.12 + Math.random() * 0.3;
      }

      // Dois limites diferentes, para não ficar piscando bem na fronteira.
      const distance = Math.hypot(observer.x - pair.x, observer.y - pair.y);
      if (distance < HIDE_DISTANCE) pair.isHidden = true;
      else if (distance > SHOW_DISTANCE) pair.isHidden = false;

      const target = pair.isHidden ? 0 : 1;
      pair.opacity += (target - pair.opacity) * Math.min(1, dt * 5);
      pair.lookX = Math.sign(Math.round((observer.x - pair.x) / 40));
    }
  }

  draw(ctx, camera) {
    for (const pair of this.pairs) {
      if (!pair.isOpen || pair.opacity < 0.05) continue;
      if (!camera.sees(pair.x - 8, pair.y - 8, 16, 16)) continue;

      const x = Math.round(pair.x) - camera.x + pair.lookX;
      const y = Math.round(pair.y) - camera.y;
      ctx.fillStyle = pair.color;
      ctx.globalAlpha = pair.opacity * 0.22; // halo
      ctx.fillRect(x - 5, y - 1, 5, 4);
      ctx.fillRect(x + 1, y - 1, 5, 4);
      ctx.globalAlpha = pair.opacity;
      ctx.fillRect(x - 4, y, 3, 2);
      ctx.fillRect(x + 2, y, 3, 2);
      ctx.fillStyle = '#fff3c4';
      ctx.fillRect(x - 3 + pair.lookX, y, 1, 1);
      ctx.fillRect(x + 3 + pair.lookX, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}
