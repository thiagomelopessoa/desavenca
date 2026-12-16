import { AVATAR_SIZE as SIZE } from '../config/constants.js';

// O desenho é um array simples de 1024 posições (32 x 32).
// Cada posição guarda uma cor '#rrggbb' ou null, que significa transparente.
// Funções puras, sem canvas: dá para testar tudo no Node.

export const createPixels = () => Array(SIZE * SIZE).fill(null);

export const isInside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

export const getPixel = (pixels, x, y) => (isInside(x, y) ? pixels[y * SIZE + x] : null);

export function setPixel(pixels, x, y, color) {
  if (isInside(x, y)) pixels[y * SIZE + x] = color;
}

export const isEmpty = (pixels) => pixels.every((color) => color === null);

export const areEqual = (a, b) => a.every((color, index) => color === b[index]);

// Células de uma linha reta (algoritmo de Bresenham). Quando o mouse anda
// rápido, o navegador pula posições; isto preenche o que ficou no meio.
export function getLineCells(x0, y0, x1, y1) {
  const cells = [];
  const stepX = x0 < x1 ? 1 : -1;
  const stepY = y0 < y1 ? 1 : -1;
  const distanceX = Math.abs(x1 - x0);
  const distanceY = -Math.abs(y1 - y0);
  let error = distanceX + distanceY;
  let [x, y] = [x0, y0];

  while (true) {
    cells.push([x, y]);
    if (x === x1 && y === y1) return cells;
    const doubled = error * 2;
    if (doubled >= distanceY) {
      error += distanceY;
      x += stepX;
    }
    if (doubled <= distanceX) {
      error += distanceX;
      y += stepY;
    }
  }
}

// Balde: pinta a região ligada que tem a mesma cor do ponto clicado.
// Usa uma pilha em vez de recursão, para não estourar a pilha do JavaScript.
export function floodFill(pixels, startX, startY, color) {
  const target = getPixel(pixels, startX, startY);
  if (!isInside(startX, startY) || target === color) return;

  const stack = [[startX, startY]];
  while (stack.length > 0) {
    const [x, y] = stack.pop();
    if (!isInside(x, y) || getPixel(pixels, x, y) !== target) continue;
    setPixel(pixels, x, y, color);
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
}
