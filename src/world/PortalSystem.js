import { TILE_SIZE } from '../config/constants.js';

const contains = (portal, cellX, cellY) =>
  cellX >= portal.x && cellX < portal.x + portal.w &&
  cellY >= portal.y && cellY < portal.y + portal.h;

export class PortalSystem {
  constructor() {
    this.isArmed = false;
  }

  // Chamado ao trocar de mapa. O portal só volta a funcionar depois que o
  // jogador é visto fora dele, o que impede o vai e volta infinito.
  disarm() {
    this.isArmed = false;
  }

  // Devolve o portal que o jogador acabou de pisar, ou null.
  check(player, map) {
    const cellX = Math.floor(player.x / TILE_SIZE);
    const cellY = Math.floor((player.y - 1) / TILE_SIZE);
    const portal = map.portals.find((candidate) => contains(candidate, cellX, cellY));

    if (!portal) {
      this.isArmed = true;
      return null;
    }
    if (!this.isArmed) return null;

    this.isArmed = false;
    return portal;
  }
}
