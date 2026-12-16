// Catálogo de tiles de chão (16x16).
//
// Layout da folha: cada tile ocupa UMA LINHA com 4 colunas.
//   - tile comum:   as 4 colunas são variantes, sorteadas por posição
//   - tile animado: as 4 colunas são quadros da animação
// O id 0 fica reservado para "nada".
//
// scattered: cada célula começa a animação em um quadro diferente.
//
// edge: prioridade na borda. O tile de valor maior invade o vizinho de valor
// menor com uma franja irregular, o que esconde o quadriculado.

export const TILE_COLUMNS = 4;

const TILE_LIST = [
  { name: 'grass', edge: 4 },
  { name: 'dirt', edge: 1 },
  { name: 'cobble', edge: 2 },
  { name: 'water', edge: 0, solid: true, fps: 3 },
  { name: 'graveSoil', edge: 3 },
  { name: 'forestFloor', edge: 4 },
  { name: 'forestPath', edge: 1 },
  { name: 'swamp', edge: 0, solid: true, fps: 1.5, scattered: true },
  { name: 'cryptFloor' },
  { name: 'cryptWall', solid: true },
  { name: 'cryptWallTop', solid: true },
  { name: 'portal', fps: 7 },
  { name: 'bloodFloor' },
];

// A linha na folha é sempre id - 1.
export const TILES = TILE_LIST.map((tile, index) => ({ ...tile, id: index + 1 }));

const tilesById = new Map(TILES.map((tile) => [tile.id, tile]));
const tilesByName = new Map(TILES.map((tile) => [tile.name, tile]));

export const getTile = (id) => tilesById.get(id);
export const getTileByName = (name) => tilesByName.get(name);
