import { GNOME } from '../config/constants.js';
import { Gnome } from '../entities/Gnome.js';
import { GnomeSprite } from '../render/GnomeSprite.js';
import { getProximityVolume } from '../voice/proximity.js';
import * as rules from './gnomeState.js';
import { loadMusicSettings, saveMusicSettings } from './musicSettings.js';
import { chooseNext, getArtist } from './suggestion.js';
import { fetchVideoInfo, VideoUnavailableError } from './videoInfo.js';
import { loadApi, YouTubePlayer } from './YouTubePlayer.js';
import { looksLikeLink, normalizeQuery, searchVideos } from './videoSearch.js';
import { getVideoId } from './youtubeLink.js';

const SOLO_ID = 'solo';
const PLAYBACK_ERROR = 5; // o player tropeçou; os outros códigos são recusas do vídeo
const ADD_PROBLEMS = { missing: 'gnomeGone', full: 'gnomeQueueFull', tooMany: 'gnomeTooMany' };

// Junta o gnomo do mapa, a fila compartilhada e o seu player. Ninguém transmite
// o vídeo: cada navegador toca o seu, e todos seguem o mesmo relógio.
export class MusicGnome {
  // callbacks: onChange() quando algo visível muda, onProblem(nome da mensagem),
  //            createScreen() devolve a janela do vídeo (ui/GnomeScreen),
  //            offerView é o balão da sugestão (ui/GnomeOffer)
  constructor({ multiplayer, callbacks }) {
    this.multiplayer = multiplayer;
    this.callbacks = callbacks;
    this.settings = loadMusicSettings();
    this.silencedKey = null; // a música que você silenciou
    this.state = null; // ver gnomeState.js
    this.actor = null; // o gnomo desenhado no mapa
    this.player = null; // o jogador local
    this.screen = null;
    this.video = null;
    this.playingKey = null; // o que o nosso player carregou
    this.isSuspended = false; // nosso player parado enquanto a música segue para os outros
    this.isNear = false;
    this.lead = GNOME.startLeadSeconds; // quanto o vídeo atrasa ao saltar, neste computador
    this.wasPaused = false;
    this.failedKey = null; // o que não toca aqui
    this.retries = { key: null, count: 0 };
    this.advancedKey = null; // cujo fim já avisamos
    this.durationKey = null; // cuja duração já enviamos
    this.expiredKey = null; // sugestão cujo prazo já encerramos
    this.played = []; // o que já tocou perto de você, para não sugerir de novo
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
    const previous = this.state?.current ?? null;
    this.isFirstState = false;
    this.state = rules.fromDatabase(data);
    this.rememberPlayed(this.state?.current);
    if (!this.state) {
      this.actor = null;
      this.removeScreen();
    } else if (!this.actor) {
      this.actor = new Gnome(this.state);
      this.actor.avatar = new GnomeSprite();
      loadApi().catch(() => {}); // adianta; se falhar, tenta de novo ao tocar
    }
    if (this.actor) {
      this.actor.isPlaying = this.state.current !== null && this.state.current.pausedAt === null;
    }
    if (wasFirst && this.state) this.clearIfAbandoned();
    if (previous && this.isSilentAfter(previous)) this.suggestAfter(previous);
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

  // --- Próxima música? ---
  rememberPlayed(current) {
    if (!current || this.played.at(-1)?.videoId === current.videoId) return;
    this.played = [...this.played, { videoId: current.videoId, title: current.title }].slice(-GNOME.searchSize);
  }

  // Sua música chegou ao fim e não há outra? Quem pulou queria silêncio.
  isSilentAfter(previous) {
    const { state } = this;
    if (!state || state.current || state.queue.length > 0 || previous.byId !== this.selfId) return false;
    const position = rules.getPosition(previous, this.multiplayer.serverTime);
    return previous.duration !== null && position >= previous.duration - 5;
  }

  async suggestAfter({ videoId }) {
    if (!this.settings.isSuggesting) return;
    try {
      const { mapId } = this.player;
      const results = await searchVideos(getArtist(await fetchVideoInfo(videoId)));
      const video = chooseNext(results, this.played);
      if (!video || this.player.mapId !== mapId) return;
      const now = this.multiplayer.serverTime;
      const item = this.createItem(video, now);
      await this.change((state) => rules.makeOffer(state, { item, now }));
    } catch (error) {
      console.warn('Sem sugestão:', error.message); // ninguém pediu: não incomoda
    }
  }

  // O que mostrar da sugestão atual, ou null.
  get offer() {
    const offer = this.state?.offer;
    if (!offer) return null;
    const seconds = rules.getOfferSeconds(offer, this.multiplayer.serverTime);
    if (seconds === 0) return null;
    return { title: offer.title, byName: offer.byName, seconds, canAnswer: offer.byId === this.selfId };
  }

  answerOffer(isAccepted) {
    if (!this.offer?.canAnswer) return;
    const { key } = this.state.offer;
    const now = this.multiplayer.serverTime;
    this.change((state) => rules.answerOffer(state, { key, playerId: this.selfId, isAccepted, now }));
  }

  syncOffer() {
    const { offer } = this;
    this.callbacks.offerView.show(offer);
    const pending = this.state?.offer;
    if (!pending || offer || this.expiredKey === pending.key) return;
    this.expiredKey = pending.key; // avisa uma vez só
    const now = this.multiplayer.serverTime;
    this.change((state) => rules.expireOffer(state, { key: pending.key, now }));
  }

  // Link vai direto para a fila. Qualquer outro texto vira pesquisa.
  // Devolve { problem, results }: o nome da mensagem de erro ou null, e a lista
  // de vídeos para a pessoa escolher, se pesquisou.
  async request(text) {
    if (getVideoId(text)) return { problem: await this.addLink(text), results: null };
    if (!normalizeQuery(text)) return { problem: 'gnomeEmpty', results: null };
    if (looksLikeLink(text)) return { problem: 'gnomeBadLink', results: null };
    try {
      const results = (await searchVideos(text)).slice(0, GNOME.searchResults);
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
    let info;
    try {
      info = await fetchVideoInfo(videoId);
    } catch (error) {
      console.warn('Vídeo:', error);
      return error instanceof VideoUnavailableError ? 'gnomeUnavailable' : 'gnomeNoAnswer';
    }
    if (this.player.mapId !== mapId) return 'gnomeGone'; // mudou de mapa enquanto esperava
    return this.addVideo({ videoId, title: info.title });
  }

  createItem({ videoId, title }, now) {
    return {
      key: rules.createKey(now), videoId, title, byId: this.selfId, byName: this.player.name,
    };
  }

  // Devolve o nome da mensagem de erro, ou null se deu certo.
  async addVideo(video) {
    const now = this.multiplayer.serverTime;
    const item = this.createItem(video, now);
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

  // Silenciar vale só para você e só para a música atual: a próxima começa para
  // todos. O YouTube não permite tocar com o vídeo escondido, então o seu player
  // para, e na volta salta para o ponto em que os outros estão.
  setSilenced(isSilenced) {
    this.silencedKey = isSilenced ? this.state?.current?.key ?? null : null;
    if (!isSilenced) {
      this.failedKey = null; // ouvir de novo também serve para tentar outra vez
      this.retries = { key: null, count: 0 };
    }
    this.sync();
    this.callbacks.onChange();
  }

  get isListening() {
    const key = this.state?.current?.key;
    return key !== undefined && key !== this.silencedKey && key !== this.failedKey;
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
    if (!this.actor) return;
    const { x, y } = this.actor;
    // Alto o bastante para não tapar o nome de quem está ao lado dele.
    const anchor = { head: toPage(x, y - 46), feet: toPage(x, y + 6) };
    this.screen?.place(anchor);
    this.callbacks.offerView.place(anchor);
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
    this.isNear = current !== null && this.checkNear();
    if (this.isNear && current.key !== this.failedKey) {
      this.createScreen();
      this.screen.setTitle(current);
      this.screen.show({ isSilenced: !this.isListening });
      if (!this.isListening) this.suspendVideo();
      else if (this.video.isReady) {
        this.updateVolume();
        this.syncVideo(current);
      }
    } else {
      this.screen?.hide();
      this.suspendVideo();
    }
    if (current && rules.isOver(current, this.multiplayer.serverTime)) this.announceEnd(current.key);
    this.syncOffer();
  }

  checkNear() {
    if (this.screen?.isFullscreen) return true; // não corta o filme de quem está em tela cheia
    return this.distance <= (this.isNear ? GNOME.stopDistance : GNOME.startDistance);
  }

  // A janela e o player ficam vivos enquanto houver gnomo. Recriar a cada música
  // demora, e alguns navegadores exigiriam um clique novo a cada vez.
  createScreen() {
    if (this.screen) return;
    this.screen = this.callbacks.createScreen();
    this.screen.setLarge(this.settings.isLarge);
    this.video = new YouTubePlayer(this.screen.videoBox, {
      onState: (state) => this.handleVideoState(state),
      onError: (code) => this.handleVideoError(code),
      onBlocked: () => this.playOnGesture(),
      onLoadFailed: (error) => {
        console.warn(error);
        this.failedKey = this.state?.current?.key ?? null;
        this.removeScreen();
        this.callbacks.onProblem('gnomeNoAnswer');
        this.callbacks.onChange();
      },
    });
  }

  removeScreen() {
    if (!this.screen) return;
    this.video.remove();
    this.screen.remove();
    this.video = null;
    this.screen = null;
    this.playingKey = null;
    this.isSuspended = false;
  }

  // Repetido a cada sync: um vídeo que ainda carregava pode começar depois.
  suspendVideo() {
    if (!this.video?.isReady) return;
    this.isSuspended = true;
    this.video.setVolume(0);
    if (['playing', 'buffering'].includes(this.video.state)) this.video.pause();
  }

  // O navegador quer um clique antes de soltar o som: serve em qualquer lugar.
  playOnGesture() {
    this.screen?.setHint('Clique em qualquer lugar para ouvir');
    const play = () => {
      window.removeEventListener('pointerdown', play);
      window.removeEventListener('keydown', play);
      const current = this.getLoadedItem();
      if (current?.pausedAt === null && this.isListening) this.video?.play();
    };
    window.addEventListener('pointerdown', play);
    window.addEventListener('keydown', play);
  }

  updateVolume() {
    if (!this.video) return;
    this.video.setVolume(this.settings.volume * getProximityVolume(this.distance));
  }

  syncVideo(current) {
    const { video } = this;
    const position = rules.getPosition(current, this.multiplayer.serverTime);
    const isPaused = current.pausedAt !== null;

    if (this.playingKey !== current.key) {
      this.playingKey = current.key;
      this.wasPaused = isPaused;
      this.isSuspended = false;
      this.lastSyncAt = performance.now();
      video.load(current.videoId, position > 0 ? position + this.lead : 0);
      return;
    }

    // Voltou a ouvir: vai direto para o ponto em que os outros estão.
    if (this.isSuspended) {
      this.isSuspended = false;
      this.wasPaused = isPaused;
      this.lastSyncAt = performance.now();
      video.seek(isPaused ? position : position + this.lead);
      if (!isPaused) video.play();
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
    const drift = position - video.time;
    if (Math.abs(drift) > GNOME.maxDriftSeconds) this.correct(position, drift);
  }

  // Com intervalo mínimo: numa internet lenta, corrigir sem parar travaria tudo.
  correct(position, drift) {
    const now = performance.now();
    if (now - this.lastSyncAt < GNOME.resyncIntervalMs) return;
    this.lastSyncAt = now;
    // Sobrou um atraso pequeno depois do último salto? O próximo já desconta.
    if (Math.abs(drift) < GNOME.maxLeadSeconds) {
      this.lead = Math.min(Math.max(this.lead + drift, 0), GNOME.maxLeadSeconds);
    }
    this.video.seek(position + this.lead);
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

  // Carrega de novo, já no ponto em que os outros estão.
  retryVideo(key) {
    if (this.retries.key !== key) this.retries = { key, count: 0 };
    if (this.retries.count >= GNOME.maxVideoRetries) return false;
    this.retries.count += 1;
    setTimeout(() => {
      if (this.playingKey === key) this.playingKey = null; // o próximo sync recarrega
    }, GNOME.videoRetryMs);
    return true;
  }

  // Dono proibiu tocar fora do YouTube, vídeo apagado, bloqueado no país...
  handleVideoError(code) {
    const current = this.getLoadedItem();
    if (!current) return;
    console.warn(`YouTube recusou ${current.videoId}: código ${code}`);
    if (code === PLAYBACK_ERROR && this.retryVideo(current.key)) return;
    this.failedKey = current.key;
    this.callbacks.onProblem('gnomeUnavailable');
    // Se tocou para alguém, o problema é só daqui. Se não, passa para a próxima.
    setTimeout(() => {
      const latest = this.state?.current;
      if (latest?.key === current.key && latest.duration === null) this.advance(current.key);
    }, this.canControl ? 0 : GNOME.requestTimeoutMs);
  }
}
