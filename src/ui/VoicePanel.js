import { toMeter } from '../voice/audioLevel.js';
import { getKeyName, isAllowedPushKey } from '../voice/voiceSettings.js';

// Painel de configurações de voz e o botão de microfone do HUD.
export class VoicePanel {
  constructor({ voice, onOpen, onClose }) {
    this.voice = voice;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.dialog = document.querySelector('#voice-panel');
    this.micButton = document.querySelector('#hud-mic');
    this.isCapturingKey = false;

    const find = (selector) => this.dialog.querySelector(selector);
    this.microphoneSelect = find('#voice-microphone');
    this.speakerSelect = find('#voice-speaker');
    this.volume = find('#voice-volume');
    this.volumeText = find('#voice-volume-text');
    this.mute = find('#voice-mute');
    this.test = find('#voice-test');
    this.meter = find('#voice-meter');
    this.keyButton = find('#voice-key');
    this.noise = find('#voice-noise');
    this.echo = find('#voice-echo');
    this.status = find('#voice-status');
    this.problem = find('#voice-problem');
    this.modes = [...this.dialog.querySelectorAll('[name="voice-mode"]')];

    this.bindControls();
  }

  bindControls() {
    const { voice } = this;
    document.querySelector('#hud-voice').addEventListener('click', () => this.open());
    this.micButton.addEventListener('click', () => {
      this.micButton.blur(); // senão a barra de espaço clicaria nele de novo
      voice.setMuted(!voice.isMuted);
    });
    this.dialog.querySelector('#voice-close').addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('close', () => {
      this.stopCapturingKey();
      voice.setTesting(false);
      this.onClose();
    });

    const onChange = (element, getChanges) =>
      element.addEventListener('input', () => voice.changeSettings(getChanges()));
    onChange(this.microphoneSelect, () => ({ microphoneId: this.microphoneSelect.value }));
    onChange(this.speakerSelect, () => ({ speakerId: this.speakerSelect.value }));
    onChange(this.volume, () => ({ volume: Number(this.volume.value) / 100 }));
    onChange(this.noise, () => ({ noiseSuppression: this.noise.checked }));
    onChange(this.echo, () => ({ echoCancellation: this.echo.checked }));
    for (const radio of this.modes) onChange(radio, () => ({ mode: radio.value }));

    this.mute.addEventListener('input', () => voice.setMuted(this.mute.checked));
    this.test.addEventListener('click', async () => {
      this.showProblem('');
      await voice.setTesting(!voice.isTesting);
      this.refreshDevices(); // os nomes só aparecem depois da permissão
    });
    this.keyButton.addEventListener('click', () => {
      this.isCapturingKey = true;
      this.refresh();
    });
    // Na fase de captura, para receber a tecla antes de qualquer atalho.
    window.addEventListener('keydown', (event) => this.captureKey(event), { capture: true });
    navigator.mediaDevices?.addEventListener('devicechange', () => {
      if (this.dialog.open) this.refreshDevices();
    });
  }

  open() {
    this.onOpen();
    this.showProblem('');
    this.refresh();
    this.refreshDevices();
    this.dialog.showModal();
    this.animateMeter();
  }

  captureKey(event) {
    if (!this.isCapturingKey) return;
    event.preventDefault(); // Esc cancela a captura sem fechar o painel
    event.stopImmediatePropagation();
    if (event.code === 'Escape') {
      this.stopCapturingKey();
    } else if (isAllowedPushKey(event.code)) {
      this.voice.changeSettings({ pushKey: event.code });
      this.stopCapturingKey();
      this.showProblem('');
    } else {
      this.showProblem('Essa tecla já serve a outro propósito. Escolha outra.');
    }
  }

  stopCapturingKey() {
    this.isCapturingKey = false;
    this.refresh();
  }

  animateMeter() {
    if (!this.dialog.open) return;
    this.meter.value = toMeter(this.voice.microphone?.getLevel() ?? 0);
    this.refreshStatus();
    requestAnimationFrame(() => this.animateMeter());
  }

