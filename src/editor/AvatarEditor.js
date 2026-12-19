import { canvasToPixels, pixelsToCanvas } from './avatarImage.js';
import { AvatarPreview, PREVIEW_SIZE } from './AvatarPreview.js';
import { AvatarSlots } from './AvatarSlots.js';
import { ColorPicker } from './ColorPicker.js';
import { EditorCanvas } from './EditorCanvas.js';
import { History } from './History.js';
import { importImage, ImportError } from './importImage.js';
import {
  areEqual, createPixels, floodFill, getLineCells, getPixel, isEmpty, setPixel,
} from './pixels.js';

const TOOL_KEYS = { KeyB: 'pencil', KeyE: 'eraser', KeyG: 'bucket', KeyI: 'eyedropper' };

// Controla a tela do editor: guarda o desenho atual e liga botões, grade,
// cores, histórico e prévia.
export class AvatarEditor {
  // onSave(canvas) e onClose()
  constructor({ onSave, onClose }) {
    this.onSave = onSave;
    this.onClose = onClose;
    this.dialog = document.querySelector('#avatar-editor');
    this.status = this.find('#editor-status');
    this.history = new History();
    this.pixels = createPixels();
    this.original = this.pixels; // como estava ao abrir
    this.template = null; // desenho do botão "Modelo"
    this.tool = 'pencil';
    this.previousTool = 'pencil';
    this.strokeStart = null; // desenho antes do traço atual
    this.lastCell = null;
    this.isDiscardArmed = false;
    this.armedSlot = null; // espaço ocupado à espera do segundo clique

    this.grid = new EditorCanvas(this.find('#editor-grid'), {
      onStart: (x, y) => this.startStroke(x, y),
      onDrag: (x, y) => this.continueStroke(x, y),
      onEnd: () => this.endStroke(),
    });
    this.colors = new ColorPicker(this.dialog, {
      // Escolher cor com a borracha na mão significa que a pessoa quer pintar.
      onPick: () => {
        if (this.tool === 'eraser' || this.tool === 'eyedropper') this.setTool('pencil');
      },
    });
    const previews = [...this.dialog.querySelectorAll('.preview-canvas')];
    for (const canvas of previews) canvas.width = canvas.height = PREVIEW_SIZE;
    this.preview = new AvatarPreview(previews);
    this.slots = new AvatarSlots(this.find('#avatar-slots'), {
      onOpen: (index) => this.openSlot(index),
      onStore: (index) => this.storeInSlot(index),
    });

    this.bindControls();
  }

  find(selector) {
    return this.dialog.querySelector(selector);
  }

  bindControls() {
    const onClick = (selector, action) => this.find(selector).addEventListener('click', action);
    onClick('#editor-undo', () => this.undo());
    onClick('#editor-redo', () => this.redo());
    onClick('#editor-clear', () => this.replaceDrawing(createPixels()));
    onClick('#editor-template', () => this.replaceDrawing([...this.template]));
    onClick('#editor-save', () => this.save());
    onClick('#editor-back', () => this.requestClose());
    onClick('#editor-import', () => this.find('#editor-file').click());
    this.find('#editor-file').addEventListener('change', (event) => this.importFile(event.target));

    this.toolButtons = [...this.dialog.querySelectorAll('[data-tool]')];
    for (const button of this.toolButtons) {
      button.addEventListener('click', () => this.setTool(button.dataset.tool));
    }

    this.dialog.addEventListener('keydown', (event) => this.handleShortcut(event));
    // Esc dispara "cancel". Passa pela mesma confirmação do botão Voltar.
    this.dialog.addEventListener('cancel', (event) => {
      if (event.target !== this.dialog) return; // o seletor de arquivo também emite "cancel"
      event.preventDefault();
      this.requestClose();
    });
    this.dialog.addEventListener('close', () => {
      this.preview.stop();
      this.onClose();
    });
  }

  // --- Abrir e fechar ---
  open({ current, template }) {
    this.template = canvasToPixels(template);
    this.pixels = current ? canvasToPixels(current) : [...this.template];
    this.original = [...this.pixels];
    this.history.clear();
    this.setTool('pencil');
    this.setStatus('');
    this.dialog.showModal();
    this.grid.resize();
    this.refresh();
    this.preview.start();
    this.slots.load();
  }

  requestClose() {
    // Guardado em um espaço também não se perde.
    const hasChanges = !areEqual(this.pixels, this.original) && !this.slots.has(this.pixels);
    if (hasChanges && !this.isDiscardArmed) {
      this.setStatus('Este rosto ainda não foi gravado. Volte de novo para abandoná-lo.');
      this.isDiscardArmed = true;
      return;
    }
    this.dialog.close();
  }

  save() {
    if (isEmpty(this.pixels)) {
      this.setStatus('Nem os fantasmas são tão invisíveis. Desenhe alguma coisa.', true);
      return;
    }
    this.onSave(pixelsToCanvas(this.pixels));
    this.original = this.pixels;
    this.dialog.close();
  }

