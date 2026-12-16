import { GNOME } from '../config/constants.js';
import { Gnome } from '../entities/Gnome.js';
import { GnomeSprite } from '../render/GnomeSprite.js';
import { getProximityVolume } from '../voice/proximity.js';
import * as rules from './gnomeState.js';
import { loadMusicSettings, saveMusicSettings } from './musicSettings.js';
import { fetchVideoTitle, VideoUnavailableError } from './videoInfo.js';
import { loadApi, YouTubePlayer } from './YouTubePlayer.js';
import { looksLikeLink, normalizeQuery, searchVideos } from './videoSearch.js';
import { getVideoId } from './youtubeLink.js';

const SOLO_ID = 'solo';
const ADD_PROBLEMS = { missing: 'gnomeGone', full: 'gnomeQueueFull', tooMany: 'gnomeTooMany' };

// Junta o gnomo do mapa, a fila compartilhada e o seu player. Ninguém transmite
// o vídeo: cada navegador toca o seu, e todos seguem o mesmo relógio.
export class MusicGnome {
  // callbacks: onChange() quando algo visível muda, onProblem(nome da mensagem),
  //            createScreen() devolve a janela do vídeo (ui/GnomeScreen)
  constructor({ multiplayer, callbacks }) {
    this.multiplayer = multiplayer;
    this.callbacks = callbacks;
    this.settings = loadMusicSettings();
    this.isScreenOn = true;
    this.state = null; // ver gnomeState.js
    this.actor = null; // o gnomo desenhado no mapa
    this.player = null; // o jogador local
    this.screen = null;
    this.video = null;
    this.playingKey = null; // o que o nosso player carregou
    this.wasPaused = false;
    this.failedKey = null; // o que não toca aqui
    this.advancedKey = null; // cujo fim já avisamos
    this.durationKey = null; // cuja duração já enviamos
    this.lastSyncAt = 0;
    this.lastRestAt = 0;
    this.isFirstState = true;
    multiplayer.setGnomeHandlers({
      onReset: () => this.reset(),
      onChange: (data) => this.receive(data),
      onError: (error) => this.handleRefusal(error),
    });
  }

  start(player) {
    this.player = player;
    // Timer, e não o loop do jogo: a música continua com a aba em segundo plano.
    setInterval(() => this.sync(), GNOME.updateIntervalMs);
    this.callbacks.onChange();
  }

  // --- Quem é quem ---
  get selfId() {
    return this.multiplayer.playerId ?? SOLO_ID;
  }

  isHere(id) {
    return id === this.selfId || this.multiplayer.players.some((other) => other.id === id);
  }

  getPositionOf(id) {
    if (id === this.selfId) return { id, x: this.player.x, y: this.player.y };
    const other = this.multiplayer.players.find((player) => player.id === id);
    return other ? { id, x: other.x, y: other.y } : null;
  }

  get canControl() {
    return rules.canControl(this.state, this.selfId, (id) => this.isHere(id));
  }

  get canDismiss() {
    return rules.canDismiss(this.state, this.selfId, (id) => this.isHere(id));
  }

  // --- Estado compartilhado ---
  reset() {
    this.receive(null);
    this.isFirstState = true; // o null acima não veio do banco
  }

  receive(data) {
    const wasFirst = this.isFirstState;
    this.isFirstState = false;
    this.state = rules.fromDatabase(data);
    if (!this.state) this.actor = null;
    else if (!this.actor) {
      this.actor = new Gnome(this.state);
      this.actor.avatar = new GnomeSprite();
      loadApi().catch(() => {}); // adianta; se falhar, tenta de novo ao tocar
    }
    if (this.actor) {
      this.actor.isPlaying = this.state.current !== null && this.state.current.pausedAt === null;
    }
    if (wasFirst && this.state) this.clearIfAbandoned();
    this.sync();
    this.callbacks.onChange();
  }

  // Entrou num mapa vazio e achou um gnomo: é sobra de quem já foi embora.
  clearIfAbandoned() {
    const { state } = this;
    setTimeout(() => {
      const isSame = this.state?.followId === state.followId && this.state.current?.key === state.current?.key;
      if (isSame && !this.isHere(state.followId) && this.multiplayer.players.length === 0) {
        this.change(() => null);
      }
    }, GNOME.emptyRoomMs);
  }

  // Toda mudança passa por aqui. rule recebe o estado atual e devolve o novo.
  async change(rule) {
    try {
      await this.multiplayer.changeGnome((data) => {
        const state = rules.fromDatabase(data);
        const next = rule(state);
        return next === state ? undefined : rules.toDatabase(next);
      });
      return true;
    } catch (error) {
      this.handleRefusal(error);
      return false;
    }
  }

  handleRefusal(error) {
    console.warn('O gnomo não obedeceu:', error);
    this.callbacks.onProblem('gnomeForbidden');
  }

