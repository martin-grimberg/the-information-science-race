// ציור המשחק על Canvas: מבט מלמעלה, שלושה נתיבים
import { STAGES, CARD_TYPES, TEXTS } from "./content.js";
import { TIMELINE } from "./track.js";
import { itemHalfH } from "./game.js";

const FONT = '"Segoe UI", "Noto Sans Hebrew", "Arial Hebrew", Arial, "DejaVu Sans", sans-serif';
const DARK_STAGES = new Set([4, 5, 6]);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// פירוק טקסט לשורות שנכנסות ברוחב הנתון
function wrap(ctx, text, maxW) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxW || !line) line = test;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

// הגופן הגדול ביותר שבו הטקסט נכנס ברוחב, במספר השורות ובגובה הנתונים
function fitText(ctx, text, maxW, maxLines, maxSize, minSize, weight = "700", maxH = Infinity) {
  for (let size = maxSize; size >= minSize; size--) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const lines = wrap(ctx, text, maxW);
    const fitsHeight = lines.length * size * 1.12 <= maxH;
    if (lines.length <= maxLines && fitsHeight && lines.every((l) => ctx.measureText(l).width <= maxW)) {
      return { size, lines };
    }
  }
  ctx.font = `${weight} ${minSize}px ${FONT}`;
  return { size: minSize, lines: wrap(ctx, text, maxW).slice(0, maxLines) };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cardCache = new Map();
    this.floaters = [];
    this.banner = null;
    this.topInset = 0;
  }

  resize(topInset = 0) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    this.topInset = topInset;
    this.playW = Math.min(w, 520);
    this.laneW = this.playW / 3;
    this.ox = (w - this.playW) / 2;
    this.playerY = h - Math.max(70, h * 0.12);
    // לפחות כ-10.5 יחידות מסלול גלויות לפני השחקן
    this.ppu = Math.min(this.laneW * 0.45, (this.playerY - topInset) / 10.5);
    this.cardCache.clear();
  }

  laneX(x) { return this.ox + this.laneW * (x + 0.5); }
  // עיגול לפיקסל שלם של המסך. ציור במיקום חלקי מטשטש טקסט בזמן תנועה
  snap(v) { return Math.round(v * this.dpr) / this.dpr; }
  screenY(y, d) { return this.playerY - (y - d) * this.ppu; }

  addFloater(text, color) {
    // מספרים כמו "+40" נכתבים משמאל לימין, טקסט עברי מימין לשמאל
    const dir = /[\u0590-\u05FF]/.test(text) ? "rtl" : "ltr";
    this.floaters.push({ text, color, dir, age: 0 });
  }

  showBanner(text, sub) {
    this.banner = { text, sub, age: 0 };
  }

  draw(run, dt) {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const stage = run.stageIndex;
    const theme = STAGES[stage].theme;
    const d = run.d;

    // רקע וצדי המסלול
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, this.w, this.h);
    this.drawScenery(stage, d, theme);

    // כביש
    ctx.fillStyle = theme.road;
    ctx.fillRect(this.ox, 0, this.playW, this.h);
    ctx.fillStyle = theme.edge;
    ctx.fillRect(this.ox - 4, 0, 4, this.h);
    ctx.fillRect(this.ox + this.playW, 0, 4, this.h);

    // קווי נתיבים מקווקווים שזזים עם המרחק
    const dash = 1.6 * this.ppu;
    const offset = this.snap((d * this.ppu) % (dash * 2));
    ctx.fillStyle = theme.lane;
    for (let l = 1; l < 3; l++) {
      const x = this.ox + this.laneW * l - 2;
      for (let y = -dash * 2 + offset; y < this.h; y += dash * 2) ctx.fillRect(x, y, 4, dash);
    }

    this.drawStageLines(d, theme);

    // פריטים
    const top = d + (this.playerY + 40) / this.ppu;
    const bottom = d - (this.h - this.playerY + 60) / this.ppu;
    for (let i = Math.max(0, run.next - 2); i < run.items.length; i++) {
      const it = run.items[i];
      if (it.y > top) break;
      if (it.y < bottom || it.taken) continue;
      this.drawItem(it, d);
    }

    this.drawPlayer(run);
    if (stage === STAGES.length - 1) this.drawCeremony(run);
    if (run.exam) this.drawExamGlow(run.t);
    this.drawFloaters(dt);
    this.drawBanner(dt);
  }

  drawScenery(stage, d, theme) {
    const { ctx } = this;
    const side = this.ox;
    if (DARK_STAGES.has(stage)) {
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (let i = 0; i < 40; i++) {
        const sx = (i * 97.3) % this.w;
        const sy = ((i * 53.7 + d * 4) % (this.h + 20)) - 10;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
    if (side < 24) return;
    // בניינים פשוטים משני הצדדים
    const block = 7;
    const first = Math.floor((d - (this.h - this.playerY) / this.ppu) / block) - 1;
    const last = Math.ceil((d + this.playerY / this.ppu) / block) + 1;
    for (let b = first; b <= last; b++) {
      for (const leftSide of [true, false]) {
        const h = ((b * 37 + (leftSide ? 11 : 29)) % 5 + 3) * this.ppu * 0.8;
        const w = Math.min(side * 0.7, 140);
        const x = leftSide ? side - w - 14 : this.ox + this.playW + 14;
        const y = this.screenY(b * block, d) - h;
        ctx.fillStyle = DARK_STAGES.has(stage) ? "rgba(20,18,40,0.85)" : "rgba(255,255,255,0.55)";
        roundRect(ctx, x, y, w, h, 6);
        ctx.fill();
        ctx.fillStyle = DARK_STAGES.has(stage) ? "rgba(255,214,102,0.85)" : theme.edge;
        for (let wy = y + 10; wy < y + h - 14; wy += 22) {
          for (let wx = x + 10; wx < x + w - 14; wx += 22) {
            if ((wx * 7 + wy * 3 + b) % 5 > 1) ctx.fillRect(wx, wy, 10, 10);
          }
        }
      }
    }
  }

  // קו בתחילת כל סמסטר ובתחילת תקופת המבחנים
  drawStageLines(d, theme) {
    const { ctx } = this;
    for (const seg of TIMELINE.segs) {
      const y = this.screenY(seg.d0, d);
      if (y < -30 || y > this.h + 30 || seg.d0 === 0) continue;
      ctx.fillStyle = seg.exam ? "#e53e3e" : theme.edge;
      ctx.fillRect(this.ox, y - 3, this.playW, 6);
      ctx.font = `700 ${Math.round(Math.max(12, this.laneW * 0.11))}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.direction = "rtl";
      ctx.fillStyle = seg.exam ? "#c53030" : "#1d2240";
      const label = seg.exam ? TEXTS.exams : STAGES[seg.stage].name;
      ctx.fillText(label, this.ox + this.playW / 2, y - 6);
    }
    // שער הטקס בסוף המסלול
    const fy = this.screenY(TIMELINE.totalDistance, d);
    if (fy > -60 && fy < this.h) {
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(this.ox, fy - 8, this.playW, 16);
      ctx.font = `800 ${Math.round(this.laneW * 0.16)}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.direction = "rtl";
      ctx.fillStyle = "#ffd166";
      ctx.fillText("🎓 טקס הסיום 🎓", this.ox + this.playW / 2, fy - 12);
    }
  }

  drawItem(it, d) {
    const { ctx } = this;
    const cx = this.snap(this.laneX(it.lane));
    const cy = this.snap(this.screenY(it.y, d));
    if (it.kind === "course") {
      const img = this.cardImage(it);
      // גודל מדויק בפיקסלים של המסך, בלי שינוי קנה מידה בזמן הציור
      ctx.drawImage(img.canvas, this.snap(cx - img.w / 2), this.snap(cy - img.h / 2), img.w, img.h);
      return;
    }
    if (it.kind === "obstacle") {
      if (it.hit) ctx.globalAlpha = 0.35;
      const w = Math.round(this.laneW * 0.86);
      const h = Math.round(Math.max(this.ppu * 1.2, 64));
      roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 10);
      ctx.fillStyle = "#3a1f2b";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#e53e3e";
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.direction = "rtl";
      ctx.textBaseline = "middle";
      const fit = fitText(ctx, it.label, w - 10, 2, Math.round(Math.max(13, this.laneW * 0.11)), 11);
      const two = fit.lines.length > 1;
      const iconSize = Math.round(Math.min(h * (two ? 0.27 : 0.34), this.laneW * 0.2));
      ctx.font = `${iconSize}px ${FONT}`;
      ctx.fillText(it.icon, cx, this.snap(cy - h * (two ? 0.3 : 0.2)));
      ctx.font = `700 ${fit.size}px ${FONT}`;
      ctx.fillStyle = "#ffffff";
      this.drawLines(ctx, fit, cx, this.snap(cy + h * (two ? 0.16 : 0.22)));
      ctx.globalAlpha = 1;
      return;
    }
    // סיכום או קפה
    const r = Math.min(this.laneW * 0.2, this.ppu * 0.55);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = it.kind === "coffee" ? "#7b4a2a" : "#fff8d6";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = it.kind === "coffee" ? "#f6d7b0" : "#d69e2e";
    ctx.stroke();
    ctx.font = `${Math.round(r * 1.1)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(it.kind === "coffee" ? "☕\uFE0F" : "📄", cx, cy + 1);
  }

  // קלף קורס מצויר מראש ונשמר במטמון
  cardImage(it) {
    const big = it.credits >= 4;
    const w = Math.round(this.laneW * (big ? 0.98 : 0.92));
    const h = Math.round(Math.max(itemHalfH(it) * 2 * this.ppu * 0.95, big ? 104 : 88));
    const key = `${it.id}|${Math.round(w)}|${Math.round(h)}`;
    const cached = this.cardCache.get(key);
    if (cached) return cached;

    const c = document.createElement("canvas");
    const pad = 8;
    c.width = Math.ceil((w + pad * 2) * this.dpr);
    c.height = Math.ceil((h + pad * 2) * this.dpr);
    const ctx = c.getContext("2d");
    ctx.scale(this.dpr, this.dpr);
    ctx.translate(pad, pad);
    const type = CARD_TYPES[it.type];

    if (big) {
      ctx.shadowColor = "rgba(255, 209, 102, 0.9)";
      ctx.shadowBlur = 10;
    }
    roundRect(ctx, 0, 0, w, h, 10);
    ctx.fillStyle = type.color;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = big ? 4 : 2;
    ctx.strokeStyle = big ? "#ffd166" : "rgba(255,255,255,0.7)";
    ctx.stroke();

    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = type.text;
    const badge = `${it.credits} נ"ז`;
    const badgeSize = Math.round(Math.max(12, Math.min(w * 0.12, 15)));
    // שורה תחתונה: נ"ז
    ctx.font = `800 ${badgeSize}px ${FONT}`;
    ctx.textBaseline = "bottom";
    ctx.fillText(big ? `⭐ ${badge}` : badge, w / 2, h - 5);

    // סוג הקלף (כללי / עולמות / סמינריון) או שם הקורס
    const textTop = 6;
    const textBottom = h - badgeSize - 8;
    if (it.type === "general" || it.type === "worlds") {
      const fit = fitText(ctx, it.name, w - 12, 2, Math.round(Math.min(w * 0.17, 22)), 13, "800", textBottom - textTop);
      this.drawLines(ctx, fit, w / 2, (textTop + textBottom) / 2);
    } else {
      let top = textTop;
      if (it.type === "seminar") {
        ctx.font = `700 ${badgeSize}px ${FONT}`;
        ctx.textBaseline = "top";
        ctx.fillText(type.label, w / 2, top);
        top += badgeSize + 2;
      }
      const fit = fitText(ctx, it.name, w - 10, 3, Math.round(Math.min(w * 0.15, big ? 20 : 18)), 11, "800", textBottom - top);
      this.drawLines(ctx, fit, w / 2, (top + textBottom) / 2);
    }
    const img = { canvas: c, w: c.width / this.dpr, h: c.height / this.dpr };
    this.cardCache.set(key, img);
    return img;
  }

  drawLines(ctx, fit, x, midY) {
    const lh = fit.size * 1.12;
    ctx.textBaseline = "middle";
    const start = midY - ((fit.lines.length - 1) * lh) / 2;
    fit.lines.forEach((line, i) => ctx.fillText(line, x, start + i * lh));
  }

  // ציור קטן למסך החוקים, עם אותן פונקציות ציור של המשחק
  drawPreview(kind) {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    Object.assign(this, { dpr, w, h, laneW: w / 0.96, ppu: 40, playerY: h / 2 });
    this.ox = w / 2 - this.laneW / 2;
    this.playW = this.laneW;
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const center = { lane: 0, y: 0 };
    const text = (str, size, color, y = h / 2) => {
      ctx.font = `800 ${size}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = /[\u0590-\u05FF]/.test(str) ? "rtl" : "ltr";
      ctx.fillStyle = color;
      ctx.fillText(str, w / 2, y);
    };
    if (kind === "course") {
      this.drawItem({ ...center, kind: "course", type: "dept", id: "pv-prog", name: "יסודות התכנות", credits: 4 }, 0);
    } else if (kind === "prereq") {
      this.drawItem({ ...center, kind: "course", type: "dept", id: "pv-adv", name: "תכנות מתקדם", credits: 2 }, 0);
      ctx.font = `800 20px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = "ltr";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.strokeText("+20", w - 22, 14);
      ctx.fillStyle = "#ffd166";
      ctx.fillText("+20", w - 22, 14);
    } else if (kind === "summary" || kind === "coffee") {
      this.laneW = w * 1.6;
      this.ox = w / 2 - this.laneW / 2;
      this.drawItem({ ...center, kind }, 0);
    } else if (kind === "obstacle") {
      this.drawItem({ ...center, kind: "obstacle", label: "מועד ב'", icon: "📝" }, 0);
    } else if (kind === "controls") {
      this.laneW = w * 0.9;
      this.ox = w / 2 - this.laneW / 2;
      this.drawPlayer({ x: 0, invulnerable: 0, coffee: false });
      ctx.font = `800 22px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#3355dd";
      ctx.fillText("◀", 12, h / 2);
      ctx.fillText("▶", w - 12, h / 2);
    } else if (kind === "exams") {
      roundRect(ctx, 4, h / 2 - 18, w - 8, 36, 18);
      ctx.fillStyle = "#e53e3e";
      ctx.fill();
      text("⏰ מבחנים", 15, "#ffffff");
    } else if (kind === "finish") {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 4, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd166";
      ctx.fill();
      text("🎓", 38, "#000");
    }
  }

  drawPlayer(run) {
    const { ctx } = this;
    const x = this.laneX(run.x);
    const y = this.playerY;
    const r = Math.min(this.laneW * 0.17, 30);
    if (run.invulnerable > 0 && Math.floor(run.invulnerable * 10) % 2 === 0) ctx.globalAlpha = 0.4;
    if (run.coffee) {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(196, 140, 90, 0.35)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#a86b3c";
      ctx.stroke();
    }
    // גוף
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#3355dd";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    // כובע סיום
    ctx.fillStyle = "#1d2240";
    ctx.beginPath();
    ctx.moveTo(x - r * 0.95, y - r * 0.15);
    ctx.lineTo(x, y - r * 0.6);
    ctx.lineTo(x + r * 0.95, y - r * 0.15);
    ctx.lineTo(x, y + r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.1);
    ctx.lineTo(x + r * 0.7, y + r * 0.35);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawCeremony(run) {
    const { ctx } = this;
    const since = run.t - TIMELINE.segs[TIMELINE.segs.length - 1].t0;
    ctx.font = `${Math.round(this.laneW * 0.15)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 18; i++) {
      const x = ((i * 137.5) % this.w);
      const y = ((since * (60 + (i % 5) * 25) + i * 53) % (this.h + 40)) - 20;
      ctx.fillText("🎓", x, this.h - y);
    }
  }

  drawExamGlow(t) {
    const { ctx } = this;
    const a = 0.18 + 0.08 * Math.sin(t * 8);
    const g = ctx.createLinearGradient(this.ox, 0, this.ox + this.playW, 0);
    g.addColorStop(0, `rgba(229,62,62,${a})`);
    g.addColorStop(0.18, "rgba(229,62,62,0)");
    g.addColorStop(0.82, "rgba(229,62,62,0)");
    g.addColorStop(1, `rgba(229,62,62,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(this.ox, 0, this.playW, this.h);
  }

  drawFloaters(dt) {
    const { ctx } = this;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const x = this.ox + this.playW / 2;
    this.floaters = this.floaters.filter((f) => (f.age += dt) < 1.1);
    this.floaters.forEach((f, i) => {
      const y = this.playerY - 70 - f.age * 70 - i * 26;
      ctx.globalAlpha = Math.max(0, 1 - f.age / 1.1);
      ctx.direction = f.dir;
      ctx.font = `800 ${Math.round(Math.max(20, this.laneW * 0.15))}px ${FONT}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
    });
    ctx.globalAlpha = 1;
  }

  drawBanner(dt) {
    if (!this.banner) return;
    const b = this.banner;
    b.age += dt;
    if (b.age > 1.8) { this.banner = null; return; }
    const { ctx } = this;
    const a = b.age < 0.15 ? b.age / 0.15 : b.age > 1.4 ? (1.8 - b.age) / 0.4 : 1;
    ctx.globalAlpha = Math.max(0, a);
    const text = b.sub ? `${b.text} · ${b.sub}` : b.text;
    ctx.font = `800 ${Math.round(Math.min(18, this.playW * 0.05))}px ${FONT}`;
    ctx.direction = "rtl";
    const w = Math.min(this.playW - 16, ctx.measureText(text).width + 32);
    const x = this.snap(this.ox + (this.playW - w) / 2);
    const y = this.snap(this.topInset + 6);
    roundRect(ctx, x, y, w, 30, 15);
    ctx.fillStyle = "rgba(20,22,48,0.85)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, this.snap(x + w / 2), y + 15);
    ctx.globalAlpha = 1;
  }
}

