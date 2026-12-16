import { PALETTE as P } from '../../config/palette.js';
import { dot, ellipse, rect } from './pixelTools.js';

function litWindow(ctx, x, y) {
  rect(ctx, x - 1, y - 1, 12, 12, P.woodDark);
  rect(ctx, x, y, 10, 10, P.gold);
  rect(ctx, x + 1, y + 2, 8, 6, P.goldLight);
  rect(ctx, x + 4, y, 2, 10, P.woodDark);
  rect(ctx, x, y + 4, 10, 1, P.woodDark);
  rect(ctx, x - 2, y + 11, 14, 1, P.woodLight);
}

function door(ctx, x, y, width, height) {
  rect(ctx, x - 2, y - 2, width + 4, height + 2, P.woodDark);
  rect(ctx, x, y, width, height, P.wood);
  for (let plank = x + 3; plank < x + width; plank += 4) rect(ctx, plank, y, 1, height, P.woodDark);
  rect(ctx, x, y + 4, width, 1, P.stoneMid);
  rect(ctx, x, y + height - 6, width, 1, P.stoneMid);
  rect(ctx, x + width - 4, y + 10, 2, 2, P.gold);
}

export const buildingPainters = {
  house(ctx, random, { width }, variant) {
    const roof = variant === 0
      ? { base: P.purpleDark, light: P.purple, dark: P.night }
      : { base: P.bloodDark, light: '#5e1626', dark: '#2c0813' };

    // Chaminé.
    rect(ctx, 56, 4, 10, 18, P.stone);
    rect(ctx, 56, 4, 3, 18, P.stoneMid);
    rect(ctx, 54, 3, 14, 3, P.stoneMid);

    // Parede com vigas aparentes.
    rect(ctx, 6, 44, 68, 35, '#4b4046');
    for (let i = 0; i < 40; i++) dot(ctx, random.int(7, 72), random.int(46, 77), '#41373e');
    for (const x of [6, 26, 51, 71]) rect(ctx, x, 44, 3, 35, P.wood);
    rect(ctx, 6, 44, 68, 2, P.woodDark);
    rect(ctx, 6, 74, 68, 5, P.stone);
    for (let x = 6; x < 74; x += 7) rect(ctx, x, 74, 6, 2, P.stoneMid);

    // Telhado: alarga conforme desce, com telhas desencontradas.
    for (let y = 10; y < 48; y++) {
      const half = 26 + Math.round(((y - 10) / 38) * 14);
      const row = Math.floor((y - 10) / 4);
      const isShingleEdge = (y - 10) % 4 === 3;
      rect(ctx, width / 2 - half, y, half * 2, 1, isShingleEdge ? roof.dark : roof.base);
      if (isShingleEdge) continue;
      for (let x = width / 2 - half + (row % 2) * 3; x < width / 2 + half - 1; x += 6) {
        rect(ctx, x, y, 1, 1, roof.dark);
        if ((y - 10) % 4 === 0) rect(ctx, x + 1, y, 3, 1, roof.light);
      }
    }
    rect(ctx, width / 2 - 27, 8, 54, 3, roof.light);

    // Telhas que faltam.
    for (let i = 0; i < 3; i++) rect(ctx, random.int(22, 54), 14 + random.int(0, 6) * 4, 4, 3, P.black);

    door(ctx, 34, 56, 12, 23);
    litWindow(ctx, 12, 55);
    litWindow(ctx, 57, 55);
  },

  crypt(ctx, random, { width, height }) {
    const center = width / 2;

    // Frontão triangular com caveira.
    for (let y = 2; y < 20; y++) {
      const half = Math.round(((y - 1) / 18) * 31);
      rect(ctx, center - half, y, half * 2, 1, P.stone);
      rect(ctx, center - half, y, 2, 1, P.stoneLight);
    }
    ellipse(ctx, center, 12, 4, 4, P.bone);
    rect(ctx, center - 2, 15, 4, 2, P.bone);
    rect(ctx, center - 3, 12, 2, 2, P.black);
    rect(ctx, center + 1, 12, 2, 2, P.black);

    // Corpo e colunas.
    rect(ctx, 1, 20, 62, 4, P.stoneMid);
    rect(ctx, 3, 24, 58, 40, P.stoneDark);
    for (let i = 0; i < 50; i++) dot(ctx, random.int(4, 59), random.int(25, 62), P.stone);
    for (const x of [4, 14, 43, 53]) {
      rect(ctx, x, 24, 7, 40, P.stoneMid);
      rect(ctx, x, 24, 2, 40, P.stoneLight);
      rect(ctx, x + 5, 24, 2, 40, P.stone);
      rect(ctx, x - 1, 24, 9, 2, P.stoneLight);
      rect(ctx, x - 1, 61, 9, 3, P.stone);
    }

    // Porta aberta com brilho roxo vindo de dentro.
    rect(ctx, 22, 30, 20, 34, P.black);
    ellipse(ctx, center, 32, 10, 6, P.black);
    rect(ctx, 25, 42, 14, 22, P.night);
    rect(ctx, 27, 49, 10, 15, P.purpleDark);
    rect(ctx, 29, 56, 6, 8, P.purple);

    // Musgo subindo pela base.
    for (let i = 0; i < 9; i++) {
      const tall = random.int(2, 7);
      rect(ctx, random.pick([2, 8, 12, 18, 43, 48, 55, 59]), height - tall, 2, tall, P.green);
    }
  },

  well(ctx, random, { height }) {
    rect(ctx, 4, 3, 2, 18, P.wood);
    rect(ctx, 26, 3, 2, 18, P.wood);
    for (let y = 0; y < 6; y++) rect(ctx, 6 - y, 1 + y, 20 + y * 2, 1, y % 3 === 2 ? P.woodDark : P.woodLight);
    rect(ctx, 6, 9, 20, 2, P.woodLight);
    rect(ctx, 15, 11, 1, 8, P.boneDark);
    ellipse(ctx, 16, 20, 14, 5, P.stoneLight);
    ellipse(ctx, 16, 20, 11, 3.5, P.black);
    for (let x = 2; x < 30; x += 7) {
      rect(ctx, x, 22, 6, 4, random.pick([P.stoneMid, P.stone]));
      rect(ctx, x + (x < 23 ? 3 : 0), 27, 5, height - 28, random.pick([P.stoneMid, P.stone]));
    }
    ellipse(ctx, 16, 22, 11, 2.5, P.black);
  },

  fence(ctx, random, { width }) {
    rect(ctx, 0, 6, width, 1, P.stoneMid);
    rect(ctx, 0, 12, width, 1, P.stoneMid);
    for (const x of [1, 5, 9, 13]) {
      rect(ctx, x, 3, 2, 13, P.stone);
      rect(ctx, x, 3, 1, 13, P.stoneLight);
      dot(ctx, x, 2, P.stoneLight);
    }
  },

  pillar(ctx, random, { width, height }, variant) {
    const top = variant === 0 ? 3 : 15; // a variante 1 está quebrada
    rect(ctx, 3, top, 10, height - top - 3, P.stoneMid);
    rect(ctx, 3, top, 3, height - top - 3, P.stoneLight);
    rect(ctx, 10, top, 3, height - top - 3, P.stone);
    for (let y = top + 8; y < height - 5; y += 9) rect(ctx, 3, y, 10, 1, P.stoneDark);
    rect(ctx, 1, height - 5, width - 2, 5, P.stoneMid);
    rect(ctx, 1, height - 5, width - 2, 1, P.stoneLight);
    if (variant === 0) {
      rect(ctx, 1, 0, width - 2, 4, P.stoneLight);
      rect(ctx, 1, 3, width - 2, 1, P.stone);
    } else {
      rect(ctx, 3, top - 2, 3, 2, P.stoneLight);
      rect(ctx, 8, top - 4, 3, 4, P.stoneMid);
    }
  },
};
