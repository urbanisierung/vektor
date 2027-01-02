import { expect, test } from "vite-plus/test";
import { Pilot, SKILLS } from "./bot";
import { DOORS, type Post, POSTS } from "./map";
import { freshProgress, mostDraughts } from "./progress";
import { dayOf, rush, rushProgress } from "./rounds";
import { FOES, FOUNDER, STILL, type Voice } from "./tuning";
import { Button, World } from "./world";

/** The lane, wide and straight, with one foe two steps ahead. */
function meet(kind: Post["kind"], voice: Voice = "true", far = 2.2): World {
  const p = freshProgress(voice);
  const w = new World({ mode: "lesson", seed: 3, progress: p, start: [0, -54 + 18, Math.PI], posts: [{ kind, x: 0, z: -36 - far }] }); // prettier-ignore
  return w;
}
const run = (w: World, ticks: number, each?: (i: number) => void): void => {
  for (let i = 0; i < ticks; i++) {
    each?.(i);
    w.step();
  }
};
const press = (w: World, button: number): void => {
  w.input.buttons = button;
  w.step();
  w.input.buttons = 0;
};

test("a tap that lands within the toll stills it, whatever tick of it", { timeout: 60_000 }, () => {
  for (const lead of [3, 6, 9]) {
    const w = meet("verger");
    const foe = w.foes[0]!;
    w.stir(foe);
    w.strikeWith(foe, 0);
    run(w, 200, () => {
      w.input.buttons = Math.abs(foe.left - lead - 5) < 0.6 ? Button.tap : 0;
    });
    expect(w.p.stills, `lead ${lead}`).toBe(1);
    expect(w.life).toBe(FOUNDER.life);
  }
});
test("too early, too late or not at all, and it lands", () => {
  for (const lead of [STILL.before + 14, -9, 999]) {
    const w = meet("verger");
    const foe = w.foes[0]!;
    w.stir(foe);
    w.strikeWith(foe, 0);
    for (let i = 0; i < 70; i++) {
      w.input.buttons = Math.abs(foe.left - lead - 5) < 0.6 ? Button.tap : 0;
      w.step();
    }
    expect(w.p.stills, `lead ${lead}`).toBe(0);
    expect(w.life).toBeLessThan(FOUNDER.life);
  }
});
test("a cracked toll cannot be stilled, but slipped", () => {
  const tapped = meet("sexton", "true", 2.4);
  const foe = tapped.foes[0]!;
  tapped.stir(foe);
  tapped.strikeWith(foe, 1);
  run(tapped, 100, () => (tapped.input.buttons = Math.abs(foe.left - 9) < 0.6 ? Button.tap : 0));
  expect(tapped.p.stills).toBe(0);
  expect(tapped.life).toBeLessThan(FOUNDER.life);

  const slipped = meet("sexton", "true", 2.4);
  const other = slipped.foes[0]!;
  slipped.stir(other);
  slipped.strikeWith(other, 1);
  run(slipped, 80, () => {
    slipped.input.buttons = Math.abs(other.left - 3) < 0.6 ? Button.dodge : 0;
  });
  expect(slipped.life).toBe(FOUNDER.life);
});
test("a blow costs breath, and calm brings it back", () => {
  const w = meet("verger", "true", 30);
  press(w, Button.light);
  run(w, 30);
  const low = w.breath;
  expect(low).toBeLessThan(FOUNDER.breath);
  run(w, 200);
  expect(w.breath).toBe(FOUNDER.breath);
});
const harm = (voice: Voice): [number, number] => {
  const w = meet("verger", voice);
  const foe = w.foes[0]!;
  w.stir(foe);
  w.strikeWith(foe, 0);
  let ticks = 0;
  while (w.life === FOUNDER.life && ticks < 400) {
    w.step();
    ticks++;
  }
  return [ticks, FOUNDER.life - w.life];
};
test("softer bells warn longer, strike softer and take nothing", () => {
  const [plain, soft] = [harm("true"), harm("soft")];
  expect(soft[0]).toBeGreaterThan(plain[0] * 1.25);
  expect(soft[1]).toBeLessThan(plain[1] * 0.6);
});
test(
  "whoever falls wakes at the last fire, and the bronze waits where they fell",
  { timeout: 60_000 },
  () => {
    for (const voice of ["true", "soft"] as const) {
      const p = freshProgress(voice);
      p.bronze = 300;
      const w = new World({ mode: "story", seed: 1, progress: p, start: [0.4, -16, Math.PI] });
      w.life = 1;
      run(w, 60 * 20, () => (w.eventCount = 0));
      expect(p.falls).toBe(1);
      expect([p.bronze, p.knell!.bronze]).toEqual(voice === "true" ? [0, 300] : [300, 0]);
      expect(Math.hypot(w.x, w.z)).toBeLessThan(6);
      // Rung, it gives everything back and hushes who is near.
      const at = p.knell!;
      const again = new World({
        mode: "story",
        seed: 1,
        progress: p,
        start: [at.x, at.z + 0.8, Math.PI],
      });
      again.stir(again.foes[0]!);
      again.step();
      expect(again.near?.kind).toBe("knell");
      press(again, Button.use);
      expect(p.bronze).toBe(300);
      expect(p.knell).toBeNull();
      expect(again.foes[0]!.doing).toBe("hushed");
    }
  },
);
test("rest fills the draughts and brings the foes back, but not the great bells", () => {
  const p = freshProgress();
  p.stilled = ["osmund"];
  p.phials = 2;
  const w = new World({ mode: "story", seed: 1, progress: p });
  w.draughts = 0;
  w.foes[0]!.doing = "gone";
  w.rest("stairfoot");
  expect(w.draughts).toBe(mostDraughts(p));
  expect(w.foes[0]!.doing).toBe("sleep");
  expect(w.foes.some((f) => f.boss === "osmund")).toBe(false);
});
test("the water closes behind whoever meets a great bell, and opens again", () => {
  const w = new World({
    mode: "story",
    seed: 1,
    progress: freshProgress(),
    start: [-3.5, -70, Math.PI],
  });
  const veil = DOORS.findIndex((d) => d.boss === "osmund");
  run(w, 30);
  expect(w.boss).toBe("osmund");
  expect(w.open[veil]).toBe(0);
  w.harm(
    w.foes.find((f) => f.boss === "osmund")!,
    1e6,
  );
  run(w, 90);
  expect(w.open[veil]).toBe(1);
  expect(w.p.lit).toContain("yard");
});
const play = (): string => {
  const w = new World({ mode: "rush", seed: 9, progress: rushProgress("true"), rounds: rush() });
  const pilot = new Pilot(w, SKILLS.fair, 4);
  for (let i = 0; i < 3000; i++) {
    pilot.think({ x: -3.5, z: -78 });
    w.step();
    w.eventCount = 0;
  }
  return JSON.stringify([w.x, w.z, w.life, w.breath, w.foes.map((f) => [f.x, f.z, f.life])]);
};
test("the same steps give the same fight", { timeout: 60_000 }, () => {
  expect(play()).toBe(play());
});
test("a day is the same for everybody, and another one the next day", () => {
  expect(JSON.stringify(dayOf("2026-05-04"))).toBe(JSON.stringify(dayOf("2026-05-04")));
  const all = new Set(Array.from({ length: 28 }, (_, i) => JSON.stringify(dayOf(`2026-05-${String(i + 1).padStart(2, "0")}`).rounds))); // prettier-ignore
  expect(all.size).toBe(28);
});
test("days can be won, most of the time, and end", { timeout: 60_000 }, () => {
  let won = 0;
  for (let d = 1; d <= 8; d++) {
    const day = dayOf(`2026-03-0${d}`);
    const w = new World({ mode: "day", seed: d, progress: day.progress, rounds: day.rounds });
    w.draughts = day.draughts;
    const pilot = new Pilot(w, SKILLS.good, d);
    for (let i = 0; i < 60 * 900 && !w.over; i++) {
      const { arena } = w.rounds[Math.min(w.round, w.rounds.length - 1)]!;
      pilot.think({ x: arena.x, z: arena.z });
      w.step();
      w.eventCount = 0;
    }
    expect(w.over, day.date).toBe(true);
    if (w.won) won++;
  }
  expect(won).toBeGreaterThanOrEqual(5);
});
test("every blow that follows on another one exists, and every phase has blows", () => {
  for (const row of Object.values(FOES)) {
    for (const b of row.blows) if (b.follow) expect(row.blows[b.follow[0]], row.name).toBeDefined();
    for (const p of row.boss?.phases ?? [])
      for (const b of p.blows) expect(row.blows[b]).toBeDefined();
  }
  expect(POSTS.length).toBeGreaterThan(60);
});
