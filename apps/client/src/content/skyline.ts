/** The city behind: stepped towers with sparse windows, masts with red lamps, and the sky. */
import { block, random } from "./garage-kit";
import type { V3 } from "./mesh";
import { type Kit, type StreetMaterials, Wall } from "./street-kit";

const SKY_RADIUS = 900;

function tower(
  kit: Kit,
  mat: StreetMaterials,
  [x, z]: readonly [number, number],
  width: number,
  height: number,
  rnd: () => number,
): void {
  const body = kit.get(mat.tower, 0, false);
  const tone = Math.floor(rnd() * 3);
  const floor = 3.2 + rnd() * 1.4;
  const bay = 2 + rnd() * 2.5;
  const strips = rnd() < 0.3;
  const share = 0.03 + rnd() * 0.07;
  let base = 0;
  let half = width / 2;
  const steps = 1 + Math.floor(rnd() * 3);
  for (let step = 0; step < steps; step++) {
    const top = step === steps - 1 ? height : base + (height - base) * (0.45 + rnd() * 0.3);
    block(body, [x - half, base, z - half], [x + half, top, z + half]);
    // Windows on the two faces that look towards the garage.
    const faces: [V3, V3][] = [
      [
        [x - Math.sign(x) * half, 0, z],
        [-Math.sign(x), 0, 0],
      ],
      [
        [x, 0, z - Math.sign(z) * half],
        [0, 0, -Math.sign(z)],
      ],
    ];
    for (const [centre, normal] of faces) {
      if (normal[0] === 0 && normal[2] === 0) continue;
      const w = new Wall(centre, normal);
      const columns = Math.floor((half * 2 - 1) / bay);
      for (let v = base + 1.2; v < top - floor * 0.7; v += floor) {
        if (strips && rnd() < share * 1.5) {
          // A whole office floor left on.
          const m = kit.get(mat.tones[rnd() < 0.5 ? 2 : 4] as typeof mat.tower, 0, false);
          for (let c = 0; c < columns; c++) {
            const u = -half + 0.5 + c * bay;
            if (rnd() < 0.8) w.panel(m, u, v, u + bay - 0.25, v + floor * 0.42, 0.08);
          }
          continue;
        }
        for (let c = 0; c < columns; c++) {
          if (rnd() > share) continue;
          const u = -half + 0.5 + c * bay;
          const m = kit.get(mat.tones[rnd() < 0.7 ? tone % 3 : 3] as typeof mat.tower, 0, false);
          const run = rnd() < 0.25 && c + 1 < columns ? 2 : 1;
          w.panel(m, u, v, u + bay * run - 0.6, v + floor * 0.5, 0.08);
          c += run - 1;
        }
      }
    }
    base = top;
    half *= 0.62 + rnd() * 0.2;
  }
  if (height > 55 && rnd() < 0.75) {
    const mast = base + 6 + rnd() * 16;
    block(body, [x - 0.25, base, z - 0.25], [x + 0.25, mast, z + 0.25]);
    const lamp = kit.get(mat.beacon, 0, false);
    lamp.box([x, mast + 0.45, z], [0.45, 0.45, 0.45]);
    lamp.box([x + half * 0.8, base + 0.3, z + half * 0.8], [0.3, 0.3, 0.3]);
  }
}

export function skyline(kit: Kit, mat: StreetMaterials): void {
  const rnd = random(911);
  // Rings further out get fewer, taller, wider.
  const rings = [
    [82, 30, 9, 26],
    [130, 34, 16, 62],
    [215, 34, 26, 105],
    [350, 30, 46, 150],
  ] as const;
  for (const [radius, count, size, tall] of rings) {
    for (let i = 0; i < count; i++) {
      const a = ((i + rnd() * 0.8) / count) * Math.PI * 2;
      const r = radius + rnd() * radius * 0.2;
      tower(
        kit,
        mat,
        [Math.cos(a) * r * 1.15, Math.sin(a) * r],
        size * (0.6 + rnd() * 0.8),
        tall * (0.3 + rnd() * rnd() * 0.9),
        rnd,
      );
    }
  }
}

/** A dome of bands seen from inside, brightest at the horizon. */
export function sky(kit: Kit, mat: StreetMaterials): void {
  const bands = [-0.04, 0.03, 0.07, 0.13, 0.23, 0.45, Math.PI / 2];
  const segments = 64;
  const point = (lat: number, i: number): V3 => {
    const a = (i / segments) * Math.PI * 2;
    const r = Math.cos(lat) * SKY_RADIUS;
    return [Math.cos(a) * r, Math.sin(lat) * SKY_RADIUS, Math.sin(a) * r];
  };
  for (const [band, material] of mat.sky.entries()) {
    const m = kit.get(material, 0, false);
    const [low, high] = [bands[band] as number, bands[band + 1] as number];
    for (let i = 0; i < segments; i++) {
      const quad = [point(low, i), point(low, i + 1), point(high, i + 1), point(high, i)];
      const [x, y, z] = quad[0] as V3;
      m.face(band === mat.sky.length - 1 ? quad.slice(0, 3) : quad, [-x, -y - 1, -z]);
    }
  }
}
