import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import {
  getDatabase, onChildAdded, onChildChanged, onChildRemoved, onDisconnect, onValue, ref, remove,
  runTransaction, set, update,
} from 'firebase/database';

// Único arquivo que conhece o Firebase. Cada mapa é uma "sala":
//   maps/{mapa}/players/{jogador} = { name, x, y, direction, isMoving, avatar }
//   maps/{mapa}/gnome = o gnomo musical, ver gnome/gnomeState.js
// Só ouvimos a sala em que estamos, então quem está em outro mapa não gasta
// nossa conexão.
export class FirebaseRooms {
  // Entra com uma conta anônima. As regras do banco usam esse uid para garantir
  // que ninguém mexa no personagem dos outros.
  static async connect({ firebaseConfig, authEmulatorUrl }) {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    if (authEmulatorUrl) connectAuthEmulator(auth, authEmulatorUrl, { disableWarnings: true });
    const { user } = await signInAnonymously(auth);
    return new FirebaseRooms(getDatabase(app), user.uid);
  }

  constructor(database, uid) {
    this.database = database;
    // Abas do mesmo navegador têm o mesmo uid. O final sorteado faz de cada uma
    // um jogador diferente.
    this.playerId = `${uid}_${Math.random().toString(36).slice(2, 10)}`;
    this.selfRef = null;
    this.selfData = null;
    this.unsubscribers = [];
    this.onError = () => {};
    this.gnomeRef = null;
    this.clockOffset = 0;
    onValue(ref(database, '.info/serverTimeOffset'), (snapshot) => {
      this.clockOffset = snapshot.val() ?? 0;
    });
  }

  // Avisa true ou false sempre que a conexão cai ou volta.
  onConnectionChange(listener) {
    onValue(ref(this.database, '.info/connected'), (snapshot) => {
      const isConnected = snapshot.val() === true;
      // Se a rede caiu, o servidor já apagou nosso personagem: publica de novo.
      if (isConnected && this.selfRef) this.publish();
      listener(isConnected);
    });
  }

  // Relógio do servidor, igual para todos mesmo se o do computador estiver errado.
  now() {
    return Date.now() + this.clockOffset;
  }

  // handlers: onJoin(id, data), onChange(id, data), onLeave(id),
  //           onGnome(dados ou null), onGnomeError(error)
  enter(mapId, data, handlers) {
    this.leave();
    const playersPath = `maps/${mapId}/players`;
    this.selfRef = ref(this.database, `${playersPath}/${this.playerId}`);
    this.selfData = { ...data };
    this.publish();

    const playersRef = ref(this.database, playersPath);
    this.gnomeRef = ref(this.database, `maps/${mapId}/gnome`);
    const forOthers = (callback) => (snapshot) => {
      if (snapshot.key !== this.playerId) callback(snapshot.key, snapshot.val());
    };
    const fail = (error) => this.onError(error);
    this.unsubscribers = [
      onChildAdded(playersRef, forOthers(handlers.onJoin), fail),
      onChildChanged(playersRef, forOthers(handlers.onChange), fail),
      onChildRemoved(playersRef, forOthers(handlers.onLeave), fail),
      // Erro à parte: sem as regras do gnomo publicadas, o resto segue funcionando.
      onValue(this.gnomeRef, (snapshot) => handlers.onGnome(snapshot.val()), handlers.onGnomeError),
    ];
  }

  publish() {
    // onDisconnect fica guardado NO SERVIDOR: mesmo se o navegador travar ou a
    // internet cair, ele apaga o personagem. Vai antes do set de propósito,
    // para não existir um instante sem essa garantia.
    const promises = [onDisconnect(this.selfRef).remove(), set(this.selfRef, this.selfData)];
    Promise.all(promises).catch((error) => this.onError(error));
  }

  // Envia só os campos que mudaram.
  update(patch) {
    if (!this.selfRef) return;
    Object.assign(this.selfData, patch);
    update(this.selfRef, patch).catch((error) => {
      // Depois de uma queda, um envio atrasado pode chegar antes do publish e
      // ser recusado. Não é problema: o publish manda tudo em seguida.
      console.warn('Envio recusado:', error.message);
    });
  }

  // Transação: se duas pessoas mexem juntas, o banco refaz a conta de uma delas
  // com o resultado da outra, e nenhuma escolha se perde.
  // change(dados) devolve os dados novos, ou undefined para desistir.
  changeGnome(change) {
    return runTransaction(this.gnomeRef, change);
  }

  leave() {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    if (!this.selfRef) return;
    const promises = [remove(this.selfRef), onDisconnect(this.selfRef).cancel()];
    Promise.all(promises).catch((error) => this.onError(error));
    this.selfRef = null;
  }
}
