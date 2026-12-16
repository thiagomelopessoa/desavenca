// Informações e botões por cima do jogo.
export class Hud {
  constructor({ onOpenEditor }) {
    document.querySelector('#hud-editor').addEventListener('click', onOpenEditor);
    this.root = document.querySelector('#hud');
    this.banner = document.querySelector('#map-banner');
  }

  show() {
    this.root.hidden = false;
  }

  announceMap(mapName) {
    this.banner.textContent = mapName;
    // Tirar a classe e ler o layout reinicia a animação do CSS.
    this.banner.classList.remove('is-visible');
    void this.banner.offsetWidth;
    this.banner.classList.add('is-visible');
  }
}
