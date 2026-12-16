import { AVATAR_SIZE as S } from '../../config/constants.js';
import { PALETTE as P } from '../../config/palette.js';
import { createCanvas, dot, ellipse, outline, rect } from './pixelTools.js';

// Folha do avatar: uma linha por direção, uma coluna por quadro.
// Quadros: 0 parado, 1 passo esquerdo, 2 parado, 3 passo direito.
export const AVATAR_ROWS = { down: 0, left: 1, right: 2, up: 3 };
export const AVATAR_FRAMES = 4;
export const AVATAR_SHEET_SIZE = { width: S * AVATAR_FRAMES, height: S * 4 };

const EYE = '#ffd24a';

// Manto que abre para baixo, com luz à esquerda e sombra à direita.
function cloak(ctx, top, bottom, topHalf, bottomHalf) {
  for (let y = top; y <= bottom; y++) {
    const half = topHalf + ((y - top) / (bottom - top)) * (bottomHalf - topHalf);
    rect(ctx, 16 - half, y, half * 2, 1, P.blood);
    rect(ctx, 16 - half, y, 2, 1, P.bloodLight);
    rect(ctx, 16 + half - 2, y, 2, 1, P.bloodDark);
  }
}

function boots(ctx, frame, leftX, rightX) {
  const leftLift = frame === 1 ? 2 : 0;
  const rightLift = frame === 3 ? 2 : 0;
  rect(ctx, leftX, 27, 4, 4 - leftLift, P.woodLight);
  rect(ctx, leftX, 30 - leftLift, 4, 1, P.wood);
  rect(ctx, rightX, 27, 4, 4 - rightLift, P.woodLight);
  rect(ctx, rightX, 30 - rightLift, 4, 1, P.wood);
}

function hood(ctx, bob) {
  ellipse(ctx, 16, 10 + bob, 7, 7, P.blood);
  ellipse(ctx, 14, 8 + bob, 4, 4, P.bloodLight);
  ellipse(ctx, 15, 9 + bob, 4, 4, P.blood);
}

function drawDown(ctx, frame, bob) {
  boots(ctx, frame, 11, 17);
  cloak(ctx, 15 + bob, 27 + bob, 6, 8);
  // Túnica escura na abertura do manto, cinto e broche.
  rect(ctx, 14, 17 + bob, 4, 11, P.purpleDark);
  rect(ctx, 13, 22 + bob, 6, 2, P.goldDark);
  rect(ctx, 15, 22 + bob, 2, 2, P.goldLight);
  hood(ctx, bob);
  ellipse(ctx, 16, 11.5 + bob, 5, 4.5, P.black);
  rect(ctx, 13, 11 + bob, 2, 1, EYE);
  rect(ctx, 17, 11 + bob, 2, 1, EYE);
  rect(ctx, 15, 16 + bob, 2, 2, P.gold);
}

function drawUp(ctx, frame, bob) {
  boots(ctx, frame, 11, 17);
  cloak(ctx, 15 + bob, 28 + bob, 6, 8);
  rect(ctx, 16, 18 + bob, 1, 10, P.bloodDark);
  rect(ctx, 12, 21 + bob, 1, 7, P.bloodDark);
  rect(ctx, 20, 21 + bob, 1, 7, P.bloodDark);
  hood(ctx, bob);
  rect(ctx, 15, 14 + bob, 3, 2, P.bloodDark);
}

function drawLeft(ctx, frame, bob) {
  // De perfil as pernas abrem para a frente e para trás.
  const stride = [0, 3, 0, -3][frame];
  boots(ctx, 0, 14 - stride, 14 + stride);
  cloak(ctx, 15 + bob, 27 + bob, 5, 7);
  rect(ctx, 10, 18 + bob, 2, 9, P.purpleDark);
  rect(ctx, 14, 18 + bob, 3, 6, P.bloodDark);
  rect(ctx, 14, 24 + bob, 3, 1, P.goldDark);
  hood(ctx, bob);
  ellipse(ctx, 12.5, 11.5 + bob, 3.5, 4.5, P.black);
  rect(ctx, 10, 11 + bob, 2, 1, EYE);
  dot(ctx, 12, 17 + bob, P.gold);
}

const drawers = { down: drawDown, left: drawLeft, up: drawUp };

export function createAvatarSheet() {
  const { canvas, ctx } = createCanvas(AVATAR_SHEET_SIZE.width, AVATAR_SHEET_SIZE.height);

  for (const [direction, row] of Object.entries(AVATAR_ROWS)) {
    for (let frame = 0; frame < AVATAR_FRAMES; frame++) {
      const bob = frame % 2 === 1 ? -1 : 0;
      const cell = createCanvas(S, S);

      if (direction === 'right') {
        // Direita é a esquerda espelhada.
        cell.ctx.translate(S, 0);
        cell.ctx.scale(-1, 1);
        drawers.left(cell.ctx, frame, bob);
        cell.ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        drawers[direction](cell.ctx, frame, bob);
      }

      outline(cell.canvas, P.black);
      ctx.drawImage(cell.canvas, frame * S, row * S);
    }
  }
  return canvas;
}
