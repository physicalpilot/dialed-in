/* Dialed In: talks to Firebase Realtime Database.
   Data layout:
     rooms/ABCD/peers/<uid>  one entry per player in the room, removed when they disconnect
     rooms/ABCD/game         the shared game state, written by the host
     rooms/ABCD/updated      last time anyone joined or the game changed (old rooms get cleaned up)
   `fb` is the set of Firebase functions, passed in so tests can use the npm package. */

const STALE_MS = 12 * 60 * 60 * 1000; // rooms untouched for 12 hours can be deleted

function clean(v) { return v === undefined ? null : JSON.parse(JSON.stringify(v)); }

export async function createBackend(fb, { auth, db }) {
  const cred = await fb.signInAnonymously(auth);
  const uid = cred.user.uid;

  async function roomExists(code) {
    const s = await fb.get(fb.ref(db, `rooms/${code}`));
    if (!s.exists()) return false;
    const v = s.val() || {};
    const fresh = typeof v.updated === "number" ? Date.now() - v.updated < STALE_MS : true;
    return fresh && !!(v.peers || v.game);
  }

  async function cleanup() {
    const q = fb.query(fb.ref(db, "rooms"), fb.orderByChild("updated"), fb.endAt(Date.now() - STALE_MS), fb.limitToFirst(25));
    const s = await fb.get(q);
    const jobs = [];
    s.forEach(c => { jobs.push(fb.remove(c.ref)); });
    await Promise.allSettled(jobs);
  }

  async function join(code, presence, onState, onLost) {
    const roomRef = fb.ref(db, `rooms/${code}`);
    const meRef = fb.ref(db, `rooms/${code}/peers/${uid}`);
    const current = clean(presence) || {};
    let alive = true;

    const touch = () => fb.set(fb.ref(db, `rooms/${code}/updated`), fb.serverTimestamp()).catch(() => {});

    // Every time the connection comes back (phone unlocked, wifi switched), put us back in the room.
    const offConn = fb.onValue(fb.ref(db, ".info/connected"), async snap => {
      if (!alive || snap.val() !== true) return;
      try {
        await fb.onDisconnect(meRef).remove();
        await fb.set(meRef, current);
        touch();
      } catch (e) { /* a later reconnect will try again */ }
    });

    const offRoom = fb.onValue(roomRef, snap => {
      if (!alive) return;
      const v = snap.val() || {};
      onState({ peers: v.peers || {}, game: v.game || null });
    }, err => {
      if (!alive) return;
      alive = false;
      onLost && onLost(err);
    });

    // Write our presence now too, so we show up even before .info/connected fires.
    await fb.set(meRef, current);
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
      _drop() { alive = false; offConn(); offRoom(); },
      async leave() {
        alive = false;
        offConn(); offRoom();
        try { await fb.onDisconnect(meRef).cancel(); } catch (e) {}
        await fb.remove(meRef);
      }
    };
  }

  return { uid, roomExists, cleanup, join };
}
