// Avisos e erros no tema, reunidos aqui para manter o mesmo tom.
export const MESSAGES = {
  worldFailed: 'A vila não respondeu ao chamado. Recarregue a página para tentar de novo.',
  travelFailed: 'O portal se fechou antes da travessia. Afaste-se dele e pise outra vez.',
  avatarNotStored: 'Este navegador não guarda memórias. Seu rosto vale só até você fechar a página.',
  multiplayerFailed: 'O véu entre os mundos não se abriu. Você pode explorar, mas não verá outras almas.',
  artFailed: 'Parte da arte se perdeu na névoa. Usando os desenhos provisórios.',
  gnomeForbidden: 'O gnomo não atravessou o véu. Publique as regras novas do banco no Firebase.',
  gnomeGone: 'O gnomo não está mais aqui. Chame-o de novo.',
  gnomeEmpty: 'Diga ao gnomo o que tocar: um nome ou um link do YouTube.',
  gnomeBadLink: 'O gnomo não reconhece esse link. Cole o endereço de um vídeo do YouTube.',
  gnomeUnavailable: 'Esse vídeo não existe ou não pode tocar fora do YouTube. Tente outro.',
  gnomeNoAnswer: 'O YouTube não respondeu. Confira sua internet e tente de novo.',
  gnomeSearchOff: 'O gnomo ainda não sabe pesquisar. Cole o link de um vídeo do YouTube.',
  gnomeSearchLimit: 'O gnomo cansou de procurar por hoje. Links do YouTube ainda funcionam.',
  gnomeSearchRefused: 'O YouTube recusou a chave de pesquisa. Links ainda funcionam.',
  gnomeNothingFound: 'O gnomo procurou e não achou nada. Tente outras palavras.',
  gnomeQueueFull: 'A fila do gnomo está cheia. Espere uma música terminar.',
  gnomeTooMany: 'Você já tem 3 músicas na fila. Espere uma delas tocar.',
};

const VISIBLE_MS = 7000;

export function showMessage(text, { isPermanent = false } = {}) {
  const element = document.createElement('p');
  element.className = 'message';
  element.textContent = text; // textContent nunca interpreta HTML
  document.querySelector('#messages').append(element);
  if (!isPermanent) setTimeout(() => element.remove(), VISIBLE_MS);
}
