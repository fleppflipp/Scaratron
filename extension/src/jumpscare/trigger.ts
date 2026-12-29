import type { Score } from "../statistics/statistics";

export const defaultSettings = {
  enabled: false,
  requireDominance: false,
  duration: 20,
  target: "Happy",
  probability: 30,
  cooldown: 60,
};

export type Settings = typeof defaultSettings;

type Sample = {
  time: number;
  label: string;
};

const DOMINANCE = 0.6;
const CONFIDENCE = 0.7;
const CONFIRMATIONS = 4;

//   triggers a jumpscare with a given probability and cooldown when the user switches to the target emotion and displays it more than CONFIRMATIONS after a single
//   non-target emotion has dominated the preceding duration window by DOMINANCE amount

export class JumpscareTrigger {
  private history: Sample[] = [];
  private matches = 0;
  private lastTrigger = -Infinity;
  private started = -1;
  private armed = false;

  reset() {
    this.history = [];
    this.matches = 0;
    this.started = -1;
    this.armed = false;
  }

  update(scores: Score[], settings: Settings, now: number): boolean {
    if (!settings.enabled || !scores.length) {
      this.reset();
      return false;
    }

    const duration = settings.duration * 1000;

    if (this.started < 0) this.started = now;

    this.history = this.history.filter(
      (sample) => now - sample.time <= duration,
    );

    const winner = scores.reduce((best, current) =>
      current.score > best.score ? current : best,
    );

    const target =
      winner.label === settings.target && winner.score >= CONFIDENCE;

    // check the previous expression only at the start of a new target streak.
    if (!target) {
      this.matches = 0;

      // allow a new trigger after a different expression.
      if (winner.label !== settings.target) {
        this.armed = true;
      }
    } else {
      if (this.matches === 0 && settings.requireDominance) {
        this.armed =
          now - this.started >= duration && this.isDominant(settings.target);
      }

      this.matches++;
    }

    this.history.push({
      time: now,
      label: winner.label,
    });

    if (!this.armed || this.matches < CONFIRMATIONS) return false;

    if (now - this.lastTrigger < settings.cooldown * 1000) return false;

    // roll only once per expression change.
    this.armed = false;

    if (Math.random() * 100 >= settings.probability) return false;

    this.lastTrigger = now;
    return true;
  }

  private isDominant(target: string): boolean {
    const counts = new Map<string, number>();

    for (const { label } of this.history) {
      if (label === target) continue;

      counts.set(label, (counts.get(label) ?? 0) + 1);
    }

    return [...counts.values()].some(
      (count) => count >= this.history.length * DOMINANCE,
    );
  }
}
