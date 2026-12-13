// ניהול המסכים, הכינוי, לולאת המשחק והקלט
import { TEXTS, STAGES, RULES, RULES_SCREEN, COLORS } from "./content.js";
import { GameRun } from "./game.js";
import { Renderer } from "./render.js";
import { initFirebase, saveScore, loadBoard } from "./leaderboard.js";
import { sound } from "./audio.js";

const $ = (id) => document.getElementById(id);
const NICK_KEY = "race.nickname";
const BEST_KEY = "race.best";

// מילוי טקסטים מתוך content.js. textContent בלבד
for (const el of document.querySelectorAll("[data-text]")) {
  el.textContent = TEXTS[el.dataset.text];
}
for (const line of TEXTS.instructions) {
  const li = document.createElement("li");
  li.textContent = line;
  $("instructions").append(li);
}

let currentScreen = "start";
let previousScreen = "start";

export function showScreen(name) {
  if (name !== currentScreen) previousScreen = currentScreen;
  currentScreen = name;
  for (const s of document.querySelectorAll(".screen")) {
    s.classList.toggle("active", s.id === `screen-${name}`);
  }
}

// כינוי: 2 עד 16 תווים אחרי הסרת רווחים בקצוות, בלי תווי בקרה
export function cleanNickname(raw) {
  const nick = String(raw ?? "").replace(/\s+/g, " ").trim();
  const chars = [...nick].length;
  if (chars < 2 || chars > 16 || nick.length > 16) return null;
  if (/[\u0000-\u001f\u007f]/.test(nick)) return null;
  return nick;
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* מצב פרטי */ }
}

const nickInput = $("nickname");
nickInput.value = storageGet(NICK_KEY) ?? "";

let nickname = "";

// בודק את הכינוי שבשדה. אם אינו תקין, חוזר למסך הפתיחה ומציג שגיאה
function acceptNickname() {
  const nick = cleanNickname(nickInput.value);
  const err = $("nickname-error");
  if (!nick) {
    showScreen("start");
    err.textContent = TEXTS.nicknameError;
    err.hidden = false;
    nickInput.focus();
    return false;
  }
  err.hidden = true;
  nickname = nick;
  storageSet(NICK_KEY, nick);
  return true;
}

// המשחק מתחיל במסך החוקים, ומשם יוצאים לדרך
$("start-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (acceptNickname()) showRules();
});

// ---------- מסך החוקים ----------
const rulesList = $("rules-list");
for (const rule of RULES_SCREEN) {
  const li = document.createElement("li");
  const pv = document.createElement("canvas");
  pv.className = `rule-preview preview-${rule.preview}`;
  pv.dataset.preview = rule.preview;
  pv.setAttribute("aria-hidden", "true");
  const body = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = rule.title;
  const text = document.createElement("p");
  text.textContent = rule.text;
  body.append(title, text);
  li.append(pv, body);
  rulesList.append(li);
}

function showRules() {
  showScreen("rules");
  for (const pv of rulesList.querySelectorAll("canvas")) {
    new Renderer(pv).drawPreview(pv.dataset.preview);
  }
  $("btn-go").focus();
}

// ---------- לולאת המשחק ----------
const canvas = $("game-canvas");
const renderer = new Renderer(canvas);
let run = null;
let paused = false;
let lastTime = 0;
let rafId = 0;
let lastStage = -1;
let lastExam = false;
let endTimer = 0;
let ending = false; // הסוף כבר נקבע לריצה הזו
const hud = { score: -1, credits: -1, energy: -1, coffee: null };

function layout() {
  if (currentScreen !== "game") return;
  const hudH = document.querySelector(".hud").offsetHeight;
  $("screen-game").style.setProperty("--hud-h", `${hudH}px`);
  renderer.resize(hudH);
}

// הודעה קצרה בראש המסך עם שם הקורס שנאסף
let toastTimer = 0;
function showToast(name, meta, points) {
  const el = $("toast");
  const line1 = document.createElement("div");
  line1.className = "name";
  line1.textContent = name;
  const line2 = document.createElement("div");
  line2.className = "meta";
  line2.textContent = meta;
  const pts = document.createElement("span");
  pts.className = "pts";
  pts.dir = "ltr";
  pts.textContent = `+${points}`;
  line2.append(pts);
  el.replaceChildren(line1, line2);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1600);
}
window.addEventListener("resize", layout);

