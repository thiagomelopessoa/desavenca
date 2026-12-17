import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VOICE } from '../src/config/constants.js';
import { SpeakingDetector, toMeter } from '../src/voice/audioLevel.js';
import { toIceServers } from '../src/voice/iceServers.js';
import { choosePeers, getProximityVolume } from '../src/voice/proximity.js';
import {
  createConstraints, DEFAULT_VOICE_SETTINGS, getKeyName, isAllowedPushKey, sanitizeVoiceSettings,
} from '../src/voice/voiceSettings.js';

test('o volume cai com a distância e some depois do raio', () => {
  assert.equal(getProximityVolume(0), 1);
  assert.equal(getProximityVolume(VOICE.fullVolumeDistance), 1);
  assert.equal(getProximityVolume(VOICE.hearingDistance), 0);
  assert.equal(getProximityVolume(9999), 0);
  let previous = 1;
  for (let distance = VOICE.fullVolumeDistance; distance <= VOICE.hearingDistance; distance += 4) {
    const volume = getProximityVolume(distance);
    assert.ok(volume <= previous && volume >= 0);
    previous = volume;
  }
});

test('liga só para quem está perto, sem ficar indeciso na fronteira', () => {
  const between = (VOICE.connectDistance + VOICE.disconnectDistance) / 2;
  const distances = new Map([['perto', 10], ['fronteira', between], ['longe', 2000]]);
  assert.deepEqual(choosePeers(distances, new Set()), ['perto']);
  assert.deepEqual(choosePeers(distances, new Set(['fronteira'])), ['perto', 'fronteira']);
  assert.deepEqual(choosePeers(distances, new Set(['longe'])), ['perto']);
});

test('respeita o limite da malha e escolhe os mais próximos', () => {
  const distances = new Map(Array.from({ length: 12 }, (_, i) => [`p${i}`, 120 - i * 10]));
  const chosen = choosePeers(distances, new Set());
  assert.equal(chosen.length, VOICE.maxPeers);
  assert.equal(chosen[0], 'p11');
});

test('o medidor vai de 0 a 1 em escala de decibéis', () => {
  assert.equal(toMeter(0), 0);
  assert.equal(toMeter(1), 1);
  assert.equal(toMeter(0.00001), 0);
  assert.ok(Math.abs(toMeter(0.0316) - 0.5) < 0.01); // -30 dB fica no meio
});

test('o indicador de fala não pisca entre sílabas', () => {
  const detector = new SpeakingDetector();
  assert.equal(detector.update(0, 0), false);
  assert.equal(detector.update(0.2, 100), true);
  assert.equal(detector.update(0, 300), true);
  assert.equal(detector.update(0, 900), false);
});

test('configurações salvas estranhas voltam ao padrão', () => {
  assert.deepEqual(sanitizeVoiceSettings(null), DEFAULT_VOICE_SETTINGS);
  assert.deepEqual(
    sanitizeVoiceSettings({ volume: 7, mode: 'grito', pushKey: 'KeyW', noiseSuppression: 'sim', extra: 1 }),
    DEFAULT_VOICE_SETTINGS,
  );
  const saved = { ...DEFAULT_VOICE_SETTINGS, volume: 0, mode: 'push', pushKey: 'Space', echoCancellation: false };
  assert.deepEqual(sanitizeVoiceSettings(saved), saved);
});

test('as opções chegam ao getUserMedia', () => {
  const { audio } = createConstraints({ ...DEFAULT_VOICE_SETTINGS, noiseSuppression: false });
  assert.equal(audio.noiseSuppression, false);
  assert.equal(audio.echoCancellation, true);
  assert.equal('deviceId' in audio, false);
  const chosen = createConstraints({ ...DEFAULT_VOICE_SETTINGS, microphoneId: 'abc' });
  assert.deepEqual(chosen.audio.deviceId, { exact: 'abc' });
});

test('a tecla de falar não pode roubar as de andar', () => {
  assert.equal(isAllowedPushKey('KeyA'), false);
  assert.equal(isAllowedPushKey(''), false);
  assert.equal(isAllowedPushKey('KeyV'), true);
  assert.equal(getKeyName('KeyV'), 'V');
  assert.equal(getKeyName('Space'), 'Espaço');
});

test('a lista de servidores aceita o TURN preenchido e ignora o modelo', () => {
  const turn = { urls: 'turn:exemplo.com:80', username: 'a', credential: 'b' };
  assert.deepEqual(toIceServers([turn]).slice(1), [turn]);
  assert.equal(toIceServers([{ urls: ['turn:x:80', 'turns:x:443'], username: 'a', credential: 'b' }]).length, 2);
  for (const bad of [undefined, 'texto', [null], [{}], [{ urls: 'http://x' }], [{ ...turn, credential: 'COLE_AQUI' }]]) {
    assert.equal(toIceServers(bad).length, 1);
  }
});
