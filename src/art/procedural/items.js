import { PALETTE as P } from '../../config/palette.js';
import { dot, ellipse, flame, line, rect } from './pixelTools.js';

const FIRE = [P.flameDark, P.flame, P.flameLight];
const BLOOD_FIRE = [P.blood, P.bloodLight, '#ff8a7a'];

function skull(ctx, x, y) {
  rect(ctx, x, y, 5, 4, P.bone);
  rect(ctx, x + 1, y + 4, 3, 1, P.boneDark);
  dot(ctx, x + 1, y + 2, P.black);
  dot(ctx, x + 3, y + 2, P.black);
}

function bone(ctx, x0, y0, x1, y1) {
  line(ctx, x0, y0, x1, y1, 1, P.bone);
  dot(ctx, x0, y0 - 1, P.bone);
  dot(ctx, x1, y1 + 1, P.boneDark);
}

export const itemPainters = {
  bonfire(ctx, random, { height }, frame) {
    const base = height - 1;
    ellipse(ctx, 16, base - 4, 14, 5, P.stoneDark);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const x = 16 + Math.cos(angle) * 12;
      const y = base - 4 + Math.sin(angle) * 3.5;
      rect(ctx, x - 2, y - 2, 4, 3, P.stoneMid);
      rect(ctx, x - 2, y - 2, 3, 1, P.stoneLight);
    }
    line(ctx, 7, base - 4, 24, base - 8, 3, P.wood);
    line(ctx, 25, base - 4, 8, base - 8, 3, P.woodLight);
    flame(ctx, 16, base - 6, 15, 27, frame, FIRE);
    // Fagulhas subindo.
    dot(ctx, 10 + frame * 2, 12 - frame * 3, P.flame);
    dot(ctx, 22 - frame, 14 - ((frame + 2) % 4) * 3, P.flameLight);
  },

  torchPost(ctx, random, { height }, frame) {
    rect(ctx, 7, 14, 2, height - 14, P.wood);
    rect(ctx, 7, 14, 1, height - 14, P.woodLight);
    rect(ctx, 5, height - 3, 6, 3, P.stoneMid);
    rect(ctx, 4, 12, 8, 3, P.stoneMid);
    rect(ctx, 5, 15, 6, 1, P.stone);
    flame(ctx, 8, 11, 7, 11, frame, FIRE);
  },

  wallTorch(ctx, random, { height }, frame) {
    rect(ctx, 7, height - 12, 2, 8, P.woodLight);
    rect(ctx, 5, height - 13, 6, 2, P.stoneLight);
    rect(ctx, 6, height - 5, 4, 1, P.stoneLight);
    flame(ctx, 8, height - 14, 6, 9, frame, FIRE);
  },

  grave(ctx, random, { height }, variant) {
    const base = height - 1;
    if (variant === 2) {
      // Cruz torta.
      rect(ctx, 7, 5, 3, base - 5, P.stoneMid);
      rect(ctx, 7, 5, 1, base - 5, P.stoneLight);
      rect(ctx, 3, 9, 11, 3, P.stoneMid);
      rect(ctx, 3, 9, 11, 1, P.stoneLight);
    } else {
      ellipse(ctx, 8, 10, 5, 5, P.stoneMid);
      rect(ctx, 3, 10, 10, base - 10, P.stoneMid);
      rect(ctx, 3, 10, 2, base - 10, P.stoneLight);
      rect(ctx, 11, 10, 2, base - 10, P.stone);
      rect(ctx, 6, 11, 5, 1, P.stoneDark);
      rect(ctx, 6, 13, 4, 1, P.stoneDark);
      if (variant === 1) line(ctx, 10, 6, 7, 18, 1, P.stoneDark); // rachadura
    }
    ellipse(ctx, 8, base - 1, 7, 2, P.dirt);
    rect(ctx, 2, base - 3, 2, 3, P.green);
    rect(ctx, 12, base - 2, 2, 2, P.green);
  },

  bones(ctx, random, size, variant) {
    if (variant === 0) {
      skull(ctx, 3, 5);
      bone(ctx, 8, 11, 13, 8);
    } else if (variant === 1) {
      // Costelas.
      line(ctx, 3, 8, 13, 8, 1, P.boneDark);
      for (let x = 4; x < 13; x += 3) line(ctx, x, 5, x, 11, 1, P.bone);
    } else {
      bone(ctx, 3, 4, 9, 7);
      bone(ctx, 6, 12, 12, 9);
    }
  },

  skullPile(ctx, random, { height }, variant) {
    const base = height - 6;
    skull(ctx, 1, base);
    skull(ctx, 6, base);
    skull(ctx, 11, base - 1);
    skull(ctx, 3, base - 5);
    skull(ctx, 8, base - 5);
    if (variant === 0) skull(ctx, 6, base - 9);
  },

  coffin(ctx, random, { height }, variant) {
    for (let y = 2; y < height - 2; y++) {
      const half = y < 10 ? 4 + y / 4 : 6.5 - (y - 10) / 8;
      rect(ctx, 8 - half, y, half * 2, 1, P.wood);
      rect(ctx, 8 - half, y, 1, 1, P.woodLight);
    }
    if (variant === 0) {
      rect(ctx, 7, 7, 2, 14, P.goldDark);
      rect(ctx, 5, 11, 6, 2, P.goldDark);
    } else {
      // Tampa fora do lugar, com o morador aparecendo.
      rect(ctx, 5, 6, 6, 18, P.black);
      skull(ctx, 6, 8);
      line(ctx, 8, 14, 8, 21, 1, P.boneDark);
      for (let y = 15; y < 20; y += 2) rect(ctx, 6, y, 5, 1, P.bone);
    }
  },

  rock(ctx, random, { height }, variant) {
    const radius = 4 + variant;
    ellipse(ctx, 8, height - radius, radius + 1, radius - 0.5, P.stone);
    ellipse(ctx, 7, height - radius - 1, radius - 1, radius - 2, P.stoneMid);
    rect(ctx, 5, height - radius - 3, 3, 1, P.stoneLight);
    rect(ctx, 9, height - 3, 3, 1, P.moss);
  },

  mushroom(ctx, random, size, variant) {
    const spots = variant === 0 ? [[4, 10, 3], [10, 12, 2]] : [[8, 9, 3], [3, 13, 2], [12, 13, 2]];
    for (const [x, y, radius] of spots) {
      rect(ctx, x, y, 1, 3, P.bone);
      ellipse(ctx, x + 0.5, y, radius, radius * 0.7, P.mossLight);
      dot(ctx, x - 1, y - 1, '#d5f09a');
      dot(ctx, x + 1, y, '#d5f09a');
    }
  },

  altar(ctx, random, { width, height }, frame) {
    const top = height - 16;
    rect(ctx, 2, top, width - 4, 4, P.stoneLight);
    rect(ctx, 4, top + 4, width - 8, 9, P.stone);
    rect(ctx, 4, top + 4, 3, 9, P.stoneMid);
    rect(ctx, 1, height - 3, width - 2, 3, P.stoneMid);
    // Sangue escorrendo do tampo.
    rect(ctx, 12, top, 9, 2, P.blood);
    rect(ctx, 13, top + 2, 2, 7, P.blood);
    rect(ctx, 18, top + 2, 1, 4, P.bloodLight);
    for (const x of [5, 26]) {
      rect(ctx, x - 1, top - 5, 3, 5, P.bone);
      flame(ctx, x + 0.5, top - 6, 3, 6, (frame + x) % 4, BLOOD_FIRE);
    }
    skull(ctx, 14, top - 4);
  },

  barrel(ctx, random, { height }) {
    const top = height - 18;
    rect(ctx, 3, top, 10, 17, P.wood);
    rect(ctx, 2, top + 4, 12, 9, P.wood);
    rect(ctx, 4, top + 1, 2, 15, P.woodLight);
    rect(ctx, 8, top + 1, 1, 15, P.woodDark);
    rect(ctx, 2, top + 4, 12, 1, P.stoneMid);
    rect(ctx, 2, top + 12, 12, 1, P.stoneMid);
    ellipse(ctx, 8, top + 1, 5, 2, P.woodLight);
    ellipse(ctx, 8, top + 1, 3.5, 1, P.woodDark);
  },
};
