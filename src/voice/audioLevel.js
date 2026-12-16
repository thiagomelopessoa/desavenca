const SPEAKING_LEVEL = 0.012;
const HOLD_MS = 350;
const QUIETEST_DB = -60;

// Volume médio (RMS) do que está passando agora pelo analisador, de 0 a 1.
export function readLevel(analyser) {
  const samples = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(samples);
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
}

// O ouvido percebe volume em escala logarítmica. Sem converter para decibéis,
// o medidor mal se mexeria com uma voz normal.
export function toMeter(level) {
  if (level <= 0) return 0;
  const decibels = 20 * Math.log10(level);
  return Math.min(1, Math.max(0, 1 - decibels / QUIETEST_DB));
}

// "Está falando?" com uma pequena espera, para não piscar entre as sílabas.
export class SpeakingDetector {
  constructor() {
    this.lastLoudAt = -Infinity;
  }

  update(level, now) {
    if (level >= SPEAKING_LEVEL) this.lastLoudAt = now;
    return now - this.lastLoudAt < HOLD_MS;
  }
}