function startRun() {
  cancelAnimationFrame(rafId);
  clearTimeout(endTimer);
  run = new GameRun();
  ending = false;
  paused = false;
  lastStage = -1;
  lastExam = false;
  Object.assign(hud, { score: -1, credits: -1, energy: -1, coffee: null });
  renderer.floaters = [];
  $("toast").classList.remove("show");
  $("pause-overlay").hidden = true;
  showScreen("game");
  layout();
  updateHud();
  lastTime = performance.now();
  rafId = requestAnimationFrame(frame);
  // הלחיצה על "יוצאים לדרך!" או "עוד סיבוב" מאפשרת לדפדפן להשמיע קול
  sound.unlock();
  sound.setExam(false);
  sound.resume();
  sound.startMusic();
}

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  if (!paused && run && !run.over) run.update(dt);
  if (run) {
    handleEvents();
    updateHud();
    renderer.draw(run, paused ? 0 : dt);
  }
  if (run && run.over && !ending) {
    ending = true;
    endTimer = setTimeout(() => showEnd(run.result()), run.finished ? 1600 : 1100);
  }
  if (currentScreen === "game") rafId = requestAnimationFrame(frame);
}

function handleEvents() {
  for (const ev of run.events.splice(0)) {
    if (ev.type === "course") {
      showToast(`${TEXTS.collected} ${ev.name}`, `${ev.credits} נ"ז${ev.bonus ? ` · ${TEXTS.prereqToast}` : ""}`, ev.points);
      renderer.addFloater(`+${ev.points}`, COLORS.gold);
      sound.play("course", { credits: ev.credits });
      if (ev.bonus) sound.play("bonus");
    } else if (ev.type === "score") {
      renderer.addFloater(`+${ev.points}`, COLORS.gold);
      sound.play("summary");
    } else if (ev.type === "coffee") {
      renderer.addFloater("☕\uFE0F", COLORS.goldLight);
      sound.play("coffee");
    } else if (ev.type === "shield") {
      renderer.addFloater(TEXTS.shieldToast, COLORS.goldLight);
      sound.play("shield");
    } else if (ev.type === "hit") {
      renderer.addFloater("💥", COLORS.danger);
      sound.play("hit");
      if (navigator.vibrate) navigator.vibrate(80);
    } else if (ev.type === "extraSeminar") {
      renderer.addFloater(TEXTS.extraSeminar, COLORS.goldLight);
      sound.play("extraSeminar");
    } else if (ev.type === "finish") {
      renderer.addFloater(`+${ev.points}`, COLORS.gold);
      sound.stopMusic();
      sound.play("finish");
    } else if (ev.type === "over") {
      sound.stopMusic();
      sound.play("over");
    }
  }
  const stage = run.stageIndex;
  if (stage !== lastStage) {
    const first = lastStage === -1;
    lastStage = stage;
    const ceremony = stage === STAGES.length - 1;
    renderer.showBanner(STAGES[stage].name, ceremony ? "🎓" : null);
    if (ceremony && !first) sound.play("ceremony");
  }
  if (run.exam && !lastExam) renderer.showBanner(TEXTS.exams, TEXTS.examsSub);
  if (run.exam !== lastExam) sound.setExam(run.exam);
  lastExam = run.exam;
}

function updateHud() {
  if (run.score !== hud.score) $("hud-score").textContent = (hud.score = run.score);
  if (run.credits !== hud.credits) $("hud-credits").textContent = (hud.credits = run.credits);
  if (run.energy !== hud.energy) {
    hud.energy = run.energy;
    const el = $("hud-energy");
    el.textContent = "⚡\uFE0F".repeat(Math.max(0, run.energy)) + "·".repeat(RULES.startEnergy - Math.max(0, run.energy));
    el.setAttribute("aria-label", `אנרגיה ${run.energy} מתוך ${RULES.startEnergy}`);
  }
  if (run.coffee !== hud.coffee) $("hud-coffee").hidden = !(hud.coffee = run.coffee);
  const stageName = STAGES[run.stageIndex].name;
  if ($("hud-stage").textContent !== stageName) $("hud-stage").textContent = stageName;
  $("hud-exams").hidden = !run.exam;
}

// ---------- קלט ----------
// חץ ימינה מזיז את הדמות ימינה על המסך, ללא קשר לכיוון הכתיבה
document.addEventListener("keydown", (e) => {
  if (currentScreen !== "game" || !run) return;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    if (!paused) moveLane(e.key === "ArrowRight" ? +1 : -1);
  } else if (e.key === "m" || e.key === "M" || e.key === "מ") {
    sound.toggle();
  } else if (e.key === "Escape" || e.key === "p" || e.key === "P" || e.key === " ") {
    e.preventDefault();
    if (paused) resume(); else pause();
  }
});

// טלפון: הקשה על הצד הימני או השמאלי של המסך
$("screen-game").addEventListener("pointerdown", (e) => {
  if (!run || paused || run.over) return;
  if (e.target.closest("button, .overlay")) return;
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  moveLane(e.clientX >= rect.left + rect.width / 2 ? +1 : -1);
});

function moveLane(dir) {
  const before = run.targetLane;
  run.move(dir);
  if (run.targetLane !== before) sound.play("lane");
}
$("screen-game").addEventListener("contextmenu", (e) => e.preventDefault());

