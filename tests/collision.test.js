import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveWithCollision } from '../src/world/collision.js';

// Mundo mínimo: uma única parede na célula (2, 1), de 32 a 48 px no eixo X.
const isBlocked = (x, y) => x === 2 && y === 1;
const size = { width: 12, height: 8 };

test('anda livre quando não há parede', () => {
  const moved = moveWithCollision({ x: 0, y: 0, ...size }, 3, 2, isBlocked);
  assert.deepEqual(moved, { x: 3, y: 2 });
});

test('encosta na parede pelos dois lados', () => {
  const fromLeft = moveWithCollision({ x: 18, y: 20, ...size }, 4, 0, isBlocked);
  assert.equal(fromLeft.x, 32 - size.width);
  const fromRight = moveWithCollision({ x: 50, y: 20, ...size }, -4, 0, isBlocked);
  assert.equal(fromRight.x, 48);
});

test('encosta na parede por cima e por baixo', () => {
  const fromAbove = moveWithCollision({ x: 34, y: 6, ...size }, 0, 4, isBlocked);
  assert.equal(fromAbove.y, 16 - size.height);
  const fromBelow = moveWithCollision({ x: 34, y: 34, ...size }, 0, -4, isBlocked);
  assert.equal(fromBelow.y, 32);
});

test('na diagonal, desliza pela parede', () => {
  const moved = moveWithCollision({ x: 20, y: 18, ...size }, 3, 3, isBlocked);
  assert.deepEqual(moved, { x: 20, y: 21 });
});

test('parado rente à parede, consegue andar ao longo dela e se afastar', () => {
  const along = moveWithCollision({ x: 20, y: 18, ...size }, 0, 3, isBlocked);
  assert.deepEqual(along, { x: 20, y: 21 });
  const away = moveWithCollision({ x: 20, y: 18, ...size }, -3, 0, isBlocked);
  assert.deepEqual(away, { x: 17, y: 18 });
});
