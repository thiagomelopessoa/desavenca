import { DEFAULT_COLOR, EDITOR_COLORS } from './editorColors.js';

// Paleta pronta mais o seletor de cor do navegador.
export class ColorPicker {
  constructor(root, { onPick }) {
    this.onPick = onPick;
    this.customInput = root.querySelector('#custom-color');
    this.swatches = EDITOR_COLORS.map(([name, color]) => this.createSwatch(name, color));
    root.querySelector('#color-swatches').append(...this.swatches);

    this.customInput.addEventListener('input', () => this.pick(this.customInput.value));
    this.setColor(DEFAULT_COLOR);
  }

  createSwatch(name, color) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.style.setProperty('--swatch', color);
    button.dataset.color = color;
    button.title = name;
    button.setAttribute('aria-label', name);
    button.addEventListener('click', () => this.pick(color));
    return button;
  }

  pick(color) {
    this.setColor(color);
    this.onPick(color);
  }

  setColor(color) {
    this.color = color;
    this.customInput.value = color;
    for (const swatch of this.swatches) {
      swatch.setAttribute('aria-pressed', String(swatch.dataset.color === color));
    }
  }
}
