/** Everything outside the parapets: road, pavements, street furniture, buildings and sky. */
import type { Engine } from "@vektor/engine";
import { terrace } from "./facades";
import { block, flat, HALF_X, HALF_Z } from "./garage-kit";
import type { Materials } from "./materials";
import type { Place } from "./mesh";
import { sky, skyline } from "./skyline";
import { identityBatch } from "./static";
import { Kit, type StreetMaterials, streetMaterials } from "./street-kit";

const GROUND = -0.02;
const KERB = 0.1;
/** Widths across the street, from the garage wall outwards. */
const PAVEMENT = 2.5;
const ROAD = 11;
export const FAR = HALF_X + PAVEMENT * 2 + ROAD;
export const FAR_Z = HALF_Z + PAVEMENT * 2 + ROAD;

/** Poses for parked cars at the kerbs: centre height 0.66, length along Z at yaw 0. */
export const streetParking: Place[] = [
  { at: [-21, 0.66, 25.7], yaw: Math.PI / 2 },
  { at: [-15.4, 0.66, 25.7], yaw: Math.PI / 2 },
  { at: [6, 0.66, 25.7], yaw: -Math.PI / 2 },
  { at: [17, 0.66, 34.3], yaw: Math.PI / 2 },
  { at: [-9, 0.66, -25.7], yaw: -Math.PI / 2 },
  { at: [19, 0.66, -25.7], yaw: -Math.PI / 2 },
  { at: [-24, 0.66, -34.3], yaw: Math.PI / 2 },
  { at: [35.7, 0.66, -9], yaw: 0 },
  { at: [35.7, 0.66, 8], yaw: 0 },
  { at: [-35.7, 0.66, 12], yaw: Math.PI },
  { at: [-44.3, 0.66, -6], yaw: Math.PI },
];

/** A rectangular ring on the ground between two half extents. */
function ring(
  kit: Kit,
  material: StreetMaterials["floor"],
  [ix, iz]: readonly [number, number],
  [ox, oz]: readonly [number, number],
  y: number,
): void {
  const m = kit.get(material, 0, false);
  for (const s of [-1, 1]) {
    flat(m, -ox, s * iz, ox, s * oz, y);
    flat(m, s * ix, -iz, s * ox, iz, y);
  }
}

function ground(kit: Kit, mat: StreetMaterials): void {
  const inner = [HALF_X + PAVEMENT, HALF_Z + PAVEMENT] as const;
  const outer = [FAR - PAVEMENT, FAR_Z - PAVEMENT] as const;
  ring(kit, mat.asphalt, [HALF_X, HALF_Z], [420, 420], GROUND);
  ring(kit, mat.concrete, [HALF_X, HALF_Z], inner, KERB);
  ring(kit, mat.concrete, outer, [FAR + 0.5, FAR_Z + 0.5], KERB);
  const kerb = kit.get(mat.plaster, 0, false);
  for (const [[x, z], out] of [
    [inner, 1],
    [outer, -1],
  ] as const) {
    for (const s of [-1, 1]) {
      block(kerb, [-x - 0.12, GROUND, s * z], [x + 0.12, KERB + 0.01, s * (z + out * 0.14)]);
      block(kerb, [s * x, GROUND, -z], [s * (x + out * 0.14), KERB + 0.01, z]);
    }
  }
  // Lane marks, double lines along the parking side, and zebra crossings.
  const white = kit.get(mat.whitePaint, 0, false);
  const yellow = kit.get(mat.yellowPaint, 0, false);
  const y = GROUND + 0.006;
  const [mx, mz] = [HALF_X + PAVEMENT + ROAD / 2, HALF_Z + PAVEMENT + ROAD / 2];
  for (const s of [-1, 1]) {
    for (let x = -mx + 4; x < mx - 6; x += 5)
      flat(white, x, s * mz - 0.07, x + 2.5, s * mz + 0.07, y);
    for (let z = -mz + 4; z < mz - 6; z += 5)
      flat(white, s * mx - 0.07, z, s * mx + 0.07, z + 2.5, y);
    for (const off of [0.25, 0.45]) {
      flat(
        yellow,
        -mx,
        s * (FAR_Z - PAVEMENT - off) - 0.05,
        mx,
        s * (FAR_Z - PAVEMENT - off) + 0.05,
        y + 0.002,
      );
    }
    for (let k = 0.6; k < ROAD - 0.5; k += 1.1) {
      flat(white, -3, s * (HALF_Z + PAVEMENT + k), 0.2, s * (HALF_Z + PAVEMENT + k + 0.55), y);
    }
  }
}

function furniture(kit: Kit, mat: StreetMaterials): void {
  const steel = kit.round(mat.darkSteel, 0);
  const rail = kit.get(mat.galvanised, 0);
  const band = kit.get(mat.whitePaint, 0, false);
  const bollard = (x: number, z: number): void => {
    steel.lathe(
      [
        [KERB, 0],
        [KERB, 0.09],
        [0.95, 0.075],
        [1.02, 0],
      ],
      8,
      [x, 0, z],
      "y",
    );
    band.box([x, 0.82, z], [0.085, 0.035, 0.085], 0.02);
  };
  for (let x = -30; x <= 30; x += 3) if (Math.abs(x + 1.4) > 3) bollard(x, HALF_Z + PAVEMENT - 0.3);
  for (let z = -18; z <= 18; z += 3) bollard(HALF_X + PAVEMENT - 0.3, z);
  // Guard rails along the far pavement, in lengths with gaps.
  for (const s of [-1, 1]) {
    const z = s * (FAR_Z - PAVEMENT + 0.35);
    for (let x = -36; x < 34; x += 14) {
      for (const h of [0.65, 1.05]) block(rail, [x, h, z - 0.02], [x + 9, h + 0.05, z + 0.02]);
      for (let p = 0; p <= 9; p += 1.5)
        block(rail, [x + p - 0.025, KERB, z - 0.025], [x + p + 0.025, 1.1, z + 0.025]);
    }
  }
  // Bins and cabinets.
  const box = kit.get(mat.darkSteel, 0);
  for (const [x, z] of [
    [-27, FAR_Z - 0.6],
    [11, -FAR_Z + 0.6],
    [FAR - 0.6, 14],
    [-FAR + 0.6, -20],
  ] as const) {
    box.box([x, KERB + 0.6, z], [0.45, 0.6, 0.3], 0.05);
    band.box([x, KERB + 1.22, z], [0.47, 0.025, 0.32]);
  }
}

export function streetKit(mat: StreetMaterials): Kit {
  const kit = new Kit();
  ground(kit, mat);
  furniture(kit, mat);
  // Facades face the garage; the corners stay open as cross streets.
  terrace(kit, mat, [46, 0, FAR_Z], [0, 0, -1], 92, 21);
  terrace(kit, mat, [-46, 0, -FAR_Z], [0, 0, 1], 92, 57);
  terrace(kit, mat, [FAR, 0, -32], [-1, 0, 0], 64, 83);
  terrace(kit, mat, [-FAR, 0, 32], [1, 0, 0], 64, 130);
  skyline(kit, mat);
  sky(kit, mat);
  return kit;
}

export function buildStreet(engine: Engine, materials: Materials): void {
  identityBatch(engine, streetKit(streetMaterials(engine, materials)).meshes());
}