  // --- Ações ---
  get isAvailable() {
    return this.player !== null && ['online', 'solo'].includes(this.multiplayer.status);
  }

  summon() {
    const { x, y } = this.player;
    const place = { x: x + 20, y: y + 2 }; // ao lado, senão nasceria escondido
    return this.change((state) => rules.summon(state, { playerId: this.selfId, ...place }));
  }

  dismiss() {
    const isHere = (id) => this.isHere(id);
    return this.change((state) => (rules.canDismiss(state, this.selfId, isHere) ? null : state));
  }

  // Link vai direto para a fila. Qualquer outro texto vira pesquisa.
  // Devolve { problem, results }: o nome da mensagem de erro ou null, e a lista
  // de vídeos para a pessoa escolher, se pesquisou.
  async request(text) {
    if (getVideoId(text)) return { problem: await this.addLink(text), results: null };
    if (!normalizeQuery(text)) return { problem: 'gnomeEmpty', results: null };
    if (looksLikeLink(text)) return { problem: 'gnomeBadLink', results: null };
    try {
      const results = await searchVideos(text);
      return { problem: results.length === 0 ? 'gnomeNothingFound' : null, results };
    } catch (error) {
      console.warn('Pesquisa:', error.message);
      return { problem: error.problem ?? 'gnomeNoAnswer', results: null };
    }
  }

  async addLink(text) {
    const videoId = getVideoId(text);
    if (!videoId) return 'gnomeBadLink';
    const earlyProblem = rules.getAddProblem(this.state, this.selfId);
    if (earlyProblem) return ADD_PROBLEMS[earlyProblem];

    const { mapId } = this.player;
    let title;
    try {
      title = await fetchVideoTitle(videoId);
    } catch (error) {
      console.warn('Vídeo:', error);
      return error instanceof VideoUnavailableError ? 'gnomeUnavailable' : 'gnomeNoAnswer';
    }
    if (this.player.mapId !== mapId) return 'gnomeGone'; // mudou de mapa enquanto esperava
    return this.addVideo({ videoId, title });
  }

  // Devolve o nome da mensagem de erro, ou null se deu certo.
  async addVideo({ videoId, title }) {
    const now = this.multiplayer.serverTime;
    const item = {
      key: rules.createKey(now), videoId, title, byId: this.selfId, byName: this.player.name,
    };
    let problem = null;
    const isDone = await this.change((state) => {
      problem = rules.getAddProblem(state, item.byId);
      return rules.add(state, { item, now });
    });
    if (!isDone) return 'gnomeForbidden';
    return problem && ADD_PROBLEMS[problem];
  }

  setPaused(isPaused) {
    if (!this.canControl) return;
    const { key } = this.state.current;
    const now = this.multiplayer.serverTime;
    this.change((state) => rules.setPaused(state, { key, isPaused, now }));
  }

  skip() {
    if (this.canControl) this.advance(this.state.current.key);
  }

  advance(key) {
    const now = this.multiplayer.serverTime;
    return this.change((state) => rules.advance(state, { key, now }));
  }

  removeFromQueue(key) {
    return this.change((state) => rules.removeFromQueue(state, { key, playerId: this.selfId }));
  }

  // --- Só seu ---
  changeSettings(changes) {
    this.settings = { ...this.settings, ...changes };
    saveMusicSettings(this.settings);
    this.screen?.setLarge(this.settings.isLarge);
    this.updateVolume();
    this.callbacks.onChange();
  }

  // O YouTube não permite tocar com o vídeo escondido. Sem tela, sem som.
  setScreenOn(isOn) {
    this.isScreenOn = isOn;
    this.failedKey = null; // ligar de novo também serve para tentar outra vez
    this.sync();
    this.callbacks.onChange();
  }

  // --- A cada quadro ---
  update(dt) {
    if (!this.actor) return;
    this.actor.update(dt, this.getPositionOf(this.state.followId));
    this.saveRestingPlace();
  }

  // Quem chegar depois precisa saber onde ele está, caso o dono já tenha saído.
  saveRestingPlace() {
    if (this.state.followId !== this.selfId) return;
    const now = performance.now();
    const { x, y } = this.actor;
    const isFar = Math.hypot(x - this.state.x, y - this.state.y) > 12;
    if (!isFar || now - this.lastRestAt < GNOME.restIntervalMs) return;
    this.lastRestAt = now;
    this.change((state) => (state?.followId === this.selfId ? rules.rest(state, { x, y }) : state));
  }

  // toPage converte um ponto do mundo em pixels da página.
  placeScreen(toPage) {
    if (!this.screen || !this.actor) return;
    const { x, y } = this.actor;
    // Alto o bastante para não tapar o nome de quem está ao lado dele.
    this.screen.place({ head: toPage(x, y - 46), feet: toPage(x, y + 6) });
  }

