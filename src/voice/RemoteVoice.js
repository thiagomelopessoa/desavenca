import { readLevel, SpeakingDetector } from './audioLevel.js';

const SOUND_LEVEL = 0.0005; // qualquer ruído: só um microfone desligado fica abaixo
const SOUND_HOLD_MS = 8000; // pausas normais numa conversa

// A voz de outra pessoa. Toca por um elemento <audio>, porque só ele deixa
// escolher a saída de som (setSinkId). O analisador apenas escuta junto, para
// sabermos quando ela está falando.
export class RemoteVoice {
  constructor(stream, context, speakerId) {
    this.detector = new SpeakingDetector();
    this.lastSoundAt = -Infinity;
    this.analyser = context.createAnalyser();
    this.source = context.createMediaStreamSource(stream);
    this.source.connect(this.analyser);

    this.audio = new Audio();
    this.audio.srcObject = stream;
    this.audio.volume = 0; // o primeiro ajuste de distância define o certo
    this.setSpeaker(speakerId);
    this.play();
  }

  // Alguns navegadores só soltam o som depois de um clique ou tecla.
  play() {
    this.audio.play().catch((error) => {
      if (!this.audio.srcObject) return; // a ligação acabou antes de tocar
      console.warn('Voz bloqueada pelo navegador:', error);
      const retry = () => {
        window.removeEventListener('pointerdown', retry);
        window.removeEventListener('keydown', retry);
        if (this.audio.srcObject) this.play();
      };
      window.addEventListener('pointerdown', retry);
      window.addEventListener('keydown', retry);
    });
  }

  setVolume(volume) {
    this.audio.volume = volume;
  }

  async setSpeaker(speakerId) {
    if (!this.audio.setSinkId) return;
    try {
      await this.audio.setSinkId(speakerId);
    } catch (error) {
      console.warn('Saída de áudio indisponível, usando a padrão:', error);
    }
  }

  isSpeaking(now) {
    const level = readLevel(this.analyser);
    if (level >= SOUND_LEVEL) this.lastSoundAt = now;
    return this.detector.update(level, now);
  }

  // Está chegando algum som pela rede, mesmo que longe demais para ouvir?
  hasSound(now) {
    return now - this.lastSoundAt < SOUND_HOLD_MS;
  }

  stop() {
    this.source.disconnect();
    this.audio.pause();
    this.audio.srcObject = null;
  }
}
