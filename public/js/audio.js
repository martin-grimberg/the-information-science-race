// מוזיקה ואפקטים, כולם נוצרים בדפדפן עם Web Audio API. אין קובצי שמע.
// המנגינה מקורית: לופ עליז בדו מז'ור (C–G–Am–F).

const STORAGE_KEY = "race.sound";
const BPM = 116;
const BPM_EXAM = 136;
const STEPS_PER_BAR = 16;

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

// ---------- כלים: כל פונקציה מקבלת הקשר שמע, יעד וזמן התחלה ----------

function envGain(ctx, dest, t, peak, attack, decay) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(dest);
  return g;
}

function tone(ctx, dest, t, freq, { type = "triangle", peak = 0.3, attack = 0.005, decay = 0.25, slideTo = null, slideTime = 0.08 } = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + slideTime);
  o.connect(envGain(ctx, dest, t, peak, attack, decay));
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

let noiseBuffer = null;
function noise(ctx, dest, t, { peak = 0.2, decay = 0.05, filter = "highpass", freq = 6000, q = 0.7 } = {}) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    // רעש קבוע מראש (לא אקראי), כדי שכל ניגון יישמע אותו דבר
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let x = 12345;
    for (let i = 0; i < data.length; i++) {
      x = (x * 1103515245 + 12345) & 0x7fffffff;
      data[i] = x / 0x3fffffff - 1;
    }
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  src.connect(f);
  f.connect(envGain(ctx, dest, t, peak, 0.002, decay));
  src.start(t);
  src.stop(t + decay + 0.05);
}

const drums = {
  kick(ctx, dest, t) { tone(ctx, dest, t, 150, { type: "sine", peak: 0.55, decay: 0.18, slideTo: 45, slideTime: 0.12 }); },
  hat(ctx, dest, t, accent) { noise(ctx, dest, t, { peak: accent ? 0.07 : 0.04, decay: 0.035 }); },
  clap(ctx, dest, t) { noise(ctx, dest, t, { peak: 0.16, decay: 0.09, filter: "bandpass", freq: 1800, q: 1.2 }); },
};

// כלי המנגינה: צליל "בועתי" עם קפיצה קטנה בגובה הצליל
function pluck(ctx, dest, t, note, peak = 0.16) {
  const f = midi(note);
  tone(ctx, dest, t, f * 1.02, { type: "triangle", peak, decay: 0.22, slideTo: f, slideTime: 0.03 });
  tone(ctx, dest, t, f * 2, { type: "sine", peak: peak * 0.25, decay: 0.12 });
}

function bass(ctx, dest, t, note) {
  tone(ctx, dest, t, midi(note), { type: "triangle", peak: 0.32, decay: 0.2 });
}

function stab(ctx, dest, t, notes) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1800;
  lp.connect(dest);
  for (const n of notes) tone(ctx, lp, t, midi(n), { type: "square", peak: 0.035, decay: 0.12 });
}

// ---------- השיר: 4 תיבות, 16 צעדים בכל תיבה ----------
const _ = null;
const MELODY = [
  [72, _, 76, _, 79, _, 76, 79, _, 81, 79, _, 76, _, 74, _],
  [74, _, 79, _, 83, _, 79, 83, _, 84, 83, _, 79, _, 76, _],
  [76, _, 81, _, 84, _, 81, 84, _, 83, 81, _, 79, _, 76, _],
  [77, _, 76, _, 74, _, 72, 74, _, 76, 77, _, 79, _, _, _],
];
const ROOTS = [48, 43, 45, 41]; // C, G, A, F
const CHORDS = [[60, 64, 67], [59, 62, 67], [60, 64, 69], [60, 65, 69]];

// צעד אחד בשיר. bar ו-step קובעים מה מנגנים
export function playStep(ctx, dest, t, bar, step) {
  const b = bar % 4;
  const note = MELODY[b][step];
  if (note) pluck(ctx, dest, t, note);
  if (step % 4 === 0) drums.kick(ctx, dest, t);
  if (step === 4 || step === 12) drums.clap(ctx, dest, t);
  if (step % 2 === 0) drums.hat(ctx, dest, t, step % 4 === 2);
  if (step === 0 || step === 6 || step === 8 || step === 14) bass(ctx, dest, t, ROOTS[b] + (step === 14 ? 7 : 0));
  if (step === 2 || step === 10) stab(ctx, dest, t, CHORDS[b]);
}

