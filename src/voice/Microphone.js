import { readLevel } from './audioLevel.js';
import { createConstraints } from './voiceSettings.js';

async function requestStream(settings) {
  // Fora de HTTPS e localhost o navegador nem oferece esta API.
  if (!navigator.mediaDevices) {
    throw Object.assign(new Error('Contexto inseguro'), { name: 'InsecureContext' });
  }
  try {
    return await navigator.mediaDevices.getUserMedia(createConstraints(settings));
  } catch (error) {
    // O microfone escolhido foi desconectado: usa o padrão do sistema.
    const isMissingDevice = ['OverconstrainedError', 'NotFoundError'].includes(error.name);
    if (!settings.microphoneId || !isMissingDevice) throw error;
    return navigator.mediaDevices.getUserMedia(createConstraints({ ...settings, microphoneId: '' }));
  }
}

// Caminho do som:
//   microfone → analisador (medidor)
//   microfone → portão (ganho 0 ou 1) → outgoingStream → outros jogadores
//
// outgoingStream existe desde o início e nunca muda. Fica em silêncio enquanto
// o microfone está desligado, e assim ligar, trocar de aparelho ou silenciar
// não exige refazer nenhuma chamada.
export class Microphone {
  constructor(context) {
    this.context = context;
    this.onLost = () => {};
    this.stream = null;
    this.source = null;
    this.requestId = 0;

    this.analyser = context.createAnalyser();
    this.gate = context.createGain();
    this.gate.gain.value = 0;
    this.output = context.createMediaStreamDestination();
    this.output.channelCount = 1; // voz não precisa de estéreo
    this.gate.connect(this.output);
  }

  get outgoingStream() {
    return this.output.stream;
  }

  get isOpen() {
    return this.stream !== null;
  }

  async open(settings) {
    const requestId = ++this.requestId;
    const stream = await requestStream(settings);
    // Enquanto o navegador pedia permissão, a pessoa pode ter desistido.
    if (requestId !== this.requestId) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    this.release();
    this.stream = stream;
    this.source = this.context.createMediaStreamSource(stream);
    this.source.connect(this.analyser);
    this.source.connect(this.gate);
    // "ended" só dispara quando o aparelho some, não quando nós paramos.
    stream.getAudioTracks()[0].addEventListener('ended', () => {
      if (this.stream !== stream) return;
      this.close();
      this.onLost();
    });
  }

  // Desliga de verdade: a luz de gravação do navegador apaga.
  close() {
    this.requestId++;
    this.release();
  }

  release() {
    this.source?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    this.source = null;
    this.stream = null;
  }

  // Abre e fecha em alguns milissegundos, para não estalar.
  setTransmitting(isTransmitting) {
    this.gate.gain.setTargetAtTime(isTransmitting ? 1 : 0, this.context.currentTime, 0.015);
  }

  getLevel() {
    return this.isOpen ? readLevel(this.analyser) : 0;
  }
}
