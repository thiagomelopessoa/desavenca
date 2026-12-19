import { AVATAR_SIZE, AVATAR_SLOTS, STORAGE_KEYS } from '../config/constants.js';
import { readStorage, writeStorage } from '../core/storage.js';
import { parseSlots } from './avatarFormat.js';
import { canvasToPixels, canvasToUrl, decodeAvatar, pixelsToCanvas } from './avatarImage.js';
import { areEqual } from './pixels.js';

const readSlots = () => parseSlots(readStorage(STORAGE_KEYS.avatarSlots), AVATAR_SLOTS);

// Espaços para guardar rostos no navegador. Cuida das miniaturas e do que
// está gravado; quem decide o que fazer com cada clique é o editor.
export class AvatarSlots {
  // onOpen(index) e onStore(index)
  constructor(container, { onOpen, onStore }) {
    this.faces = Array(AVATAR_SLOTS).fill(null); // desenho de cada espaço
    this.items = this.faces.map((_, index) => {
      const item = document.createElement('div');
      item.className = 'avatar-slot';

      const face = document.createElement('button');
      face.type = 'button';
      face.className = 'slot-face';
      face.addEventListener('click', () => onOpen(index));
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = AVATAR_SIZE;
      face.append(canvas);

      const store = document.createElement('button');
      store.type = 'button';
      store.className = 'button-secondary';
      store.addEventListener('click', () => onStore(index));

      item.append(face, store);
      container.append(item);
      return { face, store, context: canvas.getContext('2d') };
    });
    this.setArmed(null);
  }

  // Relê tudo do navegador. Um espaço estragado aparece vazio.
  async load() {
    this.faces = await Promise.all(readSlots().map(async (url) => {
      if (!url) return null;
      try {
        return canvasToPixels(await decodeAvatar(url));
      } catch (error) {
        console.warn('Espaço de avatar ignorado:', error);
        return null;
      }
    }));
    this.draw();
  }

  // Devolve false se o navegador não deixou guardar.
  store(index, pixels) {
    // Lê de novo antes de gravar: outra aba pode ter mudado os outros espaços.
    const urls = readSlots();
    urls[index] = canvasToUrl(pixelsToCanvas(pixels));
    if (!writeStorage(STORAGE_KEYS.avatarSlots, JSON.stringify(urls))) return false;
    this.faces[index] = [...pixels];
    this.draw();
    return true;
  }

  has(pixels) {
    return this.faces.some((face) => face && areEqual(face, pixels));
  }

  // Espaço que espera o segundo clique para ser substituído, ou null.
  setArmed(armedIndex) {
    this.items.forEach(({ store }, index) => {
      const isArmed = index === armedIndex;
      store.textContent = isArmed ? 'Trocar?' : 'Guardar';
      store.setAttribute('aria-label', `${isArmed ? 'Confirmar a troca do' : 'Guardar no'} espaço ${index + 1}`);
    });
  }

  draw() {
    this.items.forEach(({ face, context }, index) => {
      const pixels = this.faces[index];
      context.clearRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
      if (pixels) context.drawImage(pixelsToCanvas(pixels), 0, 0);
      face.disabled = !pixels;
      face.setAttribute('aria-label', pixels ? `Abrir o espaço ${index + 1}` : `Espaço ${index + 1} vazio`);
    });
  }
}
