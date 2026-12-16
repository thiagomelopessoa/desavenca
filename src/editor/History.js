const MAX_STEPS = 100;

// Desfazer e refazer com cópias inteiras do desenho. São só 1024 posições,
// então guardar tudo é mais simples e seguro do que guardar diferenças.
export class History {
  constructor() {
    this.clear();
  }

  clear() {
    this.past = [];
    this.future = [];
  }

  get canUndo() {
    return this.past.length > 0;
  }

  get canRedo() {
    return this.future.length > 0;
  }

  // Guarda como o desenho estava ANTES de uma mudança.
  record(before) {
    this.past.push([...before]);
    if (this.past.length > MAX_STEPS) this.past.shift();
    this.future = []; // uma mudança nova apaga o caminho de "refazer"
  }

  // Recebe o desenho atual e devolve o anterior, ou o mesmo se não houver.
  undo(current) {
    if (!this.canUndo) return current;
    this.future.push([...current]);
    return this.past.pop();
  }

  redo(current) {
    if (!this.canRedo) return current;
    this.past.push([...current]);
    return this.future.pop();
  }
}
