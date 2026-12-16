import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos: o build funciona na raiz de um site ou em uma subpasta,
  // como usuario.github.io/desavenca.
  base: './',
  optimizeDeps: {
    // O Firebase e o PeerJS só são importados ao entrar no jogo. Sem isto, o servidor de
    // desenvolvimento os descobriria nessa hora e recarregaria a página.
    include: ['firebase/app', 'firebase/auth', 'firebase/database', 'peerjs'],
  },
});
