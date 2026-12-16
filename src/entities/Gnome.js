import { GNOME } from '../config/constants.js';

const POINT_SPACING = 4;

// O gnomo anda sobre as pegadas de quem segue. Como a pessoa já passou por ali,
// ele contorna casas e árvores sem precisar de colisão nem de busca de caminho.
export class Gnome {
  constructor({ x, y }) {
    this.x = x;
    this.y = y;
    this.direction = 'down';
    this.isMoving = false;
    this.walkTime = 0;
    this.isPlaying = false;
    this.avatar = null; // objeto com draw(), ver render/GnomeSprite
    this.ownerId = null;
    this.trail = []; // pegadas, da mais antiga à mais nova
  }

  // owner é null quando a pessoa não está no mapa: ele espera onde está.
  update(dt, owner) {
    const before = this.x;
    const isWalking = owner !== null && this.follow(dt, owner);
    if (this.x !== before) this.direction = this.x < before ? 'left' : 'right';
    this.isMoving = isWalking;
    this.walkTime = isWalking ? this.walkTime + dt : 0;
  }

  follow(dt, owner) {
    if (owner.id !== this.ownerId) {
      this.ownerId = owner.id;
      this.trail = [];
    }
    if (Math.hypot(owner.x - this.x, owner.y - this.y) > GNOME.teleportDistance) {
      this.trail = [];
      this.x = owner.x - 18;
      this.y = owner.y;
      return false;
    }

    const last = this.trail.at(-1) ?? this;
    if (Math.hypot(owner.x - last.x, owner.y - last.y) >= POINT_SPACING) {
      this.trail.push({ x: owner.x, y: owner.y });
    }

    // Quanto falta andar sem colar na pessoa.
    let step = Math.min(GNOME.speed * dt, this.getTrailLength() - GNOME.followDistance);
    if (step <= 0.01) return false;
    while (step > 0 && this.trail.length > 0) {
      const [next] = this.trail;
      const distance = Math.hypot(next.x - this.x, next.y - this.y);
      if (distance <= step) {
        this.x = next.x;
        this.y = next.y;
        this.trail.shift();
      } else {
        this.x += ((next.x - this.x) / distance) * step;
        this.y += ((next.y - this.y) / distance) * step;
      }
      step -= distance;
    }
    return true;
  }

  getTrailLength() {
    let length = 0;
    let previous = this;
    for (const point of this.trail) {
      length += Math.hypot(point.x - previous.x, point.y - previous.y);
      previous = point;
    }
    return length;
  }
}
