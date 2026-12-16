import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: {
    // O Firebase e o PeerJS só são importados ao entrar no jogo. Sem isto, o servidor de
    // desenvolvimento os descobriria nessa hora e recarregaria a página.
    include: ['firebase/app', 'firebase/auth', 'firebase/database', 'peerjs'],
  },
});
