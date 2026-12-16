const STATUS_TEXTS = {
  solo: 'Modo solitário',
  connecting: 'Abrindo o véu...',
  lost: 'O véu se fechou. Tentando reabrir...',
  failed: 'Sem conexão',
};

function describeCompany(otherCount) {
  if (otherCount === 0) return 'Só você está aqui';
  return `${otherCount + 1} almas aqui`;
}

// Informações e botões por cima do jogo.
export class Hud {
  constructor({ onOpenEditor }) {
    document.querySelector('#hud-editor').addEventListener('click', onOpenEditor);
    this.root = document.querySelector('#hud');
    this.banner = document.querySelector('#map-banner');
    this.status = document.querySelector('#hud-status');
  }

  show() {
    this.root.hidden = false;
  }

  showStatus(status, otherCount) {
    this.status.dataset.status = status;
    this.status.textContent = STATUS_TEXTS[status] ?? describeCompany(otherCount);
  }

  announceMap(mapName) {
    this.banner.textContent = mapName;
    // Tirar a classe e ler o layout reinicia a animação do CSS.
    this.banner.classList.remove('is-visible');
    void this.banner.offsetWidth;
    this.banner.classList.add('is-visible');
  }
}
