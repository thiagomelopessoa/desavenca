import { MESSAGES } from './messages.js';

// Painel do gnomo: pedir música, ver a fila e ajustar o seu volume.
// Também cuida do botão do HUD, que chama o gnomo na primeira vez.
export class GnomePanel {
  constructor({ gnome, onOpen, onClose }) {
    this.gnome = gnome;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.dialog = document.querySelector('#gnome-panel');
    this.hudButton = document.querySelector('#hud-gnome');

    const find = (selector) => this.dialog.querySelector(selector);
    this.form = find('#gnome-form');
    this.link = find('#gnome-link');
    this.addButton = find('#gnome-add');
    this.problem = find('#gnome-problem');
    this.results = find('#gnome-results');
    this.resultList = find('.gnome-results');
    this.now = find('#gnome-now');
    this.pause = find('#gnome-pause');
    this.skip = find('#gnome-skip');
    this.screenButton = find('#gnome-screen-toggle');
    this.volume = find('#gnome-volume');
    this.volumeText = find('#gnome-volume-text');
    this.mute = find('#gnome-mute');
    this.suggesting = find('#gnome-suggesting');
    this.queue = find('#gnome-queue');
    this.dismiss = find('#gnome-dismiss');
    this.bindControls();
  }

  bindControls() {
    const { gnome } = this;
    this.hudButton.addEventListener('click', () => {
      this.hudButton.blur(); // senão a barra de espaço clicaria nele de novo
      if (gnome.state) this.open();
      else gnome.summon();
    });
    this.dialog.querySelector('#gnome-close').addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('close', () => {
      this.showResults(null);
      this.onClose();
    });
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.submit();
    });
    this.pause.addEventListener('click', () => gnome.setPaused(gnome.state.current.pausedAt === null));
    this.skip.addEventListener('click', () => gnome.skip());
    this.screenButton.addEventListener('click', () => gnome.setScreenOn(!gnome.isScreenOn));
    this.volume.addEventListener('input', () =>
      gnome.changeSettings({ volume: Number(this.volume.value) / 100, isMuted: false }));
    this.mute.addEventListener('input', () => gnome.changeSettings({ isMuted: this.mute.checked }));
    this.suggesting.addEventListener('input', () =>
      gnome.changeSettings({ isSuggesting: this.suggesting.checked }));
    this.dismiss.addEventListener('click', () => gnome.dismiss());
  }

  open() {
    if (this.dialog.open) return;
    this.onOpen();
    this.showProblem('');
    this.refresh();
    this.dialog.showModal();
  }

  showProblem(text) {
    this.problem.textContent = text;
  }

  async submit() {
    if (this.addButton.disabled) return;
    this.showProblem('');
    this.addButton.disabled = true;
    this.addButton.textContent = 'Buscando';
    const { problem, results } = await this.gnome.request(this.link.value);
    this.addButton.disabled = false;
    this.addButton.textContent = 'Pedir';
    if (!this.dialog.open) return; // fechou enquanto esperava
    this.showResults(results);
    if (problem) this.showProblem(MESSAGES[problem]);
    else if (!results) this.link.value = '';
  }

  async choose(video) {
    this.showProblem('');
    this.setResultsDisabled(true); // um clique duplo não pede duas vezes
    const problem = await this.gnome.addVideo(video);
    this.setResultsDisabled(false);
    if (problem) {
      this.showProblem(MESSAGES[problem]);
      return;
    }
    this.showResults(null);
    this.link.value = '';
    this.link.focus();
  }

  setResultsDisabled(isDisabled) {
    for (const button of this.resultList.querySelectorAll('button')) button.disabled = isDisabled;
  }

  showResults(results) {
    this.results.hidden = !results?.length;
    this.resultList.replaceChildren(...(results ?? []).map((video) => this.createResult(video)));
  }

  createResult(video) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button-secondary gnome-result';
    const cover = document.createElement('img');
    cover.src = `https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg`;
    cover.alt = '';
    const title = document.createElement('span');
    title.textContent = video.title; // nunca interpreta HTML
    const channel = document.createElement('small');
    channel.textContent = video.channel;
    button.append(cover, title, channel);
    button.addEventListener('click', () => this.choose(video));
    const row = document.createElement('li');
    row.append(button);
    return row;
  }

  refresh() {
    const { gnome } = this;
    const { state, settings } = gnome;
    this.hudButton.textContent = state ? 'Gnomo' : 'Chamar gnomo';
    this.hudButton.disabled = !gnome.isAvailable;
    if (!state) {
      if (this.dialog.open) this.dialog.close();
      return;
    }

    const { current, queue } = state;
    // O painel cobriria a pergunta em cima do gnomo. Se está escrevendo, não interrompe.
    if (gnome.offer?.canAnswer && this.dialog.open && !this.link.value && this.offeredKey !== state.offer.key) {
      this.offeredKey = state.offer.key;
      this.dialog.close();
    }
    this.now.textContent = current
      ? `${current.title} (pedido de ${current.byName})`
      : 'Silêncio. O gnomo espera um pedido.';
    this.pause.textContent = current && current.pausedAt !== null ? 'Continuar' : 'Pausar';
    const reason = current && !gnome.canControl ? `Só ${current.byName} pode pausar ou pular` : '';
    for (const button of [this.pause, this.skip]) {
      button.disabled = !gnome.canControl;
      button.title = reason;
    }
    this.screenButton.textContent = gnome.isScreenOn ? 'Desligar tela' : 'Ligar tela';
    this.volume.value = Math.round(settings.volume * 100);
    this.volumeText.textContent = settings.isMuted ? 'mudo' : `${this.volume.value}%`;
    this.mute.checked = settings.isMuted;
    this.suggesting.checked = settings.isSuggesting;
    this.dismiss.disabled = !gnome.canDismiss;
    this.queue.replaceChildren(...this.createRows(queue));
  }

  createRows(queue) {
    if (queue.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'Nada na fila.';
      return [empty];
    }
    return queue.map((item) => {
      const row = document.createElement('li');
      const text = document.createElement('span');
      text.textContent = `${item.title} (${item.byName})`; // nunca interpreta HTML
      row.append(text);
      if (item.byId === this.gnome.selfId) row.append(this.createRemoveButton(item));
      return row;
    });
  }

  createRemoveButton(item) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button-secondary';
    button.textContent = 'Tirar';
    button.setAttribute('aria-label', `Tirar ${item.title} da fila`);
    button.addEventListener('click', () => this.gnome.removeFromQueue(item.key));
    return button;
  }
}
