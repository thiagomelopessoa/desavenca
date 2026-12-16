// import.meta.glob devolve uma lista vazia quando o arquivo não existe. Um
// import comum quebraria o jogo de quem baixou o projeto sem ter as chaves.
const configModules = import.meta.glob('../config/firebase.config.js');

// Devolve { firebaseConfig, authEmulatorUrl } ou null se não estiver configurado.
export async function loadFirebaseSettings() {
  const [loadModule] = Object.values(configModules);
  if (!loadModule) return null;

  const { firebaseConfig, authEmulatorUrl } = await loadModule();
  const isComplete = firebaseConfig?.apiKey && firebaseConfig.databaseURL;
  if (!isComplete || JSON.stringify(firebaseConfig).includes('COLE_AQUI')) {
    console.warn('src/config/firebase.config.js está incompleto. Jogando sem multiplayer.');
    return null;
  }
  return { firebaseConfig, authEmulatorUrl };
}