  // --- Aparelhos ---
  async refreshDevices() {
    const devices = (await navigator.mediaDevices?.enumerateDevices()) ?? [];
    const { microphoneId, speakerId } = this.voice.settings;
    this.fillSelect(this.microphoneSelect, devices, 'audioinput', 'Microfone', microphoneId);
    this.fillSelect(this.speakerSelect, devices, 'audiooutput', 'Saída', speakerId);
    this.speakerSelect.disabled = !('setSinkId' in HTMLMediaElement.prototype);
  }

  fillSelect(select, devices, kind, fallbackName, selectedId) {
    // Sem permissão o navegador esconde ids e nomes. "default" repete o padrão.
    const found = devices.filter((device) =>
      device.kind === kind && device.deviceId && device.deviceId !== 'default');
    const options = found.map(({ deviceId, label }, index) =>
      new Option(label || `${fallbackName} ${index + 1}`, deviceId));
    select.replaceChildren(new Option('Padrão do sistema', ''), ...options);
    select.value = selectedId;
    if (select.selectedIndex < 0) select.value = ''; // aparelho desconectado
  }

  // --- Aparência ---
  showProblem(message) {
    this.problem.textContent = message;
  }

  getMicText() {
    const { isMuted, isTransmitting, settings } = this.voice;
    if (isMuted) return 'Ligar microfone';
    if (settings.mode === 'open') return 'Microfone ligado';
    return isTransmitting ? 'Falando' : `Segure ${getKeyName(settings.pushKey)} para falar`;
  }

  getStatusText() {
    const { multiplayer, isOnline, isTesting, isMuted } = this.voice;
    if (isTesting) return 'Fale: você deve se ouvir. Use fones para não dar eco.';
    if (!multiplayer.playerId) return 'A voz precisa do multiplayer conectado. O teste funciona mesmo assim.';
    if (!isOnline) return 'Procurando as vozes...';
    const { connected, silent, far, connecting, blocked } = this.voice.getLinks();
    const hasLink = connected.length + silent.length + far.length > 0;
    const lines = [
      hasLink && isMuted && 'Seu microfone está desligado: ninguém ouve você.',
      connected.length && `Recebendo som de: ${connected.join(', ')}.`,
      silent.length && `Ligado, mas sem receber som de: ${silent.join(', ')}. Peça para conferir o microfone.`,
      far.length && `Longe demais para ouvir: ${far.join(', ')}. Chegue mais perto.`,
      connecting.length && `Conectando com: ${connecting.join(', ')}...`,
      blocked.length && `A rede bloqueou a voz com: ${blocked.join(', ')}.`,
    ].filter(Boolean);
    return lines.join(' ') || 'Ninguém perto o bastante para conversar.';
  }

  refresh() {
    const { settings, isMuted, isTesting, isTransmitting } = this.voice;
    this.micButton.textContent = this.getMicText();
    this.micButton.setAttribute('aria-pressed', String(!isMuted));
    this.micButton.classList.toggle('is-live', isTransmitting);

    this.mute.checked = isMuted;
    this.volume.value = Math.round(settings.volume * 100);
    this.volumeText.textContent = `${this.volume.value}%`;
    this.noise.checked = settings.noiseSuppression;
    this.echo.checked = settings.echoCancellation;
    for (const radio of this.modes) radio.checked = radio.value === settings.mode;
    this.test.textContent = isTesting ? 'Parar teste' : 'Testar microfone';
    this.keyButton.textContent = this.isCapturingKey ? 'Aperte uma tecla...' : getKeyName(settings.pushKey);
    this.keyButton.disabled = settings.mode !== 'push';
    this.refreshStatus();
  }

  // Só escreve quando muda, para o leitor de tela não repetir a cada quadro.
  refreshStatus() {
    const text = this.getStatusText();
    if (this.status.textContent !== text) this.status.textContent = text;
  }
}
