import { getProp } from '../art/propCatalog.js';
import { TILE_SIZE } from '../config/constants.js';
import { hashCell } from '../core/random.js';

// Um mapa carregado. Responde perguntas sobre as camadas e deixa pronta a
// lista de objetos e luzes, para não recalcular a cada quadro.
export class TileMap {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.width = data.width;
    this.height = data.height;
    this.pixelWidth = data.width * TILE_SIZE;
    this.pixelHeight = data.height * TILE_SIZE;
    this.ambience = data.ambience;
    this.spawns = data.spawns;
    this.portals = data.portals;
    this.eyes = data.eyes ?? [];
    this.layers = data.layers;

    this.isBlocked = this.isBlocked.bind(this);
    this.props = this.collectProps();
    this.lights = this.collectLights();
  }

  groundAt(cellX, cellY) {
    return this.layers.ground[cellY]?.[cellX] ?? 0;
  }

  // Fora do mapa conta como parede.
  isBlocked(cellX, cellY) {
    return (this.layers.collision[cellY]?.[cellX] ?? 1) !== 0;
  }

  // Ponto do chão, em pixels, onde os pés ficam ao nascer.
  getSpawnPoint(name) {
    const spawn = this.spawns[name] ?? this.spawns.default;
    return { x: (spawn.x + 0.5) * TILE_SIZE, y: (spawn.y + 0.75) * TILE_SIZE };
  }

  collectProps() {
    const props = [];
    this.layers.objects.forEach((row, cellY) => {
      row.forEach((id, cellX) => {
        const prop = getProp(id);
        if (!prop) return;
        const centerX = cellX * TILE_SIZE + (prop.footprint[0] * TILE_SIZE) / 2;
        const baseY = (cellY + 1) * TILE_SIZE;
        props.push({
          prop,
          x: centerX - prop.width / 2,
          y: baseY - prop.height,
          centerX,
          baseY,
          // Entre 0 e 1: escolhe a variante e desencontra as animações.
          seed: hashCell(cellX, cellY),
        });
      });
    });
    return props.sort((a, b) => a.baseY - b.baseY);
  }

  collectLights() {
    const propLights = this.props
      .filter(({ prop }) => prop.light)
      .map(({ prop, centerX, baseY, seed }) => ({
        ...prop.light,
        x: centerX,
        y: baseY - prop.light.offsetY,
        seed,
      }));
    // Portais brilham sozinhos, para serem vistos de longe.
    const portalLights = this.portals.map((portal) => ({
      x: (portal.x + portal.w / 2) * TILE_SIZE,
      y: (portal.y + portal.h / 2) * TILE_SIZE,
      radius: 44,
      color: '#8a5cff',
      strength: 0.85,
      seed: hashCell(portal.x, portal.y),
    }));
    return [...propLights, ...portalLights];
  }
}
