/**
 * The Collector's Desk: a writing desk at night, for a visitor who is two centimetres tall. Everything here is as large
 * as it would be then, coin by coin. The depth of field does the rest: it is what tells the eye that things are small.
 */
import { type Engine, isLean, LightKind, type MaterialId, type MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Work } from "../art/catalogue";
import type { Stop } from "../art/hang";
import { SHEETS } from "../art/sizes";
import type { Block } from "../build/things";
import { random, times } from "../look/kit";
import { local } from "../plan";
import type { Recipe } from "./floors";
import {
  createSwarm,
  moved,
  pose,
  roundStop,
  type Skin,
  tilt,
  type Tools,
  turned,
  hungStop,
  wallStop,
} from "./place";

/** So many of the visitor's metres are one of ours: 1.7 m to 2 cm. */
export const TIMES = 85;
const LIFT = { at: [0, 0, 14.4], yaw: Math.PI } as const;
/** The pad of leather that one walks on, half of it. */
const PAD = { x: 21, z: 16.5 } as const;

const HISTORY = "National Museum of American History";
const POSTAL = "National Postal Museum";
const SAAM = "American Art Museum";
const NATURE = "National Museum of Natural History";
const AFRICAN = "National Museum of African American History and Culture";

type Piece = Omit<Work, "museum">;
const STAMPS: readonly Piece[] = [
  {
    id: "jenny",
    title: "The Inverted Jenny",
    artist: "Bureau of Engraving and Printing",
    year: "14 May 1918",
    medium: "Stamp, 24 cents, 23 millimetres wide",
    text: "The aeroplane is upside down. Every sheet went through the press twice, once for the red and once for the blue, and one was put in the wrong way round. A bank clerk, William Robey, bought it over the counter for 24 dollars: a hundred mistakes. The man at the counter said later that he had never seen an aeroplane, and so nothing had struck him. This one sat at position 70.",
  },
  {
    id: "buffalo-stamp",
    title: "American Buffalo",
    artist: "Bureau of Engraving and Printing",
    year: "1923",
    medium: "Stamp, 30 cents, engraved in steel",
    text: "At your size you see what a stamp is made of: lines. Not one is thicker than a hair, and somebody has cut each of them into steel, with a magnifying glass, and mirrored. The bison was drawn from a stuffed one in Washington. When it came out there were hardly any living ones left to draw.",
  },
  {
    id: "columbus",
    title: "Landing of Columbus",
    artist: "National Bank Note Company",
    year: "1869",
    medium: "Stamp, 15 cents, in two colours",
    text: "One of the first stamps in the world in two colours, and one of the first with a whole painting on it: the original hangs in the Capitol and is almost six metres wide. So you see it here at about a third of its size. It was printed twice as well, and there are some with the picture on its head.",
  },
  {
    id: "locomotive",
    title: "Locomotive",
    artist: "National Bank Note Company",
    year: "1869",
    medium: "Stamp, 3 cents",
    text: "In May 1869 the last spike of the railway across America was driven in. In the same spring this came out, for a letter of ordinary weight, and people complained: they wanted their presidents back. After a year they had them.",
  },
];
const COINS: readonly Piece[] = [
  {
    id: "liang",
    title: "Gold Liang of the Guangxu Emperor",
    artist: "Mint of Tianjin",
    year: "1907",
    medium: "Gold, 39 millimetres",
    text: "A dragon of gold, a pattern for a coin that never came into use. A year later the emperor died, poisoned, as we know today, and a day after him the Empress Dowager, who had kept him prisoner. Three years on the empire was gone, too. The dragon does not know yet.",
  },
  {
    id: "solidus",
    title: "Solidus of Constantine IV",
    artist: "Mint of Constantinople",
    year: "668–680",
    medium: "Gold, 21 millimetres",
    text: "The emperor looks past you, with a spear over his shoulder. While coins like this were struck, an Arab fleet lay before the walls of his city, and he burnt it with a fire that not even water could put out. How it was made was so secret that it was forgotten. The solidus kept its weight for seven hundred years. No money since has done that.",
  },
  {
    id: "gulden",
    title: "Gold Gulden from Bavaria",
    artist: "Mint of Munich",
    year: "1815",
    medium: "Gold washed from a river, 21 millimetres",
    text: "This gold was washed out of the sand of a river by people who stood in cold water all day, and the king had coins made of it because he was proud of his rivers. All that they found in a year would have fitted into your shoe. Into the shoe that you wear now, of course, not even one coin.",
  },
  {
    id: "half-eagle",
    title: "Half Eagle",
    artist: "Robert Scot",
    year: "1803",
    medium: "Gold, 5 dollars, 25 millimetres",
    text: "The eagle holds the arrows in the wrong claw: in heraldry that means war. Perhaps the engraver had simply forgotten that a stamp is a mirror, he was old and saw badly. Look at the 3 in the date. There is a 2 under it, because one did not throw a good stamp away.",
  },
  {
    id: "cent",
    title: "Chain Cent",
    artist: "United States Mint, Philadelphia",
    year: "1793",
    medium: "Copper, 27 millimetres",
    text: "The first cent that the new country made for itself. A ring of fifteen links was meant to say that fifteen states hold together. The newspapers saw a chain, and wrote that this was a bad omen for Liberty. After a few weeks it was replaced by a wreath, and so there are few of them.",
  },
  {
    id: "quarter1853",
    title: "Seated Liberty Quarter",
    artist: "Christian Gobrecht",
    year: "1853",
    medium: "Silver, 24 millimetres",
    text: "In California they had found so much gold that silver became dear, and people melted their small change because it was worth more as a lump. So the mint made the quarter a little lighter, and put arrows beside the year to say so. For a while one could not get change for bread in New York. Here is a quarter.",
  },
];
const FACES: readonly Piece[] = [
  {
    id: "dickson",
    title: "Catherine Douglas Dickson",
    artist: "Raphaelle Peale",
    year: "about 1818",
    medium: "Watercolour on ivory, 7 centimetres",
    text: "Somebody wore her under the coat. Before there were photographs one took a miniature on a journey, painted with three hairs of a squirrel on a slice of ivory so thin that it shines through. At your size you see the strokes. Raphaelle Peale painted peaches and raspberries even better, and nobody bought those.",
  },
  {
    id: "lovers-eye",
    title: "Eye of a Lady",
    artist: "Unknown",
    year: "about 1800",
    medium: "Watercolour on ivory, 2 centimetres",
    text: "Only the eye, so that nobody could find out whose it was. Around 1800 secret lovers gave each other such jewels, after the Prince of Wales had sent his own eye to a woman whom he was not allowed to marry. He married her, too. Of all the works in this house it is the only one that has been looking at you since you came in.",
  },
  {
    id: "verstille",
    title: "Portrait of a Young Lady",
    artist: "William Verstille",
    year: "about 1790",
    medium: "Watercolour on ivory, 5 centimetres",
    text: "Verstille rode through Connecticut and painted whoever could pay, one a day. He kept a book of it, with the prices, and so we know what he earned with each face. We do not know who she was. Her hair is much bigger than her head: that was the fashion of 1790, and it took two hours.",
  },
  {
    id: "cummings",
    title: "Portrait of a Young Girl",
    artist: "Thomas Seir Cummings",
    year: "about 1830",
    medium: "Watercolour on ivory, 5 centimetres",
    text: "Cummings was the last great painter of miniatures in New York, and he wrote down how it is done, dot by dot. In 1839 his friend Samuel Morse came back from Paris and told him of a machine that paints with light. Cummings lived to see his art forgotten. Morse had already gone over to the telegraph. It stands behind you.",
  },
];

