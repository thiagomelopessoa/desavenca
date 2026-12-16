import { MAX_DELTA_SECONDS } from '../config/constants.js';

// Chama update(dt) e render() uma vez por quadro do monitor.
// dt é o tempo em segundos desde o quadro anterior. Multiplicar a velocidade
// por dt faz o jogador andar a mesma distância em 60 Hz ou em 144 Hz.
export class GameLoop {
  constructor({ update, render }) {
    this.update = update;
    this.render = render;
    this.isRunning = false;
    this.lastTimestamp = 0;
    this.averageWorkMs = 0; // quanto tempo nosso código gasta por quadro
    this.tick = this.tick.bind(this);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    requestAnimationFrame(this.tick);
  }

  stop() {
    this.isRunning = false;
  }

  tick(timestamp) {
    if (!this.isRunning) return;

    // Agenda o próximo quadro antes do trabalho: um erro isolado não mata o loop.
    requestAnimationFrame(this.tick);

    const elapsed = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(elapsed, 0), MAX_DELTA_SECONDS);

    const workStart = performance.now();
    this.update(dt);
    this.render();
    const workMs = performance.now() - workStart;

    // Média móvel: suaviza a medição.
    this.averageWorkMs += (workMs - this.averageWorkMs) * 0.05;
  }
}
