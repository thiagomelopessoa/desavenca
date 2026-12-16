import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: {
    // O Firebase só é importado ao entrar no jogo. Sem isto, o servidor de
    // desenvolvimento o descobriria nessa hora e recarregaria a página.
    include: ['firebase/app', 'firebase/auth', 'firebase/database'],
  },
});