  isGnomeAt({ x, y }) {
    if (!this.actor) return false;
    const { actor } = this;
    return Math.abs(x - actor.x) <= GNOME.size / 2 + 2 && y <= actor.y + 4 && y >= actor.y - GNOME.size;
  }

  // --- Player ---
  get distance() {
    return Math.hypot(this.actor.x - this.player.x, this.actor.y - this.player.y);
  }

  // Deixa o nosso player igual ao estado compartilhado.
  sync() {
    if (!this.player) return;
    const current = this.state?.current ?? null;
    if (this.shouldWatch(current)) {
      this.openScreen();
      this.screen.setTitle(current);
      this.updateVolume();
      if (this.video.isReady) this.syncVideo(current);
    } else {
      this.closeScreen();
    }
    if (current && rules.isOver(current, this.multiplayer.serverTime)) this.announceEnd(current.key);
  }

  shouldWatch(current) {
    if (!current || !this.isScreenOn || current.key === this.failedKey) return false;
    if (this.screen?.isFullscreen) return true; // não corta o filme de quem está em tela cheia
    return this.distance <= (this.screen ? GNOME.stopDistance : GNOME.startDistance);
  }

  openScreen() {
    if (this.screen) return;
    this.screen = this.callbacks.createScreen();
    this.screen.setLarge(this.settings.isLarge);
    this.video = new YouTubePlayer(this.screen.videoBox, {
      onState: (state) => this.handleVideoState(state),
      onError: (code) => this.handleVideoError(code),
      onBlocked: () => this.screen?.setHint('Clique no vídeo para ouvir'),
      onLoadFailed: (error) => {
        console.warn(error);
        this.callbacks.onProblem('gnomeNoAnswer');
        this.setScreenOn(false);
      },
    });
  }

  closeScreen() {
    if (!this.screen) return;
    this.video.remove();
    this.screen.remove();
    this.video = null;
    this.screen = null;
    this.playingKey = null;
  }

  updateVolume() {
    if (!this.video) return;
    const { volume, isMuted } = this.settings;
    this.video.setVolume(isMuted ? 0 : volume * getProximityVolume(this.distance));
  }

  syncVideo(current) {
    const { video } = this;
    const position = rules.getPosition(current, this.multiplayer.serverTime);
    const isPaused = current.pausedAt !== null;

    if (this.playingKey !== current.key) {
      this.playingKey = current.key;
      this.wasPaused = isPaused;
      this.lastSyncAt = performance.now();
      video.load(current.videoId, position);
      return;
    }

    // A pausa de todos terminou: volta a tocar. Uma pausa só sua fica em paz.
    if (this.wasPaused && !isPaused) video.play();
    this.wasPaused = isPaused;

    if (isPaused) {
      if (['playing', 'buffering'].includes(video.state)) video.pause();
      return;
    }
    // Só corrige o que está tocando, para não brigar com anúncio ou carregamento.
    if (video.state !== 'playing') return;
    if (current.duration === null && video.duration > 0) this.saveDuration(current.key, video.duration);
    if (Math.abs(video.time - position) > GNOME.maxDriftSeconds) this.seek(position);
  }

  // Com intervalo mínimo: numa internet lenta, corrigir sem parar travaria tudo.
  seek(position) {
    const now = performance.now();
    if (now - this.lastSyncAt < GNOME.resyncIntervalMs) return;
    this.lastSyncAt = now;
    this.video.seek(position);
  }

  saveDuration(key, duration) {
    if (this.durationKey === key) return;
    this.durationKey = key;
    this.change((state) => rules.setDuration(state, { key, duration }));
  }

  // O vídeo carregado é o que todos deveriam estar vendo?
  getLoadedItem() {
    const current = this.state?.current;
    return current && current.key === this.playingKey ? current : null;
  }

  handleVideoState(videoState) {
    const current = this.getLoadedItem();
    if (!current) return;
    if (videoState === 'playing') this.screen.setHint('');
    if (videoState !== 'ended') return;
    // Confere pelo relógio de todos, para ninguém encerrar a música antes da hora.
    const position = rules.getPosition(current, this.multiplayer.serverTime);
    if (current.duration !== null && position >= current.duration - 5) this.announceEnd(current.key);
  }

  announceEnd(key) {
    if (this.advancedKey === key) return;
    this.advancedKey = key;
    this.advance(key);
  }

  // Dono proibiu tocar fora do YouTube, vídeo apagado, bloqueado no país...
  handleVideoError(code) {
    const current = this.getLoadedItem();
    if (!current) return;
    console.warn(`YouTube recusou ${current.videoId}: código ${code}`);
    this.failedKey = current.key;
    this.callbacks.onProblem('gnomeUnavailable');
    // Se tocou para alguém, o problema é só daqui. Se não, passa para a próxima.
    setTimeout(() => {
      const latest = this.state?.current;
      if (latest?.key === current.key && latest.duration === null) this.advance(current.key);
    }, this.canControl ? 0 : GNOME.requestTimeoutMs);
  }
}
