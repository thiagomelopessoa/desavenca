// A câmera é só um deslocamento: posição na tela = posição no mundo - câmera.
export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.width = 0;
    this.height = 0;
  }

  setSize(width, height) {
    this.width = width;
    this.height = height;
  }

  follow(targetX, targetY, map) {
    this.x = this.clampAxis(targetX - this.width / 2, this.width, map.pixelWidth);
    this.y = this.clampAxis(targetY - this.height / 2, this.height, map.pixelHeight);
  }

  // Valor sempre inteiro: meio pixel abriria frestas entre os tiles.
  clampAxis(position, viewSize, mapSize) {
    if (mapSize <= viewSize) return Math.round((mapSize - viewSize) / 2); // centraliza
    return Math.round(Math.min(Math.max(position, 0), mapSize - viewSize));
  }

  // O retângulo aparece na tela? Usado para não desenhar o que está fora dela.
  sees(x, y, width, height) {
    return (
      x + width > this.x &&
      y + height > this.y &&
      x < this.x + this.width &&
      y < this.y + this.height
    );
  }
}
