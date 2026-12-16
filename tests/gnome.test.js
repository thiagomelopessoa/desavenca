import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GNOME } from '../src/config/constants.js';
import { Gnome } from '../src/entities/Gnome.js';
import {
  add, advance, canControl, canDismiss, createKey, fromDatabase, getAddProblem, getPosition,
  isOver, removeFromQueue, setDuration, setPaused, summon, toDatabase,
} from '../src/gnome/gnomeState.js';
import { DEFAULT_MUSIC_SETTINGS, sanitizeMusicSettings } from '../src/gnome/musicSettings.js';
import { getVideoId } from '../src/gnome/youtubeLink.js';
import { choosePlace } from '../src/ui/GnomeScreen.js';

const ID = 'jNQXAC9IVRw';
const song = (key, byId = 'ana') => ({ key, videoId: ID, title: key, byId, byName: byId });
const start = () => summon(null, { playerId: 'ana', x: 10.4, y: 20 });
const everyone = () => true;

test('reconhece os formatos de link do YouTube e recusa o resto', () => {
  for (const link of [
    `https://www.youtube.com/watch?v=${ID}`, `https://youtu.be/${ID}?t=5`, `youtube.com/shorts/${ID}`,
    `https://music.youtube.com/watch?v=${ID}&list=abc`, `https://m.youtube.com/watch?app=x&v=${ID}`,
    ` https://www.youtube.com/live/${ID} `, `https://www.youtube.com/embed/${ID}`,
  ]) assert.equal(getVideoId(link), ID, link);
  for (const text of [
    '', 'matue anos luz', 'https://exemplo.com/watch?v=jNQXAC9IVRw', 'https://youtube.com/@canal',
    'https://youtube.com.golpe.com/watch?v=jNQXAC9IVRw', 'https://youtu.be/curto', 'javascript:alert(1)',
  ]) assert.equal(getVideoId(text), null, text);
});

test('a primeira música toca na hora e as outras entram na fila', () => {
  let state = add(start(), { item: song('1'), now: 1000 });
  state = add(state, { item: song('2', 'bia'), now: 2000 });
  assert.equal(state.current.key, '1');
  assert.deepEqual(state.queue.map((item) => item.key), ['2']);
  assert.equal(state.followId, 'ana');
  state = advance(state, { key: '1', now: 3000 });
  assert.equal(state.current.key, '2');
  assert.equal(state.followId, 'bia', 'segue quem escolheu a nova');
  assert.equal(state.queue.length, 0);
});

test('vários avisos de fim avançam uma música só', () => {
  let state = start();
  for (const key of ['1', '2', '3']) state = add(state, { item: song(key), now: 0 });
  state = advance(state, { key: '1', now: 10 });
  state = advance(state, { key: '1', now: 11 });
  assert.equal(state.current.key, '2');
});

test('limites da fila por pessoa e no total', () => {
  let state = add(start(), { item: song('0'), now: 0 });
  for (let i = 1; i <= GNOME.maxPerPlayer; i++) state = add(state, { item: song(`a${i}`), now: 0 });
  assert.equal(getAddProblem(state, 'ana'), 'tooMany');
  assert.equal(getAddProblem(state, 'bia'), null);
  assert.equal(add(state, { item: song('extra'), now: 0 }), state);
  const full = { ...state, queue: Array.from({ length: GNOME.maxQueue }, (_, i) => song(`q${i}`, `p${i}`)) };
  assert.equal(getAddProblem(full, 'bia'), 'full');
  assert.equal(getAddProblem(null, 'bia'), 'missing');
});

test('pausar congela o ponto e continuar volta dele', () => {
  let state = add(start(), { item: song('1'), now: 0 });
  const { startedAt } = state.current;
  state = setPaused(state, { key: '1', isPaused: true, now: startedAt + 30000 });
  assert.equal(getPosition(state.current, 999999), 30);
  state = setPaused(state, { key: '1', isPaused: false, now: 500000 });
  assert.equal(getPosition(state.current, 505000), 35);
});

test('controla quem escolheu, ou qualquer um se a pessoa saiu', () => {
  const state = add(start(), { item: song('1', 'bia'), now: 0 });
  assert.equal(canControl(state, 'bia', everyone), true);
  assert.equal(canControl(state, 'ana', everyone), false);
  assert.equal(canControl(state, 'ana', (id) => id !== 'bia'), true);
  assert.equal(canDismiss(state, 'bia', everyone), false, 'tocando, não vai embora');
  assert.equal(canDismiss(start(), 'ana', everyone), true);
  assert.equal(canDismiss(start(), 'bia', everyone), false);
});

