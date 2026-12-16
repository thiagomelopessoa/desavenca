import { SCREEN } from '../config/constants.js';
import { getProximityVolume } from '../voice/proximity.js';
import { captureScreen, getCaptureErrorMessage, isCaptureSupported } from './screenCapture.js';

const isConnected = (call) =>
  ['connected', 'completed'].includes(call.peerConnection?.iceConnectionState);

// Compara quem está por perto com quem já recebe a tela.
export function planViewers(linkedIds, viewerIds) {
  return {
    toCall: linkedIds.filter((id) => !viewerIds.includes(id)),
    toHangUp: viewerIds.filter((id) => !linkedIds.includes(id)),
  };
}

// Envia a sua tela e recebe a dos outros. Usa uma chamada separada da voz, e só
// com quem já está ligado por voz: assim a regra de proximidade é uma só.
export class ScreenShare {
  // callbacks: onChange(), onProblem(mensagem), createWindow(nome)
  constructor({ voice, callbacks }) {
    this.voice = voice;
    this.callbacks = callbacks;
    this.player = null;
    this.stream = null; // a sua tela, enquanto compartilha
    this.isPicking = false;
    this.viewers = new Map(); // id → { call, startedAt }
    this.retryAt = new Map();
    this.screens = new Map(); // id → { call, window } das telas recebidas
  }

  get isSharing() {
    return this.stream !== null;
  }

  activate(player) {
    this.player = player;
    this.voice.onScreenCall = (id, call) => this.receive(id, call);
    setInterval(() => this.update(), SCREEN.updateIntervalMs);
  }

  // --- A sua tela ---
  async start() {
    if (this.isSharing || this.isPicking) return;
    if (!isCaptureSupported()) {
      this.callbacks.onProblem('Este navegador não sabe mostrar a tela. Use o Chrome ou o Edge no computador.');
      return;
    }
    if (!this.voice.isOnline) {
      this.callbacks.onProblem('Não há véu por onde mostrar a tela. O multiplayer precisa estar conectado.');
      return;
    }

    this.isPicking = true;
    try {
      const stream = await captureScreen();
      if (!stream) return;
      this.stream = stream;
      // Dispara no botão "Parar" do navegador e ao fechar a janela mostrada.
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (this.stream === stream) this.stop();
      });
      this.player.isSharing = true;
      this.update();
    } catch (error) {
      console.warn('Tela:', error);
      this.callbacks.onProblem(getCaptureErrorMessage(error));
    } finally {
      this.isPicking = false;
      this.callbacks.onChange();
    }
  }

  stop() {
    if (!this.isSharing) return;
    const stream = this.stream;
    this.stream = null; // antes de parar, para não entrar aqui de novo
    stream.getTracks().forEach((track) => track.stop());
    for (const id of [...this.viewers.keys()]) this.removeViewer(id);
    this.retryAt.clear();
    this.player.isSharing = false;
    this.callbacks.onChange();
  }

  addViewer(id) {
    const call = this.voice.mesh.callScreen(id, this.stream);
    if (!call) return;
    this.viewers.set(id, { call, startedAt: performance.now() });
    const end = () => {
      if (this.viewers.get(id)?.call === call) this.removeViewer(id);
    };
    call.on('close', end);
    call.on('error', end);
  }

  removeViewer(id) {
    const { call } = this.viewers.get(id);
    this.viewers.delete(id);
    this.retryAt.set(id, performance.now() + SCREEN.retryMs);
    call.close();
  }

  // --- A tela dos outros ---
  receive(id, call) {
    this.removeScreen(id);
    const screen = { call, window: null };
    this.screens.set(id, screen);
    const isCurrent = () => this.screens.get(id) === screen;
    const end = () => {
      if (isCurrent()) this.removeScreen(id);
    };

    // Vídeo e som disparam um evento cada, com o mesmo stream.
    call.on('stream', (stream) => {
      const other = this.findPlayer(id);
      if (screen.window || !isCurrent() || !other) return;
      screen.window = this.callbacks.createWindow(other.name);
      screen.window.play(stream);
      other.isSharing = true;
      this.update();
    });
    call.on('close', end);
    call.on('error', end);
    call.answer(); // só assiste, não manda nada de volta
  }

  removeScreen(id) {
    const screen = this.screens.get(id);
    if (!screen) return;
    this.screens.delete(id);
    screen.window?.remove();
    screen.call.close();
    const other = this.findPlayer(id);
    if (other) other.isSharing = false;
  }

  findPlayer(id) {
    return this.voice.multiplayer.players.find((player) => player.id === id);
  }

  // --- Atualização periódica ---
  update() {
    if (this.isSharing) this.updateViewers(performance.now());

    const distances = this.voice.getDistances();
    const { volume, speakerId } = this.voice.settings;
    for (const [id, { window }] of [...this.screens]) {
      if (!distances.has(id)) this.removeScreen(id); // saiu do mapa ou do jogo
      else window?.setSound(getProximityVolume(distances.get(id)) * volume, speakerId);
    }
  }

  updateViewers(now) {
    const { toCall, toHangUp } = planViewers([...this.voice.voices.keys()], [...this.viewers.keys()]);
    for (const id of toHangUp) this.removeViewer(id);
    for (const [id, { call, startedAt }] of [...this.viewers]) {
      if (!isConnected(call) && now - startedAt > SCREEN.callTimeoutMs) this.removeViewer(id);
    }
    for (const id of toCall) {
      if (now >= (this.retryAt.get(id) ?? 0)) this.addViewer(id);
    }
  }
}
