import { TileMap } from './TileMap.js';

// O Vite transforma isto em { caminho: () => import(caminho) }. Cada mapa vira
// um arquivo separado no build e só é baixado quando alguém vai até ele.
const mapModules = import.meta.glob('../maps/*.json', { import: 'default' });
const loadedMaps = new Map();

export async function loadMap(mapId) {
  if (loadedMaps.has(mapId)) return loadedMaps.get(mapId);

  const importMap = mapModules[`../maps/${mapId}.json`];
  if (!importMap) throw new Error(`Mapa desconhecido: ${mapId}`);

  const map = new TileMap(await importMap());
  loadedMaps.set(mapId, map);
  return map;
}
