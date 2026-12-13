// ניהול המסכים, הכינוי והמעבר בין פתיחה, משחק, סיום ולוח מובילים
import { TEXTS, STAGES } from "./content.js";

const $ = (id) => document.getElementById(id);
const NICK_KEY = "race.nickname";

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

const nickInput = $("nickname");
nickInput.value = localStorage.getItem(NICK_KEY) ?? "";

let nickname = "";

$("start-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const nick = cleanNickname(nickInput.value);
  const err = $("nickname-error");
  if (!nick) {
    err.textContent = TEXTS.nicknameError;
    err.hidden = false;
    nickInput.focus();
    return;
  }
  err.hidden = true;
  nickname = nick;
  try { localStorage.setItem(NICK_KEY, nick); } catch { /* מצב פרטי */ }
  startRun();
});

function startRun() {
  showScreen("game");
  $("hud-stage").textContent = STAGES[0].name;
  // מנוע המשחק יחובר בשלב 2
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === "board") showScreen("board");
  else if (action === "back") showScreen(previousScreen === "board" ? "start" : previousScreen);
  else if (action === "again") startRun();
});
