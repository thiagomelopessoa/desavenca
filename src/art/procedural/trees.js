import { PALETTE as P } from '../../config/palette.js';
import { ellipse, line, rect } from './pixelTools.js';

// Galho recursivo: cada galho gera dois menores, até ficar fino demais.
function branch(ctx, random, x, y, angle, length, thickness) {
  if (length < 3) return;
  const endX = x + Math.cos(angle) * length;
  const endY = y + Math.sin(angle) * length;

  line(ctx, x, y, endX, endY, thickness, P.bark);
  if (thickness >= 2) {
    // Luz só do lado esquerdo do galho.
    line(ctx, x - thickness / 2 + 0.5, y, endX - thickness / 2 + 0.5, endY, 1, P.barkLight);
  }

  const spread = random.range(0.35, 0.75);
  branch(ctx, random, endX, endY, angle - spread, length * random.range(0.6, 0.78), thickness * 0.6);
  branch(ctx, random, endX, endY, angle + spread, length * random.range(0.6, 0.78), thickness * 0.6);
}

function roots(ctx, centerX, baseY, spread) {
  line(ctx, centerX, baseY - 4, centerX - spread, baseY - 1, 2, P.bark);
  line(ctx, centerX, baseY - 4, centerX + spread, baseY - 1, 2, P.barkDark);
}

const UP = -Math.PI / 2;

export const treePainters = {
  deadTree(ctx, random, { width, height }) {
    const x = width / 2;
    roots(ctx, x, height - 1, 5);
    branch(ctx, random, x, height - 2, UP + random.range(-0.12, 0.12), 14, 4);
  },

  twistedTree(ctx, random, { width, height }) {
    const x = width / 2;
    const lean = random.pick([-1, 1]);
    roots(ctx, x, height - 1, 8);
    // Tronco torto em dois trechos, com um oco no meio.
    line(ctx, x, height - 3, x + lean * 4, height - 18, 7, P.bark);
    line(ctx, x - 2, height - 3, x + lean * 4 - 2, height - 18, 2, P.barkLight);
    branch(ctx, random, x + lean * 4, height - 18, UP - lean * 0.35, 15, 5);
    branch(ctx, random, x + lean * 3, height - 16, UP + lean * 0.95, 11, 3);
    ellipse(ctx, x + lean * 2, height - 11, 2, 3, P.black);
    // Farrapos de musgo pendurados.
    for (let i = 0; i < 4; i++) {
      rect(ctx, x + random.int(-10, 10), height - random.int(26, 36), 1, random.int(3, 6), P.moss);
    }
  },

  deadBush(ctx, random, { width, height }) {
    for (let i = 0; i < 6; i++) {
      const angle = UP + random.range(-1.1, 1.1);
      const length = random.range(4, 9);
      line(
        ctx, width / 2, height - 2,
        width / 2 + Math.cos(angle) * length, height - 2 + Math.sin(angle) * length,
        1, random.pick([P.bark, P.barkLight, P.woodLight]),
      );
    }
  },
};
