import { TILE_SIZE as S } from '../../config/constants.js';
import { PALETTE as P } from '../../config/palette.js';
import { createRandom } from '../../core/random.js';
import { TILES, TILE_COLUMNS } from '../tileCatalog.js';
import { createCanvas, dot, ellipse, rect, speckle } from './pixelTools.js';

export const TILE_SHEET_SIZE = { width: S * TILE_COLUMNS, height: S * TILES.length };

// Tufo de capim: três fios em V.
function tuft(ctx, x, y, color) {
  dot(ctx, x, y, color);
  dot(ctx, x - 1, y - 1, color);
  dot(ctx, x + 1, y - 1, color);
  dot(ctx, x + 1, y - 2, color);
}

// Pedras de calçamento em fileiras desencontradas.
function stones(ctx, random, { gap, tones, light }) {
  rect(ctx, 0, 0, S, S, gap);
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 === 0 ? 0 : -4;
    for (let x = offset; x < S; x += 8) {
      const tone = random.pick(tones);
      rect(ctx, x, row * 4, 7, 3, tone);
      rect(ctx, x + 1, row * 4, 5, 1, light);
      if (random.chance(0.3)) dot(ctx, x + random.int(1, 5), row * 4 + 2, gap);
    }
  }
}

// Cada pintor desenha um tile em (0, 0). column é a variante ou o quadro.
const painters = {
  grass(ctx, random) {
    rect(ctx, 0, 0, S, S, P.green);
    speckle(ctx, random, S, S, [P.swamp, P.moss], 16);
    for (let i = 0; i < 2; i++) tuft(ctx, random.int(2, 13), random.int(4, 14), P.moss);
  },

  dirt(ctx, random) {
    rect(ctx, 0, 0, S, S, P.dirt);
    speckle(ctx, random, S, S, [P.dirtDark, P.dirtLight], 18);
    if (random.chance(0.6)) {
      const x = random.int(2, 11);
      const y = random.int(3, 12);
      rect(ctx, x, y, 3, 2, P.stoneMid);
      rect(ctx, x, y, 2, 1, P.stoneLight);
    }
  },

  cobble(ctx, random) {
    stones(ctx, random, {
      gap: P.stoneDark,
      tones: [P.stone, P.stoneMid, P.stone],
      light: P.stoneMid,
    });
  },

  water(ctx, random, frame) {
    rect(ctx, 0, 0, S, S, '#1d2440');
    speckle(ctx, random, S, S, ['#182036'], 14);
    // Reflexos que deslizam e dão a volta no tile, para o ciclo não ter salto.
    for (let i = 0; i < 3; i++) {
      const x = (random.int(0, 15) + frame * 4) % S;
      const y = 2 + i * 5;
      rect(ctx, x, y, 4, 1, '#33406b');
      rect(ctx, x - S, y, 4, 1, '#33406b');
      dot(ctx, (x + 1) % S, y, '#5a6a9c');
    }
  },

  graveSoil(ctx, random) {
    rect(ctx, 0, 0, S, S, '#2c2a2b');
    speckle(ctx, random, S, S, [P.dirtDark, P.swamp, P.dirt], 22);
    if (random.chance(0.4)) tuft(ctx, random.int(2, 13), random.int(4, 14), P.green);
  },

  forestFloor(ctx, random) {
    rect(ctx, 0, 0, S, S, P.swamp);
    speckle(ctx, random, S, S, [P.swampDark, P.green], 20);
    // Folhas mortas.
    for (let i = 0; i < 2; i++) {
      rect(ctx, random.int(1, 13), random.int(1, 14), 2, 1, random.pick([P.dirt, P.goldDark, P.bloodDark]));
    }
    if (random.chance(0.5)) tuft(ctx, random.int(2, 13), random.int(4, 14), P.green);
  },

  forestPath(ctx, random) {
    rect(ctx, 0, 0, S, S, '#54403f');
    speckle(ctx, random, S, S, [P.dirt, '#655049'], 20);
    if (random.chance(0.5)) rect(ctx, random.int(1, 10), random.int(2, 13), 4, 1, P.woodLight);
  },

  swamp(ctx, random, frame) {
    rect(ctx, 0, 0, S, S, '#1c3029');
    speckle(ctx, random, S, S, ['#16271f', '#26412f'], 18);
    // Uma bolha nasce num canto, a outra estoura no canto oposto. Como cada
    // célula começa em um quadro diferente (scattered), não se vê a grade.
    if (frame === 0) dot(ctx, 3, 5, P.moss);
    if (frame === 1) rect(ctx, 3, 4, 2, 2, P.moss);
    if (frame === 2) {
      dot(ctx, 10, 12, P.moss);
      dot(ctx, 13, 11, P.moss);
    }
  },

  cryptFloor(ctx, random) {
    rect(ctx, 0, 0, S, S, P.stone);
    speckle(ctx, random, S, S, [P.stoneDark, '#3f3a4b'], 14);
    // Lajes grandes: juntas só em duas bordas, que se completam com o vizinho.
    rect(ctx, 0, S - 1, S, 1, P.stoneDark);
    rect(ctx, S - 1, 0, 1, S, P.stoneDark);
    rect(ctx, 0, 0, S - 1, 1, '#433e50');
    if (random.chance(0.45)) {
      let x = random.int(3, 11);
      for (let y = 4; y < 11; y++) {
        dot(ctx, x, y, P.stoneDark);
        x += random.int(-1, 1);
      }
    }
  },

  cryptWall(ctx, random) {
    stones(ctx, random, {
      gap: P.ink,
      tones: [P.stoneMid, '#464154', P.stoneMid],
      light: P.stoneLight,
    });
    if (random.chance(0.4)) rect(ctx, random.int(1, 12), random.int(0, 8), 2, 5, P.green);
  },

  cryptWallTop(ctx, random) {
    rect(ctx, 0, 0, S, S, '#14111d');
    speckle(ctx, random, S, S, ['#1b1727', P.ink], 12);
  },

  portal(ctx, random, frame) {
    rect(ctx, 0, 0, S, S, P.night);
    const pulse = [0, 1, 2, 1][frame];
    ellipse(ctx, 8, 8, 8, 8, P.purpleDark);
    ellipse(ctx, 8, 8, 5 + pulse, 5 + pulse, P.purple);
    ellipse(ctx, 8, 8, 3 + pulse, 3 + pulse, P.purpleMid);
    ellipse(ctx, 8, 8, 1 + pulse, 1 + pulse, P.purpleLight);
    // Centelhas girando em volta do centro.
    for (let i = 0; i < 4; i++) {
      const angle = ((i + frame / 4) * Math.PI) / 2;
      dot(ctx, 7.5 + Math.cos(angle) * 6, 7.5 + Math.sin(angle) * 6, '#d9c4ff');
    }
  },

  bloodFloor(ctx, random) {
    painters.cryptFloor(ctx, random);
    ellipse(ctx, random.int(5, 10), random.int(5, 10), random.int(3, 5), random.int(2, 4), P.bloodDark);
    ellipse(ctx, random.int(6, 10), random.int(6, 9), 2, 1.5, P.blood);
    speckle(ctx, random, S - 1, S - 1, [P.bloodDark], 6);
  },
};

export function createTileSheet() {
  const { canvas, ctx } = createCanvas(TILE_SHEET_SIZE.width, TILE_SHEET_SIZE.height);

  for (const tile of TILES) {
    for (let column = 0; column < TILE_COLUMNS; column++) {
      // Tile animado repete a semente em todos os quadros: só o que depende de
      // "frame" se mexe, e o resto fica parado.
      const seed = tile.fps ? tile.id * 100 : tile.id * 100 + column;
      const cell = createCanvas(S, S);
      painters[tile.name](cell.ctx, createRandom(seed), column);
      ctx.drawImage(cell.canvas, column * S, (tile.id - 1) * S);
    }
  }
  return canvas;
}
