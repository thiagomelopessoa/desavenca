import { createCanvas } from '../art/procedural/pixelTools.js';
import { AVATAR_SIZE as SIZE, STEPS_PER_SECOND } from '../config/constants.js';

const BOUNCE_PIXELS = 2;
const LEAN_PIXELS = 2; // quanto a cabeça avança ao andar de lado
const SWAY_PIXELS = 1; // balanço ao andar para cima ou para baixo
const SLICE_HEIGHT = 4;

function mirror(source) {
  const { canvas, ctx } = createCanvas(SIZE, SIZE);
  ctx.translate(SIZE, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, 0, 0);
  return canvas;
}

// Linhas vazias embaixo do desenho. Descontá-las põe os pés no chão mesmo se a
// pessoa desenhou no meio da grade.
function countEmptyRowsBelow(canvas) {
  const { data } = canvas.getContext('2d').getImageData(0, 0, SIZE, SIZE);
  for (let index = SIZE * SIZE - 1; index >= 0; index--) {
    if (data[index * 4 + 3] > 0) return SIZE - 1 - Math.floor(index / SIZE);
  }
  return 0;
}

// Anima um desenho único de 32x32. Cumpre o mesmo contrato de AvatarSprite:
//   draw(ctx, x, y, { direction, isMoving, walkTime })
export class DrawnAvatarSprite {
  constructor(canvas) {
    this.facingRight = canvas;
    this.facingLeft = mirror(canvas);
    this.groundOffset = countEmptyRowsBelow(canvas);
    this.isFacingLeft = false;
  }

  draw(ctx, x, y, { direction, isMoving, walkTime }) {
    // Para cima e para baixo mantém o último lado.
    if (direction === 'left') this.isFacingLeft = true;
    if (direction === 'right') this.isFacingLeft = false;

    const image = this.isFacingLeft ? this.facingLeft : this.facingRight;
    const { lift, lean } = isMoving ? this.getPose(direction, walkTime) : { lift: 0, lean: 0 };
    const left = x - SIZE / 2;
    const top = y - SIZE + 1 + this.groundOffset - lift;

    if (lean === 0) {
      ctx.drawImage(image, left, top);
      return;
    }

    // Girar o canvas borraria os pixels. Em vez disso, cortamos o desenho em
    // fatias e empurramos as de cima um número inteiro de pixels.
    for (let sliceY = 0; sliceY < SIZE; sliceY += SLICE_HEIGHT) {
      const closenessToHead = 1 - sliceY / (SIZE - SLICE_HEIGHT);
      const shift = Math.round(lean * closenessToHead);
      ctx.drawImage(image, 0, sliceY, SIZE, SLICE_HEIGHT, left + shift, top + sliceY, SIZE, SLICE_HEIGHT);
    }
  }

  getPose(direction, walkTime) {
    const steps = walkTime * STEPS_PER_SECOND;
    const lift = Math.round(Math.abs(Math.sin(steps * Math.PI)) * BOUNCE_PIXELS);
    if (direction === 'left') return { lift, lean: -LEAN_PIXELS };
    if (direction === 'right') return { lift, lean: LEAN_PIXELS };
    return { lift, lean: Math.floor(steps) % 2 === 0 ? SWAY_PIXELS : -SWAY_PIXELS };
  }
}
