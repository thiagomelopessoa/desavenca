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
  constructor({ onOpenEditor, onToggleScreen }) {
    document.querySelector('#hud-editor').addEventListener('click', onOpenEditor);
    this.screenButton = document.querySelector('#hud-screen');
    this.screenButton.addEventListener('click', () => {
      this.screenButton.blur(); // senão a barra de espaço clicaria nele de novo
      onToggleScreen();
    });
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

  showSharing(isSharing) {
    this.screenButton.textContent = isSharing ? 'Parar de mostrar' : 'Mostrar tela';
    this.screenButton.classList.toggle('is-live', isSharing);
  }

  announceMap(mapName) {
    this.banner.textContent = mapName;
    // Tirar a classe e ler o layout reinicia a animação do CSS.
    this.banner.classList.remove('is-visible');
    void this.banner.offsetWidth;
    this.banner.classList.add('is-visible');
  }
}
