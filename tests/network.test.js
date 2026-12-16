import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INTERPOLATION_DELAY_MS, SEND_INTERVAL_MS } from '../src/config/constants.js';
import { isValidAvatarUrl } from '../src/editor/avatarFormat.js';
import { RemotePlayer } from '../src/entities/RemotePlayer.js';
import { sanitizePlayerData } from '../src/network/playerData.js';
import { PositionSender } from '../src/network/PositionSender.js';

const at = (x, isMoving = true) => ({ x, y: 50, direction: 'right', isMoving });

// Cabeçalho de PNG com o tamanho pedido. Basta para a verificação.
function createPngUrl(width, height) {
  const bytes = Buffer.alloc(33);
  bytes.write('\x89PNG\r\n\x1a\n', 0, 'latin1');
  bytes.write('IHDR', 12, 'latin1');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return `data:image/png;base64,${bytes.toString('base64')}`;
}

test('envia no máximo um pacote por intervalo', () => {
  const sender = new PositionSender();
  let sent = 0;
  for (let frame = 0; frame < 60; frame++) {
    if (sender.getPatch(at(frame), frame * (1000 / 60))) sent++;
  }
  assert.ok(sent >= 8 && sent <= 1000 / SEND_INTERVAL_MS, `enviou ${sent}`);
});

test('parado não envia, e só manda o que mudou', () => {
  const sender = new PositionSender();
  sender.reset(at(10));
  assert.equal(sender.getPatch(at(10), 5000), null);
  assert.deepEqual(sender.getPatch(at(12), 6000), { x: 12 });
});

test('a parada final sai mesmo se caiu dentro do intervalo', () => {
  const sender = new PositionSender();
  sender.getPatch(at(10), 0);
  assert.equal(sender.getPatch(at(14, false), 30), null);
  assert.deepEqual(sender.getPatch(at(14, false), SEND_INTERVAL_MS), { x: 14, isMoving: false });
});

test('a interpolação desliza entre duas posições', () => {
  const player = new RemotePlayer(at(0), 0);
  player.receive(at(10), 100);
  player.update(0.016, 50 + INTERPOLATION_DELAY_MS);
  assert.equal(player.x, 5);
  assert.equal(player.isMoving, true);
  player.update(0.016, 100 + INTERPOLATION_DELAY_MS);
  assert.equal(player.x, 10);
});

test('depois de muito tempo parado, começa a andar sem salto', () => {
  const player = new RemotePlayer(at(0, false), 0);
  player.receive(at(9), 10000);
  let previous = 0;
  for (let now = 10000; now <= 10400; now += 16) {
    player.update(0.016, now);
    assert.ok(player.x - previous < 2.5, `saltou ${player.x - previous} px`);
    previous = player.x;
  }
  assert.equal(player.x, 9);
});

test('distância grande é teleporte, e silêncio faz parar de marchar', () => {
  const player = new RemotePlayer(at(0), 0);
  player.receive(at(500), 100);
  player.update(0.016, 101);
  assert.equal(player.x, 500);
  player.update(0.016, 5000);
  assert.equal(player.isMoving, false);
});

test('dados estranhos da rede são recusados ou corrigidos', () => {
  for (const bad of [null, 'oi', {}, { ...at(1), name: '' }, { ...at(1), name: 'a'.repeat(99) }]) {
    assert.equal(sanitizePlayerData(bad), null);
  }
  assert.equal(sanitizePlayerData({ ...at(Number.NaN), name: 'Ana' }), null);

  const fixed = sanitizePlayerData({ ...at(1), name: ' Ana ', direction: 'lado', avatar: 'javascript:1' });
  assert.deepEqual(fixed, { name: 'Ana', x: 1, y: 50, direction: 'down', isMoving: true, avatar: null });
});

test('só aceita avatar PNG de 32x32', () => {
  assert.equal(isValidAvatarUrl(createPngUrl(32, 32)), true);
  assert.equal(isValidAvatarUrl(createPngUrl(20000, 20000)), false);
  assert.equal(isValidAvatarUrl('data:image/png;base64,!!!!'), false);
  assert.equal(isValidAvatarUrl('data:image/svg+xml;base64,AAAA'), false);
  assert.equal(isValidAvatarUrl(createPngUrl(32, 32) + 'A'.repeat(12000)), false);
  assert.equal(isValidAvatarUrl(undefined), false);
});
