import { AVATAR_SIZE } from '../config/constants.js';
import { PALETTE } from '../config/palette.js';

const BARS = 4;
const ICON_WIDTH = BARS * 3 - 1;
const ICON_HEIGHT = 8;
const ABOVE_NAME = 16;

// Barrinhas de som acima do nome de quem está falando.
export function drawSpeakingIcon(ctx, camera, actor, time, offsetX) {
  const left = Math.round(actor.x) - camera.x - Math.floor(ICON_WIDTH / 2) + offsetX;
  const bottom = Math.round(actor.y) - camera.y - AVATAR_SIZE - ABOVE_NAME;

  for (let i = 0; i < BARS; i++) {
    const height = 3 + Math.round(Math.abs(Math.sin(time * 9 + i * 1.3)) * (ICON_HEIGHT - 3));
    const x = left + i * 3;
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(x - 1, bottom - height - 1, 4, height + 2);
  }
  for (let i = 0; i < BARS; i++) {
    const height = 3 + Math.round(Math.abs(Math.sin(time * 9 + i * 1.3)) * (ICON_HEIGHT - 3));
    ctx.fillStyle = PALETTE.goldLight;
    ctx.fillRect(left + i * 3, bottom - height, 2, height);
  }
}
