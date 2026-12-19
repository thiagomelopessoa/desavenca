import { VOICE } from '../config/constants.js';
import { SpeakingDetector } from './audioLevel.js';
import { loadIceServers } from './iceServers.js';
import { Microphone } from './Microphone.js';
import { choosePeers, getProximityVolume } from './proximity.js';
import { RemoteVoice } from './RemoteVoice.js';
import { getMicrophoneErrorMessage } from './voiceErrors.js';
import { loadVoiceSettings, saveVoiceSettings } from './voiceSettings.js';

const REOPEN_KEYS = ['microphoneId', 'noiseSuppression', 'echoCancellation'];

// Junta microfone, chamadas e proximidade. É a única classe de voz que o resto
// do jogo conhece.
export class VoiceChat {
  // callbacks: onChange() quando algo visível muda, onProblem(mensagem)
  constructor({ multiplayer, callbacks }) {
    this.multiplayer = multiplayer;
    this.callbacks = callbacks;
    this.onScreenCall = (id, call) => call.close(); // ScreenShare assume depois
    this.settings = loadVoiceSettings();
    this.isMuted = true; // ninguém entra já sendo ouvido
    this.isTesting = false;
    this.isPushKeyDown = false;
    this.isOnline = false;
    this.player = null;
    this.mesh = null;
    this.isMeshLoading = false;
    this.voices = new Map(); // id → RemoteVoice
    this.retryAt = new Map(); // id → quando tentar ligar de novo
    this.connected = new Set(); // ids com som passando de verdade
    this.blocked = new Set(); // ids que a rede não deixou conectar
    this.selfDetector = new SpeakingDetector();
    this.monitor = null; // sua própria voz, só durante o teste
    this.monitorStream = null;
  }

  // Precisa vir de um clique: sem isso o navegador não libera som.
  start(player) {
    this.player = player;
    this.context = new AudioContext();
    this.context.resume();
    this.microphone = new Microphone(this.context);
    this.microphone.onTrackChange = (track) => this.mesh?.setOutgoingTrack(track);
    this.microphone.onLost = () => {
      this.isMuted = true;
      this.isTesting = false;
      this.callbacks.onProblem('Seu microfone foi levado pelas sombras. Reconecte-o e ligue de novo.');
      this.refreshGate();
    };
    // Um timer, e não o loop do jogo: com a aba em segundo plano o loop para,
    // mas a conversa precisa continuar acompanhando as distâncias.
    setInterval(() => this.update(), VOICE.updateIntervalMs);
    this.callbacks.onChange();
  }

  // --- Microfone ---
  get isTransmitting() {
    if (this.isMuted || !this.microphone?.isOpen) return false;
    return this.settings.mode === 'open' || this.isPushKeyDown;
  }

  async setMuted(isMuted) {
    if (!this.microphone) return;
    this.isMuted = isMuted;
    await this.syncMicrophone();
  }

  async setTesting(isTesting) {
    if (!this.microphone) return;
    this.isTesting = isTesting;
    await this.syncMicrophone();
  }

  setPushKeyDown(isDown) {
    if (this.isPushKeyDown === isDown) return;
    this.isPushKeyDown = isDown;
    this.refreshGate();
  }

  // Abre ou fecha conforme a necessidade. O teste abre sem transmitir.
  async syncMicrophone({ reopen = false } = {}) {
    const isNeeded = !this.isMuted || this.isTesting;
    if (!isNeeded) this.microphone.close();
    this.refreshGate();
    if (!isNeeded || (this.microphone.isOpen && !reopen)) return;

    try {
      await this.microphone.open(this.settings);
    } catch (error) {
      console.warn('Microfone:', error);
      this.isMuted = true;
      this.isTesting = false;
      this.microphone.close();
      this.callbacks.onProblem(getMicrophoneErrorMessage(error));
    }
    this.refreshGate();
  }

  refreshGate() {
    this.microphone?.setTransmitting(this.isTransmitting);
    this.refreshMonitor();
    this.callbacks.onChange();
  }

  // No teste, devolve a voz na saída escolhida, para a pessoa se ouvir.
  refreshMonitor() {
    const stream = this.isTesting ? this.microphone.stream : null;
    if (stream !== this.monitorStream) {
      this.monitor?.stop();
      this.monitor = stream && new RemoteVoice(stream, this.context, this.settings.speakerId);
      this.monitorStream = stream;
    }
    this.monitor?.setVolume(this.settings.volume);
  }

  changeSettings(changes) {
    this.settings = { ...this.settings, ...changes };
    saveVoiceSettings(this.settings);
    if (!this.microphone) return;
    if ('speakerId' in changes) {
      for (const voice of this.voices.values()) voice.setSpeaker(changes.speakerId);
      this.monitor?.setSpeaker(changes.speakerId);
    }
    if (REOPEN_KEYS.some((key) => key in changes)) this.syncMicrophone({ reopen: true });
    this.refreshGate();
  }

