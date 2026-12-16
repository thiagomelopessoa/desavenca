import { createGnomeSheet, GNOME_FRAMES } from '../art/procedural/gnome.js';
import { GNOME, WALK_FRAMES_PER_SECOND } from '../config/constants.js';
import { PALETTE } from '../config/palette.js';

const S = GNOME.size;
const BEATS_PER_SECOND = 2;

// Mesmo contrato do AvatarSprite: draw(ctx, x, y, ator), com (x, y) entre os pés.
export class GnomeSprite {
  constructor() {
    this.sheet = createGnomeSheet();
  }

  draw(ctx, x, y, { direction, isMoving, isPlaying, walkTime }) {
    const frame = isMoving ? Math.floor(walkTime * WALK_FRAMES_PER_SECOND) % GNOME_FRAMES : 0;
    const beat = (performance.now() / 1000) * BEATS_PER_SECOND;
    const row = isPlaying && beat % 1 < 0.35 ? 1 : 0;

    ctx.save();
    ctx.translate(x, y - S + 3);
    if (direction === 'left') ctx.scale(-1, 1);
    ctx.drawImage(this.sheet, frame * S, row * S, S, S, -S / 2, 0, S, S);
    ctx.restore();
  }
}

// Notas que sobem da caixa de som enquanto toca.
export function drawMusicNotes(ctx, camera, gnome, time) {
  if (!gnome.isPlaying || !camera.sees(gnome.x - 24, gnome.y - 56, 48, 56)) return;
  const side = gnome.direction === 'left' ? -1 : 1;
  for (let i = 0; i < 2; i++) {
    const progress = (time * 0.6 + i / 2) % 1;
    const x = Math.round(gnome.x + side * (10 + Math.sin(progress * 6 + i) * 3)) - camera.x;
    const y = Math.round(gnome.y - 16 - progress * 20) - camera.y;
    ctx.globalAlpha = 1 - progress;
    ctx.fillStyle = i === 0 ? PALETTE.goldLight : PALETTE.purpleLight;
    ctx.fillRect(x, y + 4, 2, 2);
    ctx.fillRect(x + 1, y, 1, 5);
    ctx.fillRect(x + 2, y, 2, 1);
  }
  ctx.globalAlpha = 1;
}
