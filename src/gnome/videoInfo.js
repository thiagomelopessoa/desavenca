import { GNOME } from '../config/constants.js';

export class VideoUnavailableError extends Error {}

// Descobre o título sem precisar de chave. O YouTube recusa aqui os vídeos que
// não existem, são privados ou não podem tocar fora do site dele.
export async function fetchVideoTitle(videoId) {
  const link = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
  const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${link}`, {
    signal: AbortSignal.timeout(GNOME.requestTimeoutMs),
  });
  if ([400, 401, 403, 404].includes(response.status)) throw new VideoUnavailableError();
  if (!response.ok) throw new Error(`YouTube respondeu ${response.status}`);
  const { title } = await response.json();
  return String(title).slice(0, GNOME.maxTitleLength);
}