// ---------- אפקטים ----------
export const SFX = {
  lane(ctx, d, t) { tone(ctx, d, t, 1400, { type: "sine", peak: 0.05, decay: 0.03 }); },
  course(ctx, d, t, { credits = 2 } = {}) {
    const notes = credits >= 4 ? [76, 79, 84, 88] : [79, 84];
    notes.forEach((n, i) => tone(ctx, d, t + i * 0.06, midi(n), { type: "triangle", peak: 0.28, decay: 0.18 }));
  },
  bonus(ctx, d, t) {
    [88, 91, 96, 91, 96].forEach((n, i) => tone(ctx, d, t + 0.12 + i * 0.045, midi(n), { type: "sine", peak: 0.16, decay: 0.12 }));
  },
  summary(ctx, d, t) { tone(ctx, d, t, 520, { type: "sine", peak: 0.3, decay: 0.12, slideTo: 1250, slideTime: 0.07 }); },
  coffee(ctx, d, t) {
    [0, 0.07, 0.14].forEach((dt, i) => tone(ctx, d, t + dt, 300 + i * 120, { type: "sine", peak: 0.22, decay: 0.09, slideTo: 700 + i * 200, slideTime: 0.06 }));
  },
  shield(ctx, d, t) {
    tone(ctx, d, t, midi(84), { type: "square", peak: 0.1, decay: 0.3 });
    tone(ctx, d, t, midi(91), { type: "sine", peak: 0.16, decay: 0.4 });
  },
  hit(ctx, d, t) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1200;
    lp.connect(d);
    tone(ctx, lp, t, 320, { type: "sawtooth", peak: 0.35, decay: 0.35, slideTo: 70, slideTime: 0.3 });
    noise(ctx, d, t, { peak: 0.18, decay: 0.12, filter: "lowpass", freq: 900 });
  },
  extraSeminar(ctx, d, t) { tone(ctx, d, t, midi(74), { type: "sine", peak: 0.15, decay: 0.15 }); },
  ceremony(ctx, d, t) {
    [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(ctx, d, t + i * 0.08, midi(n), { type: "triangle", peak: 0.2, decay: 0.3 }));
  },
  over(ctx, d, t) {
    [72, 67, 64, 60].forEach((n, i) => tone(ctx, d, t + i * 0.18, midi(n), { type: "triangle", peak: 0.25, decay: 0.3 }));
  },
  finish(ctx, d, t) {
    [67, 72, 76, 79].forEach((n, i) => tone(ctx, d, t + i * 0.12, midi(n), { type: "triangle", peak: 0.25, decay: 0.25 }));
    [72, 76, 79, 84].forEach((n) => tone(ctx, d, t + 0.55, midi(n), { type: "triangle", peak: 0.16, decay: 1.2 }));
    drums.kick(ctx, d, t + 0.55);
  },
};

// ---------- נגן חי במשחק ----------
class SoundPlayer {
  constructor() {
    this.ctx = null;
    let stored = null;
    try { stored = localStorage.getItem(STORAGE_KEY); } catch { /* מצב פרטי */ }
    this.enabled = stored !== "off";
    this.musicOn = false;
    this.exam = false;
    this.timer = 0;
    this.listeners = new Set();
  }

  get available() {
    return typeof window !== "undefined" && !!(window.AudioContext || window.webkitAudioContext);
  }

  // יוצרים את הקשר השמע רק אחרי לחיצה של המשתמש (דרישה של הדפדפנים)
  unlock() {
    if (!this.available) return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.32;
      this.music.connect(this.master);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.6;
      this.sfx.connect(this.master);
      this.master.gain.value = this.enabled ? 0.8 : 0;
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return true;
  }

  setEnabled(on) {
    this.enabled = on;
    try { localStorage.setItem(STORAGE_KEY, on ? "on" : "off"); } catch { /* מצב פרטי */ }
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.02);
    this.listeners.forEach((fn) => fn(on));
  }

  toggle() { this.setEnabled(!this.enabled); }
  onChange(fn) { this.listeners.add(fn); }

  play(name, opts) {
    if (!this.ctx || !this.enabled || this.ctx.state !== "running") return;
    try { SFX[name]?.(this.ctx, this.sfx, this.ctx.currentTime + 0.01, opts); } catch { /* אין קול, ממשיכים */ }
  }

  startMusic() {
    if (!this.ctx) return;
    this.stopMusic();
    this.musicOn = true;
    this.bar = 0;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    // מתזמן: כל 25ms קובעים מראש את הצעדים של 120ms הבאות
    this.timer = setInterval(() => this.schedule(), 25);
  }

  schedule() {
    if (!this.musicOn || this.ctx.state !== "running") return;
    const stepDur = 60 / (this.exam ? BPM_EXAM : BPM) / 4;
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      if (this.enabled) {
        try { playStep(this.ctx, this.music, this.nextTime, this.bar, this.step); } catch { /* ממשיכים */ }
      }
      this.nextTime += stepDur;
      this.step = (this.step + 1) % STEPS_PER_BAR;
      if (this.step === 0) this.bar++;
    }
  }

  stopMusic() {
    this.musicOn = false;
    clearInterval(this.timer);
  }

  setExam(exam) { this.exam = exam; }

  // השהיה עוצרת את כל הצלילים יחד עם המשחק
  pause() { if (this.ctx && this.ctx.state === "running") this.ctx.suspend().catch(() => {}); }
  resume() {
    if (!this.ctx || this.ctx.state !== "suspended") return;
    this.ctx.resume().then(() => {
      if (this.musicOn) this.nextTime = Math.max(this.nextTime, this.ctx.currentTime + 0.05);
    }).catch(() => {});
  }
}

export const sound = new SoundPlayer();