  // --- Espaços ---
  openSlot(index) {
    if (this.grid.isDrawing) return;
    this.replaceDrawing([...this.slots.faces[index]]);
    this.setStatus(`Rosto do espaço ${index + 1} aberto. Aperte Salvar para usá-lo.`);
  }

  storeInSlot(index) {
    if (this.grid.isDrawing) return;
    if (isEmpty(this.pixels)) {
      this.setStatus('Não há rosto para guardar. Desenhe alguma coisa.', true);
      return;
    }
    const face = this.slots.faces[index];
    const isReplacing = face && !areEqual(face, this.pixels);
    if (isReplacing && this.armedSlot !== index) {
      this.setStatus(`O espaço ${index + 1} já tem um rosto. Aperte Trocar para substituí-lo.`);
      this.armedSlot = index;
      this.slots.setArmed(index);
      return;
    }
    if (this.slots.store(index, this.pixels)) {
      this.setStatus(`Rosto guardado no espaço ${index + 1}. Aperte Salvar para usá-lo.`);
    } else {
      this.setStatus('Este navegador não deixou guardar o rosto.', true);
    }
  }

  // --- Traços ---
  startStroke(x, y) {
    if (this.tool === 'eyedropper') {
      const color = getPixel(this.pixels, x, y);
      if (color) {
        this.colors.setColor(color);
        this.setTool(this.previousTool === 'eyedropper' ? 'pencil' : this.previousTool);
      }
      return;
    }

    this.strokeStart = [...this.pixels];
    this.lastCell = [x, y];
    if (this.tool === 'bucket') floodFill(this.pixels, x, y, this.colors.color);
    else this.paintLine(x, y);
    this.refreshDrawing();
  }

  continueStroke(x, y) {
    if (!this.strokeStart || this.tool === 'bucket') return;
    const [lastX, lastY] = this.lastCell;
    if (x === lastX && y === lastY) return;
    this.paintLine(x, y);
    this.refreshDrawing();
  }

  paintLine(x, y) {
    const color = this.tool === 'eraser' ? null : this.colors.color;
    for (const [cellX, cellY] of getLineCells(...this.lastCell, x, y)) {
      setPixel(this.pixels, cellX, cellY, color);
    }
    this.lastCell = [x, y];
  }

  // Um traço inteiro conta como um único passo no desfazer.
  endStroke() {
    if (!this.strokeStart) return;
    if (!areEqual(this.strokeStart, this.pixels)) this.history.record(this.strokeStart);
    this.strokeStart = null;
    this.refresh();
  }

  // --- Ações sobre o desenho inteiro ---
  replaceDrawing(pixels) {
    if (this.grid.isDrawing || areEqual(pixels, this.pixels)) return;
    this.history.record(this.pixels);
    this.pixels = pixels;
    this.setStatus('');
    this.refresh();
  }

  undo() {
    if (this.grid.isDrawing) return;
    this.pixels = this.history.undo(this.pixels);
    this.refresh();
  }

  redo() {
    if (this.grid.isDrawing) return;
    this.pixels = this.history.redo(this.pixels);
    this.refresh();
  }

  async importFile(fileInput) {
    const [file] = fileInput.files;
    fileInput.value = ''; // permite escolher o mesmo arquivo outra vez
    if (!file) return;
    try {
      const maxColors = Number(this.find('#editor-color-count').value);
      this.replaceDrawing(await importImage(file, maxColors));
      this.setStatus('Retrato invocado. Ajuste os pixels que precisar.');
    } catch (error) {
      if (!(error instanceof ImportError)) console.error('Falha ao importar:', error);
      const fallback = 'O ritual falhou e a imagem se desfez. Tente outra.';
      this.setStatus(error instanceof ImportError ? error.message : fallback, true);
    }
  }

  // --- Interface ---
  setTool(tool) {
    if (tool !== this.tool) this.previousTool = this.tool;
    this.tool = tool;
    for (const button of this.toolButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    }
  }

  handleShortcut(event) {
    if (event.ctrlKey || event.metaKey) {
      const isRedo = event.code === 'KeyY' || (event.code === 'KeyZ' && event.shiftKey);
      if (!isRedo && event.code !== 'KeyZ') return;
      event.preventDefault();
      if (isRedo) this.redo();
      else this.undo();
      return;
    }
    const tool = TOOL_KEYS[event.code];
    const isTyping = event.target.matches('select, input');
    if (tool && !event.altKey && !isTyping && !this.grid.isDrawing) this.setTool(tool);
  }

  setStatus(message, isError = false) {
    this.status.textContent = message;
    this.status.classList.toggle('is-error', isError);
    this.isDiscardArmed = false;
    this.armedSlot = null;
    this.slots.setArmed(null);
  }

  refreshDrawing() {
    if (this.isDiscardArmed || this.armedSlot !== null) this.setStatus('');
    this.grid.pixels = this.pixels;
    this.grid.draw();
    this.preview.setImage(pixelsToCanvas(this.pixels));
  }

  refresh() {
    this.refreshDrawing();
    this.find('#editor-undo').disabled = !this.history.canUndo;
    this.find('#editor-redo').disabled = !this.history.canRedo;
  }
}
