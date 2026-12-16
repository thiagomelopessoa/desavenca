import { SHEET_URLS } from '../config/assets.js';
import { createEdgeSheet } from './edgeSheet.js';
import { AVATAR_SHEET_SIZE, createAvatarSheet } from './procedural/avatar.js';
import { createPropSheet } from './procedural/props.js';
import { TILE_SHEET_SIZE, createTileSheet } from './procedural/tiles.js';
import { PROP_SHEET_SIZE } from './propCatalog.js';

const SHEETS = {
  tiles: { create: createTileSheet, size: TILE_SHEET_SIZE },
  props: { create: createPropSheet, size: PROP_SHEET_SIZE },
  avatar: { create: createAvatarSheet, size: AVATAR_SHEET_SIZE },
};

async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode(); // rejeita se o arquivo não existir ou estiver corrompido
  return image;
}

// Usa o PNG configurado. Sem PNG, ou se ele falhar, usa a arte por código.
async function loadSheet(name, onProblem) {
  const { create, size } = SHEETS[name];
  const url = SHEET_URLS[name];
  if (!url) return create();

  try {
    const image = await loadImage(url);
    if (image.width < size.width || image.height < size.height) {
      throw new Error(`esperado ${size.width}x${size.height}, veio ${image.width}x${image.height}`);
    }
    return image;
  } catch (error) {
    console.warn(`Folha "${name}" (${url}) não pôde ser usada:`, error);
    onProblem?.(name);
    return create();
  }
}

export async function loadAllSheets(onProblem) {
  const [tiles, props, avatar] = await Promise.all(
    ['tiles', 'props', 'avatar'].map((name) => loadSheet(name, onProblem)),
  );
  return { tiles, props, avatar, edges: createEdgeSheet(tiles) };
}

// Baixa as folhas atuais como PNG, para servir de molde à arte final.
export function exportSheets() {
  for (const [name, { create }] of Object.entries(SHEETS)) {
    const link = document.createElement('a');
    link.href = create().toDataURL('image/png');
    link.download = `${name}.png`;
    link.click();
  }
}
