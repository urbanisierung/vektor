/** The stands around the pitch. Now steps of concrete; workstream `stadium` builds the four grounds, `fans` fills them. */
import { Mesher } from "@vektor/shell";
import { linear } from "../colour";
import { Camp, SeatFlag, SeatList, type Seats, Stand } from "../fans/seats";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";

export function createStadium({ engine, fixture }: Stage): Part & {
  /** All places in this ground, for `fans`. */
  seats: Promise<Seats>;
} {
  const one = engine.createTransforms(1);
  one.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const steps = new Mesher();
  const seats = new Mesher();
  for (let row = 0; row < 36; row++) {
    const y = 1 + row * 0.46;
    const out = row * 0.8;
    for (const s of [-1, 1]) {
      const z = s * (44 + out);
      const x = s * (63 + out);
      steps.box([0, y / 2, z], [58, y / 2, 0.4]);
      steps.box([x, y / 2, 0], [0.4, y / 2, 40]);
      seats.box([0, y + 0.22, z + s * 0.2], [57.5, 0.22, 0.05]);
      seats.box([x + s * 0.2, y + 0.22, 0], [0.05, 0.22, 39.5]);
    }
  }
  const places = new SeatList();
  for (let row = 0; row < 36; row++) {
    const y = 1 + row * 0.46;
    const out = row * 0.8 - 0.15;
    const front = row === 0 ? SeatFlag.front : 0;
    for (const s of [-1, 1]) {
      const stand = s < 0 ? Stand.far : Stand.near;
      for (let x = -57.25; x < 57.5; x += 0.5) {
        const camp = Math.abs(x) > 38 ? (x < 0 ? Camp.home : Camp.mixed) : Camp.mixed;
        // Gangways, a metre wide.
        const free = Math.abs(((x + 57.25) % 14.5) - 7) < 0.6;
        const flags = front | (free ? SeatFlag.empty : 0);
        places.add({ at: [x, y, s * (44 + out)], yaw: s < 0 ? Math.PI : 0, stand, camp, flags });
      }
      const end = s < 0 ? Stand.left : Stand.right;
      for (let z = -39.25; z < 39.5; z += 0.5) {
        const camp = s < 0 ? Camp.home : z < 0 ? Camp.away : Camp.mixed;
        const free = Math.abs(((z + 39.25) % 14.5) - 7) < 0.6 || (s > 0 && Math.abs(z) < 1.5);
        const flags = front | (s < 0 ? SeatFlag.terrace : 0) | (free ? SeatFlag.empty : 0);
        places.add({ at: [s * (63 + out), y, z], yaw: (s * Math.PI) / 2, stand: end, camp, flags });
      }
    }
  }
  for (const s of [-1, 1])
    places.rails.push(
      { from: [-57, 1.1, s * 43.5], to: [57, 1.1, s * 43.5], drop: 1, camp: Camp.mixed },
      { from: [s * 62.5, 1.1, -39], to: [s * 62.5, 1.1, 39], drop: 1, camp: s < 0 ? 0 : 1 },
    );
  const put = (mesher: Mesher, material: Parameters<typeof engine.addMaterial>[0]): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesher.build()),
      material: engine.addMaterial(material),
      transforms: one,
      instances: new Uint32Array([0]),
    });
  };
  put(steps, {
    baseColor: [0.42, 0.42, 0.41],
    roughness: 1,
    layer: SURFACES["concrete"]!,
    tiling: 0.25,
  });
  put(seats, { baseColor: linear(fixture.home.home.shirt), roughness: 0.5 });
  return { seats: Promise.resolve(places.done()), update() {} };
}
