import { PLAYER_HITBOX, PLAYER_SPEED } from '../config/constants.js';
import { moveWithCollision } from '../world/collision.js';

// (x, y) é o ponto entre os pés. Tudo se alinha por ele: colisão, desenho,
// ordem de profundidade e portais.
export class Player {
  constructor({ name, avatar }) {
    this.name = name;
    this.avatar = avatar; // objeto com draw(), ver AvatarSprite
    this.mapId = null;
    this.x = 0;
    this.y = 0;
    this.direction = 'down';
    this.isMoving = false;
    this.walkTime = 0;
    this.isSpeaking = false; // quem sabe é a classe VoiceChat
    this.isSharing = false; // e aqui, a ScreenShare
  }

  placeAt(mapId, { x, y }) {
    this.mapId = mapId;
    this.x = x;
    this.y = y;
    this.stop();
  }

  stop() {
    this.isMoving = false;
    this.walkTime = 0;
  }

  update(dt, movement, map) {
    if (movement.x === 0 && movement.y === 0) {
      this.stop();
      return;
    }

    this.direction = this.chooseDirection(movement);
    const { width, height } = PLAYER_HITBOX;
    const box = { x: this.x - width / 2, y: this.y - height, width, height };
    const moved = moveWithCollision(
      box,
      movement.x * PLAYER_SPEED * dt,
      movement.y * PLAYER_SPEED * dt,
      map.isBlocked,
    );

    // Empurrando a parede sem sair do lugar, fica parado em vez de marchar.
    this.isMoving = moved.x !== box.x || moved.y !== box.y;
    this.walkTime = this.isMoving ? this.walkTime + dt : 0;
    this.x = moved.x + width / 2;
    this.y = moved.y + height;
  }

  // Na diagonal mantém a direção atual se ela ainda vale, para não piscar.
  chooseDirection({ x, y }) {
    const horizontal = x < 0 ? 'left' : x > 0 ? 'right' : null;
    const vertical = y < 0 ? 'up' : y > 0 ? 'down' : null;
    if (horizontal && vertical) {
      return [horizontal, vertical].includes(this.direction) ? this.direction : horizontal;
    }
    return horizontal ?? vertical;
  }

  // Só dados simples. É isto que a Fase 3 vai enviar ao Firebase.
  serialize() {
    const { name, mapId, x, y, direction, isMoving } = this;
    return { name, mapId, x: Math.round(x), y: Math.round(y), direction, isMoving };
  }
}
