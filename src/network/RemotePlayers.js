import { decodeAvatar } from '../editor/avatarImage.js';
import { RemotePlayer } from '../entities/RemotePlayer.js';
import { loadNameFont } from '../render/NameTag.js';
import { sanitizePlayerData } from './playerData.js';

// Lista de quem está no mesmo mapa.
export class RemotePlayers {
  // createAvatar(canvas ou null) devolve algo com draw()
  constructor({ createAvatar, onCountChange }) {
    this.createAvatar = createAvatar;
    this.onCountChange = onCountChange;
    this.players = new Map();
  }

  // Serve para quem chegou e para quem mudou.
  receive(id, rawData) {
    const data = sanitizePlayerData(rawData);
    if (!data) return;

    const now = performance.now();
    let player = this.players.get(id);
    if (player) {
      player.receive(data, now);
    } else {
      player = new RemotePlayer(data, now);
      player.id = id;
      player.avatar = this.createAvatar(null);
      player.avatarUrl = null;
      this.players.set(id, player);
      this.onCountChange(this.players.size);
    }
    this.updateName(player, data.name);
    this.updateAvatar(player, data.avatar);
  }

  async updateName(player, name) {
    if (player.requestedName === name) return;
    player.requestedName = name;
    await loadNameFont(name);
    if (player.requestedName === name) player.name = name;
  }

  async updateAvatar(player, avatarUrl) {
    if (player.avatarUrl === avatarUrl) return;
    player.avatarUrl = avatarUrl;
    try {
      const canvas = avatarUrl ? await decodeAvatar(avatarUrl) : null;
      // Se trocou de novo enquanto este abria, fica valendo o mais recente.
      if (player.avatarUrl === avatarUrl) player.avatar = this.createAvatar(canvas);
    } catch (error) {
      console.warn('Avatar de outro jogador ignorado:', error);
    }
  }

  remove(id) {
    if (this.players.delete(id)) this.onCountChange(this.players.size);
  }

  clear() {
    this.players.clear();
    this.onCountChange(0);
  }

  update(dt) {
    const now = performance.now();
    for (const player of this.players.values()) player.update(dt, now);
  }

  get list() {
    return [...this.players.values()];
  }
}
