import { AVATAR_FRAMES, AVATAR_ROWS } from '../art/procedural/avatar.js';
import { AVATAR_SIZE, WALK_FRAMES_PER_SECOND } from '../config/constants.js';

// Desenha o avatar a partir de uma folha de 4 direções x 4 quadros.
//
// Contrato que qualquer avatar precisa cumprir:
//   draw(ctx, x, y, { direction, isMoving, walkTime })
// com (x, y) no ponto entre os pés. Na Fase 2, o avatar de desenho único entra
// como outra classe com este mesmo método, e o resto do jogo não muda.
export class AvatarSprite {
  constructor(sheet) {
    this.sheet = sheet;
  }

  draw(ctx, x, y, { direction, isMoving, walkTime }) {
    // Começa no quadro 1 para o passo aparecer no instante em que anda.
    const frame = isMoving
      ? (1 + Math.floor(walkTime * WALK_FRAMES_PER_SECOND)) % AVATAR_FRAMES
      : 0;
    ctx.drawImage(
      this.sheet,
      frame * AVATAR_SIZE, AVATAR_ROWS[direction] * AVATAR_SIZE, AVATAR_SIZE, AVATAR_SIZE,
      x - AVATAR_SIZE / 2, y - AVATAR_SIZE + 1, AVATAR_SIZE, AVATAR_SIZE,
    );
  }
}
