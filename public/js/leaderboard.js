// חיבור ל-Firebase: כניסה אנונימית, שמירת תוצאה ולוח מובילים.
// ה-SDK נטען כמודולים מהרשת. אם הטעינה נכשלת, המשחק ממשיך בלי לוח.
import { firebaseConfig, FIREBASE_SDK } from "./firebase-config.js";
import { SCORING, STAGES } from "./content.js";

const TIMEOUT_MS = 10000;
const BOARD_SIZE = 20;

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

// אמולטור מקומי לבדיקות: רק ב-localhost ועם ?emulator בכתובת
function useEmulator() {
  const local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  return local && new URLSearchParams(location.search).has("emulator");
}

let connecting = null;

async function connect() {
  const [appMod, authMod, fs] = await Promise.all([
    import(`${FIREBASE_SDK}/firebase-app.js`),
    import(`${FIREBASE_SDK}/firebase-auth.js`),
    import(`${FIREBASE_SDK}/firebase-firestore.js`),
  ]);
  const app = appMod.initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);
  const db = fs.getFirestore(app);
  if (useEmulator()) {
    authMod.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    fs.connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  const cred = await authMod.signInAnonymously(auth);
  return { uid: cred.user.uid, db, fs };
}

// מחזיר את החיבור, או null אם אין חיבור
export function initFirebase() {
  if (!connecting) {
    connecting = withTimeout(connect(), TIMEOUT_MS).catch((err) => {
      console.warn("Firebase לא זמין, משחקים בלי לוח מובילים:", err?.message ?? err);
      connecting = null; // ננסה שוב בפעם הבאה
      return null;
    });
  }
  return connecting;
}

export async function currentUid() {
  const fb = await initFirebase();
  return fb?.uid ?? null;
}

// שמירה רק אם התוצאה גבוהה מהשיא הקיים
// מחזיר { status: "saved" | "notBetter" | "offline", best }
export async function saveScore(nickname, result) {
  const fb = await initFirebase();
  if (!fb) return { status: "offline", best: null };
  const { db, fs, uid } = fb;
  const data = {
    nickname,
    score: Math.max(0, Math.min(SCORING.maxScore, Math.round(result.score))),
    credits: Math.max(0, Math.min(SCORING.maxCredits, Math.round(result.credits))),
    stage: Math.max(1, Math.min(STAGES.length, Math.round(result.stage))),
  };
  try {
    return await withTimeout((async () => {
      const ref = fs.doc(db, "scores", uid);
      const snap = await fs.getDoc(ref);
      const prev = snap.exists() ? Number(snap.data().score) || 0 : null;
      if (prev !== null && data.score <= prev) return { status: "notBetter", best: prev };
      await fs.setDoc(ref, { ...data, updatedAt: fs.serverTimestamp() });
      return { status: "saved", best: data.score };
    })(), TIMEOUT_MS);
  } catch (err) {
    console.warn("שמירת התוצאה נכשלה:", err?.message ?? err);
    return { status: "offline", best: null };
  }
}

// 20 התוצאות הגבוהות. מחזיר { rows, uid } או null אם אין חיבור
export async function loadBoard() {
  const fb = await initFirebase();
  if (!fb) return null;
  const { db, fs, uid } = fb;
  try {
    const q = fs.query(fs.collection(db, "scores"), fs.orderBy("score", "desc"), fs.limit(BOARD_SIZE));
    const snap = await withTimeout(fs.getDocs(q), TIMEOUT_MS);
    const rows = snap.docs.map((d) => {
      const v = d.data();
      return {
        uid: d.id,
        nickname: String(v.nickname ?? ""),
        score: Number(v.score) || 0,
        credits: Number(v.credits) || 0,
      };
    });
    return { rows, uid };
  } catch (err) {
    console.warn("טעינת הלוח נכשלה:", err?.message ?? err);
    return null;
  }
}
