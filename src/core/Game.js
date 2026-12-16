import { createCanvas } from '../art/procedural/pixelTools.js';
import { loadAllSheets } from '../art/spriteSheetLoader.js';
import { AVATAR_SIZE, FIRST_MAP_ID } from '../config/constants.js';
import { canvasToUrl } from '../editor/avatarImage.js';
import { GlowingEyes } from '../entities/GlowingEyes.js';
import { Player } from '../entities/Player.js';
import { AvatarSprite } from '../render/AvatarSprite.js';
import { DrawnAvatarSprite } from '../render/DrawnAvatarSprite.js';
import { FadeTransition } from '../render/FadeTransition.js';
import { Fog } from '../render/Fog.js';
import { drawMusicNotes } from '../render/GnomeSprite.js';
import { Lighting } from '../render/Lighting.js';
import { loadNameFont, NameTagRenderer } from '../render/NameTag.js';
import { drawSharingIcon } from '../render/SharingIcon.js';
import { drawSpeakingIcon } from '../render/SpeakingIcon.js';
import { Vignette } from '../render/Vignette.js';
import { WorldRenderer } from '../render/WorldRenderer.js';
import { Camera } from '../world/Camera.js';
import { loadMap } from '../world/mapLoader.js';
import { PortalSystem } from '../world/PortalSystem.js';
import { GameLoop } from './GameLoop.js';
import { Input } from './Input.js';
import { Viewport } from './Viewport.js';

// Junta os sistemas. A regra de cada um mora no próprio arquivo; aqui fica só
// a ordem em que eles trabalham.
export class Game {
  // callbacks: onMapChange(map), onAssetProblem(name), onTravelError(error)
  constructor(canvas, { multiplayer, gnome, ...callbacks }) {
    this.multiplayer = multiplayer;
    this.gnome = gnome; // ver gnome/MusicGnome
    this.callbacks = callbacks;
    this.viewport = new Viewport(canvas);
    this.input = new Input();
    this.camera = new Camera();
    this.portals = new PortalSystem();
    this.fade = new FadeTransition();
    this.fog = new Fog();
    this.lighting = new Lighting();
    this.vignette = new Vignette();
    this.nameTags = new NameTagRenderer();
    this.loop = new GameLoop({
      update: (dt) => this.update(dt),
      render: () => this.render(),
    });

    this.time = 0;
    this.map = null;
    this.eyes = null;
    this.player = null; // null enquanto a tela inicial está aberta
    this.avatarCanvas = null; // null = viajante padrão
    this.restPoint = { x: 0, y: 0 }; // para onde a câmera olha sem jogador

    this.viewport.onResize((width, height) => {
      this.camera.setSize(width, height);
      this.lighting.resize(width, height);
      this.vignette.resize(width, height);
    });
  }

  // Carrega a arte e mostra a vila ao fundo da tela inicial.
  async load() {
    this.sheets = await loadAllSheets(this.callbacks.onAssetProblem);
    this.world = new WorldRenderer(this.sheets);
    this.setMap(await loadMap(FIRST_MAP_ID));
    // Um pouco abaixo da praça: assim a fogueira aparece acima do título.
    const spawn = this.map.getSpawnPoint('default');
    this.restPoint = { x: spawn.x, y: spawn.y + 48 };
    this.loop.start();
  }

  // Recebe o canvas de 32x32 do editor. Vale na hora, mesmo no meio do jogo.
  setAvatar(canvas) {
    this.avatarCanvas = canvas;
    if (!this.player) return;
    this.player.avatar = this.createAvatar(canvas);
    this.multiplayer.setAvatar(canvasToUrl(canvas));
  }

  createAvatar(canvas) {
    return canvas ? new DrawnAvatarSprite(canvas) : new AvatarSprite(this.sheets.avatar);
  }

  // O viajante padrão de frente: ponto de partida para quem abre o editor.
  getDefaultAvatarImage() {
    const { canvas, ctx } = createCanvas(AVATAR_SIZE, AVATAR_SIZE);
    ctx.drawImage(this.sheets.avatar, 0, 0);
    return canvas;
  }

  // Desliga o teclado do jogo enquanto outra tela está aberta.
  setPaused(isPaused) {
    this.input.clear();
    this.input.isEnabled = !isPaused && this.player !== null;
  }

