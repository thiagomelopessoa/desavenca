import { TILE_SIZE as S } from '../config/constants.js';
import { createRandom } from '../core/random.js';
import { createCanvas } from './procedural/pixelTools.js';
import { TILES } from './tileCatalog.js';

// Franjas de borda: a grama "vaza" alguns pixels para cima da terra vizinha.
// São recortadas da própria folha de tiles, então funcionam com qualquer PNG.
// Layout: uma linha por tile, uma coluna por lado de onde a franja vem.
export const EDGE_SIDES = [
  { dx: 0, dy: -1 }, // vizinho de cima
  { dx: 1, dy: 0 }, // direita
  { dx: 0, dy: 1 }, // baixo
  { dx: -1, dy: 0 }, // esquerda
];

export function createEdgeSheet(tileSheet) {
  const { canvas, ctx } = createCanvas(S * EDGE_SIDES.length, S * TILES.length);

  for (const tile of TILES) {
    if (tile.edge === undefined) continue;
    const sourceY = (tile.id - 1) * S;

    EDGE_SIDES.forEach((side, column) => {
      const random = createRandom(tile.id * 31 + column);
      for (let i = 0; i < S; i++) {
        const depth = random.int(1, 4);
        // Copia uma tirinha de 1 pixel de largura com profundidade irregular.
        let [x, y, width, height] = [i, 0, 1, depth];
        if (side.dy === 1) [x, y] = [i, S - depth];
        if (side.dx !== 0) [x, y, width, height] = [side.dx === 1 ? S - depth : 0, i, depth, 1];
        ctx.drawImage(tileSheet, x, sourceY + y, width, height, column * S + x, sourceY + y, width, height);
      }
    });
  }
  return canvas;
}
