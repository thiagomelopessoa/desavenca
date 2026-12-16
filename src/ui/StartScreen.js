import { STORAGE_KEYS } from '../config/constants.js';
import { readStorage, writeStorage } from '../core/storage.js';
import { cleanPlayerName, getNameError } from './playerName.js';

export class StartScreen {
  constructor({ onEnter, onOpenEditor }) {
    this.onEnter = onEnter;
    this.editorButton = document.querySelector('#open-editor');
    this.editorButton.addEventListener('click', onOpenEditor);
    this.avatarContext = document.querySelector('#start-avatar-canvas').getContext('2d');
    this.root = document.querySelector('#start-screen');
    this.input = document.querySelector('#player-name');
    this.error = document.querySelector('#name-error');
    this.button = document.querySelector('#enter-button');

    this.input.value = readStorage(STORAGE_KEYS.playerName) ?? '';
    this.input.addEventListener('input', () => this.showError(null));
    document.querySelector('#start-form').addEventListener('submit', (event) => {
      event.preventDefault();
      this.submit();
    });
  }

  // Chamado quando o mundo terminou de carregar.
  setReady() {
    this.button.disabled = false;
    this.editorButton.disabled = false;
    this.button.textContent = 'Entrar';
    this.input.focus();
  }

  showAvatar(canvas) {
    this.avatarContext.clearRect(0, 0, canvas.width, canvas.height);
    this.avatarContext.drawImage(canvas, 0, 0);
  }

  setFailed() {
    this.button.textContent = 'Passagem fechada';
  }

  showError(message) {
    this.error.textContent = message ?? '';
    this.input.setAttribute('aria-invalid', String(Boolean(message)));
  }

  async submit() {
    if (this.button.disabled) return; // Enter no campo também envia o formulário

    const name = cleanPlayerName(this.input.value);
    const error = getNameError(name);
    this.showError(error);
    if (error) {
      this.input.focus();
      return;
    }

    this.button.disabled = true; // evita entrar duas vezes
    writeStorage(STORAGE_KEYS.playerName, name);
    await this.onEnter(name);
    this.close();
  }

  close() {
    this.input.blur(); // devolve o teclado para o jogo
    this.root.classList.add('is-leaving');
    setTimeout(() => {
      this.root.hidden = true;
    }, 600);
  }
}
