/**
 * `?check=shade`: whether the picture and the rule of the game (`Light::lit`) agree about light and shade.
 * 200 points over the whole valley, in five hours or those of `&hours=1,4`. `bench.mjs` runs it headless:
 * pnpm --filter @vektor/longshadow bench shade.png "check=shade&tier=high" 320x180
 */
import type { Engine } from "@vektor/engine";
import { CommandKind, Flag, Hour, LIGHT_AT, type Valley } from "@vektor/longshadow-wasm";
import type { Overlay, Sim } from "@vektor/shell";

const POINTS = 200;
/** Frames after a change until every map is drawn anew. */
const SETTLE = 6;
/** Near the edge of a shadow the two may differ: a point counts if the rule says the same this far around it. */
const EDGE = 1;
/** Agreement asked for, of the points that count. */
const WANTED = 0.93; // crowns are balls in the rule
const EYE = [-150, 130, 150] as const;
const REACH = 340; // of the shadow maps on `high`

/** Even over the square without a pattern (the R2 sequence). */
export const spread = (i: number): [number, number] => [
  (0.5 + i * 0.7548776662) % 1,
  (0.5 + i * 0.5698402909) % 1,
];

export function createShadeCheck(engine: Engine, sim: Sim, valley: Valley) {
  const points = new Float32Array(POINTS * 4);
  for (let i = 0; i < POINTS; i++) {
    // Every other point lies where the shadow maps reach.
    const wide = i % 2 ? 1800 : 2 * REACH * 0.7;
    const [u, v] = spread(i);
    const x = (u - 0.5) * wide + (i % 2 ? 0 : EYE[0]);
    const z = (v - 0.5) * wide + (i % 2 ? 0 : EYE[2]);
    // Down to the first thing below: a roof, a crown's trunk or the ground.
    const y = 600 - valley.ray(x, 600, z, 0, -1, 0, 700) + 1.2;
    points.set([x, y, z, 0], i * 4);
  }
  const chosen = new URLSearchParams(location.search).get("hours")?.split(",").map(Number);
  const hours = chosen ?? [Hour.held, Hour.six, Hour.nine, Hour.noon, Hour.dusk];
  const lines = ["Light and shade, picture against rule", "hour    near        far"];
  let next = 0;
  let wait = 0;
  let failed = false;
  let busy = false;

  const turn = (hour: number): void => {
    valley.command(CommandKind.setFlag, Flag.HOURS + hour);
    valley.command(CommandKind.turnTo, hour);
    for (let i = 0; i < 200; i++) sim.step();
  };
  /** 1 lit, 0 in shade, -1 near an edge. */
  const rule = (x: number, y: number, z: number): number => {
    const lit = valley.sunlit(x, y, z);
    for (let k = 0; k < 6; k++) {
      const d = k % 2 ? EDGE : -EDGE;
      const axis = k >> 1;
      if (axis === 1 && d < 0) continue; // into the ground
      if (
        valley.sunlit(x + (axis ? 0 : d), y + (axis === 1 ? d : 0), z + (axis === 2 ? d : 0)) !==
        lit
      )
        return -1;
    }
    return lit ? 1 : 0;
  };
  const compare = (seen: Float32Array, hour: number): void => {
    const right = [0, 0];
    const all = [0, 0];
    const wrong: string[] = [];
    for (let i = 0; i < POINTS; i++) {
      const [x, y, z] = [points[i * 4]!, points[i * 4 + 1]!, points[i * 4 + 2]!];
      const lit = rule(x, y, z);
      if (lit < 0) continue;
      const far = Math.hypot(x - EYE[0], y - EYE[1], z - EYE[2]) > REACH ? 1 : 0;
      all[far]!++;
      if (seen[i]! > 0.5 === (lit === 1)) right[far]!++;
      else {
        const [sx, sy, sz] = sim.floats.subarray(LIGHT_AT, LIGHT_AT + 3) as unknown as number[];
        const hit = valley.ray(x, y + 0.3, z, sx!, sy!, sz!, 1600);
        const by = lit
          ? ""
          : hit < 700
            ? ` by land or wall ${hit.toFixed(0)} m away`
            : " by a crown";
        const at = [x, y, z].map((c) => c.toFixed(0)).join(",");
        wrong.push(`${far ? "far" : "near"} ${at}, rule: ${lit ? "lit" : "shade"}${by}`);
      }
    }
    if (right[0]! + right[1]! < WANTED * (all[0]! + all[1]!)) failed = true;
    lines.push(
      `${hour}       ${right[0]}/${all[0]}      ${right[1]}/${all[1]}`,
      ...wrong.slice(0, 30).map((w) => `          ${w}`),
    );
  };
  const finish = (): void => {
    const pre = document.body.appendChild(document.createElement("pre"));
    pre.textContent = lines.join("\n");
    if (failed) console.error("picture and rule disagree");
    document.documentElement.dataset["bench"] = "done";
  };

  const overlay: Overlay = {
    ticks() {},
    packet() {},
    frame() {
      if (busy || next > hours.length) return;
      if (wait-- > 0) return;
      const hour = hours[next - 1];
      busy = true;
      const measured =
        hour === undefined
          ? Promise.resolve()
          : engine.measureSun(points).then((seen) => compare(seen, hour));
      void measured.then(() => {
        const following = hours[next++];
        if (following === undefined) return finish();
        turn(following);
        wait = SETTLE;
        busy = false;
      });
    },
  };
  return {
    overlay,
    fly(): void {
      engine.camera.position.set(EYE);
      engine.camera.target.set([0, 100, 46]);
    },
  };
}
