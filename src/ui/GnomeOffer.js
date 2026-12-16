import { choosePlace } from './GnomeScreen.js';

// Balão "Próxima música?" em cima do gnomo. Todos veem, mas só quem ele segue
// ganha os botões.
export class GnomeOffer {
  // handlers: onAnswer(true ou false)
  constructor({ onAnswer }) {
    this.element = document.querySelector('#gnome-offer');
    const find = (selector) => this.element.querySelector(selector);
    this.title = find('.gnome-offer-title');
    this.buttons = find('.gnome-offer-buttons');
    this.status = find('.gnome-offer-status');
    find('.gnome-yes').addEventListener('click', () => onAnswer(true));
    find('.gnome-no').addEventListener('click', () => onAnswer(false));
    this.element.addEventListener('click', () => document.activeElement?.blur());
  }

  // offer é { title, byName, seconds, canAnswer }, ou null para esconder
  show(offer) {
    this.element.hidden = offer === null;
    if (!offer) return;
    this.title.textContent = offer.title; // nunca interpreta HTML
    this.buttons.hidden = !offer.canAnswer;
    this.status.textContent = offer.canAnswer
      ? `${offer.seconds} s para responder`
      : `${offer.byName} decide em ${offer.seconds} s`;
  }

  place(anchor) {
    if (this.element.hidden) return;
    const size = { width: this.element.offsetWidth, height: this.element.offsetHeight };
    const page = { width: window.innerWidth, height: window.innerHeight };
    const { left, top } = choosePlace(anchor, size, page);
    this.element.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }
}
