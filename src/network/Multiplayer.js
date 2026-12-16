import { CONNECTION_TIMEOUT_MS } from '../config/constants.js';
import { loadFirebaseSettings } from './firebaseSettings.js';
import { PositionSender } from './PositionSender.js';
import { RemotePlayers } from './RemotePlayers.js';

// Liga o jogo à rede. O resto do jogo só conhece esta classe.
//
// Estados: 'solo' (sem configuração), 'connecting', 'online', 'lost' (caiu e
// está tentando voltar) e 'failed' (não conseguiu entrar).
export class Multiplayer {
  // callbacks: onStatusChange(status, otherCount), onFailure()
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.status = 'connecting';
    this.rooms = null;
    this.player = null;
    this.avatarUrl = null;
    this.sender = new PositionSender();
    this.others = null;
    this.gnomeHandlers = null;
    this.soloGnome = null; // no modo solitário o gnomo mora aqui
  }

  // handlers: onReset() ao trocar de mapa, onChange(dados ou null), onError(error)
  setGnomeHandlers(handlers) {
    this.gnomeHandlers = handlers;
  }

  // Não bloqueia o jogo: dá para andar enquanto a conexão é feita.
  async start({ player, avatarUrl, createAvatar }) {
    this.player = player;
    this.avatarUrl = avatarUrl;
    this.others = new RemotePlayers({ createAvatar, onCountChange: () => this.notify() });
    this.setStatus('connecting');

    try {
      const settings = await loadFirebaseSettings();
      if (!settings) {
        this.setStatus('solo');
        return;
      }
      // Conta desde já: o login também pode ficar sem resposta. Se a conexão
      // vier depois do aviso, o estado passa para 'online' normalmente.
      setTimeout(() => {
        if (this.status === 'connecting') this.fail(new Error('O banco de dados não respondeu'));
      }, CONNECTION_TIMEOUT_MS);
      // Só baixa o Firebase quando há configuração.
      const { FirebaseRooms } = await import('./FirebaseRooms.js');
      this.rooms = await FirebaseRooms.connect(settings);
      this.rooms.onError = (error) => this.fail(error);
      this.rooms.onConnectionChange((isConnected) => this.handleConnection(isConnected));
      this.enterCurrentMap();
    } catch (error) {
      this.fail(error);
    }
  }

  handleConnection(isConnected) {
    if (isConnected) this.setStatus('online');
    else if (this.status === 'online') this.setStatus('lost');
  }

  // Chamado ao entrar e a cada troca de mapa.
  enterCurrentMap() {
    this.soloGnome = null;
    this.gnomeHandlers?.onReset();
    if (!this.rooms) return;
    this.others.clear();
    const state = this.getSharedState();
    this.sender.reset(state);
    this.rooms.enter(
      this.player.mapId,
      { ...state, name: this.player.name, avatar: this.avatarUrl },
      {
        onJoin: (id, data) => this.others.receive(id, data),
        onChange: (id, data) => this.others.receive(id, data),
        onLeave: (id) => this.others.remove(id),
        onGnome: (data) => this.gnomeHandlers?.onChange(data),
        onGnomeError: (error) => this.gnomeHandlers?.onError(error),
      },
    );
  }

  setAvatar(avatarUrl) {
    this.avatarUrl = avatarUrl;
    this.rooms?.update({ avatar: avatarUrl });
  }

  // Só o que muda o tempo todo. Nome e avatar vão uma vez, ao entrar no mapa.
  getSharedState() {
    const { x, y, direction, isMoving } = this.player.serialize();
    return { x, y, direction, isMoving };
  }

  update(dt) {
    if (!this.rooms) return;
    this.others.update(dt);
    const patch = this.sender.getPatch(this.getSharedState(), performance.now());
    if (patch) this.rooms.update(patch);
  }

  // Aplica uma mudança no gnomo do mapa atual. Sozinho, nem passa pela rede.
  async changeGnome(change) {
    if (this.rooms) {
      await this.rooms.changeGnome(change);
      return;
    }
    const data = change(this.soloGnome);
    if (data === undefined) return;
    this.soloGnome = data;
    this.gnomeHandlers?.onChange(data);
  }

  get serverTime() {
    return this.rooms?.now() ?? Date.now();
  }

  // Identidade na rede, ou null enquanto não há conexão.
  get playerId() {
    return this.rooms?.playerId ?? null;
  }

  get players() {
    return this.others?.list ?? [];
  }

  fail(error) {
    console.error('Multiplayer:', error);
    if (this.status === 'failed') return; // um aviso basta
    this.setStatus('failed');
    this.callbacks.onFailure();
  }

  setStatus(status) {
    this.status = status;
    this.notify();
  }

  notify() {
    this.callbacks.onStatusChange(this.status, this.players.length);
  }
}
