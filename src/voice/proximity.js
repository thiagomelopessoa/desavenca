import { VOICE } from '../config/constants.js';

// Volume entre 0 e 1 conforme a distância em pixels do mundo.
// Perto: volume cheio. Depois cai, e some ao passar do raio.
export function getProximityVolume(distance) {
  if (distance <= VOICE.fullVolumeDistance) return 1;
  if (distance >= VOICE.hearingDistance) return 0;
  const range = VOICE.hearingDistance - VOICE.fullVolumeDistance;
  const closeness = 1 - (distance - VOICE.fullVolumeDistance) / range;
  // Ao quadrado: cai rápido no começo, parecido com o som de verdade.
  return closeness * closeness;
}

// Decide com quem vale a pena ter uma ligação aberta.
//   distances: Map de id → distância
//   connected: Set com os ids já ligados
//
// Liga um pouco antes de dar para ouvir, para a voz já chegar pronta. Quem já
// está ligado tem um limite maior: andar em cima da fronteira não fica
// ligando e desligando sem parar.
export function choosePeers(distances, connected) {
  return [...distances]
    .filter(([id, distance]) =>
      distance <= (connected.has(id) ? VOICE.disconnectDistance : VOICE.connectDistance),
    )
    .map(([id, distance]) => ({ id, score: connected.has(id) ? distance - VOICE.keepBonus : distance }))
    .sort((a, b) => a.score - b.score)
    .slice(0, VOICE.maxPeers)
    .map(({ id }) => id);
}
