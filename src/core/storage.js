// localStorage pode lançar erro (modo privado, cota cheia, bloqueio por política).
// O jogo continua funcionando sem ele, só não lembra das coisas.

export function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
