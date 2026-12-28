/**
 * The meshes of what moves in the city, in the order of `Shape`. Metres, x forward, y up, z right, the
 * origin on the ground or the water under the middle. Seen from the air: outline and colour do the work.
 */
import type { CrowdShape } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import {
  bird,
  block,
  body,
  conifer,
  matte,
  Model,
  paint,
  pale,
  plan,
  sail,
  side,
  treeFar,
  treeMid,
  treeNear,
  wake,
  white,
  type XY,
  jitter,
} from "@vektor/shell/nature";
import { Shape } from "./table";

const glass = paint(0x141a22, 25, 160);
const litWindow = paint(0x2a3038, 40, 80, 110);
const tyre = paint(0x101012, 230);
const chassis = paint(0x25262a, 180, 40);
const headLamp = paint(0xfff1d6, 40, 0, 230);
const tailLamp = paint(0xc0140f, 60, 0, 200);

/** A flat panel on a side wall at `z`, facing away from the middle. */
function panel(m: Mesher, [x0, x1]: XY, [y0, y1]: XY, z: number): void {
  m.face(
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    [0, 0, z],
  );
}

/** A panel across, at `x`, facing `way` along x. */
function across(m: Mesher, x: number, [y0, y1]: XY, [z0, z1]: XY, way: number, lean = 0): void {
  m.face(
    [
      [x, y0, z0],
      [x, y0, z1],
      [x + lean, y1, z1],
      [x + lean, y1, z0],
    ],
    [way, 0, 0],
  );
}

/** A six sided axle right across: two wheels for twenty triangles. */
function axle(m: Mesher, x: number, radius: number, half: number): void {
  const k = radius * 0.866;
  side(
    m,
    [
      [-radius, k],
      [-radius / 2, 0],
      [radius / 2, 0],
      [radius, k],
      [radius / 2, 2 * k],
      [-radius / 2, 2 * k],
    ],
    half,
    x,
  );
}

const wheels = (m: Mesher): void => {
  for (const x of [-1.42, 1.42]) {
    for (const way of [-1, 1]) {
      const ring = (z: number): V3[] =>
        Array.from({ length: 6 }, (_, k): V3 => {
          const a = (k / 6) * Math.PI * 2;
          return [x + Math.cos(a) * 0.36, 0.312 + Math.sin(a) * 0.36, z];
        });
      const [inner, outer] = [ring(way * 0.68), ring(way * 0.95)];
      m.face(outer, [0, 0, way]);
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        const a = ((i + 0.5) / 6) * Math.PI * 2;
        m.face(
          [inner[i] as V3, inner[j] as V3, outer[j] as V3, outer[i] as V3],
          [Math.cos(a), Math.sin(a), 0],
        );
      }
    }
  }
};

const lamps = (x: number, way: number, y: number) => (m: Mesher) => {
  across(m, x, [y, y + 0.14], [-0.72, -0.36], way);
  across(m, x, [y, y + 0.14], [0.36, 0.72], way);
};

function sedan(): CrowdShape {
  return new Model()
    .part(
      body,
      (m) =>
        side(
          m,
          [
            [-2.15, 0.3],
            [2.1, 0.3],
            [2.3, 0.52],
            [2.24, 0.74],
            [1.85, 0.86],
            [0.95, 0.96],
            [-1.45, 1],
            [-2.1, 0.94],
            [-2.3, 0.72],
            [-2.28, 0.44],
          ],
          0.89,
        ),
      40,
    )
    .part(glass, (m) => block(m, [-1.45, 1.05], [0.95, 1.38], 0.83, [-0.9, 0.3], 0.68))
    .part(body, (m) =>
      side(
        m,
        [
          [-0.95, 1.37],
          [0.35, 1.37],
          [0.12, 1.45],
          [-0.72, 1.45],
        ],
        0.7,
      ),
    )
    .part(tyre, wheels)
    .part(headLamp, lamps(2.305, 1, 0.55))
    .part(tailLamp, lamps(-2.305, -1, 0.62))
    .shape(3000);
}

function carFar(): CrowdShape {
  return new Model()
    .part(body, (m) => block(m, [-2.25, 2.25], [0, 0.95], 0.9), 0)
    .part(
      glass,
      (m) => {
        const [a, b, c, d]: V3[] = [
          [-1.45, 0.95, -0.85],
          [1.1, 0.95, -0.85],
          [1.1, 0.95, 0.85],
          [-1.45, 0.95, 0.85],
        ];
        const [p, q]: V3[] = [
          [-0.4, 1.45, -0.62],
          [-0.4, 1.45, 0.62],
        ];
        m.face([b!, c!, q!, p!], [1, 1, 0]);
        m.face([d!, a!, p!, q!], [-1, 1, 0]);
        m.face([a!, b!, p!], [0, 0, -1]);
        m.face([c!, d!, q!], [0, 0, 1]);
      },
      0,
    )
    .shape(14000);
}

