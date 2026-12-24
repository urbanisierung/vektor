/** The match ball: its mesh in ball/mesh.ts, its picture in ball/paint.ts. */
import { isLean, type Material, type Rgb } from "@vektor/engine";
import { Match } from "@vektor/football-wasm";
import type { Stage } from "../part";
import { ballMeshes } from "./ball/mesh";
import { ORANGE, paintBall, WHITE } from "./ball/paint";

/** Beyond these metres, seen through a lens of 60 degrees, the small ball without a picture shows. */
const FAR = 9;
const LENS = Math.tan(1.05 / 2);
/** Glow of the far ball: from the gantry it must never be lost. */
const LIFTS = [0, 0.04, 0.1, 0.22] as const;

/** Emissive of a ball of this colour, `amount` 0..1. */
export function lift(amount: number, color: Rgb = [0.75, 0.76, 0.72]): Rgb {
  const k = LIFTS[Math.round(Math.max(0, Math.min(1, amount)) * (LIFTS.length - 1))]!;
  return [color[0] * k, color[1] * k, color[2] * k];
}

export function createBall({ engine, seen, fixture }: Stage) {
  const snow = fixture.sky === "snow";
  const wet = fixture.sky === "rain";
  const tile = isLean(engine.context.quality.tier) ? 192 : 384;
  const picture = engine.createPicture(tile * 3, tile * 2);
  picture.update(paintBall(snow ? ORANGE : WHITE, tile));
  const gloss: Omit<Material, "baseColor"> = {
    roughness: wet ? 0.28 : 0.45,
    clearcoat: wet ? 0.7 : 0.35,
  };
  const transforms = engine.createTransforms(1);
  const instances = new Uint32Array([0]);
  const meshes = ballMeshes();
  const skin = engine.addMaterial({ ...gloss, baseColor: [0.8, 0.8, 0.8], picture });
  const near = meshes.near.map((mesh) =>
    engine.addBatch({ mesh: engine.addMesh(mesh), material: skin, transforms, instances }),
  );
  // A material cannot change: one far ball for each strength of glow.
  const body: Rgb = snow ? [0.75, 0.2, 0.01] : [0.68, 0.69, 0.7];
  const small = engine.addMesh(meshes.far);
  const far = LIFTS.map((_, i) =>
    engine.addBatch({
      mesh: small,
      material: engine.addMaterial({
        ...gloss,
        baseColor: body,
        emissive: lift(i / (LIFTS.length - 1), body),
      }),
      transforms,
      instances,
    }),
  );
  let glow = 0;
  const setLift = (amount: number): void => {
    glow = Math.round(Math.max(0, Math.min(1, amount)) * (LIFTS.length - 1));
  };
  setLift(fixture.hour >= 19 || fixture.sky === "fog" ? 0.67 : 0.34);
  let away = false;
  const m = new Float32Array(16);
  m[15] = 1;
  return {
    lift: setLift,
    /** `carry`: where hands hold it (x, y, z) and how surely, 0..1. */
    update(carry: ArrayLike<number>): void {
      const f = seen.floats;
      const x = f[Match.rot]!;
      const y = f[Match.rot + 1]!;
      const z = f[Match.rot + 2]!;
      const w = f[Match.rot + 3]!;
      m[0] = 1 - 2 * (y * y + z * z);
      m[1] = 2 * (x * y + z * w);
      m[2] = 2 * (x * z - y * w);
      m[4] = 2 * (x * y - z * w);
      m[5] = 1 - 2 * (x * x + z * z);
      m[6] = 2 * (y * z + x * w);
      m[8] = 2 * (x * z + y * w);
      m[9] = 2 * (y * z - x * w);
      m[10] = 1 - 2 * (x * x + y * y);
      for (let c = 0; c < 3; c++)
        m[12 + c] = f[Match.pos + c]! + (carry[c]! - f[Match.pos + c]!) * carry[3]!;
      const { position, fov } = engine.camera;
      const metres =
        Math.hypot(position[0]! - m[12]!, position[1]! - m[13]!, position[2]! - m[14]!) *
        (Math.tan(fov / 2) / LENS);
      // Seen from the gantry it is a third larger than it is, or nobody would find it.
      const size = 1 + 0.35 * Math.min(1, Math.max(0, (metres - 12) / 20));
      for (let c = 0; c < 11; c++) m[c]! *= size;
      transforms.write(m);
      away = metres > (away ? FAR : FAR * 1.1);
      for (let i = 0; i < near.length; i++) near[i]!.visible = !away;
      for (let i = 0; i < far.length; i++) far[i]!.visible = away && i === glow;
    },
  };
}
