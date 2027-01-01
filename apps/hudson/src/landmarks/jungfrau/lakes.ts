/** Round Interlaken's two lakes: the pavilion on the Harder, the castles of Spiez and Oberhofen, the hotel by the Giessbach falls. */
import type { V3 } from "@vektor/shell";
import { gabled, tower, windows } from "../allgaeu/parts";
import { here, storeys, tree } from "../como/parts";
import { house, inset } from "../karlsruhe/parts";
import type { Model } from "../kit/model";
import { track, train } from "../kit/rack";
import type { P2 } from "../kit/shape";
import { railing } from "../montblanc/ropes";
import { waterfall } from "../kit/cliff";

const HARDER: V3 = [-3682, 1300, -10828];
const harder: Model = {
  id: "harder-kulm",
  marks: [2],
  at: HARDER,
  far: 2200,
  build(kit) {
    const at = HARDER;
    // The hall with its steep roof in two tiers and a small turret, on a terrace over the drop.
    const hall = here(at, [
      [-3694, -10825],
      [-3686, -10814],
      [-3673, -10822],
      [-3681, -10834],
    ]);
    kit.both("dryStone").walls(inset(hall, -1), { from: -14, to: 0 });
    house(kit, hall, {
      from: 0,
      eaves: 6.5,
      wall: "planks",
      roof: "clayRoof",
      slopes: [
        [3, 5],
        [4.6, 5.6],
      ],
      trim: "steelBrown",
    });
    windows(kit, hall, [
      { y: 1.2, w: 1.7, h: 3, bay: 2.5, flat: true, frame: "white", pane: "warmWindow" },
    ]);
    const [cx, cz] = [-1.5, 4.2];
    for (const [r, from, to, into] of [
      [2.6, 11.5, 15.5, 2.6],
      [3.3, 15.4, 20.5, 0.3],
    ] as const) {
      const ring: P2[] = [-1, 1, 1, -1].map((s, i): P2 => [cx + s * r, cz + (i < 2 ? -r : r)]);
      const tip: P2[] = [-1, 1, 1, -1].map((s, i): P2 => [
        cx + s * into,
        cz + (i < 2 ? -into : into),
      ]);
      kit.both(into < 1 ? "clayRoof" : "planks").walls(ring, { from, to, into: tip });
    }
    kit.near("gold").lathe(
      [cx, 20.3, cz],
      [
        [0, 0.1],
        [0.4, 0.35],
        [0.9, 0.08],
        [2.4, 0.05],
      ],
      7,
    );
    // Terrace, and the bridge of steel that ends in the air before the lakes.
    const deck = here(at, [
      [-3712, -10818],
      [-3692, -10796],
      [-3662, -10812],
      [-3676, -10838],
    ]);
    kit.both("dryStone").walls(deck, { from: -22, to: -0.3 });
    railing(kit, deck, -0.3);
    const lookout: P2[] = [
      [-20, 26],
      [-7, 33],
      [-16, 58],
      [-19, 56],
    ];
    kit.both("steelGrey").walls(lookout, { from: -1.2, to: -0.2, bottom: true });
    railing(kit, lookout, -0.2);
    for (const s of [-16, -11])
      kit.near("steelGrey").bar([s, -22, 28], [s - 1, -1.2, 46], 0.7, 0.7);
    for (const [x, z, r] of [
      [22, -14, 4.5],
      [27, -4, 4],
      [18, -24, 5],
      [-34, -20, 4.6],
    ] as const)
      tree(kit, [x, -1, z], r, 1.5);
    kit.solid([0, -5, 0], [0, 18, 0], 15, 15);
  },
};