function bus(): CrowdShape {
  return new Model()
    .part(body, (m) => block(m, [-6, 6], [0.4, 1.35], 1.28))
    .part(litWindow, (m) => block(m, [-5.96, 5.96], [1.35, 2.55], 1.26, [-5.96, 5.8]))
    .part(body, (m) => {
      block(m, [-6, 5.85], [2.55, 2.85], 1.29);
      for (const x of [-4.2, -2.2, -0.2, 1.8, 3.8]) {
        panel(m, [x, x + 0.18], [1.35, 2.55], -1.285);
        panel(m, [x, x + 0.18], [1.35, 2.55], 1.285);
      }
    })
    .part(pale, (m) => {
      block(m, [-6, 5.85], [2.85, 3.05], 1.29, [-5.7, 5.5], 1.05);
      block(m, [-3.6, -0.8], [3.05, 3.2], 0.8);
    })
    .part(tyre, (m) => {
      axle(m, -3.9, 0.52, 1.3);
      axle(m, 3.9, 0.52, 1.3);
    })
    .part(headLamp, (m) => {
      across(m, 6.01, [0.65, 0.9], [-1.1, -0.65], 1);
      across(m, 6.01, [0.65, 0.9], [0.65, 1.1], 1);
    })
    .part(tailLamp, (m) => {
      across(m, -6.01, [0.75, 1.05], [-1.15, -0.8], -1);
      across(m, -6.01, [0.75, 1.05], [0.8, 1.15], -1);
    })
    .shape(600);
}

function lorry(): CrowdShape {
  return new Model()
    .part(body, (m) =>
      side(
        m,
        [
          [4.3, 0.75],
          [6.7, 0.75],
          [6.75, 1.9],
          [6.35, 3],
          [5.9, 3.3],
          [4.3, 3.3],
        ],
        1.22,
      ),
    )
    .part(glass, (m) => {
      across(m, 6.77, [2, 2.9], [-1.08, 1.08], 1, -0.33);
      for (const z of [-1.23, 1.23]) panel(m, [5.2, 6.2], [2, 2.75], z);
    })
    .part(white, (m) => block(m, [-6.7, 3.9], [1.25, 3.8], 1.3))
    .part(chassis, (m) => block(m, [-6.3, 6.3], [0.7, 1.25], 0.85))
    .part(tyre, (m) => {
      for (const x of [-4.9, 2.9, 5.6]) axle(m, x, 0.55, 1.25);
    })
    .part(headLamp, (m) => {
      across(m, 6.76, [0.95, 1.2], [-1, -0.6], 1);
      across(m, 6.76, [0.95, 1.2], [0.6, 1], 1);
    })
    .part(tailLamp, (m) => {
      across(m, -6.71, [1.3, 1.55], [-1.2, -0.8], -1);
      across(m, -6.71, [1.3, 1.55], [0.8, 1.2], -1);
    })
    .shape(900);
}

function lamp(): CrowdShape {
  return new Model()
    .part(
      paint(0xffffff, 255, 0, 255),
      (m) =>
        m.face(
          [
            [-1, -1, 0],
            [1, -1, 0],
            [1, 1, 0],
            [-1, 1, 0],
          ],
          [0, 0, 1],
        ),
      0,
    )
    .shape(60000, false, "lamp");
}

function person(): CrowdShape {
  return new Model()
    .part(paint(0x22252c, 220), (m) => {
      for (const z of [-0.12, 0.12]) block(m, [-0.1, 0.1], [0, 0.86], 0.07, [-0.11, 0.11], 0.1, z);
    })
    .part(matte, (m) => block(m, [-0.13, 0.13], [0.84, 1.48], 0.19, [-0.15, 0.15], 0.25))
    .part(paint(0xb98a6c, 190), (m) => {
      const ring: V3[] = [
        [0.14, 1.62, 0],
        [0, 1.62, 0.12],
        [-0.14, 1.62, 0],
        [0, 1.62, -0.12],
      ];
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % 4] as V3;
        for (const y of [1.48, 1.75]) {
          m.face([p, q, [0, y, 0]], [p[0] + q[0], (y - 1.62) * 2, p[2] + q[2]]);
        }
      });
    })
    .shape(2000, false);
}

const windows = (m: Mesher): void => {
  for (const z of [-1.405, 1.405]) {
    for (const x of [-8.6, -5.2, -1.2, 2.8, 6.4]) panel(m, [x, x + 2.2], [2.05, 2.85], z);
  }
  for (const way of [-1, 1]) {
    across(m, way * 9.005, [2.05, 2.9], [-1.1, -0.15], way);
    across(m, way * 9.005, [2.05, 2.9], [0.15, 1.1], way);
  }
};

