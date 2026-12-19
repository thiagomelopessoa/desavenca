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
//   microfone → cópia da faixa (ligada ou desligada) → outros jogadores
//
// A voz enviada não passa pelo AudioContext: ele pode parar (troca de fone,
// saída de som com defeito) e ninguém mais ouviria a pessoa, sem nenhum erro.
// Com o microfone desligado, outgoingTrack é uma faixa de silêncio.
export class Microphone {
  constructor(context) {
    this.context = context;
    this.onLost = () => {};
    this.onTrackChange = () => {}; // recebe a nova outgoingTrack
    this.stream = null;
    this.source = null;
    this.requestId = 0;

    this.analyser = context.createAnalyser();
    [this.silence] = context.createMediaStreamDestination().stream.getAudioTracks();
    this.outgoingTrack = this.silence;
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
    // Uma cópia, para poder silenciar só o envio: o medidor e o teste seguem ouvindo.
    const track = stream.getAudioTracks()[0].clone();
    track.enabled = false; // quem liga é setTransmitting
    this.setOutgoingTrack(track);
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
    this.setOutgoingTrack(this.silence);
  }

  setOutgoingTrack(track) {
    if (track === this.outgoingTrack) return;
    const previous = this.outgoingTrack;
    this.outgoingTrack = track;
    this.onTrackChange(track);
    if (previous !== this.silence) previous.stop();
  }

  setTransmitting(isTransmitting) {
    if (this.outgoingTrack !== this.silence) this.outgoingTrack.enabled = isTransmitting;
  }

  getLevel() {
    return this.isOpen ? readLevel(this.analyser) : 0;
  }
}
