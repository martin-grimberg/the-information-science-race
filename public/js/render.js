// ציור המשחק על Canvas: מבט מלמעלה על שביל בקמפוס, שלושה נתיבים.
// צבעים: פלטת בר-אילן מ-content.js
import { STAGES, CARD_TYPES, TEXTS, COLORS } from "./content.js";
import { TIMELINE } from "./track.js";
import { itemHalfH } from "./game.js";

export const FONT = '"Rubik", "Segoe UI", "Noto Sans Hebrew", "Arial Hebrew", Arial, "DejaVu Sans", sans-serif';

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

// מספר קבוע לכל מקום במסלול, לפיזור עצים ובניינים (לא אקראי)
function hash(n, salt) {
  let x = (Math.imul(n, 73856093) ^ Math.imul(salt + 7, 19349663)) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0x5bd1e995) >>> 0;
  return ((x ^ (x >>> 15)) >>> 0) % 1000;
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amount)));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cardCache = new Map();
    this.floaters = [];
    this.banner = null;
    this.topInset = 0;
    this.dpr = 1;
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
    const dir = /[֐-׿]/.test(text) ? "rtl" : "ltr";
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

    // דשא, ועליו עצים, בניינים ופנסים בצדדים
    ctx.fillStyle = theme.lawn;
    ctx.fillRect(0, 0, this.w, this.h);
    this.drawScenery(d, theme);

    // השביל, עם אריחים שזזים עם המרחק
    ctx.fillStyle = theme.road;
    ctx.fillRect(this.ox, 0, this.playW, this.h);
    const tile = this.ppu * 1.4;
    const tileOffset = (d * this.ppu) % tile;
    ctx.fillStyle = theme.lane;
    ctx.globalAlpha = 0.35;
    for (let y = tileOffset - tile; y < this.h; y += tile) ctx.fillRect(this.ox, this.snap(y), this.playW, 1);
    ctx.globalAlpha = 1;
    // שוליים
    ctx.fillStyle = theme.edge;
    ctx.fillRect(this.ox - 5, 0, 5, this.h);
    ctx.fillRect(this.ox + this.playW, 0, 5, this.h);

    // קווי נתיבים מקווקווים
    const dash = 1.6 * this.ppu;
    const offset = this.snap((d * this.ppu) % (dash * 2));
    ctx.fillStyle = theme.lane;
    for (let l = 1; l < 3; l++) {
      const x = this.snap(this.ox + this.laneW * l - 2);
      for (let y = -dash * 2 + offset; y < this.h; y += dash * 2) ctx.fillRect(x, y, 4, dash);
    }

    this.drawStageLines(d, theme);

    // פריטים
    const top = d + (this.playerY + 60) / this.ppu;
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

  drawScenery(d, theme) {
    const side = this.ox;
    if (side < 30) return;
    const block = 5;
    const first = Math.floor((d - (this.h - this.playerY) / this.ppu) / block) - 2;
    const last = Math.ceil((d + this.playerY / this.ppu) / block) + 2;
    const columns = side > 330 ? 2 : 1;
    for (let b = first; b <= last; b++) {
      for (const s of [0, 1]) {
        for (let col = 0; col < columns; col++) {
          const r = hash(b * 3 + col, s);
          const y = this.screenY(b * block + col * 2.5, d);
          const margin = 18 + (r % 30) + col * 180;
          if (col === 0 && r > 880) this.drawLamp(s, y, theme);
          else if (r < 400) this.drawBuilding(s, y, side, margin, r, theme);
          else this.drawTree(s, y, side, margin, r, theme);
        }
      }
    }
  }

  drawBuilding(s, y, side, margin, r, theme) {
    const { ctx } = this;
    const w = Math.min(side - margin - 10, 100 + (r % 4) * 20);
    if (w < 60) return;
    const h = this.ppu * (2.2 + (r % 3) * 0.6);
    const x = s === 0 ? this.ox - margin - w : this.ox + this.playW + margin;
    ctx.fillStyle = "rgba(0, 30, 10, 0.25)";
    roundRect(ctx, x + 6, y - h + 6, w, h, 8);
    ctx.fill();
    ctx.fillStyle = theme.building;
    roundRect(ctx, x, y - h, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = shade(theme.lawn, -0.15);
    ctx.lineWidth = 2;
    ctx.stroke();
    // חלונות
    ctx.fillStyle = theme.window;
    if (theme.night) { ctx.shadowColor = theme.window; ctx.shadowBlur = 8; }
    for (let wy = y - h + 12; wy < y - 16; wy += 20) {
      for (let wx = x + 12; wx < x + w - 18; wx += 20) {
        if (!theme.night || (wx * 3 + wy) % 7 > 2) ctx.fillRect(Math.round(wx), Math.round(wy), 10, 10);
      }
    }
    ctx.shadowBlur = 0;
  }

  drawTree(s, y, side, margin, r, theme) {
    const { ctx } = this;
    const rad = this.ppu * (0.55 + (r % 5) * 0.08);
    const x = s === 0 ? this.ox - margin - rad - (r % 40) : this.ox + this.playW + margin + rad + (r % 40);
    if (x - rad < 0 || x + rad > this.w) return;
    ctx.fillStyle = "rgba(0, 30, 10, 0.25)";
    ctx.beginPath();
    ctx.arc(x + rad * 0.25, y + rad * 0.25, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.tree;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(theme.tree, 0.12);
    ctx.beginPath();
    ctx.arc(x - rad * 0.25, y - rad * 0.25, rad * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  drawLamp(s, y, theme) {
    const { ctx } = this;
    const x = s === 0 ? this.ox - 14 : this.ox + this.playW + 14;
    if (theme.night) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, this.ppu * 1.4);
      g.addColorStop(0, "rgba(234, 185, 65, 0.55)");
      g.addColorStop(1, "rgba(234, 185, 65, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, this.ppu * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.graphite;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.night ? COLORS.gold : COLORS.goldLight;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // פס בתחילת כל סמסטר ובתחילת תקופת המבחנים
  drawStageLines(d, theme) {
    const { ctx } = this;
    for (const seg of TIMELINE.segs) {
      const y = this.snap(this.screenY(seg.d0, d));
      if (y < -40 || y > this.h + 40 || seg.d0 === 0) continue;
      const exam = seg.exam;
      ctx.fillStyle = exam ? COLORS.danger : theme.edge;
      ctx.fillRect(this.ox, y - 3, this.playW, 6);
      const label = exam ? TEXTS.exams : STAGES[seg.stage].name;
      ctx.font = `700 ${Math.round(Math.max(13, this.laneW * 0.1))}px ${FONT}`;
      ctx.direction = "rtl";
      const w = ctx.measureText(label).width + 24;
      const x = this.snap(this.ox + (this.playW - w) / 2);
      roundRect(ctx, x, y - 13, w, 26, 13);
      ctx.fillStyle = exam ? COLORS.danger : theme.edge;
      ctx.fill();
      ctx.fillStyle = exam || theme.edge !== COLORS.gold ? COLORS.mint : COLORS.darkGreen;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, this.snap(x + w / 2), y + 1);
    }
    // שער הטקס בסוף המסלול
    const fy = this.snap(this.screenY(TIMELINE.totalDistance, d));
    if (fy > -80 && fy < this.h) {
      const g = ctx.createLinearGradient(this.ox, 0, this.ox + this.playW, 0);
      g.addColorStop(0, COLORS.goldDark);
      g.addColorStop(0.5, COLORS.gold);
      g.addColorStop(1, COLORS.goldDark);
      ctx.fillStyle = g;
      ctx.fillRect(this.ox - 5, fy - 22, this.playW + 10, 44);
      ctx.font = `800 ${Math.round(Math.max(18, this.laneW * 0.15))}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = "rtl";
      ctx.fillStyle = COLORS.darkGreen;
      ctx.fillText("טקס הסיום", this.ox + this.playW / 2, fy + 1);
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
      const x = this.snap(cx - w / 2);
      const y = this.snap(cy - h / 2);
      ctx.fillStyle = "rgba(0, 20, 8, 0.3)";
      roundRect(ctx, x + 3, y + 4, w, h, 12);
      ctx.fill();
      roundRect(ctx, x, y, w, h, 12);
      ctx.fillStyle = COLORS.graphite;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLORS.danger;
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
      ctx.fillStyle = COLORS.mint;
      this.drawLines(ctx, fit, cx, this.snap(cy + h * (two ? 0.16 : 0.22)));
      ctx.globalAlpha = 1;
      return;
    }
    // סיכום או קפה
    const coffee = it.kind === "coffee";
    const r = Math.min(this.laneW * 0.2, this.ppu * 0.55);
    ctx.fillStyle = "rgba(0, 20, 8, 0.25)";
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 3, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = coffee ? "#6B4226" : COLORS.mint;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = coffee ? COLORS.goldLight : COLORS.gold;
    ctx.stroke();
    ctx.font = `${Math.round(r * 1.1)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(coffee ? "☕️" : "📄", cx, cy + 1);
  }

  // קלף קורס מצויר מראש ונשמר במטמון
  cardImage(it) {
    const big = it.credits >= 4;
    const w = Math.round(this.laneW * (big ? 0.98 : 0.92));
    const h = Math.round(Math.max(itemHalfH(it) * 2 * this.ppu * 0.95, big ? 104 : 88));
    const key = `${it.id}|${w}|${h}|${this.dpr}`;
    const cached = this.cardCache.get(key);
    if (cached) return cached;

    const c = document.createElement("canvas");
    const pad = 10;
    c.width = Math.ceil((w + pad * 2) * this.dpr);
    c.height = Math.ceil((h + pad * 2) * this.dpr);
    const ctx = c.getContext("2d");
    ctx.scale(this.dpr, this.dpr);
    ctx.translate(pad, pad);
    const type = CARD_TYPES[it.type];

    // צל, רקע עם הדגשה עדינה למעלה
    ctx.shadowColor = big ? "rgba(234, 185, 65, 0.85)" : "rgba(0, 20, 8, 0.35)";
    ctx.shadowBlur = big ? 12 : 6;
    ctx.shadowOffsetY = big ? 0 : 3;
    roundRect(ctx, 0, 0, w, h, 12);
    ctx.fillStyle = type.color;
    ctx.fill();
    ctx.shadowColor = "transparent";
    const shine = ctx.createLinearGradient(0, 0, 0, h);
    shine.addColorStop(0, "rgba(255,255,255,0.18)");
    shine.addColorStop(0.5, "rgba(255,255,255,0)");
    ctx.fillStyle = shine;
    ctx.fill();
    if (big) {
      const gold = ctx.createLinearGradient(0, 0, w, h);
      gold.addColorStop(0, COLORS.goldLight);
      gold.addColorStop(0.5, COLORS.gold);
      gold.addColorStop(1, COLORS.goldDark);
      ctx.lineWidth = 4;
      ctx.strokeStyle = gold;
    } else {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
    }
    ctx.stroke();

    ctx.direction = "rtl";
    ctx.textAlign = "center";
    const badgeSize = Math.round(Math.max(12, Math.min(w * 0.12, 15)));
    // תווית נ"ז בתחתית
    const badge = `${it.credits} נ"ז`;
    ctx.font = `700 ${badgeSize}px ${FONT}`;
    const bw = ctx.measureText(badge).width + (big ? 34 : 18);
    roundRect(ctx, (w - bw) / 2, h - badgeSize - 9, bw, badgeSize + 6, (badgeSize + 6) / 2);
    ctx.fillStyle = big ? COLORS.gold : "rgba(0, 40, 15, 0.28)";
    ctx.fill();
    ctx.fillStyle = big ? COLORS.darkGreen : type.text;
    ctx.textBaseline = "middle";
    ctx.fillText(big ? `★ ${badge}` : badge, w / 2, h - badgeSize / 2 - 6);

    // שם הקורס, ומעליו סוג הקלף לסמינריונים
    ctx.fillStyle = type.text;
    const textTop = 7;
    const textBottom = h - badgeSize - 12;
    if (it.type === "general" || it.type === "worlds") {
      const fit = fitText(ctx, it.name, w - 12, 2, Math.round(Math.min(w * 0.17, 22)), 13, "800", textBottom - textTop);
      this.drawLines(ctx, fit, w / 2, (textTop + textBottom) / 2);
    } else {
      let top = textTop;
      if (it.type === "seminar") {
        ctx.font = `600 ${badgeSize - 1}px ${FONT}`;
        ctx.textBaseline = "top";
        ctx.fillText(type.label, w / 2, top);
        top += badgeSize + 1;
      }
      const fit = fitText(ctx, it.name, w - 10, 3, Math.round(Math.min(w * 0.15, big ? 20 : 18)), 11, "700", textBottom - top);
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
    Object.assign(this, { dpr, w, h, laneW: w / 0.98, ppu: 40, playerY: h / 2 });
    this.ox = w / 2 - this.laneW / 2;
    this.playW = this.laneW;
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const center = { lane: 0, y: 0 };
    const label = (str, size, color, x, y) => {
      ctx.font = `800 ${size}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = /[֐-׿]/.test(str) ? "rtl" : "ltr";
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
    };
    if (kind === "course") {
      this.drawItem({ ...center, kind: "course", type: "dept", id: "pv-prog", name: "יסודות התכנות", credits: 4 }, 0);
    } else if (kind === "prereq") {
      this.drawItem({ ...center, kind: "course", type: "dept", id: "pv-adv", name: "תכנות מתקדם", credits: 2 }, 0);
      roundRect(ctx, w - 44, 0, 44, 24, 12);
      ctx.fillStyle = COLORS.gold;
      ctx.fill();
      label("+20", 15, COLORS.darkGreen, w - 22, 13);
    } else if (kind === "summary" || kind === "coffee") {
      this.laneW = w * 1.6;
      this.ox = w / 2 - this.laneW / 2;
      this.drawItem({ ...center, kind }, 0);
    } else if (kind === "obstacle") {
      this.drawItem({ ...center, kind: "obstacle", label: "מועד ב'", icon: "📝" }, 0);
    } else if (kind === "controls") {
      this.laneW = w * 0.9;
      this.ox = w / 2 - this.laneW / 2;
      this.drawPlayer({ x: 0, d: 0, invulnerable: 0, coffee: false });
      label("◀", 22, COLORS.midGreen, 12, h / 2);
      label("▶", 22, COLORS.midGreen, w - 12, h / 2);
    } else if (kind === "exams") {
      roundRect(ctx, 2, h / 2 - 18, w - 4, 36, 18);
      ctx.fillStyle = COLORS.danger;
      ctx.fill();
      label("מבחנים", 15, COLORS.mint, w / 2, h / 2 + 1);
    } else if (kind === "finish") {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, COLORS.goldLight);
      g.addColorStop(0.5, COLORS.gold);
      g.addColorStop(1, COLORS.goldDark);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 6, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      this.drawCap(w / 2, h / 2 + 4, 26, 0);
    }
  }

  // כובע סיום: ריבוע מסובב עם ציצית זהב
  drawCap(x, y, size, angle, outline = false, fill = COLORS.darkGreen, tassel = COLORS.gold) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.55);
    ctx.lineTo(size, 0);
    ctx.lineTo(0, size * 0.55);
    ctx.lineTo(-size, 0);
    ctx.closePath();
    ctx.fill();
    if (outline) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = COLORS.mint;
      ctx.stroke();
    }
    ctx.strokeStyle = tassel;
    ctx.lineWidth = Math.max(2, size * 0.12);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size * 0.7, size * 0.45);
    ctx.stroke();
    ctx.fillStyle = tassel;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, size * 0.12), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // הסטודנט/ית ממבט מלמעלה: תיק, כתפיים, ידיים שזזות וכובע סיום
  drawPlayer(run) {
    const { ctx } = this;
    const x = this.snap(this.laneX(run.x));
    const y = this.snap(this.playerY);
    const r = Math.min(this.laneW * 0.2, 32);
    const swing = Math.sin((run.d ?? 0) * 2.4) * r * 0.35;
    if (run.invulnerable > 0 && Math.floor(run.invulnerable * 10) % 2 === 0) ctx.globalAlpha = 0.4;
    // צל
    ctx.fillStyle = "rgba(0, 20, 8, 0.25)";
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 5, r * 1.15, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    // הילת קפה
    if (run.coffee) {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(229, 220, 141, 0.3)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLORS.gold;
      ctx.stroke();
    }
    // תיק גב
    roundRect(ctx, x - r * 0.55, y + r * 0.25, r * 1.1, r * 0.85, r * 0.25);
    ctx.fillStyle = COLORS.goldDark;
    ctx.fill();
    // ידיים
    ctx.fillStyle = COLORS.midGreen;
    ctx.beginPath();
    ctx.arc(x - r * 1.0, y + swing, r * 0.3, 0, Math.PI * 2);
    ctx.arc(x + r * 1.0, y - swing, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // כתפיים
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.95, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.green;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS.mint;
    ctx.stroke();
    // ראש עם כובע סיום
    this.drawCap(x, y - r * 0.12, r * 0.68, 0, true);
    ctx.globalAlpha = 1;
  }

  drawCeremony(run) {
    const since = run.t - TIMELINE.segs[TIMELINE.segs.length - 1].t0;
    for (let i = 0; i < 22; i++) {
      const x = (i * 137.5) % this.w;
      const y = this.h - (((since * (60 + (i % 5) * 25) + i * 53) % (this.h + 40)) - 20);
      const gold = i % 3 !== 0;
      this.drawCap(x, y, 11 + (i % 3) * 3, since * (1 + (i % 4) * 0.5) + i, false,
        gold ? COLORS.gold : COLORS.mint, gold ? COLORS.darkGreen : COLORS.gold);
    }
  }

  drawExamGlow(t) {
    const { ctx } = this;
    const a = 0.2 + 0.08 * Math.sin(t * 8);
    const g = ctx.createLinearGradient(this.ox, 0, this.ox + this.playW, 0);
    g.addColorStop(0, `rgba(214,69,69,${a})`);
    g.addColorStop(0.16, "rgba(214,69,69,0)");
    g.addColorStop(0.84, "rgba(214,69,69,0)");
    g.addColorStop(1, `rgba(214,69,69,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(this.ox, 0, this.playW, this.h);
  }

  drawFloaters(dt) {
    const { ctx } = this;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const x = this.snap(this.ox + this.playW / 2);
    this.floaters = this.floaters.filter((f) => (f.age += dt) < 1.1);
    this.floaters.forEach((f, i) => {
      const y = this.snap(this.playerY - 70 - f.age * 70 - i * 28);
      ctx.globalAlpha = Math.max(0, 1 - f.age / 1.1);
      ctx.direction = f.dir;
      ctx.font = `800 ${Math.round(Math.max(22, this.laneW * 0.16))}px ${FONT}`;
      ctx.lineWidth = 5;
      ctx.lineJoin = "round";
      ctx.strokeStyle = COLORS.darkGreen;
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
    });
    ctx.globalAlpha = 1;
  }

  // פס צר מתחת לשורת המידע בתחילת שלב או תקופת מבחנים
  drawBanner(dt) {
    if (!this.banner) return;
    const b = this.banner;
    b.age += dt;
    if (b.age > 1.8) { this.banner = null; return; }
    const { ctx } = this;
    const a = b.age < 0.15 ? b.age / 0.15 : b.age > 1.4 ? (1.8 - b.age) / 0.4 : 1;
    ctx.globalAlpha = Math.max(0, a);
    const text = b.sub ? `${b.text} · ${b.sub}` : b.text;
    ctx.font = `700 ${Math.round(Math.min(17, this.playW * 0.045))}px ${FONT}`;
    ctx.direction = "rtl";
    const w = Math.min(this.playW - 16, ctx.measureText(text).width + 32);
    const x = this.snap(this.ox + (this.playW - w) / 2);
    const y = this.snap(this.topInset + 8);
    roundRect(ctx, x, y, w, 30, 15);
    ctx.fillStyle = "rgba(0, 40, 15, 0.9)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = COLORS.gold;
    ctx.stroke();
    ctx.fillStyle = COLORS.mint;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, this.snap(x + w / 2), y + 16);
    ctx.globalAlpha = 1;
  }
}
