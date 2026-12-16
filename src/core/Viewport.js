import { BASE_VIEW_HEIGHT, BASE_VIEW_WIDTH } from '../config/constants.js';

// Cuida do canvas: desenhamos em baixa resolução e o CSS amplia por um número
// inteiro. A conta usa pixels FÍSICOS do monitor. Com o Windows em 125%, um
// pixel do CSS vale 1,25 pixel real, e ignorar isso deixaria a arte borrada.
export class Viewport {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 0;
    this.height = 0;
    this.scale = 1;
    this.resizeListeners = [];

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  onResize(listener) {
    this.resizeListeners.push(listener);
    listener(this.width, this.height);
  }

  // Quantos pixels da página cabem em um pixel do canvas interno.
  get pageScale() {
    return this.scale / (window.devicePixelRatio || 1);
  }

  toPage(x, y) {
    return { x: x * this.pageScale, y: y * this.pageScale };
  }

  fromPage(x, y) {
    return { x: x / this.pageScale, y: y / this.pageScale };
  }

  resize() {
    const pixelRatio = window.devicePixelRatio || 1;
    const physicalWidth = Math.max(1, Math.round(window.innerWidth * pixelRatio));
    const physicalHeight = Math.max(1, Math.round(window.innerHeight * pixelRatio));

    const idealScale = Math.min(
      physicalWidth / BASE_VIEW_WIDTH,
      physicalHeight / BASE_VIEW_HEIGHT,
    );
    this.scale = Math.max(1, Math.round(idealScale));

    // Arredonda para cima: pode sobrar menos de um pixel de jogo fora da tela,
    // mas nunca aparece uma faixa vazia na borda.
    this.width = Math.ceil(physicalWidth / this.scale);
    this.height = Math.ceil(physicalHeight / this.scale);

    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.style.width = `${(this.width * this.scale) / pixelRatio}px`;
    this.canvas.style.height = `${(this.height * this.scale) / pixelRatio}px`;

    // Mudar o tamanho do canvas zera o contexto, então é preciso repetir isto.
    this.ctx.imageSmoothingEnabled = false;

    for (const listener of this.resizeListeners) listener(this.width, this.height);
  }
}
