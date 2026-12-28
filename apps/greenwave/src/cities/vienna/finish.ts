import { Mesher, type V3 } from "@vektor/shell";
import { type Part, type Stage, shine } from "../../part";
import { tram } from "./street";

/** Masts around the square beyond the finish, x and z: nothing of the course is there, so its lamps are not either. */
const MASTS: readonly (readonly [number, number])[] = [
  [2948, -1545],
  [2986, -1540],
  [3022, -1549],
  [3048, -1578],
  [3058, -1622],
  [2952, -1624],
  [2958, -1586],
  [2930, -1604],
  [2982, -1642],
  [3018, -1652],
  [2908, -1626],
  [3052, -1515],
  [3088, -1486],
  [3126, -1456],
  [3164, -1427],
];
const HIGH = 10.5;
/** The tram waits on the ring: its middle, and the way it looks. */
const TRAM = { at: [3016, -1556], way: [0.955, -0.296] } as const;

/** Lamps, a tram and light for the square at which every race ends. */
export function createFinish({ engine, ground }: Stage): Part {
  const [mast, lamp] = [new Mesher(), new Mesher()];
  mast.lathe(
    [
      [0, 0.22],
      [0.9, 0.2],
      [1, 0.13],
      [HIGH, 0.07],
      [HIGH, 0],
    ],
    10,
    [0, 0, 0],
    "y",
  );
  for (const side of [-1, 1]) {
    mast.pipe(
      [
        [0, HIGH - 0.6, 0],
        [side * 0.8, HIGH, 0],
        [side * 1.7, HIGH, 0],
      ],
      0.05,
      6,
    );
    mast.box([side * 2, HIGH + 0.04, 0], [0.42, 0.07, 0.17], 0.04);
    lamp.box([side * 2, HIGH - 0.05, 0], [0.36, 0.03, 0.13], 0.02);
  }
  const heights = MASTS.map(([x, z]) => ground(x, z));
  const masts = engine.createTransforms(MASTS.length);
  masts.write(
    Float32Array.from(
      MASTS.flatMap(([x, z], i) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, heights[i]!, z, 1]),
    ),
  );
  const instances = Uint32Array.from(MASTS, (_, i) => i);
  for (const [mesh, material] of [
    [mast, { baseColor: [0.12, 0.15, 0.14], roughness: 0.45, metallic: 0.5 }],
    [lamp, { baseColor: [0.4, 0.37, 0.32], emissive: [30, 23, 14], atNight: true }],
  ] as const)
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(40)),
      material: engine.addMaterial(material),
      transforms: masts,
      instances,
      castsShadow: false,
    });

  const [x, z] = TRAM.at;
  const [ax, az] = TRAM.way;
  const at: V3 = [x, ground(x, z) + 0.06, z];
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(-az, 0, ax, 0, 0, 1, 0, 0, -ax, 0, -az, 0, ...at, 1));
  for (const [mesh, material] of tram())
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(35)),
      material: engine.addMaterial(material),
      transforms: place,
      instances: Uint32Array.of(0),
    });
  const { camera, environment, lights } = engine;
  return {
    update() {
      const on = environment.lamps;
      if (on < 0.05 || Math.hypot(camera.position[0]! - 2990, camera.position[2]! + 1580) > 420)
        return;
      for (let i = 0; i < MASTS.length; i++) {
        const [mx, mz] = MASTS[i]!;
        const y = heights[i]! + HIGH - 0.3;
        shine(lights, mx, y, mz, 40, 420 * on, 320 * on, 200 * on, 0, -1, 0, 0.3, 0.75);
      }
      for (const s of [-5, 5])
        shine(lights, at[0] + ax * s, at[1] + 2, at[2] + az * s, 10, 13, 11, 7.5);
      shine(
        lights,
        at[0] + ax * 10,
        at[1] + 1,
        at[2] + az * 10,
        28,
        50,
        42,
        28,
        ax,
        -0.12,
        az,
        0.8,
        0.97,
      );
      // Out of the station's hall onto the pavement.
      for (let i = 0; i < 5; i++)
        shine(
          lights,
          2905 + i * 2,
          8.5,
          -1722 + i * 20,
          20,
          60 * on,
          48 * on,
          32 * on,
          -0.5,
          -0.85,
          0.1,
          0.2,
          0.7,
        );
    },
  };
}
