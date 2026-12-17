// Modelo de configuração. NÃO escreva seus dados aqui: este arquivo vai para o git.
//
// 1. Copie para src/config/turn.config.js (o git ignora esse nome).
// 2. Troque os dois COLE_AQUI pelo usuário e a senha do seu serviço de TURN.
//    O README explica como criar uma conta.
//
// Sem esse arquivo a voz funciona, menos entre redes que bloqueiam a ligação direta.

export const turnServers = [
  {
    urls: [
      'turn:free.expressturn.com:3478',
      'turn:free.expressturn.com:3478?transport=tcp',
    ],
    username: 'COLE_AQUI',
    credential: 'COLE_AQUI',
  },
];
