import { TILE_SIZE } from '../config/constants.js';

// Funções puras: recebem números e devolvem números. Por isso dá para testar
// no Node, sem abrir o navegador.
//
// box = { x, y, width, height }, com (x, y) no canto superior esquerdo.

// Última célula tocada. Encostar exatamente na linha não conta como entrar.
const lastCell = (edge) => Math.ceil(edge / TILE_SIZE) - 1;
const firstCell = (edge) => Math.floor(edge / TILE_SIZE);

function moveAxisX(box, dx, isBlocked) {
  if (dx === 0) return box.x;
  const x = box.x + dx;
  const cellX = dx > 0 ? lastCell(x + box.width) : firstCell(x);

  for (let cellY = firstCell(box.y); cellY <= lastCell(box.y + box.height); cellY++) {
    if (isBlocked(cellX, cellY)) {
      // Encosta na parede em vez de simplesmente parar antes dela.
      return dx > 0 ? cellX * TILE_SIZE - box.width : (cellX + 1) * TILE_SIZE;
    }
  }
  return x;
}

function moveAxisY(box, dy, isBlocked) {
  if (dy === 0) return box.y;
  const y = box.y + dy;
  const cellY = dy > 0 ? lastCell(y + box.height) : firstCell(y);

  for (let cellX = firstCell(box.x); cellX <= lastCell(box.x + box.width); cellX++) {
    if (isBlocked(cellX, cellY)) {
      return dy > 0 ? cellY * TILE_SIZE - box.height : (cellY + 1) * TILE_SIZE;
    }
  }
  return y;
}

// Resolve um eixo por vez. Se a parede bloqueia só o X, o Y ainda anda, e o
// jogador desliza por ela. O passo precisa ser menor que um tile por quadro;
// o teto do delta time garante isso (88 px/s * 0,05 s = 4,4 px).
export function moveWithCollision(box, dx, dy, isBlocked) {
  const x = moveAxisX(box, dx, isBlocked);
  const y = moveAxisY({ ...box, x }, dy, isBlocked);
  return { x, y };
}
