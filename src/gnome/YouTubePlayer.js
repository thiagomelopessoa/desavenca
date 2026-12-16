// Único arquivo que conhece o player do YouTube. O vídeo toca no player oficial,
// com anúncios e tudo, como as regras do YouTube pedem.
let apiPromise = null;

// Baixado só quando há um gnomo no mapa: quem não usa não fala com o YouTube.
export function loadApi() {
  apiPromise ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      apiPromise = null; // deixa tentar de novo
      script.remove();
      reject(new Error('O player do YouTube não carregou'));
    };
    document.head.append(script);
  });
  return apiPromise;
}

const STATES = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering', 5: 'cued' };

export class YouTubePlayer {
  // handlers: onState(estado), onError(código), onLoadFailed(error) e
  //           onBlocked(), quando o navegador exige um clique para tocar
  constructor(container, handlers) {
    this.handlers = handlers;
    this.player = null; // existe só depois de pronto
    this.isRemoved = false;
    this.volume = -1;
    // A API troca este elemento pelo iframe.
    this.target = document.createElement('div');
    container.append(this.target);
    this.create();
  }

  async create() {
    try {
      const YT = await loadApi();
      if (this.isRemoved) return;
      this.instance = new YT.Player(this.target, {
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, origin: window.location.origin,
        },
        events: {
          onReady: ({ target }) => {
            if (!this.isRemoved) this.player = target;
          },
          onStateChange: ({ data }) => this.handlers.onState(STATES[data] ?? 'unstarted'),
          onError: ({ data }) => this.handlers.onError(data),
          onAutoplayBlocked: () => this.handlers.onBlocked(),
        },
      });
    } catch (error) {
      if (!this.isRemoved) this.handlers.onLoadFailed(error);
    }
  }

  get isReady() {
    return this.player !== null;
  }

  get state() {
    return STATES[this.player?.getPlayerState()] ?? 'unstarted';
  }

  get time() {
    return this.player?.getCurrentTime() ?? 0;
  }

  // 0 enquanto o YouTube ainda não sabe (e em transmissões ao vivo).
  get duration() {
    return this.player?.getDuration() ?? 0;
  }

  load(videoId, startSeconds) {
    this.player.loadVideoById({ videoId, startSeconds });
  }

  pause() {
    this.player.pauseVideo();
  }

  play() {
    this.player.playVideo();
  }

  seek(seconds) {
    this.player.seekTo(seconds, true);
  }

  // volume entre 0 e 1
  setVolume(volume) {
    const rounded = Math.round(volume * 100);
    if (!this.player || rounded === this.volume) return;
    this.volume = rounded;
    this.player.setVolume(rounded);
    if (rounded === 0) this.player.mute();
    else this.player.unMute();
  }

  remove() {
    this.isRemoved = true;
    this.player = null;
    this.instance?.destroy();
  }
}