const SPIEZ: V3 = [-16254, 569, -9925];
const spiez: Model = {
  id: "spiez-castle",
  marks: [3],
  at: SPIEZ,
  far: 2200,
  build(kit) {
    const at = SPIEZ;
    const main = here(at, [
      [-16272, -9911],
      [-16254, -9907],
      [-16240, -9927],
      [-16254, -9936],
    ]);
    house(kit, main, {
      from: -8,
      eaves: 14,
      wall: "ligCream",
      roof: "clayRoof",
      slopes: [[8, 10.5]],
      dormers: 7,
      trim: "limestone",
    });
    windows(
      kit,
      main,
      storeys(2, 3, 3.8, "shutterGreen").map((r) => ({ ...r, pane: "glass" as const })),
    );
    const wing = here(at, [
      [-16250, -9937],
      [-16243, -9927],
      [-16232, -9934],
      [-16238, -9943],
    ]) as [P2, P2, P2, P2];
    gabled(kit, wing, { from: -8, eaves: 11, rise: 7, wall: "ligCream", roof: "clayRoof" });
    // The great square tower of rough stone, with its steep cap of the year 1600.
    const keep = here(at, [
      [-16267, -9927],
      [-16258, -9935],
      [-16252, -9928],
      [-16261, -9920],
    ]);
    kit.both("dryStone").walls(keep, { from: -8, to: 28, top: false });
    windows(
      kit,
      keep,
      [
        { y: 14, w: 0.7, h: 1.6, bay: 5, pane: "black" },
        { y: 22, w: 1, h: 2, bay: 4, pane: "black" },
      ],
      { least: 5 },
    );
    kit
      .both("clayRoof")
      .walls(inset(keep, -0.9), { from: 28, to: 33, into: inset(keep, 1.7), top: false });
    kit.both("clayRoof").walls(inset(keep, 1.7), { from: 33, to: 45, into: inset(keep, 5.4) });
    // The small old church below it by the water, a thousand years old.
    const nave = here(at, [
      [-16185, -9900],
      [-16185, -9888],
      [-16166, -9886],
      [-16166, -9900],
    ]) as [P2, P2, P2, P2];
    gabled(kit, nave, { from: -13, eaves: 1, rise: 5, wall: "limestone", roof: "clayRoof" });
    const [tx, tz] = here(at, [[-16189, -9904]])[0]!;
    const shaft: P2[] = [
      [tx - 3, tz - 3],
      [tx + 3, tz - 3],
      [tx + 3, tz + 3],
      [tx - 3, tz + 3],
    ];
    kit.both("limestone").walls(shaft, { from: -13, to: 11, top: false });
    kit.both("clayRoof").walls(inset(shaft, -0.5), { from: 11, to: 21, into: inset(shaft, 2.8) });
    kit.solid([-3, -5, 0], [5, 14, -2], 26, 30);
  },
};

const OBERHOFEN: V3 = [-17706, 559, -14403];
const oberhofen: Model = {
  id: "oberhofen-castle",
  marks: [4],
  at: OBERHOFEN,
  far: 2200,
  build(kit) {
    const at = OBERHOFEN;
    const body = here(at, [
      [-17714, -14392],
      [-17711, -14382],
      [-17687, -14388],
      [-17690, -14401],
    ]) as [P2, P2, P2, P2];
    gabled(kit, body, { from: -6, eaves: 14, rise: 8, wall: "ligYellow", roof: "clayRoof" });
    windows(kit, body, storeys(1.4, 4, 3.4, "steelRed"));
    const lakeside = here(at, [
      [-17731, -14411],
      [-17728, -14399],
      [-17690, -14408],
      [-17692, -14420],
    ]) as [P2, P2, P2, P2];
    gabled(kit, lakeside, { from: -6, eaves: 9, rise: 6, wall: "ligYellow", roof: "clayRoof" });
    windows(kit, lakeside, storeys(1.4, 2, 3.6, "steelRed"));
    // The keep of the 13th century with its high red cap, and the turret that stands in the lake.
    const keep = here(at, [
      [-17712, -14404],
      [-17710, -14393],
      [-17699, -14396],
      [-17701, -14407],
    ]);
    kit.both("limestone").walls(keep, { from: -6, to: 25, top: false });
    windows(kit, keep, [{ y: 19, w: 0.9, h: 1.8, bay: 3.6, pane: "black" }], { least: 5 });
    kit.both("clayRoof").walls(inset(keep, -0.9), { from: 25, to: 36, into: inset(keep, 4.6) });
    for (const [dx, dz] of [
      [-5.4, -0.6],
      [6.2, -2.8],
      [4.6, 8],
      [-3.6, 9.6],
    ] as const)
      tower(kit, {
        x: dx,
        z: dz,
        r: 1.5,
        from: 21,
        to: 28,
        wall: "limestone",
        roof: 5.5,
        cover: "clayRoof",
        corbel: 2,
        sides: 9,
      });
    const pier = [-17738, -14431] as const;
    const [px, pz] = here(at, [[...pier]])[0]!;
    tower(kit, {
      x: px,
      z: pz,
      r: 3.4,
      from: -8,
      to: 9,
      wall: "ligYellow",
      roof: 9,
      cover: "clayRoof",
      slits: [4],
      around: 7,
    });
    kit.both("limestone").bar([px, 0.6, pz], [-24, 0.6, -10], 2.6, 1.6, true);
    for (const [x, z, r] of [
      [34, -8, 7],
      [42, 8, 6],
      [30, 22, 7],
      [8, 30, 6],
    ] as const)
      tree(kit, [x, 0, z], r, 1, "foliageBrown");
    kit.solid([-12, -4, -8], [10, 14, 4], 18, 22);
  },
};

