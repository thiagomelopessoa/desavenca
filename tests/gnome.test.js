import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GNOME } from '../src/config/constants.js';
import { Gnome } from '../src/entities/Gnome.js';
import {
  add, advance, answerOffer, canControl, canDismiss, createKey, expireOffer, fromDatabase,
  getAddProblem, getOfferSeconds, getPosition, isOver, makeOffer, removeFromQueue, setDuration, setPaused, summon, toDatabase,
} from '../src/gnome/gnomeState.js';
import { DEFAULT_MUSIC_SETTINGS, sanitizeMusicSettings } from '../src/gnome/musicSettings.js';
import { chooseNext, getArtist, getSongName } from '../src/gnome/suggestion.js';
import {
  addSaved, decodeEntities, findSaved, getProblem, looksLikeLink, normalizeQuery, readResults,
} from '../src/gnome/videoSearch.js';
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
  assert.deepEqual(sanitizeMusicSettings({ volume: 9, isLarge: 'sim', isMuted: true }), DEFAULT_MUSIC_SETTINGS);
  assert.equal(sanitizeMusicSettings({ volume: 0.2 }).volume, 0.2);
});

test('separa pesquisa de link que não serve', () => {
  for (const text of ['matue anos luz', 'AC/DC back in black', 'mr. robot', 'feat. alguém']) {
    assert.equal(looksLikeLink(text), false, text);
  }
  for (const text of ['https://exemplo.com/x', 'www.exemplo.com', 'open.spotify.com/track/1']) {
    assert.equal(looksLikeLink(text), true, text);
  }
  assert.equal(normalizeQuery('  Matuê   ANOS luz '), 'matuê anos luz');
});

test('lê os resultados e descarta o que não é vídeo', () => {
  const results = readResults({
    items: [
      { id: { videoId: ID }, snippet: { title: 'Tom &amp; Jerry &#39;ao vivo&#39; &lt;b&gt;', channelTitle: 'Canal' } },
      { id: { channelId: 'x' }, snippet: { title: 'canal' } },
      { id: { videoId: '"><script>' }, snippet: { title: 'ruim' } },
    ],
  });
  assert.deepEqual(results, [{ videoId: ID, title: "Tom & Jerry 'ao vivo' <b>", channel: 'Canal' }]);
  assert.deepEqual(readResults({}), []);
  assert.equal(decodeEntities('&amp;lt; &nada; &#999999999;'), '&lt; &nada; &#999999999;');
});

test('explica por que a pesquisa falhou', () => {
  const body = (reason) => ({ error: { errors: [{ reason }] } });
  assert.equal(getProblem(403, body('quotaExceeded')), 'gnomeSearchLimit');
  assert.equal(getProblem(429, body('rateLimitExceeded')), 'gnomeSearchLimit');
  assert.equal(getProblem(403, body('forbidden')), 'gnomeSearchRefused');
  assert.equal(getProblem(400, body('badRequest')), 'gnomeSearchRefused');
  assert.equal(getProblem(500, null), 'gnomeNoAnswer');
});

test('lembra pesquisas por um dia, até o limite', () => {
  let saved = addSaved([], { query: 'a', savedAt: 0, results: ['x'] });
  assert.deepEqual(findSaved(saved, 'a', GNOME.searchMemoryMs - 1), ['x']);
  assert.equal(findSaved(saved, 'a', GNOME.searchMemoryMs), null);
  assert.equal(findSaved(saved, 'b', 0), null);
  for (let i = 0; i < 50; i++) saved = addSaved(saved, { query: String(i), savedAt: 0, results: [] });
  assert.equal(saved.length, GNOME.searchMemorySize);
  assert.equal(addSaved(saved, { query: '49', savedAt: 1, results: [] }).length, saved.length);
});

test('descobre artista e música pelos formatos comuns', () => {
  assert.equal(getArtist({ title: 'Anos Luz', channel: 'Matuê - Topic' }), 'Matuê');
  assert.equal(getArtist({ title: 'Matuê - Anos Luz 🌠', channel: '30PRAUM' }), 'Matuê');
  assert.equal(getArtist({ title: 'Hello', channel: 'AdeleVEVO' }), 'Adele');
  assert.equal(getArtist({ title: 'Spring', channel: 'Blender Studio' }), 'Blender Studio');
  assert.equal(getSongName('Matuê - Anos Luz 🌠 (Clipe Oficial)'), 'anos luz');
  assert.equal(getSongName('Máquina do Tempo [Áudio]'), 'maquina do tempo');
});

test('não sugere o que já tocou, nem em outra gravação', () => {
  const results = [
    { videoId: 'a', title: 'Matuê - ANOS LUZ (Ao Vivo)' },
    { videoId: 'b', title: 'Matuê - Kenny G' },
    { videoId: 'c', title: 'Matuê - Máquina do Tempo' },
  ];
  const first = { videoId: 'x', title: 'Anos Luz' };
  assert.equal(chooseNext(results, [first]).videoId, 'b');
  assert.equal(chooseNext(results, [first, results[1]]).videoId, 'c');
  assert.equal(chooseNext(results, [first, results[1], results[2]]), null);
  assert.equal(chooseNext([], []), null);
});

test('a sugestão só aparece no silêncio e só o dono responde', () => {
  const now = 1000;
  const item = song('s');
  let state = makeOffer(start(), { item, now });
  assert.equal(state.offer.key, 's');
  assert.equal(makeOffer(state, { item: song('t'), now }), state, 'uma por vez');
  assert.deepEqual(fromDatabase(JSON.parse(JSON.stringify(toDatabase(state)))), state);
  const asBia = { key: 's', playerId: 'bia', isAccepted: true, now };
  assert.equal(answerOffer(state, asBia), state);
  assert.equal(answerOffer(state, { ...asBia, playerId: 'ana', isAccepted: false }).offer, null);
  const accepted = answerOffer(state, { ...asBia, playerId: 'ana' });
  assert.equal(accepted.current.key, 's');
  assert.equal(accepted.current.askedAt, undefined);
  assert.equal(accepted.offer, null);

  const busy = add(start(), { item: song('1'), now });
  assert.equal(makeOffer(busy, { item, now }), busy);
  assert.equal(makeOffer(start(), { item: song('s', 'bia'), now }).offer, null, 'ele não segue a Bia');
  state = add(state, { item: song('2', 'bia'), now });
  assert.equal(state.offer, null, 'um pedido vale mais que a sugestão');
  assert.equal(state.current.key, '2');
});

test('a sugestão vence sozinha', () => {
  const state = makeOffer(start(), { item: song('s'), now: 1000 });
  assert.equal(getOfferSeconds(state.offer, 1000), 15);
  assert.equal(expireOffer(state, { key: 's', now: 15000 }), state);
  assert.equal(expireOffer(state, { key: 's', now: 1000 + GNOME.offerMs }).offer, null);
});
