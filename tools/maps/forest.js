import { MapBuilder } from '../MapBuilder.js';

// Floresta Sombria: trilha sinuosa de oeste a nordeste, pântanos e uma
// clareira escondida ao sul. Olhos observam de dentro da mata.
export function buildForest() {
  const map = new MapBuilder({
    id: 'forest',
    name: 'Floresta Sombria',
    width: 56,
    height: 40,
    seed: 666,
    ground: 'forestFloor',
    ambience: { darkness: 0.8, tint: '#050b0d', fog: 0.42, fogColor: '#6d8f84', playerLight: 88 },
  });
  const { random } = map;

  // Terreno: pântanos primeiro, para a trilha passar por cima deles
  map.fillEllipse(21, 27, 6, 4, 'swamp');
  map.fillEllipse(38, 19, 4.5, 3, 'swamp');
  map.fillEllipse(46, 33, 5, 3, 'swamp');
  map.fillEllipse(8, 8, 4, 3, 'swamp');
  map.drawPath(
    [[0, 20], [10, 20], [16, 12], [26, 13], [31, 23], [42, 26], [48, 18], [48, 10]],
    'forestPath',
  );
  map.drawPath([[9, 21], [8, 28], [12, 33]], 'forestPath', 1);
  map.fillEllipse(13, 34, 4, 2.6, 'forestPath');

  // Passagens
  map.addPortal(0, 20, 2, 2, 'village', 'fromForest');
  map.addSpawn('fromVillage', 4, 21);
  map.addSpawn('default', 4, 21);
  map.place('crypt', 47, 8);
  map.addPortal(48, 9, 2, 1, 'catacombs', 'fromForest');
  map.addSpawn('fromCatacombs', 49, 12);

  // Clareira do ritual
  map.place('altar', 13, 33);
  for (const [x, y] of [[10, 33], [17, 34], [11, 36], [16, 36]]) map.tryPlace('mushroom', x, y);
  for (const [x, y] of [[12, 35], [15, 35]]) map.tryPlace('bones', x, y);

  // Tochas raras marcando o caminho
  for (const [x, y] of [[9, 19], [25, 12], [34, 23], [47, 17], [46, 10], [51, 10]]) {
    map.tryPlace('torchPost', x, y);
  }

  // Distância até a trilha, para deixar as margens livres
  const pathCells = [];
  map.forEachCell((x, y) => {
    if (['forestPath', 'portal'].includes(map.groundName(x, y))) pathCells.push([x, y]);
  });
  const distanceToPath = (x, y) =>
    Math.min(...pathCells.map(([px, py]) => Math.hypot(px - x, py - y)));

  // Mata
  map.forEachCell((x, y) => {
    if (map.groundName(x, y) !== 'forestFloor') return;
    const isBorder = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
    const distance = distanceToPath(x, y);
    const density = isBorder ? 1 : distance < 1.6 ? 0 : distance < 3 ? 0.14 : 0.27;
    if (random.chance(density)) map.tryPlace(random.chance(0.6) ? 'deadTree' : 'twistedTree', x, y);
  });

  map.scatter('mushroom', 22, ['forestFloor']);
  map.scatter('rock', 14, ['forestFloor']);
  map.scatter('deadBush', 34, ['forestFloor']);
  map.scatter('bones', 8, ['forestFloor', 'forestPath']);

  // Olhos: dentro da mata, perto o bastante da trilha para serem vistos
  for (let attempt = 0; attempt < 2000 && map.eyes.length < 22; attempt++) {
    const x = random.int(2, map.width - 3);
    const y = random.int(2, map.height - 3);
    const distance = distanceToPath(x, y);
    const isFarFromOthers = map.eyes.every((eye) => Math.hypot(eye.x - x, eye.y - y) > 4);
    if (distance > 3.5 && distance < 7 && isFarFromOthers) map.eyes.push({ x, y });
  }

  return map.build();
}