const GIESSBACH: V3 = [9440, 651, -15033];
const FUNICULAR: readonly V3[] = [
  [9100, 562, -14941],
  [9160, 583, -14950],
  [9220, 604, -14958],
  [9290, 621, -14969],
  [9360, 637, -14980],
  [9408, 648, -14986],
];
/** Where the falls bend on their way down to the lake, and how wide they are. */
const STEPS: readonly (readonly [V3, number])[] = [
  [[9520, 884, -14615], 5],
  [[9512, 846, -14655], 6],
  [[9496, 812, -14685], 6],
  [[9484, 778, -14716], 6],
  [[9478, 726, -14790], 7],
  [[9473, 708, -14830], 8],
  [[9468, 684, -14872], 8],
  [[9455, 659, -14925], 9],
  [[9376, 643, -14953], 8],
  [[9319, 629, -14951], 8],
  [[9234, 581, -15006], 9],
  [[9170, 562, -15030], 10],
];
const giessbach: Model = {
  id: "giessbach",
  marks: [5],
  at: GIESSBACH,
  far: 2600,
  build(kit) {
    const at = GIESSBACH;
    // The grand hotel of 1875: red roofs, corner towers, light walls, high over the lake in the wood.
    const main = here(at, [
      [9433, -15012],
      [9470, -15009],
      [9473, -15024],
      [9425, -15030],
    ]);
    const wing = here(at, [
      [9422, -15030],
      [9444, -15036],
      [9428, -15070],
      [9414, -15058],
    ]);
    for (const [body, e] of [
      [main, 17],
      [wing, 15],
    ] as const) {
      house(kit, body, {
        from: -8,
        eaves: e,
        wall: "ligCream",
        roof: "clayRoof",
        slopes: [
          [2.4, 5],
          [6, 6.6],
        ],
        dormers: 5,
        trim: "white",
      });
      windows(kit, body, storeys(1.4, 4, 3.9, "steelRed"));
    }
    for (const [x, z, r, h] of [
      [9429, -15016, 4.2, 22],
      [9470, -15013, 3.8, 21],
      [9420, -15062, 3.8, 19],
    ] as const) {
      const [px, pz] = here(at, [[x, z]])[0]!;
      tower(kit, {
        x: px,
        z: pz,
        r,
        from: -8,
        to: h,
        wall: "ligCream",
        roof: 11,
        cover: "clayRoof",
        sides: 8,
        slits: [3, 7, 11, 15],
        around: 6,
      });
    }
    // Europe's oldest funicular for guests.
    track(kit, at, FUNICULAR);
    train(kit, at, FUNICULAR, { from: 150, cars: 1, low: "steelRed", high: "ligCream" });
    for (const [x, y, z] of FUNICULAR.slice(1, 5))
      kit.both("dryStone").box([x - at[0], y - at[1] - 8, z - at[2]], [4, 15, 4]);
    STEPS.slice(1).forEach(([next], i) => {
      const [top, wide] = STEPS[i]!;
      const [dx, dz] = [next[0] - top[0], next[2] - top[2]];
      waterfall(kit, [top[0] - at[0], top[1] - at[1] + 2, top[2] - at[2]], {
        dx,
        dz,
        high: top[1] - next[1] + 2,
        wide,
        out: Math.hypot(dx, dz),
      });
    });
    kit.solid([-14, -5, 12], [30, 17, 14], 20, 26);
  },
};

export const LAKES: readonly Model[] = [harder, spiez, oberhofen, giessbach];
