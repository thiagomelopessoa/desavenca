import { GNOME } from '../../config/constants.js';
import { PALETTE as P } from '../../config/palette.js';
import { createCanvas, dot, outline, rect } from './pixelTools.js';

const S = GNOME.size;
const SKIN = '#c99a78';
export const GNOME_FRAMES = 4; // 0 parado, 1 a 3 andando

// Gnomo com a caixa de som na mão, virado para a direita.
// speakerSize muda o alto-falante, para ele bater enquanto toca.
function drawFrame(ctx, frame, speakerSize) {
  const top = 2 - (frame % 2); // sobe um pixel a cada passo
  const stride = { 1: 1, 3: -1 }[frame] ?? 0;

  // Botas
  rect(ctx, 7 + stride, 20, 4, 2, P.woodLight);
  rect(ctx, 12 - stride, 20, 4, 2, P.woodLight);
  // Túnica e cinto
  rect(ctx, 7, top + 12, 9, 6, P.moss);
  rect(ctx, 7, top + 12, 2, 6, P.green);
  rect(ctx, 7, top + 16, 9, 1, P.woodDark);
  // Rosto, nariz e barba
  rect(ctx, 7, top + 7, 9, 3, SKIN);
  rect(ctx, 7, top + 9, 9, 3, P.bone);
  rect(ctx, 8, top + 12, 7, 2, P.bone);
  rect(ctx, 10, top + 14, 3, 1, P.boneDark);
  rect(ctx, 11, top + 8, 3, 2, '#e0a98a');
  dot(ctx, 10, top + 7, P.black);
  dot(ctx, 14, top + 7, P.black);
  // Gorro pontudo
  rect(ctx, 7, top, 3, 1, P.bloodLight);
  rect(ctx, 8, top + 1, 5, 2, P.bloodLight);
  rect(ctx, 7, top + 3, 8, 2, P.bloodLight);
  rect(ctx, 6, top + 5, 11, 1, P.bloodLight);
  rect(ctx, 6, top + 6, 11, 1, P.blood);
  rect(ctx, 7, top + 3, 2, 2, P.blood);
  // Caixa de som, na frente do corpo
  rect(ctx, 12, top + 10, 10, 7, P.stone);
  rect(ctx, 12, top + 10, 10, 1, P.stoneLight);
  const half = Math.floor(speakerSize / 2);
  rect(ctx, 17 - half, top + 14 - half, speakerSize, speakerSize, P.black);
  rect(ctx, 16, top + 13, 2, 2, P.gold);
  dot(ctx, 20, top + 11, P.flame); // luz de ligado
  rect(ctx, 11, top + 14, 2, 2, SKIN); // mão
}

// Duas linhas de quadros: alto-falante pequeno e grande.
export function createGnomeSheet() {
  const sheet = createCanvas(S * GNOME_FRAMES, S * 2);
  for (let row = 0; row < 2; row++) {
    for (let frame = 0; frame < GNOME_FRAMES; frame++) {
      const cell = createCanvas(S, S);
      drawFrame(cell.ctx, frame, row === 0 ? 4 : 6);
      outline(cell.canvas, P.black);
      sheet.ctx.drawImage(cell.canvas, frame * S, row * S);
    }
  }
  return sheet.canvas;
}
