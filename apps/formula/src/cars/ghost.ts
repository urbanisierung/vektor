/** The taped car of a time trial: the shape of a car in pale light, without a shadow. It thins out where it would hide the road or the own car. */
import { type MeshData } from "@vektor/engine";
import { Car, CAR_STRIDE } from "@vektor/formula-wasm";
import type { Stage } from "../part";
import { body } from "./body";
import { FLAP, frontFlaps, frontHalf, rearFlap } from "./front";
import { frame, fromCar, move, put, turnX, turnY } from "./matrix";
import { split } from "./mesh";
import { cover, rim, tyre, WHEELS } from "./wheel";

/** How thick it is, and from how many metres between its middle and the camera, and the own car. */
const LOOKS = [
  { opacity: 0.13, eye: 9, own: 5.5 },
  { opacity: 0.05, eye: 4.5, own: 0 },
] as const;
/** Metres around a tyre, by 2 pi. */
const RADIUS = 0.36;

export function createGhost({ engine, sim, view }: Stage): (dt: number) => void {
  const looks = LOOKS.map(({ opacity }) => {
    const [bodyAt, flapsAt, rearAt, wheelsAt] = [1, 1, 1, 4].map((n) => engine.createTransforms(n));
    const material = engine.addMaterial({
      baseColor: [0.5, 0.72, 0.95],
      roughness: 0.35,
      emissive: [0.03, 0.09, 0.16],
      opacity,
    });
    const add = (mesh: MeshData, transforms: typeof bodyAt, n = 1): void => {
      for (const data of split(mesh))
        engine.addBatch({
          mesh: engine.addMesh(data),
          material,
          transforms: transforms!,
          instances: Uint32Array.from({ length: n }, (_, i) => i),
          castsShadow: false,
        });
    };
    const whole = body(1);
    const [left, right] = [frontHalf(-1, 1), frontHalf(1, 1)];
    for (const { paint, carbon } of [whole, left, right])
      for (const s of [paint, carbon]) if (s.triangles) add(s.build(), bodyAt);
    for (const side of [-1, 1]) add(frontFlaps(side, 1).build(), flapsAt);
    add(rearFlap(1).build(), rearAt);
    const t = tyre(1);
    for (const s of [t.side, t.tread, rim(1), cover(1, false)]) add(s.build(), wheelsAt, 4);
    const lists = [bodyAt!, flapsAt!, rearAt!, wheelsAt!].map((gpu, i) => ({
      gpu,
      data: new Float32Array(i === 3 ? 64 : 16),
    }));
    return { lists, shown: true };
  });
  const [at, m] = [frame(), frame()];
  let turned = 0;

  return (dt) => {
    const { ghost } = view;
    let now = -1;
    if (ghost) {
      const eye = engine.camera.position;
      const o = view.car * CAR_STRIDE + Car.pos;
      const [x, y, z] = [ghost[0]!, ghost[1]!, ghost[2]!];
      const away = Math.hypot(x - eye[0]!, y - eye[1]!, z - eye[2]!);
      const own = Math.hypot(x - sim.floats[o]!, y - sim.floats[o + 1]!, z - sim.floats[o + 2]!);
      now = LOOKS.findIndex((look) => away >= look.eye && own >= look.own);
      fromCar(at, ghost, 0, 3);
      turned = (turned + (ghost[8]! / RADIUS) * dt) % (Math.PI * 2);
    }
    looks.forEach((look, k) => {
      if (k !== now) {
        if (look.shown) for (const { gpu, data } of look.lists) gpu.write(data.fill(0));
        look.shown = false;
        return;
      }
      const [bodyAt, flaps, rear, wheels] = look.lists;
      look.shown = true;
      put(bodyAt!.data, 0, at);
      m.set(at);
      move(m, 0, FLAP.front[0], FLAP.front[1]);
      put(flaps!.data, 0, m);
      m.set(at);
      move(m, 0, FLAP.rear[0], FLAP.rear[1]);
      put(rear!.data, 0, m);
      for (let w = 0; w < 4; w++) {
        const hub = WHEELS[w]!;
        const side = w % 2 ? 1 : -1;
        m.set(at);
        move(m, hub[0], hub[1], hub[2]);
        if (w < 2) turnY(m, -ghost![7]!);
        if (side < 0) turnY(m, Math.PI);
        turnX(m, -side * turned);
        put(wheels!.data, w, m);
      }
      for (const { gpu, data } of look.lists) gpu.write(data);
    });
  };
}
