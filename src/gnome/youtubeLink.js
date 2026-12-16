const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'];

export const isVideoId = (value) => typeof value === 'string' && /^[\w-]{11}$/.test(value);

// Tira o id do vídeo de qualquer formato de link do YouTube. Devolve null se
// não for um.
export function getVideoId(text) {
  const trimmed = text.trim();
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  const [, first, second] = url.pathname.split('/');
  let id = null;
  if (url.hostname === 'youtu.be') id = first;
  else if (HOSTS.includes(url.hostname)) {
    id = ['shorts', 'embed', 'live'].includes(first) ? second : url.searchParams.get('v');
  }
  return isVideoId(id) ? id : null;
}
