const CASCADE_STEP = 32;
const VISIBLE_EDGE = 80; // quanto da janela precisa continuar alcançável

// Mantém a barra de título dentro da página, senão não daria para puxar de volta.
export function clampPosition({ left, top }, width, page) {
  return {
    left: Math.min(Math.max(left, VISIBLE_EDGE - width), page.width - VISIBLE_EDGE),
    top: Math.min(Math.max(top, 0), page.height - VISIBLE_EDGE),
  };
}

// Janela flutuante com a tela de outra pessoa. Arrasta pelo título e
// redimensiona pelo canto (resize, do próprio CSS).
export class ScreenWindow {
  constructor(name) {
    const template = document.querySelector('#screen-window');
    this.element = template.content.firstElementChild.cloneNode(true);
    const find = (selector) => this.element.querySelector(selector);
    this.video = find('video');
    this.header = find('.screen-header');
    this.minimizeButton = find('.screen-minimize');
    this.speakerId = '';

    find('.screen-title').textContent = `Tela de ${name}`;
    this.element.setAttribute('aria-label', `Tela de ${name}`);
    this.minimizeButton.addEventListener('click', () => this.toggleMinimized());
    find('.screen-fullscreen').addEventListener('click', () => this.toggleFullscreen());
    this.video.addEventListener('dblclick', () => this.toggleFullscreen());
    // Sem isto, a barra de espaço (aperte para falar) clicaria no botão de novo.
    this.element.addEventListener('click', () => document.activeElement?.blur());

    this.onPageResize = () => this.moveTo(this.element.offsetLeft, this.element.offsetTop);
    window.addEventListener('resize', this.onPageResize);
    this.bindDrag();

    const container = document.querySelector('#screens');
    const offset = container.children.length * CASCADE_STEP;
    container.append(this.element);
    this.moveTo(24 + offset, 96 + offset);
  }

  play(stream) {
    this.video.srcObject = stream;
    this.video.play().catch((error) => console.warn('Vídeo bloqueado pelo navegador:', error));
  }

  setSound(volume, speakerId) {
    this.video.volume = volume;
    if (speakerId === this.speakerId || !this.video.setSinkId) return;
    this.speakerId = speakerId;
    this.video.setSinkId(speakerId).catch((error) => console.warn('Saída de áudio da tela:', error));
  }

  bindDrag() {
    let grip = null; // onde, dentro da janela, o ponteiro pegou
    this.header.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button') || event.button !== 0) return;
      grip = { x: event.clientX - this.element.offsetLeft, y: event.clientY - this.element.offsetTop };
      // O arrasto continua mesmo se o ponteiro sair da barra.
      this.header.setPointerCapture(event.pointerId);
    });
    this.header.addEventListener('pointermove', (event) => {
      if (grip) this.moveTo(event.clientX - grip.x, event.clientY - grip.y);
    });
    this.header.addEventListener('lostpointercapture', () => {
      grip = null;
    });
  }

  moveTo(left, top) {
    if (document.fullscreenElement === this.element) return;
    const page = { width: window.innerWidth, height: window.innerHeight };
    const position = clampPosition({ left, top }, this.element.offsetWidth, page);
    this.element.style.left = `${position.left}px`;
    this.element.style.top = `${position.top}px`;
  }

  toggleMinimized() {
    const isMinimized = this.element.classList.toggle('is-minimized');
    this.minimizeButton.textContent = isMinimized ? 'Abrir' : 'Minimizar';
  }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        if (this.element.classList.contains('is-minimized')) this.toggleMinimized();
        await this.element.requestFullscreen();
      }
    } catch (error) {
      console.warn('Tela cheia:', error);
    }
  }

  remove() {
    window.removeEventListener('resize', this.onPageResize);
    if (document.fullscreenElement === this.element) document.exitFullscreen().catch(() => {});
    this.video.srcObject = null;
    this.element.remove();
  }
}
