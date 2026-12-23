import { createSurfaceTextures, type V3 } from "@vektor/shell";
import {
  ammonite,
  bench,
  bust,
  caseGlassFrame,
  coinTray,
  engine,
  painting,
  PICTURES,
  plinth,
  ringSculpture,
  ropeBarrier,
  torsoSculpture,
  vase,
} from "../art/exhibits";
import type { Kit, Part } from "../art/kit";
import { SIZES } from "../art/materials";
import paint from "../art/textures.wgsl?raw";

export function build(kit: Kit): Part {
  kit.engine.setMaterialTextures(
    createSurfaceTextures(kit.engine.context.device, paint, SIZES, 1024),
  );
  const m = kit.materials;
  const R = 0;
  // Floor patches and wall swatches of every textured material.
  kit.mesh(m.marble, R).box([0, 0.004, 1], [6, 0.004, 3]);
  kit.mesh(m.darkMarble, R).box([0, 0.009, 3.6], [6, 0.004, 0.3]);
  const swatches = [
    m.marble,
    m.darkMarble,
    m.plaster,
    m.galleryPlaster,
    m.steel,
    m.darkSteel,
    m.oak,
    m.felt,
    m.duct,
    m.stone,
    m.bronze,
    m.yellowPaint,
    m.greyPaint,
    m.whitePaint,
  ];
  swatches.forEach((material, i) => {
    const x = -7.8 + i * 1.2;
    kit.mesh(material, R).box([x, 1, -5], [0.56, 1, 0.05], 0.01);
    kit.mesh(material, R).box([x, 0.012, -3.9], [0.56, 0.004, 0.5]);
  });
  // The pictures on a gallery wall.
  kit.mesh(m.galleryPlaster, R).box([0, 2.5, -8.1], [11, 2.5, 0.1]);
  PICTURES.forEach((p, i) => {
    const h = p.aspect > 1 ? 1.1 : 1.45;
    painting(kit, R, [-8.4 + i * 2.4, 2.9, -8], 0, h * p.aspect, h, i);
  });

  // Exhibits in a row.
  for (let i = 0; i < 4; i++) {
    const at: V3 = [-4.6 + i * 0.95, 0.5, 0];
    plinth(kit, R, [at[0], 0.25, 0], [0.33, 0.25, 0.33]);
    vase(kit, R, [at[0], 0.508, 0], [0.55, 0.52, 0.22, 0.5][i]!, 0.3, i);
  }
  plinth(kit, R, [-0.5, 0.55, 0], [0.26, 0.55, 0.22], m.plaster);
  bust(kit, R, [-0.5, 1.1, 0], 0.72, 0.2);
  plinth(kit, R, [0.4, 0.55, 0], [0.26, 0.55, 0.22]);
  bust(kit, R, [0.4, 1.1, 0], 0.72, -0.4, 1);
  torsoSculpture(kit, R, [1.7, 0, 0], 0.15);
  ringSculpture(kit, R, [3.4, 0, 0], 0);
  engine(kit, R, [6.4, 0, 0], 0);
  plinth(kit, R, [-1.4, 0.4, 2], [0.4, 0.4, 0.3]);
  caseGlassFrame(kit, R, [-1.4, 1.11, 2], [0.4, 0.28, 0.3]);
  coinTray(kit, R, [-1.4, 0.842, 2], 0);
  plinth(kit, R, [0, 0.4, 2], [0.4, 0.4, 0.25]);
  ammonite(kit, R, [0, 0.8, 2], 0.55, 0);
  bench(kit, R, [2, 0, 2.6], [0.8, 0.23, 0.24]);
  ropeBarrier(kit, R, [-4.8, 0, 0.9], [-3, 0, 0.9]);
  ropeBarrier(kit, R, [-3, 0, 0.9], [-1.2, 0, 0.9]);

  for (const [x, z] of [
    [-6, 2.5],
    [-2.5, 2.5],
    [1.5, 2.5],
    [5.5, 2.5],
    [-6, -6],
    [0, -6],
    [6, -6],
  ] as const) {
    const d = Math.hypot(0.3, 4.3, 2.2);
    kit.lamp({
      kind: 1,
      position: [x, 4.8, z],
      direction: [0.3 / d, -4.3 / d, -2.2 / d],
      color: [34, 31, 26],
      range: 11,
      inner: 0.45,
      outer: 0.85,
    });
  }
  for (const x of [-6, -2, 2, 6])
    kit.lamp({
      kind: 1,
      position: [x, 3.2, -2.6],
      direction: [0, -0.66, -0.75],
      color: [16, 15, 13],
      range: 8,
      inner: 0.6,
      outer: 1,
    });
  return { update() {} };
}
