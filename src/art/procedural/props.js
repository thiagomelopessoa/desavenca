import { PALETTE } from '../../config/palette.js';
import { createRandom } from '../../core/random.js';
import { PROPS, PROP_SHEET_SIZE } from '../propCatalog.js';
import { buildingPainters } from './buildings.js';
import { itemPainters } from './items.js';
import { createCanvas, outline } from './pixelTools.js';
import { treePainters } from './trees.js';

const painters = { ...treePainters, ...buildingPainters, ...itemPainters };

// Monta a folha de objetos no layout descrito em propCatalog.js.
export function createPropSheet() {
  const { canvas, ctx } = createCanvas(PROP_SHEET_SIZE.width, PROP_SHEET_SIZE.height);

  for (const prop of PROPS) {
    for (let column = 0; column < prop.columns; column++) {
      const seed = prop.fps ? prop.id * 77 : prop.id * 77 + column * 13;
      const cell = createCanvas(prop.width, prop.height);
      painters[prop.name](cell.ctx, createRandom(seed), prop, column);
      outline(cell.canvas, PALETTE.black);
      ctx.drawImage(cell.canvas, column * prop.width, prop.sheetY);
    }
  }
  return canvas;
}
