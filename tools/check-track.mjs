// בדיקת המסלול: מריצים את לוגיקת המשחק האמיתית בלי דפדפן.
// הרצה: node tools/check-track.mjs
import { readFileSync } from "node:fs";
import { buildTrack, TIMELINE, SIZES } from "../public/js/track.js";
import { GameRun } from "../public/js/game.js";
import { SCORING, STAGES } from "../public/js/content.js";

let failures = 0;
function check(ok, msg) {
  console.log(`${ok ? "✔" : "✘"} ${msg}`);
  if (!ok) failures++;
}

// 1. בלי Math.random בקוד שבונה את המסלול
for (const f of ["track.js", "game.js", "content.js"]) {
  const src = readFileSync(new URL(`../public/js/${f}`, import.meta.url), "utf8");
  check(!/Math\.random/.test(src), `אין Math.random ב-${f}`);
}

// 2. המסלול זהה בכל בנייה
const track = buildTrack();
check(JSON.stringify(track) === JSON.stringify(buildTrack()), "המסלול זהה בין בניות");
check(TIMELINE.totalTime === 130, `משך המשחק ${TIMELINE.totalTime} שניות`);

// 3. ספירות
const items = track.items;
const courses = items.filter((i) => i.kind === "course");
const credits = courses.reduce((a, c) => a + c.credits, 0);
const seminars = courses.filter((c) => c.type === "seminar").length;
const countedCredits = credits - (seminars - SCORING.countedSeminars) * 2;
check(courses.length === 60, `קלפי קורסים: ${courses.length} (41 מחלקה + 5 סמינריונים + 4 כלליים + 10 עולמות)`);
check(countedCredits === 128, `נ"ז שאפשר לצבור: ${countedCredits}`);
check(items.filter((i) => i.kind === "summary").length === 40, "40 סיכומים");
check(items.filter((i) => i.kind === "coffee").length === 6, "6 כוסות קפה");
check(new Set(courses.map((c) => c.id)).size === courses.length, "כל קורס מופיע פעם אחת");
const ceremonyStart = TIMELINE.segs[TIMELINE.segs.length - 1].d0;
check(!items.some((i) => i.y > ceremonyStart), "אין פריטים בטקס הסיום");
const lastSemCourse = (id) => courses.find((c) => c.id === id).stage;
check(courses.every((c) => c.prereqs.every((p) => lastSemCourse(p) < c.stage)), "כל דרישות הקדם בסמסטר מוקדם יותר");

// 4. מבנה השורות: תמיד נתיב פתוח, ואפשר להגיע אליו במהלך אחד מכל נתיב פתוח בשורה הקודמת
let rowsOk = true;
let minGap = Infinity;
track.rows.forEach((r, k) => {
  const free = [0, 1, 2].filter((l) => !r.blocked.includes(l));
  if (free.length === 0 || !free.includes(r.golden)) rowsOk = false;
  if (k > 0) {
    const prev = track.rows[k - 1];
    minGap = Math.min(minGap, r.y - prev.y);
    const prevFree = [0, 1, 2].filter((l) => !prev.blocked.includes(l));
    for (const p of prevFree) if (!free.some((f) => Math.abs(f - p) <= 1)) rowsOk = false;
  }
  const atRow = items.filter((i) => i.y === r.y);
  const lanes = atRow.map((i) => i.lane);
  if (new Set(lanes).size !== lanes.length) rowsOk = false; // שני פריטים באותו מקום
});
check(rowsOk, "בכל שורה יש נתיב פתוח, וניתן להגיע אליו במהלך אחד מכל נתיב פתוח קודם");
check(minGap >= 2.5, `המרווח המינימלי בין שורות: ${minGap.toFixed(2)} יחידות`);

// בוט שמשחק: בכל רגע מכוון לנתיב של השורה הבאה שעוד לא עברה
function play(chooseLane, dts) {
  const run = new GameRun(track);
  let k = 0;
  let i = 0;
  while (!run.over) {
    while (k < track.rows.length && track.rows[k].y < run.d - (SIZES.playerHalfH + SIZES.obstacleHalfH + 0.05)) k++;
    const lane = k < track.rows.length ? chooseLane(track.rows[k], run) : 1;
    while (run.targetLane < lane) run.move(+1);
    while (run.targetLane > lane) run.move(-1);
    run.update(dts[i++ % dts.length]);
  }
  return run.result();
}

const golden = (row) => row.golden;
const frameSets = {
  "60fps": [1 / 60],
  "30fps": [1 / 30],
  "144fps": [1 / 144],
  "קפיצות": [1 / 60, 1 / 20, 1 / 90, 0.03, 1 / 240],
};

// 5. מסלול מושלם: כל הפריטים, בלי פגיעה, בכל קצב פריימים
const perfect = {};
for (const [name, dts] of Object.entries(frameSets)) {
  const r = play(golden, dts);
  perfect[name] = r;
  check(
    r.score === SCORING.maxScore && r.credits === 128 && r.hits === 0 && r.finished && r.honors,
    `ריצה מושלמת ב-${name}: ניקוד ${r.score}, נ"ז ${r.credits}, פגיעות ${r.hits}, שלב ${r.stage}`,
  );
}
check(new Set(Object.values(perfect).map((r) => JSON.stringify(r))).size === 1, "התוצאה זהה בכל קצב פריימים");

// 6. בוטים שרק מתחמקים, עם העדפות שונות: אף אחד לא נפגע
const dodgers = {
  "נשאר במקום": (row, run) => {
    const free = [0, 1, 2].filter((l) => !row.blocked.includes(l));
    return free.sort((a, b) => Math.abs(a - run.targetLane) - Math.abs(b - run.targetLane))[0];
  },
  "מעדיף שמאל": (row) => [0, 1, 2].find((l) => !row.blocked.includes(l)),
  "מעדיף ימין": (row) => [2, 1, 0].find((l) => !row.blocked.includes(l)),
};
for (const [name, fn] of Object.entries(dodgers)) {
  const r = play(fn, [1 / 60]);
  check(r.hits === 0 && r.finished, `בוט מתחמק (${name}): פגיעות ${r.hits}, נ"ז ${r.credits}, ניקוד ${r.score}`);
}

// 7. שחקנים אקראיים: אף פעם לא מעל 128 נ"ז או 3360 נקודות
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
let maxCredits = 0;
let maxScore = 0;
let allInts = true;
for (let n = 0; n < 300; n++) {
  const picks = new Map();
  const r = play((row) => {
    if (!picks.has(row.y)) picks.set(row.y, Math.floor(rand() * 3));
    return picks.get(row.y);
  }, [1 / 60, 1 / 45]);
  maxCredits = Math.max(maxCredits, r.credits);
  maxScore = Math.max(maxScore, r.score);
  if (!Number.isInteger(r.score) || r.stage < 1 || r.stage > STAGES.length) allInts = false;
}
check(maxCredits <= 128 && maxScore <= 3360 && allInts, `300 ריצות אקראיות: מקסימום ${maxScore} נקודות, ${maxCredits} נ"ז`);

console.log(failures ? `\n${failures} בדיקות נכשלו` : "\nכל הבדיקות עברו");
process.exit(failures ? 1 : 0);
