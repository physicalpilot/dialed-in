// Starts Firebase and hands the connection to the game (game.js).
// When you change any file, bump the ?v= number here and in index.html so phones load the new version.
// The Firebase SDK files are copied into vendor/ so the site doesn't depend on another CDN.
import { initializeApp } from "./vendor/firebase-app.js";
import { getAuth, signInAnonymously, connectAuthEmulator } from "./vendor/firebase-auth.js";
import {
  getDatabase, ref, get, set, update, remove, onValue, onDisconnect, serverTimestamp,
  query, orderByChild, endAt, limitToFirst, connectDatabaseEmulator
} from "./vendor/firebase-database.js";
import { firebaseConfig } from "./config.js?v=9";
import { createBackend } from "./backend.js?v=9";

const fb = { signInAnonymously, ref, get, set, update, remove, onValue, onDisconnect, serverTimestamp, query, orderByChild, endAt, limitToFirst };

async function boot() {
  // Optional local testing with the Firebase emulators: open http://localhost:PORT/?emulator
  const emu = new URLSearchParams(location.search).has("emulator") && ["localhost", "127.0.0.1"].includes(location.hostname);
  const config = emu
    ? { apiKey: "demo-key", projectId: "demo-dialedin", databaseURL: "http://127.0.0.1:9000?ns=demo-dialedin-default-rtdb" }
    : firebaseConfig;
  if (!emu && Object.values(config).some(v => String(v).includes("PASTE"))) return window.DialedIn.start(null, "config");

  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getDatabase(app);
  if (emu) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectDatabaseEmulator(db, "127.0.0.1", 9000);
  }
  try {
    const backend = await createBackend(fb, { auth, db });
    window.DialedIn.start(backend);
  } catch (e) {
    const code = String(e && e.code || "");
    window.DialedIn.start(null, /operation-not-allowed|admin-restricted/.test(code) ? "anon" : "net");
  }
}
boot();
