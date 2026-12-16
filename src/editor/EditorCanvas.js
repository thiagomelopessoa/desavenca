import { AVATAR_SIZE as SIZE } from '../config/constants.js';
import { getPixel } from './pixels.js';

const CHECKER = ['#2b2638', '#332d42']; // fundo que indica transparência
const ARROWS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

// Mostra a grade ampliada e avisa em qual célula a pessoa está mexendo.
// Não sabe nada de ferramentas: só traduz mouse, toque e teclado em células.
export class EditorCanvas {
  // handlers: onStart(x, y), onDrag(x, y), onEnd()
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.handlers = handlers;
    this.pixels = null;
    this.cellSize = 1;
    this.cursor = null;
    this.activePointer = null;

    canvas.addEventListener('pointerdown', (event) => this.handlePointerDown(event));
    canvas.addEventListener('pointermove', (event) => this.handlePointerMove(event));
    canvas.addEventListener('pointerup', (event) => this.handlePointerEnd(event));
    canvas.addEventListener('pointercancel', (event) => this.handlePointerEnd(event));
    canvas.addEventListener('pointerleave', () => this.setCursor(null));
    canvas.addEventListener('keydown', (event) => this.handleKeyDown(event));
    canvas.addEventListener('blur', () => this.setCursor(null));
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
  }

  get isDrawing() {
    return this.activePointer !== null;
  }

  // Células com tamanho inteiro em pixels físicos: linhas sempre nítidas.
  resize() {
    const { clientWidth, clientHeight } = this.canvas.parentElement;
    const available = Math.min(clientWidth, clientHeight) * window.devicePixelRatio;
    this.cellSize = Math.max(4, Math.floor(available / SIZE));
    this.canvas.width = this.cellSize * SIZE;
    this.canvas.height = this.cellSize * SIZE;
    this.canvas.style.width = `${this.canvas.width / window.devicePixelRatio}px`;
    this.canvas.style.height = `${this.canvas.height / window.devicePixelRatio}px`;
    this.draw();
  }

  getCell(event) {
    const bounds = this.canvas.getBoundingClientRect();
    return [
      Math.floor(((event.clientX - bounds.left) / bounds.width) * SIZE),
      Math.floor(((event.clientY - bounds.top) / bounds.height) * SIZE),
    ];
  }

  handlePointerDown(event) {
    if (event.button !== 0 || this.isDrawing) return;
    // Captura: o traço continua mesmo se o mouse sair da grade.
    this.canvas.setPointerCapture(event.pointerId);
    this.activePointer = event.pointerId;
    this.handlers.onStart(...this.getCell(event));
  }

  handlePointerMove(event) {
    const cell = this.getCell(event);
    this.setCursor(cell);
    if (event.pointerId === this.activePointer) this.handlers.onDrag(...cell);
  }

  handlePointerEnd(event) {
    if (event.pointerId !== this.activePointer) return;
    this.activePointer = null;
    this.handlers.onEnd();
  }

  // Também dá para desenhar só com o teclado: setas movem, espaço aplica.
  handleKeyDown(event) {
    const arrow = ARROWS[event.code];
    if (arrow) {
      const [x, y] = this.cursor ?? [SIZE / 2, SIZE / 2];
      const clamp = (value) => Math.min(Math.max(value, 0), SIZE - 1);
      this.setCursor([clamp(x + arrow[0]), clamp(y + arrow[1])]);
    } else if (event.code === 'Space' && this.cursor && !this.isDrawing) {
      this.handlers.onStart(...this.cursor);
      this.handlers.onEnd();
    } else {
      return;
    }
    event.preventDefault();
  }

  setCursor(cell) {
    this.cursor = cell;
    this.draw();
  }

  draw() {
    if (!this.pixels) return;
    const { ctx, cellSize, canvas } = this;

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        ctx.fillStyle = getPixel(this.pixels, x, y) ?? CHECKER[(x + y) % 2];
        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
      }
    }

    // Linhas finas, e mais fortes a cada 8 células para ajudar a se localizar.
    for (let i = 1; i < SIZE; i++) {
      ctx.fillStyle = i % 8 === 0 ? 'rgba(226, 194, 106, 0.35)' : 'rgba(203, 191, 159, 0.1)';
      ctx.fillRect(i * cellSize, 0, 1, canvas.height);
      ctx.fillRect(0, i * cellSize, canvas.width, 1);
    }

    if (this.cursor) {
      const [x, y] = this.cursor;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#07060b';
      ctx.strokeRect(x * cellSize - 1, y * cellSize - 1, cellSize + 2, cellSize + 2);
      ctx.strokeStyle = '#f4eeda';
      ctx.strokeRect(x * cellSize + 1, y * cellSize + 1, cellSize - 2, cellSize - 2);
    }
  }
}
