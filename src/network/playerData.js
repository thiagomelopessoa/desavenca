import { isValidAvatarUrl } from '../editor/avatarFormat.js';
import { cleanPlayerName, getNameError } from '../ui/playerName.js';

const DIRECTIONS = ['up', 'down', 'left', 'right'];

// O que chega da rede foi escrito pelo computador de outra pessoa, então nunca
// é usado sem conferir. Devolve dados limpos, ou null se não dá para aproveitar.
export function sanitizePlayerData(data) {
  if (typeof data !== 'object' || data === null) return null;
  const { name, x, y, direction, isMoving, avatar } = data;
  if (typeof name !== 'string' || !Number.isFinite(x) || !Number.isFinite(y)) return null;

  const cleanName = cleanPlayerName(name);
  if (getNameError(cleanName)) return null;

  return {
    name: cleanName,
    x,
    y,
    direction: DIRECTIONS.includes(direction) ? direction : 'down',
    isMoving: isMoving === true,
    avatar: isValidAvatarUrl(avatar) ? avatar : null, // null = viajante padrão
  };
}