  // --- Chamadas ---
  async loadMesh() {
    const { playerId } = this.multiplayer;
    if (this.mesh || this.isMeshLoading || !playerId) return;
    this.isMeshLoading = true;
    try {
      const [{ VoiceMesh }, iceServers] = await Promise.all([import('./VoiceMesh.js'), loadIceServers()]);
      this.mesh = new VoiceMesh({
        playerId,
        outgoingTrack: this.microphone.outgoingTrack,
        iceServers,
        handlers: {
          shouldAccept: (id) => this.shouldAccept(id),
          onStream: (id, stream) => this.addVoice(id, stream),
          onConnected: (id) => this.setConnected(id),
          onBlocked: (id) => this.setBlocked(id),
          onEnd: (id) => this.removeVoice(id),
          onScreenCall: (id, call) => this.onScreenCall(id, call),
          onStatus: (isOnline) => {
            this.isOnline = isOnline;
            this.callbacks.onChange();
          },
        },
      });
    } catch (error) {
      console.error('Voz:', error);
      this.callbacks.onProblem('As vozes não atravessam o véu agora. Recarregue a página para tentar de novo.');
    }
  }

  // Só aceitamos ligação de quem está mesmo por perto neste mapa.
  shouldAccept(id) {
    const distance = this.getDistances().get(id);
    return distance !== undefined && distance <= VOICE.disconnectDistance
      && (this.mesh.has(id) || this.mesh.calls.size < VOICE.maxPeers);
  }

  addVoice(id, stream) {
    this.voices.get(id)?.stop();
    this.voices.set(id, new RemoteVoice(stream, this.context, this.settings.speakerId));
    this.callbacks.onChange();
  }

  setConnected(id) {
    this.connected.add(id);
    this.blocked.delete(id);
    this.callbacks.onChange();
  }

  // Continuamos tentando, mas a pessoa precisa saber por que não ouve alguém.
  setBlocked(id) {
    if (this.blocked.has(id)) return;
    this.blocked.add(id);
    this.callbacks.onProblem(`A rede não deixou a voz passar entre você e ${this.getName(id)}.`);
    this.callbacks.onChange();
  }

  getName(id) {
    return this.multiplayer.players.find((player) => player.id === id)?.name ?? 'alguém';
  }

  // Nomes de quem está por perto, separados por situação, para o painel.
  // "Ligado" só diz que há um caminho: silent e far explicam a falta de som.
  getLinks() {
    const now = performance.now();
    const distances = this.getDistances();
    const isFar = (id) => !(distances.get(id) < VOICE.hearingDistance);
    const isHeard = (id) => this.voices.get(id)?.hasSound(now);
    const linked = [...this.connected];
    const ids = [...(this.mesh?.calls.keys() ?? [])];
    const toNames = (list) => list.map((id) => this.getName(id));
    return {
      connected: toNames(linked.filter((id) => !isFar(id) && isHeard(id))),
      silent: toNames(linked.filter((id) => !isFar(id) && !isHeard(id))),
      far: toNames(linked.filter(isFar)),
      connecting: toNames(ids.filter((id) => !this.connected.has(id) && !this.blocked.has(id))),
      blocked: toNames([...this.blocked]),
    };
  }

  removeVoice(id) {
    this.connected.delete(id);
    this.retryAt.set(id, performance.now() + VOICE.retryMs);
    this.voices.get(id)?.stop();
    this.voices.delete(id);
    this.callbacks.onChange();
  }

  getDistances() {
    const { x, y } = this.player;
    return new Map(this.multiplayer.players.map((other) => {
      const { x: otherX, y: otherY } = other.latestPosition;
      return [other.id, Math.hypot(otherX - x, otherY - y)];
    }));
  }

  // --- Atualização periódica ---
  update() {
    this.loadMesh();
    // Pode parar sozinho ao trocar de aparelho, e aí os medidores congelam.
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
    const now = performance.now();
    this.player.isSpeaking = this.selfDetector.update(
      this.isTransmitting ? this.microphone.getLevel() : 0, now,
    );
    if (!this.mesh) return;

    const distances = this.getDistances();
    this.updateCalls(distances, now);
    for (const other of this.multiplayer.players) {
      const voice = this.voices.get(other.id);
      const volume = voice ? getProximityVolume(distances.get(other.id)) : 0;
      voice?.setVolume(volume * this.settings.volume);
      const isSpeaking = voice?.isSpeaking(now) ?? false; // mede sempre, o painel usa
      other.isSpeaking = volume > 0 && isSpeaking;
    }
  }

  updateCalls(distances, now) {
    for (const id of this.retryAt.keys()) {
      if (!distances.has(id)) this.retryAt.delete(id);
    }
    for (const id of this.blocked) {
      if (!(distances.get(id) <= VOICE.disconnectDistance)) this.blocked.delete(id); // saiu de perto
    }
    for (const id of distances.keys()) {
      if (!this.retryAt.has(id)) this.retryAt.set(id, now + VOICE.newcomerDelayMs);
    }
    const connected = new Set(this.mesh.calls.keys());
    const wanted = new Set(choosePeers(distances, connected));
    for (const id of connected) {
      if (!wanted.has(id)) this.mesh.hangUp(id);
    }
    for (const id of wanted) {
      // Se os dois ligassem, haveria chamada dupla. Liga quem tem o menor id.
      const isCaller = this.multiplayer.playerId < id;
      const canTry = now >= this.retryAt.get(id);
      if (isCaller && canTry && !connected.has(id)) this.mesh.call(id);
    }
  }
}
