// Avisos e erros no tema, reunidos aqui para manter o mesmo tom.
export const MESSAGES = {
  worldFailed: 'A vila não respondeu ao chamado. Recarregue a página para tentar de novo.',
  travelFailed: 'O portal se fechou antes da travessia. Afaste-se dele e pise outra vez.',
  avatarNotStored: 'Este navegador não guarda memórias. Seu rosto vale só até você fechar a página.',
  multiplayerFailed: 'O véu entre os mundos não se abriu. Você pode explorar, mas não verá outras almas.',
  artFailed: 'Parte da arte se perdeu na névoa. Usando os desenhos provisórios.',
};

const VISIBLE_MS = 7000;

export function showMessage(text, { isPermanent = false } = {}) {
  const element = document.createElement('p');
  element.className = 'message';
  element.textContent = text; // textContent nunca interpreta HTML
  document.querySelector('#messages').append(element);
  if (!isPermanent) setTimeout(() => element.remove(), VISIBLE_MS);
}
