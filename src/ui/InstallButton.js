// Botão "Instalar no computador" da tela inicial.
//
// Chrome e Edge avisam, com este evento, que o jogo pode virar aplicativo. O
// botão só aparece nessa hora: fica escondido em navegadores que não instalam
// e para quem já instalou.
export class InstallButton {
  constructor() {
    this.button = document.querySelector('#install-button');
    this.promptEvent = null;

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault(); // o convite aparece pelo nosso botão
      this.promptEvent = event;
      this.button.hidden = false;
    });
    window.addEventListener('appinstalled', () => this.hide());
    this.button.addEventListener('click', () => {
      this.promptEvent?.prompt();
      this.hide(); // o navegador só deixa usar cada convite uma vez
    });
  }

  hide() {
    this.promptEvent = null;
    this.button.hidden = true;
  }
}
