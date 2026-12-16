import { MAX_NAME_LENGTH } from '../config/constants.js';

// Tira espaços sobrando e caracteres invisíveis.
export function cleanPlayerName(rawName) {
  return rawName.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
}

// Devolve a mensagem de erro, ou null se o nome serve.
export function getNameError(name) {
  if (name.length === 0) return 'Até os mortos têm nome. Escreva o seu.';
  // [...name] conta letras de verdade; .length contaria um emoji como dois.
  if ([...name].length > MAX_NAME_LENGTH) {
    return `Esse nome não cabe na lápide. Use até ${MAX_NAME_LENGTH} letras.`;
  }
  return null;
}
