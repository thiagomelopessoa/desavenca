const isTyping = (event) => event.target instanceof Element && event.target.matches('input, select');

// Teclas de voz: segurar para falar, e M para ligar ou desligar o microfone.
export class VoiceKeys {
  constructor({ voice, onToggleMute }) {
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey && !event.code.startsWith('Control')) return;
      if (isTyping(event)) return;

      if (event.code === voice.settings.pushKey && voice.settings.mode === 'push' && !voice.isMuted) {
        event.preventDefault(); // espaço não pode clicar no botão em foco
        voice.setPushKeyDown(true);
      }
      // Com uma janela aberta, um M distraído não deve ligar o microfone.
      const hasDialog = document.querySelector('dialog[open]') !== null;
      if (event.code === 'KeyM' && !event.repeat && !hasDialog) onToggleMute();
    });
    window.addEventListener('keyup', (event) => {
      if (event.code === voice.settings.pushKey) voice.setPushKeyDown(false);
    });
    // Sem foco o keyup não chega, e o microfone ficaria aberto.
    window.addEventListener('blur', () => voice.setPushKeyDown(false));
  }
}