const disc = (rx: number, ry: number, steps: number, uv: number): MeshData => {
  const vertices = [0, 0, 0, 0, 0, 1, 0.5, 0.5];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    vertices.push(c * rx, s * ry, 0, 0, 0, 1, 0.5 + (c * uv) / 2, 0.5 - (s * uv) / 2);
    if (i) indices.push(0, i, i + 1);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
};
/** A moulding round an oval that faces +z: from the inside of its front to the back. `profile`: outwards, forwards. */
const rim = (rx: number, ry: number, profile: readonly (readonly [number, number])[]): MeshData => {
  const m = new Mesher();
  m.grid(
    profile.toReversed().map(([out, z]) =>
      Array.from({ length: 97 }, (_, i): V3 => {
        const a = (i / 96) * Math.PI * 2;
        return [Math.cos(a) * (rx + out), Math.sin(a) * (ry + out), z];
      }),
    ),
  );
  return m.build(35);
};

const hex = (r: number): V3[] =>
  Array.from({ length: 7 }, (_, i) => [
    0,
    Math.cos((i * Math.PI) / 3) * r,
    Math.sin((i * Math.PI) / 3) * r,
  ]);

const hand = (long: number, wide: number): MeshData => {
  const h = new Mesher();
  h.box([0, long / 2 - 0.12, 0], [wide, long / 2 + 0.12, 0.012]);
  return h.build();
};

const dome = (into: Mesher, rx: number, ry: number, rz: number, z: number, y: number): void =>
  into.grid(
    Array.from({ length: 9 }, (_row, j) => {
      const e = (1 - j / 8) * (Math.PI / 2);
      return Array.from({ length: 29 }, (_, i): V3 => {
        const a = (i / 28) * Math.PI * 2;
        return [
          Math.sin(a) * Math.cos(e) * rx,
          y + Math.sin(e) * ry,
          z + Math.cos(a) * Math.cos(e) * rz,
        ];
      });
    }).toReversed(),
  );

/** Where the ladybird is on its round. */
const stroll = (q: number): readonly [number, number] => [
  1.2 + 3.1 * Math.sin(q) + 1.1 * Math.sin(3 * q),
  6.6 + 3 * Math.cos(q) + 0.7 * Math.sin(2 * q),
];

/** One stretch of a pencil. */
const between = (x0: number, r0: number, x1: number, r1: number): V3[][] => [
  hex(r1).map(([, y, z]): V3 => [x1, y, z]),
  hex(r0).map(([, y, z]): V3 => [x0, y, z]),
];