function train(): CrowdShape {
  return new Model()
    .part(body, (m) =>
      m.prism(
        [
          [-1.3, 0.95],
          [1.3, 0.95],
          [1.4, 1.2],
          [1.4, 3.05],
          [1.15, 3.4],
          [-1.15, 3.4],
          [-1.4, 3.05],
          [-1.4, 1.2],
        ],
        [0, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
        9,
      ),
    )
    .part(litWindow, windows)
    .part(chassis, (m) => {
      for (const z of [-1.41, 1.41]) {
        for (const x of [-6.4, -2.4, 1.6, 5.2]) panel(m, [x, x + 0.9], [1.1, 2.85], z);
      }
      for (const x of [-6.2, 6.2]) block(m, [x - 1.6, x + 1.6], [0, 0.95], 1.05);
    })
    .part(pale, (m) => block(m, [-8.2, 8.2], [3.4, 3.6], 0.95, [-8, 8], 0.7))
    .shape(400);
}

/** Plan of a hull with both ends rounded to a point. */
const rounded = (half: number, beam: number): XY[] => [
  [half, 0],
  [half * 0.9, beam * 0.62],
  [half * 0.68, beam],
  [-half * 0.68, beam],
  [-half * 0.9, beam * 0.62],
  [-half, 0],
  [-half * 0.9, -beam * 0.62],
  [-half * 0.68, -beam],
  [half * 0.68, -beam],
  [half * 0.9, -beam * 0.62],
];
/** The same with fewer corners, for decks. */
const deck = (half: number, beam: number): XY[] => [
  [half, -beam * 0.45],
  [half, beam * 0.45],
  [half * 0.75, beam],
  [-half * 0.75, beam],
  [-half, beam * 0.45],
  [-half, -beam * 0.45],
  [-half * 0.75, -beam],
  [half * 0.75, -beam],
];

function ferry(): CrowdShape {
  return new Model()
    .part(paint(0x22242a, 150, 40), (m) => plan(m, rounded(47.5, 10.2), 0, 1.6))
    .part(body, (m) => {
      plan(m, rounded(47.2, 10.5), 1.6, 4.4);
      plan(m, deck(41, 9.2), 4.4, 5.4);
      plan(m, deck(38, 8.7), 7.4, 8.6);
    })
    .part(litWindow, (m) => {
      plan(m, deck(40.5, 9), 5.4, 7.4);
      plan(m, deck(37, 8.5), 8.6, 10.4);
    })
    .part(pale, (m) => plan(m, deck(39, 9.4), 10.4, 11))
    .part(body, (m) => {
      for (const x of [-30, 30]) block(m, [x - 4, x + 4], [11, 12.2], 4);
    })
    .part(litWindow, (m) => {
      for (const x of [-30, 30]) block(m, [x - 3.6, x + 3.6], [12.2, 13.8], 3.6, [x - 4, x + 4], 4);
    })
    .part(body, (m) => block(m, [-4, 3], [11, 15.2], 2.4, [-3.4, 2.2], 1.9))
    .part(chassis, (m) => block(m, [-3.5, 2.3], [15.2, 17], 2, [-3.3, 2], 1.8))
    .shape(64);
}

function tug(): CrowdShape {
  const boat: XY[] = [
    [35, 0],
    [30, 4],
    [14, 4],
    [14, -4],
    [30, -4],
  ];
  return new Model()
    .part(body, (m) => plan(m, boat, 0, 2.6))
    .part(white, (m) => {
      block(m, [19, 29], [2.6, 5], 2.7);
      block(m, [24, 28], [5, 6], 1.9);
    })
    .part(litWindow, (m) => block(m, [24, 28], [6, 7.6], 1.9, [24.3, 27.4], 1.6))
    .part(chassis, (m) => {
      block(m, [20, 22.4], [5, 7.8], 1, [20.2, 22.2], 0.85);
      block(m, [25.6, 25.9], [7.6, 10], 0.15);
      // The tow lines to the barge.
      for (const z of [-3, 3]) panel(m, [7, 14], [1.6, 1.85], z);
    })
    .part(paint(0x4a3a30, 200, 30), (m) =>
      plan(
        m,
        [
          [7, -5.5],
          [7, 5.5],
          [3, 7],
          [-35, 7],
          [-35, -7],
          [3, -7],
        ],
        0,
        2.4,
      ),
    )
    .part(paint(0x9a8a6c, 250), (m) => {
      for (const x of [-27, -15, -3]) block(m, [x - 6, x + 6], [2.4, 5.6], 5.6, [x - 1, x + 1], 1);
    })
    .shape(32);
}

const hull = (inset: number): XY[] => [
  [110 - inset, 0],
  [88, 16 - inset],
  [-104, 16 - inset],
  [-110 + inset, 11],
  [-110 + inset, -11],
  [-104, -16 + inset],
  [88, -16 + inset],
];

function ship(): CrowdShape {
  const cargo = [0x8e3b2a, 0x22507a, 0x2f6b46, 0xb57a1e, 0x8c8f91];
  const model = new Model()
    .part(paint(0x7a241c, 180, 20), (m) => plan(m, hull(2), 0, 4))
    .part(body, (m) => plan(m, hull(0), 4, 11));
  cargo.forEach((colour, c) => {
    model.part(paint(colour, 170, 40), (m) => {
      for (let i = 0; i < 16; i++) {
        if (i % cargo.length !== c) continue;
        const x = -58 + Math.floor(i / 2) * 18.5;
        const z = i % 2 ? 7 : -7;
        const high = 16 + Math.round(jitter(i + 5) * 3) * 2.6;
        block(m, [x, x + 17], [11, high], 6.6, undefined, 6.6, z);
      }
    });
  });
  return model
    .part(white, (m) => {
      block(m, [-90, -70], [11, 29], 11);
      block(m, [-80, -70], [25, 27], 16);
    })
    .part(litWindow, (m) => block(m, [-81, -71], [29, 31.5], 12, [-81, -72], 12.5))
    .part(chassis, (m) => {
      block(m, [-100, -94], [11, 35], 3.5, [-99.5, -95], 2.8);
      block(m, [96, 97], [11, 24], 0.5);
    })
    .shape(32);
}

/** A container crane on its quay, the arm out over +x: 75 m high. */
function crane(): CrowdShape {
  return new Model()
    .part(body, (m) => {
      for (const x of [-9, 9]) {
        for (const z of [-11, 11]) m.box([x, 22, z], [0.9, 22, 0.9]);
        m.box([x, 44, 0], [1.1, 1.1, 12]);
      }
      m.box([12, 47, 0], [38, 1.3, 2.2]);
      m.box([-4, 62, 0], [1, 15, 1]);
    })
    .part(body, (m) => {
      m.pipe(
        [
          [-4, 76, 0],
          [46, 48, 0],
        ],
        0.45,
        5,
      );
      m.pipe(
        [
          [-4, 76, 0],
          [-25, 48, 0],
        ],
        0.45,
        5,
      );
    })
    .part(white, (m) => m.box([-14, 50.5, 0], [6, 2.6, 3], 0.5))
    .shape(64);
}

/** Of the Rhine: 110 m long, the holds open, wheelhouse and car at the stern. It swims at 0. */
function barge(): CrowdShape {
  const boat: XY[] = [
    [55, 0],
    [49, 4.4],
    [43, 5.7],
    [-52, 5.7],
    [-55, 4],
    [-55, -4],
    [-52, -5.7],
    [43, -5.7],
    [49, -4.4],
  ];
  return new Model()
    .part(body, (m) => plan(m, boat, 0, 2.4))
    .part(paint(0x6f6a5f, 230), (m) => {
      for (let i = 0; i < 6; i++) block(m, [-31 + i * 12, -20 + i * 12], [2.4, 3.6], 4.6);
    })
    .part(paint(0x3a342c, 250), (m) => {
      for (let i = 0; i < 6; i += 2)
        block(m, [-30 + i * 12, -21 + i * 12], [3.6, 5], 4, [-26 + i * 12, -25 + i * 12], 0.6);
    })
    .part(white, (m) => {
      block(m, [-51, -36], [2.4, 4.6], 4.4);
      block(m, [-43, -38.5], [4.6, 6], 2.2);
    })
    .part(litWindow, (m) => block(m, [-43, -38.5], [6, 7.8], 2.2, [-42.6, -38.9], 2))
    .part(pale, (m) => block(m, [-43.4, -38.1], [7.8, 8], 2.4))
    .part(chassis, (m) => {
      block(m, [52, 52.2], [2.4, 7], 0.1);
      block(m, [-50, -46.5], [4.6, 5.8], 0.9);
    })
    .shape(48);
}

const MAKERS: Record<keyof typeof Shape, () => CrowdShape> = {
  sedan,
  carFar,
  bus,
  lorry,
  lamp,
  treeNear,
  treeMid,
  treeFar,
  conifer,
  person,
  train,
  ferry,
  tug,
  sail,
  ship,
  bird,
  wake,
  crane,
};

/** `barges`: in place of the ships of the sea. */
export function buildShapes(barges = false): CrowdShape[] {
  const shapes: CrowdShape[] = [];
  for (const name of Object.keys(Shape) as (keyof typeof Shape)[]) {
    shapes[Shape[name]] = barges && name === "ship" ? barge() : MAKERS[name]();
  }
  return shapes;
}