function pause() {
  if (!run || run.over || paused) return;
  paused = true;
  $("pause-overlay").hidden = false;
  $("btn-resume").focus();
  sound.pause();
}
function resume() {
  if (!paused) return;
  paused = false;
  $("pause-overlay").hidden = true;
  lastTime = performance.now();
  sound.resume();
}
$("btn-pause").addEventListener("click", pause);
$("btn-resume").addEventListener("click", resume);

// המשחק נעצר כשעוברים ללשונית אחרת או לחלון אחר
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
window.addEventListener("blur", pause);

// ---------- סיום ----------
let endToken = 0;

async function showEnd(result) {
  endTimer = 0;
  sound.stopMusic();
  const token = ++endToken;
  const prevBest = Number(storageGet(BEST_KEY)) || 0;
  const best = Math.max(prevBest, result.score);
  storageSet(BEST_KEY, String(best));

  $("end-title").textContent = result.honors ? TEXTS.endHonors : result.finished ? TEXTS.endFinished : TEXTS.endOut;
  $("end-score").textContent = result.score;
  $("end-credits").textContent = `${result.credits} / 128`;
  $("end-stage").textContent = STAGES[result.stage - 1].name;
  $("end-best").textContent = best;
  $("save-status").textContent = TEXTS.saving;
  showScreen("end");
  document.querySelector('#screen-end [data-action="again"]').focus();

  const saved = await saveScore(nickname, result);
  if (token !== endToken) return; // כבר התחיל סיבוב חדש
  if (saved.status === "offline") {
    $("save-status").textContent = TEXTS.notSaved;
    return;
  }
  const allBest = Math.max(best, saved.best ?? 0);
  storageSet(BEST_KEY, String(allBest));
  $("end-best").textContent = allBest;
  $("save-status").textContent = saved.status === "saved" ? TEXTS.saved : TEXTS.notBetter;
}

// ---------- לוח מובילים ----------
let boardToken = 0;

async function showBoard() {
  const token = ++boardToken;
  showScreen("board");
  const body = $("board-body");
  body.replaceChildren();
  $("board-status").textContent = TEXTS.boardLoading;
  const board = await loadBoard();
  if (token !== boardToken) return;
  if (!board) {
    $("board-status").textContent = TEXTS.boardOffline;
    return;
  }
  $("board-status").textContent = board.rows.length ? "" : TEXTS.boardEmpty;
  board.rows.forEach((row, i) => {
    const tr = document.createElement("tr");
    if (row.uid === board.uid) tr.className = "me";
    for (const value of [i + 1, row.nickname, row.score, row.credits]) {
      const td = document.createElement("td");
      td.textContent = value; // כינויים רק עם textContent
      tr.append(td);
    }
    body.append(tr);
  });
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === "board") showBoard();
  else if (action === "rules") showRules();
  else if (action === "go") { if (acceptNickname()) startRun(); }
  else if (action === "back") showScreen(previousScreen === "board" ? "start" : previousScreen);
  else if (action === "again") startRun();
  else if (action === "sound") {
    sound.unlock();
    sound.toggle();
    if (currentScreen === "game") btn.blur(); // שרווח לא ילחץ עליו שוב
  }
});

// כפתורי הצליל (במסך הפתיחה ובשורת המצב) תמיד מראים את המצב הנוכחי
function updateSoundButtons(on) {
  for (const btn of document.querySelectorAll('[data-action="sound"]')) {
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? TEXTS.soundOnLabel : TEXTS.soundOffLabel);
    const icon = on ? "🔊" : "🔇";
    btn.textContent = btn.dataset.long ? `${icon} ${on ? TEXTS.soundOn : TEXTS.soundOff}` : icon;
    btn.hidden = !sound.available;
  }
}
sound.onChange(updateSoundButtons);
updateSoundButtons(sound.enabled);

// לבדיקות אוטומטיות בשרת מקומי בלבד. לא קיים באתר המפורסם
if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
  Object.defineProperty(window, "__race", { get: () => ({
    run, paused, screen: currentScreen,
    sound: { enabled: sound.enabled, music: sound.musicOn, exam: sound.exam, state: sound.ctx?.state ?? null },
  }) });
}

// כשגופן Rubik נטען, מציירים מחדש את הקלפים ואת ציורי מסך החוקים
if (document.fonts) {
  document.fonts.load('700 16px "Rubik"').then(() => document.fonts.ready).then(() => {
    renderer.cardCache.clear();
    if (currentScreen === "rules") {
      for (const pv of rulesList.querySelectorAll("canvas")) new Renderer(pv).drawPreview(pv.dataset.preview);
    }
  }).catch(() => { /* בלי הגופן: נשארים עם גופן המערכת */ });
}

// מתחברים ל-Firebase ברקע כבר בטעינה, כדי שהשמירה בסוף תהיה מהירה
initFirebase();
