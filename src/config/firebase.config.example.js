// Modelo de configuração. NÃO escreva suas chaves aqui: este arquivo vai para o git.
//
// 1. Copie para src/config/firebase.config.js (o git ignora esse nome).
// 2. Troque os valores pelos do seu projeto:
//    Console do Firebase > Configurações do projeto > Seus apps > App da Web.
//
// Sem esse arquivo o jogo funciona normalmente, só que sozinho.

export const firebaseConfig = {
  apiKey: 'COLE_AQUI',
  authDomain: 'SEU-PROJETO.firebaseapp.com',
  databaseURL: 'https://SEU-PROJETO-default-rtdb.firebaseio.com',
  projectId: 'SEU-PROJETO',
  appId: 'COLE_AQUI',
};

// Opcional: endereço do emulador de login, para testar sem internet.
// export const authEmulatorUrl = 'http://127.0.0.1:9099';
