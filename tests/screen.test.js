import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCaptureErrorMessage, isUserCancel } from '../src/screen/screenCapture.js';
import { planViewers } from '../src/screen/ScreenShare.js';
import { clampPosition } from '../src/ui/ScreenWindow.js';

test('a tela vai para quem chegou perto e sai de quem se afastou', () => {
  assert.deepEqual(planViewers(['a', 'b'], ['b', 'c']), { toCall: ['a'], toHangUp: ['c'] });
  assert.deepEqual(planViewers([], []), { toCall: [], toHangUp: [] });
});

test('cancelar o seletor não é erro, mas bloqueio do sistema é', () => {
  const cancel = { name: 'NotAllowedError', message: 'Permission denied' };
  const blocked = { name: 'NotAllowedError', message: 'Permission denied by system' };
  assert.equal(isUserCancel(cancel), true);
  assert.equal(isUserCancel(blocked), false);
  assert.equal(isUserCancel({ name: 'NotReadableError', message: '' }), false);
  assert.match(getCaptureErrorMessage(blocked), /sistema/);
});

test('a janela flutuante nunca some da página', () => {
  const page = { width: 1000, height: 600 };
  assert.deepEqual(clampPosition({ left: 100, top: 50 }, 480, page), { left: 100, top: 50 });
  assert.deepEqual(clampPosition({ left: -9999, top: -50 }, 480, page), { left: -400, top: 0 });
  assert.deepEqual(clampPosition({ left: 9999, top: 9999 }, 480, page), { left: 920, top: 520 });
});
