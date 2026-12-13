// בניית המסלול הקבוע. אותו מסלול בדיוק לכל השחקנים.
// אין שימוש באקראיות של הדפדפן: כל פיזור מגיע ממחולל עם זרע קבוע.
import {
  RULES, STAGES, SEMESTER_COURSES, SEMINARS,
  GENERAL_PER_SEMESTER, WORLDS_PER_SEMESTER,
} from "./content.js";

export const LANES = 3;

// מידות בעולם המשחק. רוחב נתיב = 1 יחידה
export const SIZES = {
  playerHalfW: 0.3,
  playerHalfH: 0.35,
  obstacleHalfW: 0.38,
  obstacleHalfH: 0.3,
  itemHalfW: 0.4,
  cardHalfH: { 2: 0.75, 4: 1.0 },
  smallHalfH: 0.35, // סיכום וקפה
  laneSwitchSeconds: 0.12,
};

const ROW_STEP = 3.2; // מרווח בין שורות בזמן רגיל
const ROW_STEP_EXAM = 2.6; // מרווח בתקופת מבחנים
const FIRST_ROW = 7; // מרחק ההתחלה עד השורה הראשונה

// מחולל מספרים דטרמיניסטי (mulberry32) עם זרע קבוע
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ציר הזמן: קטעים במהירות קבועה. המרחק הוא פונקציה של הזמן בלבד
export function buildTimeline() {
  const segs = [];
  let t = 0;
  let d = 0;
  const push = (dur, speed, stage, exam) => {
    segs.push({ t0: t, t1: t + dur, d0: d, speed, stage, exam });
    t += dur;
    d += dur * speed;
  };
  RULES.semesterSpeeds.forEach((v, s) => {
    push(RULES.semesterSeconds - RULES.examSeconds, v, s, false);
    push(RULES.examSeconds, v * RULES.examSpeedFactor, s, true);
  });
  push(RULES.ceremonySeconds, RULES.ceremonySpeed, STAGES.length - 1, false);
  return { segs, totalTime: t, totalDistance: d };
}

export const TIMELINE = buildTimeline();

export function segmentAt(t) {
  const segs = TIMELINE.segs;
  for (let i = 0; i < segs.length; i++) {
    if (t < segs[i].t1) return segs[i];
  }
  return segs[segs.length - 1];
}

export function distanceAt(t) {
  const s = segmentAt(t);
  const clamped = Math.min(Math.max(t, 0), TIMELINE.totalTime);
  return s.d0 + (clamped - s.t0) * s.speed;
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// קלפי הקורסים של סמסטר: קורסי המחלקה, סמינריונים, כלליים ועולמות
function semesterCards(s, counters) {
  const cards = SEMESTER_COURSES[s].map((c) => ({
    kind: "course", type: "dept", id: c.id, name: c.name,
    credits: c.credits, prereqs: c.prereqs ?? [],
  }));
  for (const sem of SEMINARS.filter((x) => x.semester === s)) {
    cards.push({ kind: "course", type: "seminar", id: sem.id, name: sem.name, credits: 2, prereqs: [] });
  }
  for (let i = 0; i < GENERAL_PER_SEMESTER[s]; i++) {
    counters.general++;
    cards.push({ kind: "course", type: "general", id: `general${counters.general}`, name: "קורס כללי", credits: 2, prereqs: [] });
  }
  for (let i = 0; i < WORLDS_PER_SEMESTER[s]; i++) {
    counters.worlds++;
    cards.push({ kind: "course", type: "worlds", id: `worlds${counters.worlds}`, name: "קורס עולמות", credits: 2, prereqs: [] });
  }
  return cards;
}

export function buildTrack() {
  const rng = makeRng(RULES.trackSeed);
  const items = [];
  const rows = [];
  const counters = { general: 0, worlds: 0 };
  let golden = 1;
  let obstacleCount = 0;

  RULES.semesterSpeeds.forEach((_, s) => {
    const tStart = s * RULES.semesterSeconds;
    const dStart = distanceAt(tStart);
    const dExam = distanceAt(tStart + RULES.semesterSeconds - RULES.examSeconds);
    const dEnd = distanceAt(tStart + RULES.semesterSeconds);

    // שורות הסמסטר
    const ys = [];
    let y = s === 0 ? FIRST_ROW : dStart + ROW_STEP / 2;
    while (y < dEnd - 1.2) {
      ys.push(y);
      y += y >= dExam ? ROW_STEP_EXAM : ROW_STEP;
    }

    // פריטים לאיסוף: קלפים מעורבבים, ואחריהם סיכומים וקפה במקומות קבועים
    const collect = shuffle(semesterCards(s, counters), rng);
    for (let i = 0; i < RULES.summariesPerSemester[s]; i++) {
      collect.splice(Math.floor(rng() * (collect.length + 1)), 0, { kind: "summary" });
    }
    const coffeeAt = Math.floor(collect.length * (0.25 + 0.3 * rng()));
    collect.splice(coffeeAt, 0, { kind: "coffee" });

    // פיזור שווה של הפריטים על השורות
    const slot = new Map();
    collect.forEach((item, j) => {
      slot.set(Math.floor(((j + 0.5) * ys.length) / collect.length), item);
    });
    if (slot.size !== collect.length) throw new Error(`סמסטר ${s}: אין מספיק שורות`);

    const stageObstacles = STAGES[s].obstacles;
    ys.forEach((rowY, k) => {
      // הנתיב "הזהב" זז לכל היותר נתיב אחד בין שורות
      if (!(s === 0 && k === 0)) {
        const r = rng();
        if (r < 0.25) golden = Math.max(0, golden - 1);
        else if (r < 0.5) golden = Math.min(LANES - 1, golden + 1);
      }
      const exam = rowY >= dExam;
      const easyStart = s === 0 && k < 3;
      const r = rng();
      let count = 0;
      if (!easyStart) {
        if (exam) count = r < 0.1 ? 0 : r < 0.6 ? 1 : 2;
        else count = r < 0.35 ? 0 : r < 0.85 ? 1 : 2;
      }
      // שני מכשולים רק כשהנתיב הפתוח הוא האמצעי: כך תמיד אפשר להגיע אליו במהלך אחד
      if (count === 2 && golden !== 1) count = 1;

      const others = [0, 1, 2].filter((l) => l !== golden);
      const blocked = count === 2 ? others : count === 1 ? [others[Math.floor(rng() * 2)]] : [];
      for (const lane of blocked) {
        const o = stageObstacles[obstacleCount++ % stageObstacles.length];
        items.push({ kind: "obstacle", lane, y: rowY, label: o.label, icon: o.icon, stage: s });
      }
      const item = slot.get(k);
      if (item) items.push({ ...item, lane: golden, y: rowY, stage: s });
      rows.push({ y: rowY, golden, blocked, stage: s, exam });
    });
  });

  items.sort((a, b) => a.y - b.y);
  items.forEach((it, i) => { it.index = i; });
  return { items, rows, totalTime: TIMELINE.totalTime, totalDistance: TIMELINE.totalDistance };
}
