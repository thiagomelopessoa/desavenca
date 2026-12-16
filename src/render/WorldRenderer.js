import { EDGE_SIDES } from '../art/edgeSheet.js';
import { getTile, TILE_COLUMNS } from '../art/tileCatalog.js';
import { AVATAR_SIZE, TILE_SIZE as S } from '../config/constants.js';
import { hashCell } from '../core/random.js';

// Desenha o mapa e quem está nele. Só o que a câmera enxerga.
export class WorldRenderer {
  constructor(sheets) {
    this.sheets = sheets;
  }

  // hero é o jogador local: objetos altos na frente dele ficam translúcidos.
  draw(ctx, { map, camera, time, actors, hero }) {
    this.drawGround(ctx, map, camera, time);

    const visibleProps = map.props.filter((item) =>
      camera.sees(item.x, item.y, item.prop.width, item.prop.height),
    );
    for (const item of visibleProps) {
      if (item.prop.flat) this.drawProp(ctx, camera, time, item);
    }

    // "Algoritmo do pintor": quem tem a base mais acima é desenhado primeiro,
    // e quem está mais abaixo (mais perto) cobre os outros.
    const standing = visibleProps
      .filter((item) => !item.prop.flat)
      .map((item) => ({
        baseY: item.baseY,
        draw: () => this.drawProp(ctx, camera, time, item, this.isCovering(item, hero)),
      }));
    const visibleActors = actors.filter((actor) =>
      camera.sees(actor.x - AVATAR_SIZE, actor.y - AVATAR_SIZE * 2, AVATAR_SIZE * 2, AVATAR_SIZE * 2 + 4),
    );
    const people = visibleActors.map((actor) => ({
      baseY: actor.y,
      draw: () => this.drawActor(ctx, camera, actor),
    }));

    for (const item of [...standing, ...people].sort((a, b) => a.baseY - b.baseY)) item.draw();
  }

  drawGround(ctx, map, camera, time) {
    const firstX = Math.max(0, Math.floor(camera.x / S));
    const firstY = Math.max(0, Math.floor(camera.y / S));
    const lastX = Math.min(map.width - 1, Math.floor((camera.x + camera.width - 1) / S));
    const lastY = Math.min(map.height - 1, Math.floor((camera.y + camera.height - 1) / S));

    for (let cellY = firstY; cellY <= lastY; cellY++) {
      for (let cellX = firstX; cellX <= lastX; cellX++) {
        const tile = getTile(map.groundAt(cellX, cellY));
        if (!tile) continue;

        const variant = Math.floor(hashCell(cellX, cellY) * TILE_COLUMNS);
        const column = tile.fps
          ? (Math.floor(time * tile.fps) + (tile.scattered ? variant : 0)) % TILE_COLUMNS
          : variant;
        const x = cellX * S - camera.x;
        const y = cellY * S - camera.y;
        ctx.drawImage(this.sheets.tiles, column * S, (tile.id - 1) * S, S, S, x, y, S, S);
        if (tile.edge !== undefined) this.drawEdges(ctx, map, tile, cellX, cellY, x, y);
      }
    }
  }

  // Franjas dos vizinhos de maior prioridade por cima deste tile.
  drawEdges(ctx, map, tile, cellX, cellY, x, y) {
    for (let column = 0; column < EDGE_SIDES.length; column++) {
      const side = EDGE_SIDES[column];
      const neighbor = getTile(map.groundAt(cellX + side.dx, cellY + side.dy));
      if (!(neighbor?.edge > tile.edge)) continue;
      ctx.drawImage(this.sheets.edges, column * S, (neighbor.id - 1) * S, S, S, x, y, S, S);
    }
  }

  drawProp(ctx, camera, time, { prop, x, y, seed }, isFaded = false) {
    const offset = Math.floor(seed * prop.columns);
    const column = prop.fps
      ? (Math.floor(time * prop.fps) + offset) % prop.columns
      : offset;

    if (isFaded) ctx.globalAlpha = 0.55;
    ctx.drawImage(
      this.sheets.props,
      column * prop.width, prop.sheetY, prop.width, prop.height,
      x - camera.x, y - camera.y, prop.width, prop.height,
    );
    if (isFaded) ctx.globalAlpha = 1;
  }

  isCovering(item, hero) {
    if (!hero || item.prop.height <= 32 || item.baseY <= hero.y) return false;
    const heroTop = hero.y - AVATAR_SIZE;
    return (
      hero.x + 6 > item.x && hero.x - 6 < item.x + item.prop.width &&
      hero.y > item.y + 8 && heroTop < item.baseY
    );
  }

  drawActor(ctx, camera, actor) {
    const x = Math.round(actor.x) - camera.x;
    const y = Math.round(actor.y) - camera.y;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(x - 8, y - 2, 16, 3);
    ctx.fillRect(x - 6, y - 3, 12, 5);
    actor.avatar.draw(ctx, x, y, actor);
  }
}