  // Ponto do mundo sob o ponteiro.
  getWorldPoint(event) {
    const { x, y } = this.viewport.fromPage(event.clientX, event.clientY);
    return { x: x + this.camera.x, y: y + this.camera.y };
  }

  async enter(playerName) {
    await loadNameFont(playerName);
    const player = new Player({
      name: playerName,
      avatar: this.createAvatar(this.avatarCanvas),
    });
    player.placeAt(this.map.id, this.map.getSpawnPoint('default'));
    this.player = player;
    this.input.isEnabled = true;
    this.callbacks.onMapChange(this.map);
    // Sem await: a conexão continua em segundo plano.
    this.multiplayer.start({
      player,
      avatarUrl: this.avatarCanvas && canvasToUrl(this.avatarCanvas),
      createAvatar: (canvas) => this.createAvatar(canvas),
    });
  }

  setMap(map) {
    this.map = map;
    this.eyes = new GlowingEyes(map.eyes);
    this.portals.disarm();
  }

  async travel(portal) {
    this.player.stop();
    try {
      await this.fade.run(async () => {
        const map = await loadMap(portal.target);
        this.setMap(map);
        this.player.placeAt(map.id, map.getSpawnPoint(portal.spawn));
        this.multiplayer.enterCurrentMap();
        this.callbacks.onMapChange(map);
      });
    } catch (error) {
      console.error('Falha ao atravessar o portal:', error);
      this.callbacks.onTravelError(error);
    }
  }

  update(dt) {
    this.time += dt;
    this.fade.update(dt);

    if (this.player && !this.fade.isActive) {
      this.player.update(dt, this.input.getMovement(), this.map);
      const portal = this.portals.check(this.player, this.map);
      if (portal) this.travel(portal);
    }

    if (this.player) {
      this.multiplayer.update(dt);
      this.gnome.update(dt); // depois dos jogadores, porque segue um deles
    }

    const focus = this.player ?? this.restPoint;
    this.eyes.update(dt, focus);
    // Mira no meio do corpo, não nos pés.
    this.camera.follow(focus.x, focus.y - AVATAR_SIZE / 2, this.map);
  }

  render() {
    const { ctx, width, height } = this.viewport;
    const { map, camera, time } = this;
    const { ambience } = map;
    // O jogador local vem por último: o nome dele fica por cima dos outros.
    const people = this.player ? [...this.multiplayer.players, this.player] : [];
    const gnome = this.gnome.actor;
    const actors = gnome ? [gnome, ...people] : people;

    ctx.fillStyle = ambience.tint;
    ctx.fillRect(0, 0, width, height);

    this.world.draw(ctx, { map, camera, time, actors, hero: this.player });
    this.fog.draw(ctx, { ambience, camera, time });
    this.lighting.draw(ctx, { lights: this.getLights(), ambience, camera, time });
    this.eyes.draw(ctx, camera);
    this.vignette.draw(ctx);
    if (gnome) drawMusicNotes(ctx, camera, gnome, time);
    for (const actor of people) {
      this.nameTags.draw(ctx, camera, actor);
      // Com os dois ícones, cada um vai para um lado.
      const offset = actor.isSpeaking && actor.isSharing ? 9 : 0;
      if (actor.isSpeaking) drawSpeakingIcon(ctx, camera, actor, time, -offset);
      if (actor.isSharing) drawSharingIcon(ctx, camera, actor, offset);
    }
    this.fade.draw(ctx, width, height);
    this.gnome.placeScreen((x, y) => this.viewport.toPage(x - camera.x, y - camera.y));
  }

  // Luzes do mapa mais um halo em volta de cada pessoa. O dos outros é menor,
  // só o bastante para serem vistos no escuro.
  getLights() {
    if (!this.player) return this.map.lights;
    const createHalo = ({ x, y }, radius, strength) => ({
      x, y: y - AVATAR_SIZE / 2, radius, strength, steady: true,
    });
    return [
      ...this.map.lights,
      ...this.multiplayer.players.map((other) => createHalo(other, 44, 0.7)),
      ...(this.gnome.actor ? [createHalo(this.gnome.actor, 36, 0.7)] : []),
      createHalo(this.player, this.map.ambience.playerLight, 0.95),
    ];
  }
}
