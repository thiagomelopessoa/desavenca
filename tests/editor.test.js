import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSlots } from '../src/editor/avatarFormat.js';
import { History } from '../src/editor/History.js';
import {
  downscale, findVisibleBounds, fitInside, quantize, toHex,
} from '../src/editor/imageProcessing.js';
import {
  createPixels, floodFill, getLineCells, getPixel, setPixel,
} from '../src/editor/pixels.js';

const RED = '#ff0000';
const BLUE = '#0000ff';

// Imagem RGBA de mentira, a partir de uma função cor(x, y) → [r, g, b, a].
function createImage(width, height, getColor) {
  const data = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.push(...getColor(x, y));
  }
  return { data, width, height };
}

test('a linha não deixa buracos e inclui as duas pontas', () => {
  const cells = getLineCells(0, 0, 9, 4);
  assert.deepEqual(cells[0], [0, 0]);
  assert.deepEqual(cells.at(-1), [9, 4]);
  for (let i = 1; i < cells.length; i++) {
    const [dx, dy] = [cells[i][0] - cells[i - 1][0], cells[i][1] - cells[i - 1][1]];
    assert.ok(Math.abs(dx) <= 1 && Math.abs(dy) <= 1);
  }
  assert.deepEqual(getLineCells(3, 3, 3, 3), [[3, 3]]);
});

test('o balde enche só a região fechada', () => {
  const pixels = createPixels();
  for (let i = 5; i <= 10; i++) {
    for (const [x, y] of [[i, 5], [i, 10], [5, i], [10, i]]) setPixel(pixels, x, y, RED);
  }
  floodFill(pixels, 7, 7, BLUE);
  assert.equal(pixels.filter((color) => color === BLUE).length, 16);
  assert.equal(getPixel(pixels, 0, 0), null);
  assert.equal(getPixel(pixels, 5, 5), RED);
});

test('o balde enche a grade inteira e ignora cliques sem efeito', () => {
  const pixels = createPixels();
  floodFill(pixels, 0, 0, RED);
  assert.ok(pixels.every((color) => color === RED));
  floodFill(pixels, 0, 0, RED);
  floodFill(pixels, -1, 0, BLUE);
  assert.ok(pixels.every((color) => color === RED));
});

test('desfazer e refazer voltam ao estado certo', () => {
  const history = new History();
  history.record(['a']);
  history.record(['b']);
  let current = ['c'];
  current = history.undo(current);
  assert.deepEqual(current, ['b']);
  current = history.undo(current);
  assert.deepEqual(current, ['a']);
  assert.equal(history.canUndo, false);
  assert.deepEqual(history.undo(current), ['a']);
  current = history.redo(current);
  assert.deepEqual(current, ['b']);
  history.record(current); // um traço novo descarta o refazer
  assert.equal(history.canRedo, false);
});

test('encontra a parte visível e recusa imagem vazia', () => {
  const image = createImage(10, 10, (x, y) => [1, 2, 3, x >= 2 && x <= 4 && y === 7 ? 255 : 0]);
  assert.deepEqual(findVisibleBounds(image), { x: 2, y: 7, width: 3, height: 1 });
  assert.equal(findVisibleBounds(createImage(4, 4, () => [0, 0, 0, 0])), null);
});

test('encaixa sem distorcer e só amplia por número inteiro', () => {
  assert.deepEqual(fitInside({ width: 200, height: 100 }, 32), { width: 32, height: 16 });
  assert.deepEqual(fitInside({ width: 12, height: 14 }, 32), { width: 24, height: 28 });
  assert.deepEqual(fitInside({ width: 500, height: 1 }, 32), { width: 32, height: 1 });
});

test('a redução tira a média e a transparência não suja a cor', () => {
  const full = { x: 0, y: 0, width: 4, height: 2 };
  const image = createImage(4, 2, (x, y) => {
    if (x < 2) return x === 0 ? [200, 0, 0, 255] : [100, 0, 0, 255];
    return x === 3 && y === 1 ? [0, 0, 0, 0] : [0, 80, 0, 255]; // 1 de 4 vazio
  });
  assert.deepEqual(downscale(image, full, { width: 2, height: 1 }), [[150, 0, 0], [0, 80, 0]]);
});

test('bloco quase todo transparente vira vazio', () => {
  const full = { x: 0, y: 0, width: 2, height: 2 };
  const image = createImage(2, 2, (x, y) => [255, 0, 0, x === 0 && y === 0 ? 255 : 0]);
  assert.deepEqual(downscale(image, full, { width: 1, height: 1 }), [null]);
});

test('a quantização respeita o limite e preserva os vazios', () => {
  const colors = Array.from({ length: 200 }, (_, i) => (i % 10 === 0 ? null : [i, 255 - i, (i * 7) % 256]));
  const result = quantize(colors, 8);
  const unique = new Set(result.filter(Boolean).map(toHex));
  assert.ok(unique.size <= 8 && unique.size > 1);
  colors.forEach((color, index) => assert.equal(color === null, result[index] === null));
});

test('imagem com poucas cores passa intacta', () => {
  const colors = [[1, 2, 3], [4, 5, 6], null, [1, 2, 3]];
  assert.deepEqual(quantize(colors, 4), colors);
  assert.equal(toHex([1, 171, 255]), '#01abff');
});

test('os espaços de avatar ignoram o que não presta e têm sempre o mesmo tamanho', () => {
  // Só o começo do PNG importa aqui: assinatura, bloco IHDR e 32 x 32.
  const header = '\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\0\x20\0\0\0\x20';
  const face = `data:image/png;base64,${btoa(header)}`;
  const empty = [null, null, null];
  assert.deepEqual(parseSlots(null, 3), empty);
  assert.deepEqual(parseSlots('{quebrado', 3), empty);
  assert.deepEqual(parseSlots('{"0":"x"}', 3), empty);
  assert.deepEqual(parseSlots(JSON.stringify([null, face, 'lixo', face]), 3), [null, face, null]);
});
