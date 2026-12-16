import { AVATAR_SIZE } from '../config/constants.js';
import { PALETTE } from '../config/palette.js';

const ABOVE_NAME = 16;

// Monitor pequeno acima do nome de quem está mostrando a tela.
// offsetX abre espaço para as barrinhas de fala, quando há as duas coisas.
export function drawSharingIcon(ctx, camera, actor, offsetX) {
  const left = Math.round(actor.x) - camera.x - 6 + offsetX;
  const top = Math.round(actor.y) - camera.y - AVATAR_SIZE - ABOVE_NAME - 10;

  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(left - 1, top - 1, 14, 10);
  ctx.fillRect(left + 2, top + 8, 8, 3);
  ctx.fillStyle = PALETTE.goldLight;
  ctx.fillRect(left, top, 12, 8);
  ctx.fillRect(left + 3, top + 9, 6, 1);
  ctx.fillStyle = PALETTE.black;
  ctx.fillRect(left + 1, top + 1, 10, 6);
  ctx.fillStyle = PALETTE.goldLight;
  ctx.fillRect(left + 3, top + 3, 4, 1); // linhas de texto na telinha
  ctx.fillRect(left + 3, top + 5, 6, 1);
}
