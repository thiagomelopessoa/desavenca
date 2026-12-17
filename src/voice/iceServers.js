// STUN: mostra a cada navegador o próprio endereço na internet. Basta para a
// maioria das casas, e o áudio vai direto.
const STUN = { urls: 'stun:stun.l.google.com:19302' };

const isServer = (server) =>
  [server?.urls].flat().length > 0
  && [server?.urls].flat().every((url) => /^(stun|turns?):./.test(url))
  && ![server.username, server.credential].includes('COLE_AQUI');

// TURN: repassa o áudio quando a rede de alguém bloqueia a ligação direta.
export const toIceServers = (turnServers) =>
  [STUN, ...(Array.isArray(turnServers) ? turnServers.filter(isServer) : [])];

// O arquivo é opcional. Como em network/firebaseSettings.js, o glob devolve uma
// lista vazia quando ele não existe.
const loadConfigModule = () =>
  Object.values(import.meta.glob('../config/turn.config.js'))[0]?.();

export async function loadIceServers() {
  const servers = toIceServers((await loadConfigModule())?.turnServers);
  if (servers.length === 1) console.warn('Voz: sem servidor TURN, algumas redes não vão conectar.');
  return servers;
}
