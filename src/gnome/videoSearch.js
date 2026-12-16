import { GNOME, STORAGE_KEYS } from '../config/constants.js';
import { readStorage, writeStorage } from '../core/storage.js';
import { isVideoId } from './youtubeLink.js';

// O erro leva o nome da mensagem que a pessoa vai ver.
export class SearchError extends Error {
  constructor(problem, detail) {
    super(detail ?? problem);
    this.problem = problem;
  }
}

// Lista vazia quando o arquivo não existe, como em network/firebaseSettings.js.
// Fica dentro da função porque só o Vite entende import.meta.glob, e os testes
// carregam este arquivo no Node.
const loadConfigModule = () =>
  Object.values(import.meta.glob('../config/youtube.config.js'))[0]?.();

async function loadApiKey() {
  const key = (await loadConfigModule())?.youtubeApiKey?.trim();
  return key && key !== 'COLE_AQUI' ? key : null;
}

// Um endereço que não é do YouTube não deve gastar uma pesquisa.
export const looksLikeLink = (text) => /^\s*(https?:\/\/|www\.|\S+\.[a-z]{2,}\/)/i.test(text);

// Maiúsculas e espaços a mais não mudam o resultado, então não gastam de novo.
export const normalizeQuery = (text) =>
  text.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, GNOME.maxQueryLength);

// A API devolve os títulos com códigos de HTML, como &amp; e &#39;.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export function decodeEntities(text) {
  return text.replace(/&(?:#(\d{1,6})|(\w+));/g, (whole, code, name) => {
    if (code) return Number(code) <= 0x10ffff ? String.fromCodePoint(Number(code)) : whole;
    return ENTITIES[name] ?? whole;
  });
}

export function readResults(data) {
  return (Array.isArray(data?.items) ? data.items : [])
    .filter((item) => isVideoId(item?.id?.videoId))
    .slice(0, GNOME.searchResults)
    .map(({ id, snippet }) => ({
      videoId: id.videoId,
      title: decodeEntities(String(snippet?.title || 'Sem título')).slice(0, GNOME.maxTitleLength),
      channel: decodeEntities(String(snippet?.channelTitle ?? '')).slice(0, GNOME.maxTitleLength),
    }));
}

export function getProblem(status, data) {
  const reasons = (data?.error?.errors ?? []).map(({ reason }) => reason);
  const isOverLimit = status === 429
    || reasons.some((reason) => /quota|limitExceeded/i.test(reason));
  if (isOverLimit) return 'gnomeSearchLimit';
  return status === 400 || status === 403 ? 'gnomeSearchRefused' : 'gnomeNoAnswer';
}

// --- Pesquisas guardadas --- formato: lista de { query, savedAt, results }
export function findSaved(entries, query, now) {
  const entry = entries.find((saved) => saved.query === query);
  return entry && now - entry.savedAt < GNOME.searchMemoryMs ? entry.results : null;
}

export function addSaved(entries, entry) {
  const others = entries.filter((saved) => saved.query !== entry.query);
  return [entry, ...others].slice(0, GNOME.searchMemorySize);
}

function loadSaved() {
  try {
    const entries = JSON.parse(readStorage(STORAGE_KEYS.searches));
    return Array.isArray(entries) ? entries.filter((entry) => Array.isArray(entry?.results)) : [];
  } catch {
    return [];
  }
}

// Devolve [{ videoId, title, channel }] ou lança SearchError.
export async function searchVideos(text) {
  const query = normalizeQuery(text);
  const saved = loadSaved();
  const known = findSaved(saved, query, Date.now());
  if (known) return known;

  const key = await loadApiKey();
  if (!key) throw new SearchError('gnomeSearchOff');

  const parameters = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true', // só o que pode tocar fora do YouTube
    videoSyndicated: 'true',
    maxResults: String(GNOME.searchResults),
    regionCode: 'BR',
    relevanceLanguage: 'pt',
    q: query,
    key,
  });
  let response;
  let data;
  try {
    response = await fetch(`https://www.googleapis.com/youtube/v3/search?${parameters}`, {
      signal: AbortSignal.timeout(GNOME.requestTimeoutMs),
    });
    data = await response.json();
  } catch (error) {
    throw new SearchError('gnomeNoAnswer', error.message);
  }
  if (!response.ok) {
    throw new SearchError(getProblem(response.status, data), data?.error?.message);
  }

  const results = readResults(data);
  const entry = { query, savedAt: Date.now(), results };
  writeStorage(STORAGE_KEYS.searches, JSON.stringify(addSaved(saved, entry)));
  return results;
}