test('só tira da fila o que é seu', () => {
  let state = add(start(), { item: song('1'), now: 0 });
  state = add(state, { item: song('2', 'bia'), now: 0 });
  assert.equal(removeFromQueue(state, { key: '2', playerId: 'ana' }), state);
  assert.equal(removeFromQueue(state, { key: '2', playerId: 'bia' }).queue.length, 0);
});

test('sabe quando a música passou do fim', () => {
  let state = add(start(), { item: song('1'), now: 0 });
  assert.equal(isOver(state.current, 1e9), false, 'sem duração não dá para saber');
  state = setDuration(state, { key: '1', duration: 60 });
  assert.equal(isOver(state.current, state.current.startedAt + 61000), false);
  assert.equal(isOver(state.current, state.current.startedAt + 64000), true);
});

test('ida e volta do banco, e dados estranhos descartados', () => {
  let state = start();
  for (const key of [createKey(1000), createKey(2000), createKey(3000)]) state = add(state, { item: song(key), now: 5 });
  assert.deepEqual(fromDatabase(JSON.parse(JSON.stringify(toDatabase(state)))), state);
  assert.equal(fromDatabase(null), null);
  assert.equal(fromDatabase({ followId: 'ana', x: 'a', y: 1 }), null);
  const odd = fromDatabase({
    followId: 'ana', x: 1, y: 1, current: { key: 'k', videoId: '"><script>', byId: 'x', startedAt: 1 },
    queue: { a: 'texto', b: { videoId: ID, byId: 'x', title: 5 } },
  });
  assert.equal(odd.current, null);
  assert.deepEqual(odd.queue.map(({ key, title }) => [key, title]), [['b', 'Sem título']]);
});

test('o gnomo segue pelo mesmo caminho, sem encostar, e fica se a pessoa some', () => {
  const gnome = new Gnome({ x: 0, y: 0 });
  const owner = { id: 'ana', x: 0, y: 0 };
  const walk = (dx, dy, frames) => {
    for (let i = 0; i < frames; i++) {
      owner.x += dx;
      owner.y += dy;
      gnome.update(1 / 60, owner);
    }
  };
  walk(1.4, 0, 60);
  walk(0, 1.4, 12);
  assert.ok(gnome.y < 1, 'na esquina, ainda vem pela horizontal');
  walk(0, 0, 120);
  const gap = Math.hypot(owner.x - gnome.x, owner.y - gnome.y);
  assert.ok(gap <= GNOME.followDistance + 1 && gap > 8, `distância ${gap}`);
  assert.equal(gnome.isMoving, false);
  const { x, y } = gnome;
  gnome.update(1 / 60, null);
  assert.deepEqual([gnome.x, gnome.y], [x, y]);
  owner.x += 1000;
  gnome.update(1 / 60, owner);
  assert.ok(Math.abs(owner.x - gnome.x) < 40, 'longe demais: aparece perto');
});

test('a tela cabe na página e não tapa o gnomo', () => {
  const page = { width: 1440, height: 900 };
  const at = (x, y) => ({ head: { x, y: y - 138 }, feet: { x, y: y + 18 } });
  const small = { width: 362, height: 270 };
  const large = { width: 620, height: 420 };
  assert.deepEqual(choosePlace(at(720, 500), small, page), { left: 539, top: 92 }, 'acima');
  assert.equal(choosePlace(at(720, 200), small, page).top, 218, 'sem espaço acima, fica abaixo');
  const side = choosePlace(at(740, 500), large, page);
  assert.ok(side.left + large.width < 740, 'a grande vai para o lado');
  for (const [x, y] of [[-900, 100], [3000, 3000], [10, 890]]) {
    const { left, top } = choosePlace(at(x, y), small, page);
    assert.ok(left >= 0 && top >= 0 && left + 362 <= 1440 && top + 270 <= 900);
  }
});

test('ajustes salvos estranhos voltam ao padrão', () => {
  assert.deepEqual(sanitizeMusicSettings(null), DEFAULT_MUSIC_SETTINGS);
  assert.deepEqual(sanitizeMusicSettings({ volume: 9, isMuted: 'sim' }), DEFAULT_MUSIC_SETTINGS);
  assert.equal(sanitizeMusicSettings({ volume: 0.2 }).volume, 0.2);
});
