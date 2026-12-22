/* Dialed In: talks to Firebase Realtime Database.
   Data layout:
     rooms/ABCD/peers/<uid>  one entry per player in the room, removed when they disconnect
     rooms/ABCD/game         the shared game state, written by the host
     rooms/ABCD/updated      last time anyone joined or the game changed
   Cleanup:
     - When the last player leaves or closes the page, the whole room is deleted.
       (While a player is alone in a room, Firebase is told to clear the room's game and
       player entry if they disconnect, which leaves nothing behind.)
     - Backup: when a new room gets the same code as an empty room or one untouched
       for 12 hours, the old one is cleared first.
   `fb` is the set of Firebase functions, passed in so tests can use the npm package. */

const STALE_MS = 12 * 60 * 60 * 1000;

function clean(v) { return v === undefined ? null : JSON.parse(JSON.stringify(v)); }

export async function createBackend(fb, { auth, db }) {
  const cred = await fb.signInAnonymously(auth);
  const uid = cred.user.uid;

  // Firebase tells each phone how far its clock is from the server's, so timers match on every phone.
  let offset = 0;
  fb.onValue(fb.ref(db, ".info/serverTimeOffset"), s => { offset = Number(s.val()) || 0; });
  const serverNow = () => Date.now() + offset;

  async function roomExists(code) {
    const s = await fb.get(fb.ref(db, `rooms/${code}`));
    if (!s.exists()) return false;
    const v = s.val() || {};
    const fresh = typeof v.updated === "number" ? serverNow() - v.updated < STALE_MS : true;
    return fresh && !!v.peers;
  }

  // Is this room still running with us in it (or in its game)? Used for the Rejoin button.
  async function wasIn(code) {
    const s = await fb.get(fb.ref(db, `rooms/${code}`));
    if (!s.exists()) return false;
    const v = s.val() || {};
    const fresh = typeof v.updated === "number" ? serverNow() - v.updated < STALE_MS : true;
    if (!fresh || !v.peers) return false;
    if (v.game && v.game.phase === "over") return false;
    return !!(v.peers[uid] || (v.game && v.game.scores && uid in v.game.scores));
  }

  // Before starting a room on this code, clear anything left from an old game on it.
  // (The database rules don't let anyone list rooms, so this only looks at the one code.)
  async function clearOld(code) {
    const roomRef = fb.ref(db, `rooms/${code}`);
    const s = await fb.get(roomRef);
    if (!s.exists()) return;
    const v = s.val() || {};
    if (typeof v.updated === "number" && serverNow() - v.updated > STALE_MS) await fb.remove(roomRef);
    else if (!v.peers) await fb.update(roomRef, { game: null, updated: null });
  }

  async function join(code, presence, onState, onLost) {
    const roomRef = fb.ref(db, `rooms/${code}`);
    const meRef = fb.ref(db, `rooms/${code}/peers/${uid}`);
    const current = clean(presence) || {};
    let alive = true, connected = false, loaded = false, peers = {}, alone = null;

    const touch = () => fb.set(fb.ref(db, `rooms/${code}/updated`), fb.serverTimestamp()).catch(() => {});

    // What Firebase should do if this phone drops off: always remove our player entry,
    // and if we're the only one left, clear the game too so the room disappears.
    const gameRef = fb.ref(db, `rooms/${code}/game`), updRef = fb.ref(db, `rooms/${code}/updated`);
    const wipe = () => ({ [`peers/${uid}`]: null, game: null, updated: null });
    let chain = Promise.resolve();
    function armDisconnect(force) {
      // Until the room has loaded we don't know who else is here, so never assume we're alone.
      const nowAlone = loaded && Object.keys(peers).every(k => k === uid);
      if (!force && nowAlone === alone) return chain;
      alone = nowAlone;
      chain = chain.then(async () => {
        if (!alive) return;
        if (force) await fb.onDisconnect(meRef).remove();   // our own entry always goes
        if (alone) { await fb.onDisconnect(gameRef).remove(); await fb.onDisconnect(updRef).remove(); }
        else { await fb.onDisconnect(gameRef).cancel(); await fb.onDisconnect(updRef).cancel(); }
      }).catch(() => {});
      return chain;
    }

    const offConn = fb.onValue(fb.ref(db, ".info/connected"), async snap => {
      connected = snap.val() === true;
      if (!alive || !connected) return;
      try {
        await fb.set(meRef, current);
        await armDisconnect(true);
        touch();
      } catch (e) { /* a later reconnect will try again */ }
    });

    const offRoom = fb.onValue(roomRef, snap => {
      if (!alive) return;
      const v = snap.val() || {};
      peers = v.peers || {}; loaded = true;
      // If the room vanished under us while we're still here, put ourselves back.
      if (connected && !peers[uid]) { fb.set(meRef, current).catch(() => {}); peers = { ...peers, [uid]: current }; }
      armDisconnect(false);
      onState({ peers, game: v.game || null });
    }, err => {
      if (!alive) return;
      stop();
      onLost && onLost(err);
    });

    function stop() { alive = false; offConn(); offRoom(); }

    await fb.set(meRef, current);
    fb.onDisconnect(meRef).remove().catch(() => {});   // also queued here, in case the connected event came first
    touch();

    return {
      presence(patch) {
        const p = clean(patch);
        for (const k in p) { if (p[k] === null) delete current[k]; else current[k] = p[k]; }
        return fb.update(meRef, p);
      },
      setGame(g) {
        return fb.update(roomRef, { game: clean(g), updated: fb.serverTimestamp() });
      },
      // Test helper: stop listening without telling the server, like a closed tab.
      _drop() { stop(); },
      async leave() {
        const lastOne = Object.keys(peers).every(k => k === uid);
        stop();
        await chain;
        try { await fb.onDisconnect(gameRef).cancel(); await fb.onDisconnect(updRef).cancel(); await fb.onDisconnect(meRef).cancel(); } catch (e) {}
        if (lastOne) await fb.update(roomRef, wipe());   // last one out: the room is gone
        else await fb.remove(meRef);
      }
    };
  }

  return { uid, serverNow, roomExists, wasIn, clearOld, join };
}
