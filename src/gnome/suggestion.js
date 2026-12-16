// Escolhe a próxima música. O YouTube não abre mais os recomendados dele para
// outros sites, então a sugestão é outra música do mesmo artista.

const withoutAccents = (text) => text.normalize('NFD').replace(/\p{M}/gu, '');

// "Matuê - Anos Luz 🌠 (Clipe)" → "anos luz"
export function getSongName(title) {
  const withoutNotes = title.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ');
  const parts = withoutNotes.split(/\s[-–—|]\s/);
  return withoutAccents(parts[1] ?? parts[0])
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Canais "Fulano - Topic" e "FulanoVEVO" são do próprio artista. Nos outros, que
// podem ser de gravadoras, o nome costuma vir no título, antes do traço.
export function getArtist({ title, channel }) {
  if (/ - Topic$/.test(channel)) return channel.replace(/ - Topic$/, '');
  const [first, ...rest] = title.split(/\s[-–—]\s/);
  if (rest.length > 0 && first.trim()) return first.trim();
  return channel.replace(/\s*VEVO$/i, '').trim() || title;
}

// O primeiro resultado que ainda não tocou, nem em outra gravação.
//   played: lista de { videoId, title } do que já tocou
export function chooseNext(results, played) {
  const playedIds = new Set(played.map(({ videoId }) => videoId));
  const playedSongs = played.map(({ title }) => getSongName(title)).filter((name) => name.length > 2);
  return results.find(({ videoId, title }) => {
    const words = ` ${withoutAccents(title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
    return !playedIds.has(videoId) && !playedSongs.some((song) => words.includes(` ${song} `));
  }) ?? null;
}
