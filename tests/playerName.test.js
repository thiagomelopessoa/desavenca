import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanPlayerName, getNameError } from '../src/ui/playerName.js';

test('limpa espaços e caracteres invisíveis', () => {
  assert.equal(cleanPlayerName('  Conde \t  Sombrio​ '), 'Conde Sombrio');
});

test('recusa nome vazio e nome longo demais', () => {
  assert.ok(getNameError(cleanPlayerName('   ')));
  assert.ok(getNameError('a'.repeat(17)));
});

test('aceita acentos e o tamanho máximo', () => {
  assert.equal(getNameError('Açucena'), null);
  assert.equal(getNameError('ã'.repeat(16)), null);
});
