// Modelo de configuração. NÃO escreva seus dados aqui: este arquivo vai para o git.
//
// 1. Copie para src/config/turn.config.js (o git ignora esse nome).
// 2. Troque a lista pela do seu serviço de TURN. O README explica como criar uma.
//
// Sem esse arquivo a voz funciona, menos entre redes que bloqueiam a ligação direta.

export const turnServers = [
  {
    urls: 'turn:standard.relay.metered.ca:80',
    username: 'COLE_AQUI',
    credential: 'COLE_AQUI',
  },
];
