// Gera os mapas iniciais: npm run maps
//
// ATENÇÃO: sobrescreve src/maps/*.json. Se você editou um mapa à mão, não rode
// este script sem antes salvar sua versão. O jogo lê apenas os JSONs.
import { mkdir, writeFile } from 'node:fs/promises';
import { buildCatacombs } from './maps/catacombs.js';
import { buildForest } from './maps/forest.js';
import { buildVillage } from './maps/village.js';

const outputFolder = new URL('../src/maps/', import.meta.url);

// JSON com uma linha do mapa por linha do arquivo, para dar para ler e editar.
function formatMap(map) {
  const { layers, ...info } = map;
  const header = JSON.stringify(info, null, 2).slice(0, -2); // tira o "}" final
  const formattedLayers = Object.entries(layers).map(([name, rows]) => {
    const lines = rows.map((row) => `      ${JSON.stringify(row)}`).join(',\n');
    return `    "${name}": [\n${lines}\n    ]`;
  });
  return `${header},\n  "layers": {\n${formattedLayers.join(',\n')}\n  }\n}\n`;
}

await mkdir(outputFolder, { recursive: true });
for (const map of [buildVillage(), buildForest(), buildCatacombs()]) {
  await writeFile(new URL(`${map.id}.json`, outputFolder), formatMap(map));
  console.log(`${map.name}: ${map.width}x${map.height} → src/maps/${map.id}.json`);
}
