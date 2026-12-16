import { SEND_INTERVAL_MS } from '../config/constants.js';

// Throttle: o jogo roda a 60 quadros por segundo, mas só enviamos 10 vezes por
// segundo, e apenas o que mudou. Parado, não envia nada.
export class PositionSender {
  constructor() {
    this.reset({});
  }

  // Estado que o servidor já conhece.
  reset(state) {
    this.lastSent = { ...state };
    this.lastSentAt = -Infinity;
  }

  // Devolve os campos a enviar agora, ou null.
  getPatch(state, now) {
    if (now - this.lastSentAt < SEND_INTERVAL_MS) return null;

    const changed = Object.entries(state).filter(([key, value]) => value !== this.lastSent[key]);
    if (changed.length === 0) return null;

    // Como a comparação é com o último ENVIO, a parada final nunca se perde:
    // se ela caiu dentro do intervalo, sai assim que ele terminar.
    this.lastSent = { ...state };
    this.lastSentAt = now;
    return Object.fromEntries(changed);
  }
}