async function build({ kit, stand, hang, stream }: Tools) {
  const { engine } = kit;
  const { environment } = engine;
  const lean = isLean(engine.context.quality.tier);
  const { materials: m } = kit;
  Object.assign(environment, {
    night: 0,
    sky: 0,
    ambient: [0.03, 0.028, 0.034],
    fogColor: [0.004, 0.003, 0.003],
    fogDensity: 0.0006,
    exposure: 0.95,
    clouds: 0,
  });
  // The lamp is far enough away, at this size, to be a sun.
  const lamp: V3 = [-19, 33, 13];
  const far = Math.hypot(...lamp);
  environment.sun = {
    direction: [lamp[0] / far, lamp[1] / far, lamp[2] / far],
    color: [4.6, 3.2, 1.9],
  };
  // And as a lamp it makes a pool of light, with the dark of the room around it.
  kit.lamp(
    {
      kind: LightKind.spot,
      position: lamp,
      direction: [-lamp[0] / far, -lamp[1] / far, -lamp[2] / far],
      color: [5200, 3700, 2150],
      range: 90,
      outer: 0.62,
      inner: 0.1,
    },
    -1,
  );

  const leather = kit.tex("leather", [0.012, 0.03, 0.021], 0.85, { tiling: 1 / 13 });
  const red = kit.tex("leather", [0.105, 0.014, 0.012], 0.8, { tiling: 1 / 11 });
  const blue = kit.tex("leather", [0.014, 0.022, 0.05], 0.8, { tiling: 1 / 11 });
  const wood = kit.tex("oak", [0.16, 0.07, 0.033], 0.55, { tiling: 1 / 30, clearcoat: 0.5 });
  const plush = kit.tex("fabric", [0.055, 0.006, 0.02], 1, { tiling: 0.35 });
  const gold = kit.shared({ baseColor: [0.86, 0.61, 0.26], roughness: 0.3, metallic: 1 });
  const card = kit.shared({ baseColor: [0.66, 0.6, 0.48], roughness: 0.9 });
  const black = kit.shared({ baseColor: [0.012, 0.012, 0.014], roughness: 0.5 });
  const paper = kit.shared({ baseColor: [0.62, 0.55, 0.42], roughness: 0.95 });
  const copper = kit.shared({ baseColor: [0.5, 0.2, 0.09], roughness: 0.38, metallic: 1 });

  const solids: Block[] = [
    { min: [-200, -2, -200], max: [200, 0, 200] },
    { min: [-PAD.x - 3, 0, -40], max: [-PAD.x, 9, 40] },
    { min: [PAD.x, 0, -40], max: [PAD.x + 3, 9, 40] },
    { min: [-40, 0, -PAD.z - 3], max: [40, 9, -PAD.z] },
    { min: [-40, 0, PAD.z + 0.6], max: [40, 9, PAD.z + 3] },
  ];
  const solid = (at: V3, half: V3, yaw = 0): void =>
    void solids.push({
      min: [at[0] - half[0], at[1] - half[1], at[2] - half[2]],
      max: [at[0] + half[0], at[1] + half[1], at[2] + half[2]],
      yaw,
    });
  const stops: Stop[] = [];
  const put = (mesh: MeshData, material: MaterialId, at: V3, yaw: number, back = 0): void => {
    if (back) turned(mesh, tilt(-back));
    kit.raw(moved(mesh, at, yaw), material, -1);
  };

  // The desk, and the pad with its line of gold.
  kit.flat(wood, -1).box([0, -1.3, -6], [78, 1, 40], 0.4);
  kit.flat(leather, -1).box([0, -0.17, 0], [PAD.x + 1.4, 0.17, PAD.z + 1.4], 0.14);
  const line = (at: number, wide: number): void => {
    const [x, z] = [PAD.x + 1.4 - at, PAD.z + 1.4 - at];
    for (const s of [-1, 1]) {
      kit.flat(gold, -1, false).box([0, 0.001, s * z], [x + wide, 0.004, wide]);
      kit.flat(gold, -1, false).box([s * x, 0.001, 0], [wide, 0.004, z]);
    }
  };
  line(0.9, 0.05);
  line(1.15, 0.02);

  // Books: a stack at the back that the coins lean on, one by the faces, some beyond.
  const book = (at: V3, [w, h, d]: V3, yaw: number, cover: MaterialId, title?: string): void => {
    const place = (u: number, y: number, out: number): V3 => local(at, yaw, u, y, out);
    const c = 0.16;
    kit.flat(cover, -1).box(place(0, c, 0), [w, c, d], 0.08, yaw);
    kit.flat(cover, -1).box(place(0, 2 * h - c, 0), [w, c, d], 0.08, yaw);
    kit.flat(cover, -1).box(place(0, h, d - c * 0.8), [w, h, c * 0.8], 0.12, yaw);
    kit.flat(paper, -1).box(place(0, h, -0.3), [w - 0.35, h - 2 * c, d - 0.5], 0, yaw);
    for (const u of [-0.72, -0.3, 0.3, 0.72])
      kit.flat(cover, -1).box(place(u * w, h, d + 0.05), [0.16, h * 0.99, 0.12], 0.08, yaw);
    if (title) {
      const [pw, ph] = [900, 150];
      const canvas = new OffscreenCanvas(pw, ph);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#e3b45c";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "600 84px Georgia, 'Times New Roman', serif";
      ctx.fillText(title, pw / 2, ph / 2, pw - 20);
      const picture = engine.createPicture(pw, ph);
      picture.update(canvas);
      canvas.width = 0;
      const wide = Math.min(w * 0.56, h * 6);
      const letters = engine.addMaterial({
        baseColor: [0.02, 0.012, 0.01],
        roughness: 0.35,
        picture,
      });
      const mesh: MeshData = {
        vertices: new Float32Array(
          [
            [-1, -1, 0, 1],
            [1, -1, 1, 1],
            [1, 1, 1, 0],
            [-1, 1, 0, 0],
          ].flatMap(([u, v, s, t]) => [
            ...place((u! * wide) / 2, h + (v! * wide * ph) / pw / 2, d + 0.02),
            Math.sin(yaw),
            0,
            Math.cos(yaw),
            s!,
            t!,
          ]),
        ),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      };
      kit.raw(mesh, letters, -1, false);
    }
    solid([at[0], at[1] + h, at[2]], [w, h, d], yaw);
  };
  book([9.5, 0, -20.2], [10.5, 1.5, 7], 0.03, red, "A SHORT HISTORY OF SMALL CHANGE");
  book([10.2, 3, -20.6], [9.6, 1.15, 6.6], -0.05, blue, "FACES IN LOCKETS");
  book([9.4, 5.3, -20.8], [8.6, 0.85, 6], 0.08, leather, "ON BEING OVERLOOKED");
  book([27.6, 0, 0.5], [12, 1.7, 8], -Math.PI / 2, blue, "THE ART OF LOSING THINGS");
  book([28.4, 3.4, 0], [10.6, 1.3, 7.4], -Math.PI / 2 + 0.06, red, "MORSE FOR BEGINNERS");

  // The album stands open like a screen, two stamps to a page.
  const spine: V3 = [-9.4, 0, -13.4];
  const page = { w: 8.6, h: 6.4 } as const;
  for (const s of [-1, 1]) {
    const yaw = -s * 0.42;
    const middle = local(spine, yaw, (s * page.w) / 2, page.h / 2 + 0.1, 0);
    kit
      .flat(red, -1)
      .box(
        local(middle, yaw, s * 0.1, 0, -0.16),
        [page.w / 2 + 0.25, page.h / 2 + 0.2, 0.1],
        0.06,
        yaw,
      );
    kit
      .flat(card, -1)
      .box(local(middle, yaw, 0, 0, -0.03), [page.w / 2, page.h / 2, 0.03], 0.02, yaw);
    // Printed lines, as in every album.
    const rule = (y: number, half: number, u = 0): void =>
      kit.flat(black, -1, false).box(local(middle, yaw, u, y, 0.002), [half, 0.012, 0.003], 0, yaw);
    rule(page.h / 2 - 0.35, page.w / 2 - 0.4);
    rule(-page.h / 2 + 0.35, page.w / 2 - 0.4);
    solid([middle[0], 3.2, middle[2]], [page.w / 2 + 0.2, 3.3, 0.25], yaw);
    await Promise.all(
      [0, 1].map(async (i) => {
        const piece = STAMPS[(s < 0 ? 0 : 2) + i]!;
        const wide = SHEETS[piece.id]!.size[0] * TIMES;
        const high = SHEETS[piece.id]!.size[1] * TIMES;
        const u = (i ? 1 : -1) * 2;
        const at = local(middle, yaw, u, -0.95, 0.05);
        // A mount of black foil.
        kit
          .flat(black, -1)
          .box(local(at, yaw, 0, 0, -0.03), [wide / 2 + 0.14, high / 2 + 0.14, 0.02], 0.008, yaw);
        for (const k of [0, 1, 2]) rule(1.35 - k * 0.22 + 0.0, k === 2 ? 0.55 : 1.15, u);
        const half = await hang(piece.id, at, yaw, wide, { relief: 0, roughness: 0.85 });
        stops.push(hungStop({ ...piece, museum: POSTAL }, at, yaw, half));
      }),
    );
  }

  /** A round or oval picture with its rim, leaning back a little. */
  const medal = async (
    piece: Work,
    at: V3,
    yaw: number,
    back: number,
    uv: number,
    edge: MaterialId,
    face: { metallic: number; roughness: number },
    profile: readonly (readonly [number, number])[],
  ): Promise<void> => {
    const { size, mean } = SHEETS[piece.id]!;
    const [rx, ry] = [(size[0] * TIMES) / 2, (size[1] * TIMES) / 2];
    const material = engine.addMaterial({ baseColor: mean, ...face, picture: kit.blank });
    const middle: V3 = [
      at[0],
      at[1] + ry * Math.cos(back) + Math.max(...profile.map(([out]) => out)),
      at[2],
    ];
    put(disc(rx, ry, 64, uv), material, middle, yaw, back);
    put(rim(rx, ry, profile), edge, middle, yaw, back);
    await stream.hang(piece.id, [material], middle, 0);
    stops.push(wallStop(piece, middle, yaw, [rx, ry]));
  };

  // Six coins in a tray of plush.
  const tray: V3 = [9.2, 0, -11.6];
  kit.flat(wood, -1).box([tray[0], 0.22, tray[2]], [9.7, 0.22, 1.25], 0.06);
  kit.flat(plush, -1).box([tray[0], 0.46, tray[2] + 0.35], [9.5, 0.1, 0.72], 0.08);
  kit.flat(plush, -1).box([tray[0], 0.95, tray[2] - 0.75], [9.5, 0.6, 0.42], 0.2);
  solid([tray[0], 1.6, tray[2]], [9.7, 1.6, 1.25]);
  let u = -9.1;
  await Promise.all(
    COINS.map((piece) => {
      const wide = SHEETS[piece.id]!.size[0] * TIMES;
      const x = tray[0] + u + wide / 2 + 0.35;
      u += wide + 0.72;
      const metal =
        piece.id === "cent"
          ? copper
          : piece.id === "quarter1853"
            ? kit.shared({ baseColor: [0.75, 0.74, 0.71], roughness: 0.32, metallic: 1 })
            : gold;
      return medal(
        { ...piece, museum: HISTORY },
        [x, 0.5, tray[2] + 0.32],
        0,
        0.16,
        0.985,
        metal,
        { metallic: 0.35, roughness: 0.38 },
        [
          [-0.012, 0.004],
          [0, 0.012],
          [0.012, 0.002],
          [0.014, -0.12],
          [0, -0.135],
          [-0.9, -0.135],
        ],
      );
    }),
  );

  // Four faces in frames of gold, leaning against the books at the right.
  let along = -8.6;
  await Promise.all(
    FACES.map((piece) => {
      const [w] = SHEETS[piece.id]!.size;
      const wide = w * TIMES;
      const z = along + wide / 2 + 0.5;
      along += wide + 1.7;
      const at: V3 = [18.7, 0, z];
      solid([19, 1.5, z], [0.7, 1.5, wide / 2 + 0.4]);
      return medal(
        { ...piece, museum: SAAM },
        at,
        -Math.PI / 2,
        0.13,
        0.95,
        gold,
        { metallic: 0, roughness: 0.3 },
        [
          [-0.05, 0.02],
          [0, 0.1],
          [0.08, 0.13],
          [0.14, 0.07],
          [0.2, 0.12],
          [0.3, 0.1],
          [0.36, -0.02],
          [0.34, -0.2],
          [-0.9, -0.22],
        ],
      );
    }),
  );

  // Things.
  const thing = async (
    piece: Work,
    [x, z]: readonly [number, number],
    yaw: number,
    [hx, hy, hz]: V3,
    look: Skin = {},
    reach = 3,
  ): Promise<void> => {
    await stand(piece.id, { at: [x, 0, z], yaw, size: TIMES, ...look });
    solid([x, hy, z], [hx * 0.92, hy, hz * 0.92], yaw);
    stops.push({
      ...roundStop(piece, [x, hy, z], Math.max(hx, hz) * 1.7, hy * 2, yaw),
      far: reach + Math.max(hx, hz),
    });
  };
  await Promise.all([
    thing(
      {
        id: "key",
        title: "Morse and Vail Telegraph Key",
        artist: "Alfred Vail",
        year: "1844",
        medium: "Brass, steel and wood, 17 centimetres",
        museum: HISTORY,
        text: "It is believed that with this key the first telegram went from Baltimore to Washington, on 24 May 1844: “What hath God wrought”. Until that day news was never faster than a horse. Everything that has come since, down to the page that you look at now, began with somebody who pressed a finger on this knob. Yours would not be heavy enough today.",
      },
      [-0.6, -3.4],
      0.32,
      [7.2, 3.27, 2.1],
      { roughness: 0.42, metallic: 0.25 },
    ),
    thing(
      {
        id: "cassis",
        title: "Bullmouth Helmet Shell",
        artist: "Cypraecassis rufa, a sea snail",
        year: "undated",
        medium: "Shell, 12 centimetres",
        museum: NATURE,
        text: "It took a snail years to build it, without plans and without hands. It lived off the coast of East Africa and ate sea urchins at night. In Italy they carve cameos from such shells, because white lies upon red in them, layer on layer: the portraits of the Romans. Listen at the opening. At your size it is a cave.",
      },
      [-15.2, -3.6],
      -0.7,
      [4.3, 3.35, 5],
      { roughness: 0.35 },
    ),
    thing(
      {
        id: "baseball",
        title: "Home-made Baseball from Cuba",
        artist: "Unknown",
        year: "about 1993",
        medium: "Rubber, cork and leather under sticking plaster, 7 centimetres",
        museum: HISTORY,
        text: "In Havana there were no balls to buy, so somebody made one: tape round and round, white plaster over it, and a nail right through. With it came a sheet of paper with the names of all who had played there between 1946 and 1956. On the ball is written, in blue: For the Smithsonian Museum. Whoever made it knew where it belongs.",
      },
      [-14.8, 8.2],
      0.6,
      [3.1, 3.2, 3.1],
      { roughness: 0.75 },
    ),
    thing(
      {
        id: "tin",
        title: "Tin of Madam C.J. Walker’s Wonderful Hair Grower",
        artist: "Madam C.J. Walker Manufacturing Company",
        year: "1910s",
        medium: "Printed tin, 7 centimetres",
        museum: AFRICAN,
        text: "Sarah Breedlove was born on a cotton field, the first in her family who was not a slave. She washed other people’s clothes for a dollar and a half a day, until she invented this. She became one of the first American women who made a million by themselves, and trained thousands of others to sell for her and earn their own living. Climb up over the pennies: her portrait is on the lid.",
      },
      [9.6, 3.6],
      0,
      [2.95, 0.98, 2.95],
      { roughness: 0.4, metallic: 0.2 },
      2,
    ),
    thing(
      {
        id: "opener",
        title: "Letter Opener for the Black Star Line",
        artist: "Unknown, Ghana",
        year: "about 1960",
        medium: "Ebony, 20 centimetres",
        museum: AFRICAN,
        text: "The knob is a portrait: Kwame Nkrumah, who led Ghana to independence in 1957. He named the ships of his country after the line that Marcus Garvey had founded in Harlem forty years before, to take the descendants of slaves home over the same sea. Garvey’s line went bankrupt after three years. The black star is still in the flag of Ghana.",
      },
      [8.8, 11.4],
      0.32,
      [8.2, 0.7, 1.5],
      { roughness: 0.35 },
    ),
  ]);
  // Up to the lid of the tin.
  const cent = new Mesher();
  cent.lathe(
    [
      [0, 0.8],
      [0, 0.8],
      [0.02, 0.83],
      [0.105, 0.83],
      [0.12, 0.81],
      [0.105, 0.77],
      [0.105, 0],
    ],
    64,
    [0, 0, 0],
    "y",
  );
  const rnd = random(77);
  const penny = cent.build(30);
  const pile = (x: number, z: number, n: number): void => {
    for (let i = 0; i < n; i++)
      kit.raw(
        moved(
          { vertices: penny.vertices.slice(), indices: penny.indices },
          [x + (rnd() - 0.5) * 0.12, i * 0.11, z + (rnd() - 0.5) * 0.12],
          rnd() * 6,
        ),
        copper,
        -1,
      );
    solid([x, n * 0.055, z], [0.72, n * 0.055, 0.72]);
  };
  // Each no more than a step higher.
  pile(4.4, 7.4, 3);
  pile(4.6, 5.8, 6);
  pile(4.9, 4.2, 9);
  pile(5.4, 2.6, 12);
  pile(6.3, 1.2, 15);
  pile(3.1, 9, 1);
  pile(16.2, 14.1, 6);
  pile(-4.2, 3.4, 1);

  // A pencil, a pin or two, a paper clip.
  const pencil = kit.shared({ baseColor: [0.72, 0.4, 0.03], roughness: 0.3, clearcoat: 0.7 });
  const stick = new Mesher();
  stick.grid(between(-7, 0.32, 5, 0.32));
  const point = new Mesher();
  point.grid(between(5, 0.32, 6.6, 0.09));
  const lead = new Mesher();
  lead.grid(between(6.6, 0.09, 6.95, 0.02));
  const pencilAt: V3 = [-9, 0.29, 14.6];
  put(stick.build(), pencil, pencilAt, 0.06);
  put(point.build(), kit.shared({ baseColor: [0.62, 0.42, 0.24], roughness: 0.8 }), pencilAt, 0.06);
  put(lead.build(), black, pencilAt, 0.06);
  solid([pencilAt[0], 0.3, pencilAt[2]], [7, 0.3, 0.3], 0.06);
  const pins = kit.shared({ baseColor: [0.42, 0.012, 0.01], roughness: 0.2, clearcoat: 1 });
  for (const [x, z] of [
    [-19.4, -9.6],
    [-18.6, -8.3],
    [18.8, 11.3],
  ] as const) {
    kit.round(m.steel, -1).pipe(
      [
        [x, 0, z],
        [x, 0.7, z],
      ],
      0.045,
      10,
    );
    kit.round(pins, -1).lathe(
      [
        [0.6, 0],
        [0.6, 0.42],
        [0.72, 0.43],
        [0.85, 0.24],
        [1.45, 0.2],
        [1.6, 0.36],
        [1.7, 0.36],
        [1.72, 0],
      ],
      36,
      [x, 0, z],
      "y",
    );
    solid([x, 0.8, z], [0.35, 0.8, 0.35]);
  }
  const clip: V3[] = [];
  const bend = (cx: number, cz: number, r: number, from: number, to: number): void => {
    for (let i = 0; i <= 10; i++) {
      const a = from + ((to - from) * i) / 10;
      clip.push([cx + Math.cos(a) * r, 0.05, cz + Math.sin(a) * r]);
    }
  };
  clip.push([0.9, 0.05, 0.36]);
  bend(-0.9, 0, 0.36, Math.PI / 2, Math.PI * 1.5);
  bend(0.95, 0.06, 0.42, -Math.PI / 2, Math.PI / 2);
  bend(-0.7, 0.1, 0.38, Math.PI / 2, Math.PI * 1.45);
  clip.push([0.6, 0.05, -0.25]);
  const wireClip = new Mesher();
  wireClip.pipe(clip, 0.045, 8);
  put(wireClip.build(40), m.steel, [4.2, 0, 11.6], 0.7);

  // The watch, which goes right.
  const watch: V3 = [-9.9, 0, 6.6];
  const [facing, back, r] = [0.95, 0.24, 2.05];
  {
    const canvas = new OffscreenCanvas(640, 640);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#efe8d6";
    ctx.fillRect(0, 0, 640, 640);
    ctx.translate(320, 320);
    ctx.fillStyle = "#16130f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "56px Georgia, 'Times New Roman', serif";
    const ROMAN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    for (let i = 0; i < 60; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 30);
      ctx.fillRect(i % 5 ? -1 : -3, -304, i % 5 ? 2 : 6, i % 5 ? 12 : 18);
      if (i % 5 === 0) ctx.fillText(ROMAN[i / 5]!, 0, -244);
      ctx.restore();
    }
    ctx.font = "italic 26px Georgia, 'Times New Roman', serif";
    ctx.fillText("After Hours", 0, -110);
    const picture = engine.createPicture(640, 640);
    picture.update(canvas);
    canvas.width = 0;
    const middle: V3 = [watch[0], r + 0.32, watch[2]];
    put(
      disc(r, r, 64, 1),
      engine.addMaterial({ baseColor: [0.8, 0.77, 0.68], roughness: 0.25, picture }),
      middle,
      facing,
      back,
    );
    put(
      rim(r, r, [
        [-0.03, 0.02],
        [0, 0.16],
        [0.14, 0.22],
        [0.27, 0.12],
        [0.33, -0.1],
        [0.2, -0.36],
        [-0.6, -0.5],
        [-2, -0.52],
      ]),
      gold,
      middle,
      facing,
      back,
    );
    const crown = new Mesher();
    crown.pipe(
      [
        [0, r + 0.3, -0.1],
        [0, r + 0.75, -0.1],
      ],
      0.2,
      24,
    );
    crown.pipe(
      Array.from({ length: 25 }, (_, i): V3 => {
        const a = (i / 24) * Math.PI * 2;
        return [Math.sin(a) * 0.42, r + 1.1 - Math.cos(a) * 0.42, -0.1];
      }),
      0.07,
      10,
    );
    put(crown.build(40), gold, middle, facing, back);
    solid([watch[0], 2, watch[2]], [2.2, 2.3, 0.5], facing);
  }
  const steelBlue = kit.shared({ baseColor: [0.02, 0.03, 0.12], roughness: 0.25, metallic: 0.6 });
  const hands = [
    createSwarm(kit, hand(1.05, 0.06), steelBlue, 1, true),
    createSwarm(kit, hand(1.6, 0.042), steelBlue, 1, true),
    createSwarm(kit, hand(1.72, 0.014), pins, 1, true),
  ];
  /** Turns a hand on the dial, which leans. */
  const point12 = (i: number, turnsOf12: number): void => {
    const { data } = hands[i]!;
    const a = turnsOf12 * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [cy, sy, cb, sb] = [Math.cos(facing), Math.sin(facing), Math.cos(back), Math.sin(back)];
    // Its own axes x, y, z on the dial, then leaning back, then facing.
    const column = (o: number, x: number, y: number, z: number): void => {
      const [ly, lz] = [y * cb + z * sb, z * cb - y * sb];
      data[o] = cy * x + sy * lz;
      data[o + 1] = ly;
      data[o + 2] = cy * lz - sy * x;
    };
    column(0, c, -s, 0);
    column(4, s, c, 0);
    column(8, 0, 0, 1);
    column(12, 0, 0, 0.05 + i * 0.035);
    data[12]! += watch[0];
    data[13]! += r + 0.32;
    data[14]! += watch[2];
    hands[i]!.write();
  };

  // The lamp: a foot of brass, an arm, a shade of green glass.
  const shadeAt = lamp;
  const foot: V3 = [-34, -0.3, 4];
  kit.round(gold, -1).lathe(
    [
      [0, 7.6],
      [0.7, 7.5],
      [1.1, 6.8],
      [1.5, 2.4],
      [2.6, 1.3],
      [3, 0.8],
    ],
    64,
    foot,
    "y",
  );
  kit
    .round(gold, -1)
    .pipe(
      [
        foot,
        [foot[0], 26, foot[2]],
        [foot[0] + 1.2, 33, foot[2] + 1.2],
        [foot[0] + 6, 37.5, foot[2] + 4.5],
        [shadeAt[0], 38, shadeAt[2]],
      ],
      0.55,
      20,
    );
  const shade = (r0: number, r1: number, material: MaterialId, inside: boolean): void => {
    const rows = [
      [4.4, r0 * 0.25],
      [4, r0 * 0.55],
      [2.6, r0 * 0.9],
      [0, r1],
    ].map(([y, q]): [number, number] => [y!, q!]);
    kit
      .round(material, -1, false)
      .lathe(
        inside ? rows : rows.toReversed(),
        56,
        [shadeAt[0], shadeAt[1] + 0.4, shadeAt[2]],
        "y",
      );
  };
  shade(
    7,
    8.4,
    kit.shared({
      baseColor: [0.01, 0.12, 0.05],
      roughness: 0.08,
      emissive: [0.03, 0.5, 0.16],
      clearcoat: 1,
    }),
    false,
  );
  shade(
    6.8,
    8.3,
    kit.shared({ baseColor: [0.8, 0.76, 0.66], roughness: 0.6, emissive: [9, 6.8, 4.2] }),
    true,
  );

  // A cup that has gone cold, behind the album.
  const china = kit.shared({ baseColor: [0.72, 0.71, 0.67], roughness: 0.12, clearcoat: 1 });
  const cup: V3 = [-29, -0.3, -17];
  kit.round(china, -1).lathe(
    [
      [0.1, 0],
      [0.1, 3],
      [0.7, 6.2],
      [0.9, 6.3],
      [0.8, 6],
      [0.3, 3],
      [0.3, 1.8],
      [0.8, 2],
      [3, 3.3],
      [5.8, 3.9],
      [5.9, 3.8],
      [3, 3.1],
      [1.2, 1.8],
      [1.2, 0],
    ],
    72,
    cup,
    "y",
  );
  kit.round(kit.shared({ baseColor: [0.045, 0.016, 0.005], roughness: 0.03 }), -1).lathe(
    [
      [4.6, 3.6],
      [4.6, 0],
    ],
    48,
    cup,
    "y",
  );
  kit.round(china, -1).pipe(
    Array.from({ length: 15 }, (_, i): V3 => {
      const a = -0.2 + (i / 14) * 3.4;
      return [cup[0] + 3.1 + Math.sin(a) * 1.9, cup[1] + 3.4 + Math.cos(a) * 1.7, cup[2] + 1];
    }),
    0.3,
    12,
  );

  // The room, as somebody sees it who has mislaid his glasses: shelves, and a window with the night in it.
  const shelf = kit.shared({ baseColor: [0.006, 0.003, 0.002], roughness: 0.6 });
  const spines = (
    [
      [0.1, 0.02, 0.015],
      [0.02, 0.04, 0.03],
      [0.12, 0.08, 0.035],
      [0.02, 0.025, 0.05],
      [0.07, 0.035, 0.02],
      [0.16, 0.13, 0.09],
    ] as const
  ).map((c) => kit.shared({ baseColor: times(c, 0.16), roughness: 0.7 }));
  for (let row = 0; row < 6; row++) {
    const y = -46 + row * 30;
    kit.flat(shelf, -1, false).box([0, y, -190], [170, 1.2, 12]);
    for (let x = -165; x < 165;) {
      const w = 1.6 + rnd() * 3.2;
      const h = 9 + rnd() * 4.5;
      if (rnd() > 0.06)
        kit
          .flat(spines[Math.floor(rnd() * 6)]!, -1, false)
          .box([x + w, y + 1.2 + h, -188 + rnd() * 2], [w * 0.96, h, 8], 0.4);
      x += 2 * w;
    }
  }
  for (const x of [-170, -57, 57, 170]) kit.flat(shelf, -1, false).box([x, 40, -189], [2, 100, 13]);
  const pane = kit.shared({ baseColor: [0, 0, 0], roughness: 0.1, emissive: [0.03, 0.055, 0.12] });
  for (let i = 0; i < 2; i++)
    for (let k = 0; k < 3; k++)
      kit.flat(pane, -1, false).box([210, 14 + k * 46, -70 + i * 50], [1, 21, 23]);
  kit.lamp(
    {
      kind: LightKind.spot,
      position: [60, 34, -26],
      direction: [-0.84, -0.46, 0.29],
      color: [130, 210, 420],
      range: 110,
      outer: 0.6,
      inner: 0.2,
    },
    -1,
  );

  // A ladybird, as large as a dog, that has somewhere to be.
  const shell = new Mesher();
  const body = new Mesher();
  dome(shell, 0.27, 0.27, 0.32, 0, 0.07);
  dome(body, 0.17, 0.17, 0.14, -0.3, 0.07);
  dome(body, 0.25, 0.06, 0.3, 0, 0.05);
  for (const [a, e] of [
    [0.9, 0.95],
    [-0.9, 0.95],
    [1.5, 0.5],
    [-1.5, 0.5],
    [2.4, 0.8],
    [-2.4, 0.8],
    [0.35, 0.45],
    [-0.35, 0.45],
  ] as const) {
    const at: V3 = [
      Math.sin(a) * Math.cos(e) * 0.262,
      0.07 + Math.sin(e) * 0.262,
      Math.cos(a) * Math.cos(e) * 0.31,
    ];
    dome(body, 0.05, 0.015, 0.05, 0, 0);
    body.pipe([at, [at[0] * 1.035, at[1] * 1.03, at[2] * 1.035]], 0.05, 12);
  }
  for (const s of [-1, 1])
    for (const z of [-0.18, 0, 0.18])
      body.pipe(
        [
          [s * 0.15, 0.08, z],
          [s * 0.32, 0.12, z * 1.5],
          [s * 0.4, 0, z * 1.9],
        ],
        0.016,
        6,
      );
  const beetle = [
    createSwarm(kit, shell.build(50), pins, 1, true),
    createSwarm(kit, body.build(50), black, 1, true),
  ];
  // Dust, which at this size is something one can look at.
  const fluff = new Mesher();
  fluff.box([0, 0, 0], [0.5, 0.12, 0.12]);
  const dust = createSwarm(
    kit,
    fluff.build(),
    kit.shared({ baseColor: [0.7, 0.62, 0.5], roughness: 1, emissive: [0.22, 0.16, 0.09] }),
    lean ? 40 : 140,
  );
  const { beams } = engine;
  beams.count = 1;
  beams.data.set([
    lamp[0],
    lamp[1],
    lamp[2],
    7,
    lamp[0] * 0.1,
    0,
    lamp[2] * 0.1,
    1,
    0.05,
    0.034,
    0.02,
    0,
  ]);

  let time = 0;
  const update = (dt: number): void => {
    time += dt;
    const now = new Date();
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    point12(0, ((now.getHours() % 12) + minutes / 60) / 12);
    point12(1, minutes / 60);
    // Five beats a second, as such a watch has.
    point12(2, Math.floor((now.getSeconds() + now.getMilliseconds() / 1000) * 5) / 300);
    // Round the tin, with a look at everything.
    const a = time * 0.085;
    const [bx, bz] = stroll(a);
    const [nx, nz] = stroll(a + 0.02);
    const yaw = Math.atan2(bx - nx, bz - nz);
    for (const part of beetle) {
      pose(part.data, 0, bx, 0.004 * Math.sin(time * 23), bz, yaw + 0.05 * Math.sin(time * 11), 1);
      part.write();
    }
    for (let i = 0; i < dust.count; i++) {
      const q = i * 2.399;
      const d = 2 + ((i * 7.7) % 17);
      pose(
        dust.data,
        i,
        Math.sin(q) * d + 1.3 * Math.sin(time * 0.06 + i),
        0.8 + ((i * 1.93 + time * 0.03) % 9),
        Math.cos(q) * d * 0.8 + 1.3 * Math.cos(time * 0.05 + i * 2),
        time * 0.1 + i,
        0.012 + 0.02 * ((i * 0.37) % 1),
        undefined,
        undefined,
        time * 0.2 + i * 3,
      );
    }
    dust.write();
  };
  update(0);

  let focus = 0;
  return {
    stops,
    solids,
    lift: LIFT,
    air: { ground: "soft", echo: 0.12, long: false } as const,
    update,
    /** Nothing is bent here: the eye of somebody so small is focussed on what it looks at, and on nothing else. */
    bend({ position: p, target: t }: Engine["camera"], stop: Stop | null, near: number): void {
      const [dx, dy, dz] = [t[0]! - p[0]!, t[1]! - p[1]!, t[2]! - p[2]!];
      const l = Math.hypot(dx, dy, dz) || 1;
      let hit = dy < -1e-3 ? (-p[1]! / dy) * l : 60;
      for (let i = 1; i < solids.length; i++) {
        const { min, max } = solids[i]!;
        // The invisible ends of the pad are none.
        if (i < 5) continue;
        let [enter, leave] = [0, 60];
        for (let k = 0; k < 3; k++) {
          const d = (k === 0 ? dx : k === 1 ? dy : dz) / l || 1e-6;
          const [a, b] = [(min[k]! - p[k]!) / d, (max[k]! - p[k]!) / d];
          enter = Math.max(enter, Math.min(a, b));
          leave = Math.min(leave, Math.max(a, b));
        }
        if (enter > 0 && enter < leave && enter < hit) hit = enter;
      }
      if (stop && near > 0.5 && !stop.round)
        hit = Math.max(
          0.2,
          (p[0]! - stop.at[0]) * Math.sin(stop.yaw) + (p[2]! - stop.at[2]) * Math.cos(stop.yaw),
        );
      hit = Math.max(0.2, Math.min(24, hit));
      focus = focus ? focus + (hit - focus) * 0.14 : hit;
      engine.lens.focus = focus;
      engine.lens.aperture = lean ? 0 : Math.min(0.3, focus * 0.024);
    },
  };
}

export const DESK: Recipe = {
  surfaces: ["leather", "oak", "fabric", "steel"],
  scans: ["key", "cassis", "baseball", "tin", "opener"],
  build,
};
