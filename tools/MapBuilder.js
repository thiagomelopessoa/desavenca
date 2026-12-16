import { getProp, getPropByName } from '../src/art/propCatalog.js';
import { getTile, getTileByName } from '../src/art/tileCatalog.js';
import { createRandom } from '../src/core/random.js';

const createGrid = (width, height, value) =>
  Array.from({ length: height }, () => Array(width).fill(value));

// Ajudante para montar mapas por código. Usado só pelo gerador, não pelo jogo.
export class MapBuilder {
  constructor({ id, name, width, height, seed, ground, ambience }) {
    Object.assign(this, { id, name, width, height, ambience });
    this.random = createRandom(seed);
    this.ground = createGrid(width, height, getTileByName(ground).id);
    this.objects = createGrid(width, height, 0);
    this.occupied = createGrid(width, height, false); // células já usadas por objetos
    this.reserved = createGrid(width, height, false); // células que devem ficar livres
    this.spawns = {};
    this.portals = [];
    this.eyes = [];
  }

  isInside(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  forEachCell(callback) {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) callback(x, y);
    }
  }

  // --- Chão ---
  setGround(x, y, tileName) {
    if (this.isInside(x, y)) this.ground[y][x] = getTileByName(tileName).id;
  }

  groundName(x, y) {
    return this.isInside(x, y) ? getTile(this.ground[y][x]).name : null;
  }

  fillRect(x, y, width, height, tileName) {
    for (let cy = y; cy < y + height; cy++) {
      for (let cx = x; cx < x + width; cx++) this.setGround(cx, cy, tileName);
    }
  }

  fillEllipse(centerX, centerY, radiusX, radiusY, tileName) {
    this.forEachCell((x, y) => {
      const distance = ((x - centerX) / radiusX) ** 2 + ((y - centerY) / radiusY) ** 2;
      if (distance <= 1 + this.random.range(-0.12, 0.12)) this.setGround(x, y, tileName);
    });
  }

  // Trilha que passa pelos pontos, com largura em células.
  drawPath(points, tileName, width = 2) {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let step = 0; step <= steps; step++) {
        const x = Math.round(x0 + ((x1 - x0) * step) / steps);
        const y = Math.round(y0 + ((y1 - y0) * step) / steps);
        this.fillRect(x, y, width, width, tileName);
      }
    }
  }

  // --- Objetos ---
  footprintCells(prop, x, y) {
    const [columns, rows] = prop.footprint;
    const cells = [];
    for (let cy = y - rows + 1; cy <= y; cy++) {
      for (let cx = x; cx < x + columns; cx++) cells.push([cx, cy]);
    }
    return cells;
  }

  canPlace(propName, x, y) {
    return this.footprintCells(getPropByName(propName), x, y).every(
      ([cx, cy]) =>
        this.isInside(cx, cy) &&
        !this.occupied[cy][cx] &&
        !this.reserved[cy][cx] &&
        !getTile(this.ground[cy][cx]).solid,
    );
  }

  // (x, y) é a célula de baixo à esquerda da base do objeto.
  place(propName, x, y) {
    const prop = getPropByName(propName);
    for (const [cx, cy] of this.footprintCells(prop, x, y)) {
      if (!this.isInside(cx, cy) || this.occupied[cy][cx]) {
        throw new Error(`${this.id}: "${propName}" não cabe em (${x}, ${y})`);
      }
      this.occupied[cy][cx] = true;
    }
    this.objects[y][x] = prop.id;
  }

  tryPlace(propName, x, y) {
    if (!this.canPlace(propName, x, y)) return false;
    this.place(propName, x, y);
    return true;
  }

  // Sorteia posições sobre certos tipos de chão.
  scatter(propName, count, groundNames) {
    let placed = 0;
    for (let attempt = 0; attempt < count * 40 && placed < count; attempt++) {
      const x = this.random.int(1, this.width - 2);
      const y = this.random.int(1, this.height - 2);
      if (groundNames.includes(this.groundName(x, y)) && this.tryPlace(propName, x, y)) placed++;
    }
  }

  // --- Entradas e saídas ---
  addSpawn(name, x, y) {
    this.spawns[name] = { x, y };
    this.reserve(x - 1, y - 1, 3, 3);
  }

  addPortal(x, y, w, h, target, spawn) {
    this.portals.push({ x, y, w, h, target, spawn });
    this.fillRect(x, y, w, h, 'portal');
    this.reserve(x - 1, y - 1, w + 2, h + 2);
  }

  reserve(x, y, width, height) {
    for (let cy = y; cy < y + height; cy++) {
      for (let cx = x; cx < x + width; cx++) {
        if (this.isInside(cx, cy)) this.reserved[cy][cx] = true;
      }
    }
  }

  // --- Saída ---
  buildCollision() {
    const collision = createGrid(this.width, this.height, 0);
    this.forEachCell((x, y) => {
      if (getTile(this.ground[y][x]).solid) collision[y][x] = 1;
      const prop = getProp(this.objects[y][x]);
      if (prop?.solid) {
        for (const [cx, cy] of this.footprintCells(prop, x, y)) collision[cy][cx] = 1;
      }
    });
    return collision;
  }

  build() {
    return {
      id: this.id,
      name: this.name,
      width: this.width,
      height: this.height,
      ambience: this.ambience,
      spawns: this.spawns,
      portals: this.portals,
      eyes: this.eyes,
      layers: {
        ground: this.ground,
        objects: this.objects,
        collision: this.buildCollision(),
      },
    };
  }
}
