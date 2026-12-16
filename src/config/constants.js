// Números e textos que o resto do jogo consulta.

// --- Grade e resolução ---
export const TILE_SIZE = 16;
export const AVATAR_SIZE = 32;

// Resolução "ideal" do canvas interno. O Viewport escolhe a escala inteira
// que deixa a área visível mais próxima disto em cada monitor.
export const BASE_VIEW_WIDTH = 480;
export const BASE_VIEW_HEIGHT = 270;

// --- Tempo ---
// Teto do delta time: se a aba ficou parada, o jogo não dá um salto enorme.
export const MAX_DELTA_SECONDS = 0.05;

// --- Jogador ---
export const PLAYER_SPEED = 88; // pixels do mundo por segundo
export const PLAYER_HITBOX = { width: 12, height: 8 }; // só os pés colidem
export const WALK_FRAMES_PER_SECOND = 8;
export const STEPS_PER_SECOND = WALK_FRAMES_PER_SECOND / 2; // dois passos por ciclo de 4 quadros
export const MAX_NAME_LENGTH = 16;

// --- Mundo ---
export const FIRST_MAP_ID = 'village';
export const FADE_SECONDS = 0.35;

// --- localStorage ---
export const STORAGE_KEYS = {
  playerName: 'desavenca:playerName',
  avatar: 'desavenca:avatar',
};
