const MARGIN = 12;
const HUD_HEIGHT = 80; // não cobre os botões do topo
const SIDE_GAP = 90; // espaço para ver o gnomo e quem está com ele

// Onde a janela cabe sem tapar o gnomo: acima, abaixo ou do lado com mais espaço.
// O YouTube exige o vídeo visível, então fora da vista ela encosta na borda.
export function choosePlace({ head, feet }, size, page) {
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const maxLeft = page.width - size.width - MARGIN;
  const maxTop = page.height - size.height - MARGIN;
  let left = head.x - size.width / 2;
  let top = head.y - size.height;
  if (top < HUD_HEIGHT) {
    if (feet.y <= maxTop) top = feet.y;
    else {
      const isLeftWider = head.x > page.width / 2;
      left = isLeftWider ? head.x - SIDE_GAP - size.width : head.x + SIDE_GAP;
      top = feet.y - size.height;
    }
  }
  return { left: clamp(left, MARGIN, maxLeft), top: clamp(top, HUD_HEIGHT, maxTop) };
}

// Janela do vídeo, presa em cima do gnomo. Os botões ficam ao lado do vídeo,
// nunca na frente dele.
export class GnomeScreen {
  // handlers: onToggleSize(), onTurnOff()
  constructor({ onToggleSize, onTurnOff }) {
    const template = document.querySelector('#gnome-screen');
    this.element = template.content.firstElementChild.cloneNode(true);
    const find = (selector) => this.element.querySelector(selector);
    this.videoBox = find('.gnome-video');
    this.title = find('.gnome-title');
    this.hint = find('.gnome-hint');
    this.sizeButton = find('.gnome-size');
    this.sizeButton.addEventListener('click', onToggleSize);
    find('.gnome-off').addEventListener('click', onTurnOff);
    const fullscreenButton = find('.gnome-fullscreen');
    fullscreenButton.addEventListener('click', () => this.toggleFullscreen());
    this.element.addEventListener('fullscreenchange', () => {
      fullscreenButton.textContent = this.isFullscreen ? 'Sair da tela cheia' : 'Tela cheia';
    });
    // Sem isto, a barra de espaço (aperte para falar) clicaria no botão de novo.
    this.element.addEventListener('click', () => document.activeElement?.blur());
    // Clicar no vídeo leva o teclado para dentro dele, e o jogador não andaria.
    this.onWindowBlur = () => setTimeout(() => {
      const isVideoFocused = this.element.contains(document.activeElement);
      if (isVideoFocused && !this.isFullscreen) {
        document.activeElement.blur();
        window.focus();
      }
    });
    window.addEventListener('blur', this.onWindowBlur);
    document.querySelector('#screens').append(this.element);
  }

  get isFullscreen() {
    return document.fullscreenElement === this.element;
  }

  setTitle({ title, byName }) {
    const text = `${title} (${byName})`;
    if (this.title.textContent !== text) this.title.textContent = text;
  }

  setHint(text) {
    this.hint.textContent = text;
  }

  setLarge(isLarge) {
    this.element.classList.toggle('is-large', isLarge);
    this.sizeButton.textContent = isLarge ? 'Diminuir' : 'Aumentar';
  }

  place(anchor) {
    if (this.isFullscreen) return;
    const size = { width: this.element.offsetWidth, height: this.element.offsetHeight };
    const page = { width: window.innerWidth, height: window.innerHeight };
    const { left, top } = choosePlace(anchor, size, page);
    this.element.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await this.element.requestFullscreen();
    } catch (error) {
      console.warn('Tela cheia:', error);
    }
  }

  remove() {
    window.removeEventListener('blur', this.onWindowBlur);
    if (this.isFullscreen) document.exitFullscreen().catch(() => {});
    this.element.remove();
  }
}
