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

// --- Rede ---
export const SEND_INTERVAL_MS = 100; // no máximo 10 envios por segundo
// Dois intervalos: se um pacote atrasar, ainda há para onde deslizar.
export const INTERPOLATION_DELAY_MS = SEND_INTERVAL_MS * 2;
export const CONNECTION_TIMEOUT_MS = 12000;

// --- Voz --- (distâncias em pixels do mundo; um tile tem 16)
export const VOICE = {
  fullVolumeDistance: 56,
  hearingDistance: 224,
  connectDistance: 300,
  disconnectDistance: 380,
  keepBonus: 32, // preferência por quem já está ligado
  maxPeers: 5, // com você, seis pessoas conversando
  updateIntervalMs: 100,
  newcomerDelayMs: 2000, // tempo para quem chegou ligar a própria voz
  callTimeoutMs: 6000, // para a outra pessoa atender
  linkTimeoutMs: 15000, // para as duas redes acharem um caminho
  retryMs: 1500,
};

// --- Tela ---
export const SCREEN = {
  maxWidth: 1920,
  maxHeight: 1080,
  maxFrameRate: 15,
  updateIntervalMs: 250,
  callTimeoutMs: 8000,
  retryMs: 2000,
};

// --- Gnomo --- (distâncias em pixels do mundo)
export const GNOME = {
  followDistance: 26,
  speed: PLAYER_SPEED * 1.15, // um pouco mais rápido, para alcançar
  teleportDistance: 160, // longe demais para ir andando
  size: 24,
  // O vídeo liga quando dá para ouvir e só desliga bem depois, para não ficar
  // recarregando na fronteira.
  startDistance: VOICE.hearingDistance,
  stopDistance: VOICE.disconnectDistance,
  maxQueue: 20,
  maxPerPlayer: 3,
  maxTitleLength: 100,
  updateIntervalMs: 250,
  maxDriftSeconds: 1, // diferença tolerada entre o seu vídeo e o dos outros
  startLeadSeconds: 0.5,
  maxLeadSeconds: 3,
  resyncIntervalMs: 5000,
  restIntervalMs: 2000,
  emptyRoomMs: 3000,
  requestTimeoutMs: 8000,
  maxVideoRetries: 3,
  videoRetryMs: 1500,
  offerMs: 15000, // tempo para responder "próxima música?"
  searchResults: 5, // quantos o painel mostra
  searchSize: 25, // quantos pedimos: custa o mesmo, e o resto vira sugestão
  maxQueryLength: 100,
  searchMemoryMs: 24 * 60 * 60 * 1000, // repetir uma pesquisa no mesmo dia não gasta
  searchMemorySize: 30,
};

// Espaços para guardar rostos no editor
export const AVATAR_SLOTS = 3;

// --- localStorage ---
export const STORAGE_KEYS = {
  voice: 'desavenca:voice',
  music: 'desavenca:music',
  searches: 'desavenca:searches',
  playerName: 'desavenca:playerName',
  avatar: 'desavenca:avatar',
  avatarSlots: 'desavenca:avatarSlots',
};
