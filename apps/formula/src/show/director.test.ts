import { Cue, CUE_STRIDE } from "@vektor/shell";
import { Car, CAR_STRIDE, CueKind, openDesk, Phase, Word } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { createDirector, type Kind } from "./director";
import { lineUp } from "./spots";
import { circuit } from "./testing";

test("films a whole race without a bad cut", async () => {
  const { sim, road, ground, venue, barriers, air } = await circuit();
  const lineups = lineUp(road, ground, { venue, barriers }, air);
  for (const seed of [1, 5]) {
    const director = createDirector({ length: road.length, air, lineups, aspect: () => 16 / 9 });
    sim.solo(0, 1, 0, seed);
    const desk = openDesk(sim);
    desk.race(3, 9, 19, 0.6);
    desk.autopilot(true);
    const want = { car: -1, only: "all", calm: false } as const;
    const seconds: Partial<Record<Kind, number>> = {};
    const filmed = new Set<number>();
    const lengths: number[] = [];
    let [cuts, away, hidden, out, frames, last] = [0, 0, 0, 0, 0, 0];
    let was = { busy: false, since: 0 };
    do {
      sim.step();
      sim.view(1);
      const n = sim.takeCues();
      for (let i = 0; i < n; i++) {
        const o = i * CUE_STRIDE;
        if (sim.cues[o + Cue.kind] === CueKind.hit)
          director.tell(sim.cues[o + Cue.seat]!, Math.min(1, sim.cues[o + Cue.strength]! / 12));
      }
      director.update(1 / 60, sim.floats, sim.words, want);
      const { kind, car, shot } = director;
      seconds[kind] = (seconds[kind] ?? 0) + 1 / 60;
      filmed.add(car);
      frames++;
      if (director.cut) {
        cuts++;
        if (cuts > 1) lengths.push(was.since);
        if (was.busy) away++;
        last = frames;
      }
      was = { busy: director.busy, since: director.since };
      if (kind !== "track" && kind !== "heli") continue;
      const o = car * CAR_STRIDE;
      const [x, y, z] = [0, 1, 2].map((k) => sim.floats[o + Car.pos + k]!) as [
        number,
        number,
        number,
      ];
      const [ex, ey, ez] = shot.eye;
      if (!air.clear(ex!, ey!, ez!, x, y + 0.5, z, 4)) hidden++;
      // Is the car within the picture?
      const [ax, ay, az] = [shot.at[0]! - ex!, shot.at[1]! - ey!, shot.at[2]! - ez!];
      const [cx, cy, cz] = [x - ex!, y - ey!, z - ez!];
      const dot = ax * cx + ay * cy + az * cz;
      const angle = Math.acos(Math.min(1, dot / Math.hypot(ax, ay, az) / Math.hypot(cx, cy, cz)));
      if (angle > shot.fov * 0.5 * 1.35) out++;
      expect(Number.isFinite(shot.fov + shot.focus)).toBe(true);
    } while (sim.words[Word.phase] !== Phase.finished);
    lengths.sort((a, b) => a - b);
    console.log(
      JSON.stringify({ seed, cuts, away, seconds, filmed: filmed.size, hidden, out, frames }),
      lengths.map((v) => v.toFixed(1)).join(" "),
      frames - last,
    );
    expect(hidden / frames).toBeLessThan(0.01);
    expect(out / frames).toBeLessThan(0.02);
    expect(lengths[0]).toBeGreaterThan(1);
    expect(lengths.filter((v) => v < 2.5).length / lengths.length).toBeLessThan(0.08);
    // Only where the camera could see no more of it.
    expect(away / cuts).toBeLessThan(0.12);
    expect(filmed.size).toBeGreaterThan(5);
  }
}, 180_000);
