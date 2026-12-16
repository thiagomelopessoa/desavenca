import { MapBuilder } from '../MapBuilder.js';

// Vila Amaldiçoada: praça com fogueira no centro, cemitério a noroeste,
// lago a sudoeste e saída para a floresta a leste.
export function buildVillage() {
  const map = new MapBuilder({
    id: 'village',
    name: 'Vila Amaldiçoada',
    width: 48,
    height: 36,
    seed: 1313,
    ground: 'grass',
    ambience: { darkness: 0.62, tint: '#0b0718', fog: 0.5, fogColor: '#8f86b8', playerLight: 60 },
  });
  const { random } = map;

  // Terreno
  map.fillEllipse(9, 27, 5.5, 4, 'water');
  map.fillRect(4, 4, 15, 10, 'graveSoil');
  map.drawPath([[24, 17], [47, 17]], 'dirt');
  map.drawPath([[23, 17], [17, 13], [10, 10]], 'dirt');
  map.drawPath([[24, 18], [32, 11]], 'dirt');
  map.drawPath([[24, 18], [34, 28]], 'dirt');
  map.drawPath([[23, 18], [19, 30]], 'dirt');
  map.fillEllipse(24, 18, 6, 4.6, 'cobble');

  // Passagens
  map.addSpawn('default', 24, 21);
  map.addPortal(46, 17, 2, 2, 'forest', 'fromVillage');
  map.addSpawn('fromForest', 43, 18);
  map.place('crypt', 8, 8);
  map.addPortal(9, 9, 2, 1, 'catacombs', 'fromVillage');
  map.addSpawn('fromCatacombs', 10, 11);

  // Praça
  map.place('bonfire', 24, 17);
  map.place('well', 27, 20);
  for (const [x, y] of [[19, 15], [29, 15], [19, 21], [30, 21]]) map.place('torchPost', x, y);

  // Casas e barris
  for (const [x, y] of [[30, 10], [38, 12], [33, 27], [17, 29]]) map.place('house', x, y);
  for (const [x, y] of [[35, 10], [43, 12], [38, 27], [16, 29], [37, 12]]) map.tryPlace('barrel', x, y);

  // Cemitério cercado, com abertura na trilha
  for (let x = 4; x <= 18; x++) {
    map.tryPlace('fence', x, 4);
    if (map.groundName(x, 14) !== 'dirt') map.tryPlace('fence', x, 14);
  }
  for (let y = 5; y <= 13; y++) {
    map.tryPlace('fence', 4, y);
    if (map.groundName(18, y) !== 'dirt') map.tryPlace('fence', 18, y);
  }
  for (const y of [7, 10, 12]) {
    for (const x of [6, 13, 15, 17]) {
      if (map.groundName(x, y) === 'graveSoil') map.tryPlace('grave', x, y);
    }
  }

  // Muralha de árvores na borda
  map.forEachCell((x, y) => {
    const border = Math.min(x, y, map.width - 1 - x, map.height - 1 - y);
    if (map.groundName(x, y) !== 'grass') return;
    if (border === 0 || (border === 1 && random.chance(0.55))) {
      map.tryPlace(random.chance(0.7) ? 'deadTree' : 'twistedTree', x, y);
    }
  });

  // Detalhes soltos
  map.scatter('deadTree', 16, ['grass']);
  map.scatter('twistedTree', 5, ['grass']);
  map.scatter('rock', 12, ['grass']);
  map.scatter('deadBush', 26, ['grass', 'graveSoil']);
  map.scatter('bones', 5, ['graveSoil']);

  // Fecha a borda: nenhuma célula externa pode ficar aberta, fora o portal.
  map.forEachCell((x, y) => {
    const isBorder = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
    if (isBorder && map.groundName(x, y) !== 'portal') map.tryPlace('deadTree', x, y);
  });

  return map.build();
}
