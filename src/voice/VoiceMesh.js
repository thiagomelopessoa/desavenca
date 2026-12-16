import Peer from 'peerjs';
import { VOICE } from '../config/constants.js';

const ID_PREFIX = 'desavenca-';
const RECONNECT_MS = 4000;

// Único arquivo que conhece o PeerJS.
//
// O servidor do PeerJS só apresenta um navegador ao outro. Depois disso o áudio
// vai direto entre os dois (P2P), criptografado, sem passar por servidor.
// "Malha" quer dizer que cada pessoa tem uma ligação com cada uma das outras.
export class VoiceMesh {
  // handlers: shouldAccept(id), onStream(id, stream), onEnd(id), onStatus(isOnline),
  //           onScreenCall(id, chamada)
  constructor({ playerId, outgoingStream, handlers }) {
    this.playerId = playerId;
    this.outgoingStream = outgoingStream;
    this.handlers = handlers;
    this.calls = new Map(); // id do jogador → chamada
    this.connect();
  }

  connect() {
    this.peer = new Peer(ID_PREFIX + this.playerId);
    this.peer.on('open', () => this.handlers.onStatus(true));
    this.peer.on('call', (call) => this.receive(call));
    this.peer.on('disconnected', () => this.scheduleReconnect());
    this.peer.on('error', (error) => {
      if (error.type !== 'peer-unavailable') {
        console.warn('Voz:', error.type, error.message);
        return;
      }
      // A outra pessoa ainda não terminou de entrar. O PeerJS só diz quem é no
      // texto do erro. Desligando já, a nova tentativa vem mais cedo.
      for (const id of this.calls.keys()) {
        if (error.message.endsWith(ID_PREFIX + id)) this.hangUp(id);
      }
    });
  }

  // Cair do servidor não derruba as conversas em andamento, só impede novas.
  scheduleReconnect() {
    this.handlers.onStatus(false);
    setTimeout(() => {
      // Se a primeira conexão falha, o PeerJS se destrói e não volta sozinho.
      if (this.peer.destroyed) this.connect();
      else if (this.peer.disconnected) this.peer.reconnect();
    }, RECONNECT_MS);
  }

  has(id) {
    return this.calls.has(id);
  }

  call(id) {
    if (!this.peer.open) return;
    const call = this.peer.call(ID_PREFIX + id, this.outgoingStream);
    if (call) this.track(id, call);
  }

  // Chamada à parte, só de ida. Quem cuida dela é a classe ScreenShare.
  callScreen(id, stream) {
    if (!this.peer.open) return undefined;
    return this.peer.call(ID_PREFIX + id, stream, { metadata: { kind: 'screen' } });
  }

  receive(call) {
    const id = call.peer.slice(ID_PREFIX.length);
    if (!call.peer.startsWith(ID_PREFIX) || !this.handlers.shouldAccept(id)) {
      call.close();
      return;
    }
    if (call.metadata?.kind === 'screen') {
      this.handlers.onScreenCall(id, call);
      return;
    }
    this.hangUp(id); // se ligou de novo, é porque a anterior caiu
    this.track(id, call);
    call.answer(this.outgoingStream);
  }

  track(id, call) {
    this.calls.set(id, call);
    let hasStream = false;

    // Os eventos podem vir de uma chamada antiga, já substituída.
    const isCurrent = () => this.calls.get(id) === call;
    const end = () => {
      clearTimeout(timeout);
      if (isCurrent()) this.hangUp(id);
    };
    const timeout = setTimeout(() => {
      if (!hasStream) end();
    }, VOICE.callTimeoutMs);

    call.on('stream', (stream) => {
      if (hasStream || !isCurrent()) return; // o evento pode repetir
      hasStream = true;
      this.handlers.onStream(id, stream);
    });
    call.on('close', end);
    call.on('error', end);
  }

  hangUp(id) {
    const call = this.calls.get(id);
    if (!call) return;
    this.calls.delete(id); // antes do close, que dispara o evento na hora
    call.close();
    this.handlers.onEnd(id);
  }
}
