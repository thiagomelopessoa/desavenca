import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { getProp } from '../src/art/propCatalog.js';
import { getTile } from '../src/art/tileCatalog.js';
import { TileMap } from '../src/world/TileMap.js';

// Valida os JSONs de verdade. Se você editar um mapa à mão e fechar um caminho
// sem querer, é aqui que o erro aparece.
const folder = new URL('../src/maps/', import.meta.url);
const maps = new Map(
  readdirSync(folder)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(new URL(file, folder), 'utf8')))
    .map((data) => [data.id, data]),
);

const portalCells = (portal) => {
  const cells = [];
  for (let y = portal.y; y < portal.y + portal.h; y++) {
    for (let x = portal.x; x < portal.x + portal.w; x++) cells.push([x, y]);
  }
  return cells;
};

// Todas as células a que dá para chegar andando a partir de um ponto.
function findReachable(map, start) {
  const reached = new Set([`${start.x},${start.y}`]);
  const queue = [[start.x, start.y]];
  while (queue.length > 0) {
    const [x, y] = queue.pop();
    for (const [nextX, nextY] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const key = `${nextX},${nextY}`;
      if (reached.has(key) || map.isBlocked(nextX, nextY)) continue;
      reached.add(key);
      queue.push([nextX, nextY]);
    }
  }
  return reached;
}

test('os três mapas existem', () => {
  assert.deepEqual([...maps.keys()].sort(), ['catacombs', 'forest', 'village']);
});

for (const data of maps.values()) {
  const map = new TileMap(data);

  test(`${data.id}: camadas com o tamanho certo e ids conhecidos`, () => {
    for (const [name, rows] of Object.entries(data.layers)) {
      assert.equal(rows.length, data.height, `altura de ${name}`);
      for (const row of rows) assert.equal(row.length, data.width, `largura de ${name}`);
    }
    for (const id of data.layers.ground.flat()) assert.ok(id === 0 || getTile(id), `tile ${id}`);
    for (const id of data.layers.objects.flat()) assert.ok(id === 0 || getProp(id), `objeto ${id}`);
  });

  test(`${data.id}: chegadas livres e fora dos portais`, () => {
    assert.ok(data.spawns.default, 'falta a chegada "default"');
    const portals = data.portals.flatMap(portalCells).map(String);
    for (const [name, spawn] of Object.entries(data.spawns)) {
      assert.ok(!map.isBlocked(spawn.x, spawn.y), `${name} está bloqueada`);
      assert.ok(!portals.includes(String([spawn.x, spawn.y])), `${name} está em um portal`);
    }
  });

  test(`${data.id}: portais levam a lugares que existem`, () => {
    for (const portal of data.portals) {
      assert.ok(maps.get(portal.target)?.spawns[portal.spawn], `${portal.target}/${portal.spawn}`);
    }
  });

  test(`${data.id}: de qualquer chegada dá para ir a pé até todos os portais`, () => {
    for (const [name, spawn] of Object.entries(data.spawns)) {
      const reachable = findReachable(map, spawn);
      for (const portal of data.portals) {
        assert.ok(
          portalCells(portal).some((cell) => reachable.has(String(cell))),
          `${name} não alcança o portal para ${portal.target}`,
        );
      }
    }
  });
}
