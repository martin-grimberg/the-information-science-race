// לוגיקת המשחק בלי ציור: זמן, תנועה, איסוף, פגיעות וניקוד.
// הכול נקבע לפי זמן שעבר (dt), לא לפי מספר פריימים.
import { RULES, SCORING, STAGES } from "./content.js";
import { buildTrack, distanceAt, segmentAt, SIZES, LANES } from "./track.js";

const MAX_STEP = 1 / 120; // צעד פנימי מרבי, כדי שפגיעה לא "תדלג" בפריים איטי
const MAX_FRAME = 0.1; // פריים ארוך יותר נחתך (למשל אחרי השהיה)

let sharedTrack = null;
export function getTrack() {
  if (!sharedTrack) sharedTrack = buildTrack();
  return sharedTrack;
}

export function itemHalfH(item) {
  if (item.kind === "course") return SIZES.cardHalfH[item.credits] ?? SIZES.cardHalfH[2];
  if (item.kind === "obstacle") return SIZES.obstacleHalfH;
  return SIZES.smallHalfH;
}

export class GameRun {
  constructor(track = getTrack()) {
    this.track = track;
    this.items = track.items.map((it) => ({ ...it, taken: false, hit: false }));
    this.t = 0;
    this.d = 0;
    this.x = 1; // מיקום אופקי רציף, 0 = הנתיב השמאלי על המסך
    this.targetLane = 1;
    this.energy = RULES.startEnergy;
    this.coffee = false;
    this.invulnerable = 0;
    this.score = 0;
    this.credits = 0;
    this.seminars = 0;
    this.collected = new Set();
    this.hits = 0;
    this.over = false;
    this.finished = false;
    this.next = 0; // הפריט הראשון שעוד לא עבר
    this.events = []; // אירועים לתצוגה (ניקוד צף, הודעות)
  }

  get segment() { return segmentAt(this.t); }
  get stageIndex() { return this.segment.stage; }
  get exam() { return this.segment.exam; }
  get stageNumber() { return this.stageIndex + 1; }

  // ימינה = +1 על המסך, שמאלה = -1. בלי קשר לכיוון הכתיבה
  move(dir) {
    if (this.over) return;
    this.targetLane = Math.max(0, Math.min(LANES - 1, this.targetLane + dir));
  }

  update(frameDt) {
    let dt = Math.min(Math.max(frameDt, 0), MAX_FRAME);
    while (dt > 0 && !this.over) {
      const step = Math.min(dt, MAX_STEP);
      this.step(step);
      dt -= step;
    }
  }

  step(dt) {
    this.t = Math.min(this.t + dt, this.track.totalTime);
    this.d = distanceAt(this.t);

    const laneSpeed = 1 / SIZES.laneSwitchSeconds;
    const dx = this.targetLane - this.x;
    const maxMove = laneSpeed * dt;
    this.x = Math.abs(dx) <= maxMove ? this.targetLane : this.x + Math.sign(dx) * maxMove;

    if (this.invulnerable > 0) this.invulnerable = Math.max(0, this.invulnerable - dt);

    this.checkItems();

    if (this.t >= this.track.totalTime && !this.over) this.finish();
  }

  checkItems() {
    const items = this.items;
    // דילוג על פריטים שכבר עברו לגמרי
    while (this.next < items.length && items[this.next].y + 1.5 < this.d - SIZES.playerHalfH) this.next++;
    for (let i = this.next; i < items.length; i++) {
      const it = items[i];
      const halfH = itemHalfH(it);
      if (it.y - halfH > this.d + SIZES.playerHalfH) break; // עוד לפנינו
      if (it.taken || it.hit) continue;
      if (Math.abs(it.y - this.d) >= halfH + SIZES.playerHalfH) continue;
      const halfW = it.kind === "obstacle" ? SIZES.obstacleHalfW : SIZES.itemHalfW;
      if (Math.abs(it.lane - this.x) >= halfW + SIZES.playerHalfW) continue;
      if (it.kind === "obstacle") this.hitObstacle(it);
      else this.collect(it);
      if (this.over) return;
    }
  }

  collect(it) {
    it.taken = true;
    if (it.kind === "summary") {
      this.addScore(SCORING.summary);
      this.emit("score", { points: SCORING.summary });
    } else if (it.kind === "coffee") {
      const had = this.coffee;
      this.coffee = true;
      this.emit("coffee", { had });
    } else if (it.kind === "course") {
      if (it.type === "seminar") {
        if (this.seminars >= SCORING.countedSeminars) {
          this.emit("extraSeminar", {});
          return;
        }
        this.seminars++;
      }
      const credits = Math.min(it.credits, SCORING.maxCredits - this.credits);
      this.credits += credits;
      let points = credits * SCORING.pointsPerCredit;
      const bonus = it.prereqs.length > 0 && it.prereqs.every((p) => this.collected.has(p));
      if (bonus) points += SCORING.prereqBonus;
      this.collected.add(it.id);
      this.addScore(points);
      this.emit("course", { points, bonus, credits, name: it.name });
    }
  }

  hitObstacle(it) {
    if (this.invulnerable > 0) return;
    it.hit = true;
    this.invulnerable = RULES.invulnerableSeconds;
    if (this.coffee) {
      this.coffee = false;
      this.emit("shield", {});
      return;
    }
    this.hits++;
    this.energy--;
    this.emit("hit", { energy: this.energy });
    if (this.energy <= 0) {
      this.over = true;
      this.emit("over", {});
    }
  }

  finish() {
    this.over = true;
    this.finished = true;
    const bonus = SCORING.finishBonus + SCORING.perEnergyLeft * this.energy;
    this.addScore(bonus);
    this.emit("finish", { points: bonus });
  }

  addScore(p) {
    this.score = Math.min(SCORING.maxScore, this.score + p);
  }

  emit(type, data) {
    this.events.push({ type, t: this.t, ...data });
  }

  result() {
    return {
      score: Math.round(this.score),
      credits: this.credits,
      stage: this.finished ? STAGES.length : this.stageNumber,
      energy: this.energy,
      finished: this.finished,
      honors: this.finished && this.credits === SCORING.maxCredits,
      hits: this.hits,
    };
  }
}
