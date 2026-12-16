// Teclado → direção. Usamos event.code (posição física da tecla) e não
// event.key, para o WASD funcionar em qualquer layout e com Caps Lock ligado.
const KEY_TO_DIRECTION = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

export class Input {
  constructor() {
    this.pressedCodes = new Set();
    this.isEnabled = false;

    window.addEventListener('keydown', (event) => this.handleKeyDown(event));
    window.addEventListener('keyup', (event) => this.pressedCodes.delete(event.code));

    // Ao perder o foco, o keyup nunca chega. Sem isto o jogador andaria sozinho.
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => this.clear());
  }

  handleKeyDown(event) {
    if (!this.isEnabled || !KEY_TO_DIRECTION[event.code]) return;
    if (event.ctrlKey || event.altKey || event.metaKey) return; // atalhos do navegador
    if (event.target instanceof HTMLInputElement) return; // está digitando

    event.preventDefault(); // setas não devem rolar a página
    this.pressedCodes.add(event.code);
  }

  clear() {
    this.pressedCodes.clear();
  }

  isDirectionPressed(direction) {
    for (const code of this.pressedCodes) {
      if (KEY_TO_DIRECTION[code] === direction) return true;
    }
    return false;
  }

  // Vetor de movimento com tamanho 0 ou 1.
  getMovement() {
    const x = Number(this.isDirectionPressed('right')) - Number(this.isDirectionPressed('left'));
    const y = Number(this.isDirectionPressed('down')) - Number(this.isDirectionPressed('up'));

    // Na diagonal o vetor (1, 1) mede 1,41. Normalizar evita andar mais rápido.
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }
}
