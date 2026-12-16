import { INTERPOLATION_DELAY_MS, SEND_INTERVAL_MS } from '../config/constants.js';

const MAX_SNAPSHOTS = 20;
const TELEPORT_DISTANCE = 64; // salto maior que isto não vira caminhada
const STALE_MS = 500; // sem notícias por este tempo: para de marchar

// Outro jogador. As posições chegam 10 vezes por segundo, e mostrá-las direto
// daria trancos. Por isso o desenhamos um pouco no PASSADO: assim sempre temos
// uma posição antes e outra depois, e basta deslizar entre as duas.
export class RemotePlayer {
  constructor({ x, y, direction, isMoving }, now) {
    this.name = ''; // preenchidos por RemotePlayers quando carregam
    this.avatar = null;
    this.x = x;
    this.y = y;
    this.direction = direction;
    this.isMoving = isMoving;
    this.walkTime = 0;
    this.isSpeaking = false; // quem sabe é a classe VoiceChat
    this.isSharing = false; // e aqui, a ScreenShare
    this.snapshots = [{ time: now, x, y, direction, isMoving }];
  }

  receive({ x, y, direction, isMoving }, now) {
    const last = this.snapshots.at(-1);
    if (Math.hypot(x - last.x, y - last.y) > TELEPORT_DISTANCE) {
      this.snapshots = [{ time: now, x, y, direction, isMoving }];
      return;
    }
    // Estava parado e começou a andar: a última posição é antiga. Sem esta cópia
    // recente, o movimento seria esticado por todo o tempo em que ficou parado.
    if (now - last.time > SEND_INTERVAL_MS * 2) {
      this.snapshots.push({ ...last, time: now - SEND_INTERVAL_MS });
    }
    this.snapshots.push({ time: now, x, y, direction, isMoving });
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();
  }

  // Última posição recebida, sem interpolar. Continua em dia mesmo com a aba em
  // segundo plano, quando update() não é chamado.
  get latestPosition() {
    return this.snapshots.at(-1);
  }

  update(dt, now) {
    const renderTime = now - INTERPOLATION_DELAY_MS;
    while (this.snapshots.length > 1 && this.snapshots[1].time <= renderTime) this.snapshots.shift();

    const [from, to] = this.snapshots;
    if (to && renderTime >= from.time) {
      const progress = (renderTime - from.time) / (to.time - from.time);
      this.x = from.x + (to.x - from.x) * progress;
      this.y = from.y + (to.y - from.y) * progress;
      this.direction = to.direction;
      this.isMoving = from.x !== to.x || from.y !== to.y;
    } else {
      this.x = from.x;
      this.y = from.y;
      this.direction = from.direction;
      this.isMoving = from.isMoving && renderTime - from.time < STALE_MS;
    }
    this.walkTime = this.isMoving ? this.walkTime + dt : 0;
  }
}
