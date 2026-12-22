/** Free-drive drift score: slide to collect, straighten to bank, crash to lose. */

/** Radians and m/s from which a car counts as sliding; beyond MAX_ANGLE it is just spinning. */
const MIN_ANGLE = 0.2;
const MAX_ANGLE = 1.7;
const MIN_SPEED = 8;
const POINTS = 10;
/** Seconds straight until the slide is banked. */
const BANK_AFTER = 1.5;
/** Seconds of one slide per extra multiplier step. */
const STEP_EVERY = 2;
const MAX_MULTIPLIER = 5;

export function createDrift() {
  let straight = 0;
  let slid = 0;
  let sliding = false;
  const drift = {
    /** Banked points. */
    total: 0,
    /** Collected, before the multiplier. */
    pending: 0,
    multiplier: 1,
    update(dt: number, angle: number, speed: number, crashed: boolean): void {
      if (crashed) return drift.drop();
      const size = Math.abs(angle);
      if (size > MIN_ANGLE && size < MAX_ANGLE && speed > MIN_SPEED) {
        // A new slide linked to an unbanked one raises the combo.
        if (!sliding && drift.pending > 0) raise();
        sliding = true;
        straight = 0;
        slid += dt;
        if (slid >= STEP_EVERY) {
          slid -= STEP_EVERY;
          raise();
        }
        drift.pending += size * speed * POINTS * dt;
        return;
      }
      sliding = false;
      if (drift.pending === 0) return;
      straight += dt;
      if (straight < BANK_AFTER) return;
      drift.total += Math.round(drift.pending * drift.multiplier);
      drift.drop();
    },
    /** Forgets what is not banked. */
    drop(): void {
      drift.pending = 0;
      drift.multiplier = 1;
      straight = 0;
      slid = 0;
      sliding = false;
    },
    reset(): void {
      drift.drop();
      drift.total = 0;
    },
  };
  function raise(): void {
    drift.multiplier = Math.min(MAX_MULTIPLIER, drift.multiplier + 1);
  }
  return drift;
}
