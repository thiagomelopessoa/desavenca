import { GNOME } from '../config/constants.js';
import { isVideoId } from './youtubeLink.js';

// As regras do gnomo: quem ele segue, o que toca e o que vem depois.
// São funções puras: recebem um estado e devolvem outro, sem alterar o primeiro.
// Assim a mesma regra roda na transação do banco, no modo solitário e nos testes.
//
// Estado (null = não há gnomo neste mapa):
//   followId   id de quem ele segue
//   x, y       último lugar em que descansou
//   current    música tocando, ou null:
//              { key, videoId, title, byId, byName, startedAt, pausedAt, duration }
//   queue      lista do que vem depois: { key, videoId, title, byId, byName }
//   offer      sugestão esperando sim ou não, ou null: um item mais askedAt
//
// startedAt é o instante em que o segundo 0 tocou. Com isso qualquer um calcula
// em que ponto o vídeo está, inclusive quem acabou de chegar.

// Uma folga para o vídeo carregar sem ninguém perder o começo.
const LEAD_MS = 1500;

export function getPosition(current, now) {
  if (current.pausedAt !== null) return current.pausedAt;
  return Math.max(0, (now - current.startedAt) / 1000);
}

// Passou do fim? A folga cobre quem ficou para trás por causa de um anúncio.
export const isOver = (current, now) =>
  current.duration !== null && getPosition(current, now) > current.duration + 3;

// Motivo para recusar uma música nova, ou null.
export function getAddProblem(state, playerId) {
  if (!state) return 'missing';
  if (state.queue.length >= GNOME.maxQueue) return 'full';
  const own = state.queue.filter((item) => item.byId === playerId).length;
  return own >= GNOME.maxPerPlayer ? 'tooMany' : null;
}

// Pausa e pula quem escolheu a música. Se essa pessoa foi embora, qualquer um.
export function canControl(state, playerId, isHere) {
  if (!state?.current) return false;
  return state.current.byId === playerId || !isHere(state.current.byId);
}

// Parado e sem nada na fila, quem ele segue (ou qualquer um, se ela saiu) dispensa.
export function canDismiss(state, playerId, isHere) {
  if (!state || state.current || state.queue.length > 0) return false;
  return state.followId === playerId || !isHere(state.followId);
}

const play = (state, item, now) => ({
  ...state,
  followId: item.byId, // o gnomo passa a seguir quem escolheu
  offer: null,
  current: { ...item, startedAt: now + LEAD_MS, pausedAt: null, duration: null },
});

export const summon = (state, { playerId, x, y }) =>
  state ?? { followId: playerId, x: Math.round(x), y: Math.round(y), current: null, queue: [], offer: null };

export function add(state, { item, now }) {
  if (getAddProblem(state, item.byId)) return state;
  if (!state.current) return play(state, item, now);
  return { ...state, queue: [...state.queue, item] };
}

// Só avança se a música ainda for aquela. Quando ela acaba, todos avisam quase
// juntos: o primeiro aviso vale, e os outros não pulam a seguinte.
export function advance(state, { key, now }) {
  if (state?.current?.key !== key) return state;
  const [next, ...queue] = state.queue;
  if (!next) return { ...state, current: null };
  return { ...play(state, next, now), queue };
}

// --- Sugestão ---
// Só para o silêncio: se alguém pediu algo enquanto isso, o pedido vale mais.
export function makeOffer(state, { item, now }) {
  const isQuiet = state && !state.current && state.queue.length === 0 && !state.offer;
  if (!isQuiet || state.followId !== item.byId) return state;
  return { ...state, offer: { ...item, askedAt: now } };
}

export function answerOffer(state, { key, playerId, isAccepted, now }) {
  if (state?.offer?.key !== key || state.offer.byId !== playerId) return state;
  if (!isAccepted) return { ...state, offer: null };
  const { askedAt, ...item } = state.offer;
  return play(state, item, now);
}

export const getOfferSeconds = (offer, now) =>
  Math.max(0, Math.ceil((offer.askedAt + GNOME.offerMs - now) / 1000));

// Qualquer um limpa uma sugestão vencida, caso a pessoa tenha ido embora.
export function expireOffer(state, { key, now }) {
  if (state?.offer?.key !== key || getOfferSeconds(state.offer, now) > 0) return state;
  return { ...state, offer: null };
}

export function setPaused(state, { key, isPaused, now }) {
  const current = state?.current;
  if (current?.key !== key || (current.pausedAt !== null) === isPaused) return state;
  const position = getPosition(current, now);
  const changes = isPaused
    ? { pausedAt: position }
    : { pausedAt: null, startedAt: Math.round(now - position * 1000) };
  return { ...state, current: { ...current, ...changes } };
}

export function setDuration(state, { key, duration }) {
  if (state?.current?.key !== key || state.current.duration !== null) return state;
  return { ...state, current: { ...state.current, duration } };
}

export function removeFromQueue(state, { key, playerId }) {
  if (!state) return state;
  const queue = state.queue.filter((item) => item.key !== key || item.byId !== playerId);
  return queue.length === state.queue.length ? state : { ...state, queue };
}

export const rest = (state, { x, y }) =>
  state && { ...state, x: Math.round(x), y: Math.round(y) };

// --- Banco ---
// O que chega foi escrito pelo computador de outra pessoa: nada passa sem conferir.
const isText = (value, maxLength) =>
  typeof value === 'string' && value.length > 0 && value.length <= maxLength;

function readItem(raw, key) {
  if (!isText(key, 40) || !isVideoId(raw?.videoId) || !isText(raw.byId, 80)) return null;
  return {
    key,
    videoId: raw.videoId,
    title: isText(raw.title, GNOME.maxTitleLength) ? raw.title : 'Sem título',
    byId: raw.byId,
    byName: isText(raw.byName, 32) ? raw.byName : 'Alguém',
  };
}

function readCurrent(raw) {
  const item = readItem(raw, raw?.key);
  if (!item || !Number.isFinite(raw.startedAt)) return null;
  return {
    ...item,
    startedAt: raw.startedAt,
    pausedAt: Number.isFinite(raw.pausedAt) ? raw.pausedAt : null,
    duration: Number.isFinite(raw.duration) ? raw.duration : null,
  };
}

function readOffer(raw) {
  const item = readItem(raw, raw?.key);
  return item && Number.isFinite(raw.askedAt) ? { ...item, askedAt: raw.askedAt } : null;
}

export function fromDatabase(raw) {
  if (!isText(raw?.followId, 80) || !Number.isFinite(raw.x) || !Number.isFinite(raw.y)) return null;
  const queue = Object.entries(raw.queue ?? {})
    .map(([key, item]) => readItem(item, key))
    .filter(Boolean)
    .sort((a, b) => (a.key < b.key ? -1 : 1)) // a chave começa pelo horário
    .slice(0, GNOME.maxQueue);
  return {
    followId: raw.followId,
    x: raw.x,
    y: raw.y,
    current: readCurrent(raw.current),
    queue,
    offer: readOffer(raw.offer),
  };
}

// O Realtime Database não tem listas: a fila vira um objeto de chave → item.
export function toDatabase(state) {
  if (!state) return null;
  const queue = Object.fromEntries(state.queue.map(({ key, ...item }) => [key, item]));
  return { ...state, queue };
}

// Chaves em ordem alfabética ficam em ordem de chegada.
export function createKey(now) {
  const time = Math.max(0, Math.round(now)).toString(36).padStart(9, '0');
  return `${time}${Math.random().toString(36).slice(2, 8)}`;
}
