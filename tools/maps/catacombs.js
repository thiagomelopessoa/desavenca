import { MapBuilder } from '../MapBuilder.js';

// Catacumbas: seis salas ligadas por corredores, com um altar na sala central.
const ROOMS = {
  entrance: [3, 5, 10, 8],
  ossuary: [18, 5, 10, 7],
  shrine: [33, 5, 8, 9],
  tombs: [4, 21, 11, 9],
  ritual: [19, 17, 10, 12],
  exit: [33, 21, 8, 9],
};

const CORRIDORS = [
  [13, 8, 5, 2],
  [28, 8, 5, 2],
  [8, 13, 2, 8],
  [23, 12, 2, 5],
  [37, 14, 2, 7],
  [15, 25, 4, 2],
  [29, 25, 4, 2],
];

export function buildCatacombs() {
  const map = new MapBuilder({
    id: 'catacombs',
    name: 'Catacumbas',
    width: 44,
    height: 34,
    seed: 1349,
    ground: 'cryptWallTop',
    ambience: { darkness: 0.9, tint: '#06040c', fog: 0.16, fogColor: '#6f6490', playerLight: 76 },
  });
  const { random } = map;

  for (const area of [...Object.values(ROOMS), ...CORRIDORS]) map.fillRect(...area, 'cryptFloor');

  // Toda parede com chão logo abaixo mostra a face, com dois tiles de altura.
  const isFloor = (x, y) => map.groundName(x, y) === 'cryptFloor';
  const faces = [];
  map.forEachCell((x, y) => {
    if (!isFloor(x, y) && isFloor(x, y + 1)) faces.push([x, y]);
  });
  for (const [x, y] of faces) {
    map.setGround(x, y, 'cryptWall');
    if (map.groundName(x, y - 1) === 'cryptWallTop') map.setGround(x, y - 1, 'cryptWall');
  }

  // Passagens
  map.addPortal(7, 5, 2, 1, 'village', 'fromCatacombs');
  map.addSpawn('fromVillage', 8, 8);
  map.addSpawn('default', 8, 8);
  map.addPortal(36, 29, 2, 1, 'forest', 'fromCatacombs');
  map.addSpawn('fromForest', 37, 26);

  // Tochas a cada poucas células de parede
  for (const [x, y] of faces) {
    const isRoomWall = isFloor(x - 1, y + 1) && isFloor(x + 1, y + 1);
    if (isRoomWall && x % 5 === 0) map.place('wallTorch', x, y);
  }

  // Sala do ritual
  map.fillRect(22, 21, 4, 4, 'bloodFloor');
  map.place('altar', 23, 22);
  for (const [x, y] of [[20, 19], [27, 19], [20, 23], [27, 23], [20, 27], [27, 27]]) {
    map.place('pillar', x, y);
  }

  // Sala das tumbas: caixões em fileira
  for (const y of [23, 28]) {
    for (const x of [5, 7, 11, 13]) map.tryPlace('coffin', x, y);
  }

  // Ossuário e santuário
  for (const [x, y] of [[18, 5], [19, 5], [26, 5], [27, 5], [18, 11], [27, 11], [33, 5], [40, 5]]) {
    map.tryPlace('skullPile', x, y);
  }
  for (const [x, y] of [[35, 8], [38, 8], [35, 11], [39, 11]]) map.tryPlace('pillar', x, y);
  map.tryPlace('barrel', 3, 12);
  map.tryPlace('barrel', 4, 12);
  map.tryPlace('barrel', 40, 21);

  map.scatter('bones', 30, ['cryptFloor', 'bloodFloor']);
  for (let i = 0; i < 8; i++) {
    const [x, y, width, height] = random.pick(Object.values(ROOMS));
    const cellX = random.int(x, x + width - 1);
    const cellY = random.int(y, y + height - 1);
    if (isFloor(cellX, cellY)) map.setGround(cellX, cellY, 'bloodFloor');
  }

  return map.build();
}
