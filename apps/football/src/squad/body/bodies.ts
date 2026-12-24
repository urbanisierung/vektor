/** People on the graphics card: their pieces at three levels of detail, and which of them shows. */
import { type Character, type Engine, isLean, type SkinId } from "@vektor/engine";
import { BONES, toMatrices, type Rig } from "@vektor/people";
import { paintSurfaces } from "@vektor/shell";
import detail from "./detail.wgsl?raw";
import { createFoundry } from "./foundry";
import { ROWS } from "./look";
import type { Level, Piece } from "./mould";
import paint from "./paint.wgsl?raw";
import type { Person } from "./person";

/** Metres that one repeat of each layer of detail.wgsl covers. */
const DETAIL = { skin: 0.09, knit: 0.06, strand: 0.05, grime: 0.6, crumple: 0.5 };
/** Up to these many metres, seen through a lens of 60 degrees, a level is used. */
const NEAR = { full: [14, 34], lean: [0, 16] } as const;
/** So many may be shown finer than coarse on a phone, or at the finest level elsewhere; beyond that only who is within half the distance. */
const FINE = 10;
const LENS = Math.tan(1.05 / 2);

/** For the lab: these people, these levels. */
export interface Only {
  people: readonly number[];
  levels: readonly Level[];
}

interface Shown {
  person: Person;
  levels: (Character[] | undefined)[];
  now: number;
}

export async function createBodies(
  engine: Engine,
  prints: GPUTexture,
  people: readonly Person[],
  only?: Only,
) {
  const { device, quality } = engine.context;
  const lean = isLean(quality.tier);
  const near = lean ? NEAR.lean : NEAR.full;
  const layers = Object.keys(DETAIL);
  const textures = await paintSurfaces(
    device,
    [
      {
        wgsl: `${detail}
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    ${layers.map((name, i) => `case ${i}u: { return paint_${name}(uv, px); }`).join("\n    ")}
    default: { return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0); }
  }
}`,
        sizes: Object.values(DETAIL),
      },
    ],
    lean ? 256 : 512,
  );
  const figures = engine.addFigures({
    paint: `${layers.map((name, i) => `const ${name.toUpperCase()} = vec2f(${i}.0, ${Object.values(DETAIL)[i]!.toFixed(3)});`).join("\n")}\n${paint}`,
    textures,
    prints,
    count: people.length,
    rows: ROWS,
  });
  /** Closed when nothing is left to mould. */
  let foundry: ReturnType<typeof createFoundry> | undefined;
  const skins = new Map<string, Promise<SkinId>>();
  const skinOf = (piece: Piece): Promise<SkinId> => {
    const key =
      piece.part === "body"
        ? `b${piece.kind}/${piece.level}`
        : `h${piece.person.seed}/${piece.level}`;
    let skin = skins.get(key);
    if (!skin) {
      foundry ??= createFoundry();
      skin = foundry.mould(piece).then((made) => engine.addSkin({ ...made, bones: BONES }));
      skins.set(key, skin);
    }
    return skin;
  };
  /** The body and the head of a person at a level, hidden. */
  const embody = async (
    person: Person,
    i: number,
    level: Level,
    levels: Shown["levels"],
  ): Promise<void> => {
    const pieces: Piece[] = [
      { part: "body", kind: person.kind, level },
      { part: "head", person, level },
    ];
    const ids = await Promise.all(pieces.map(skinOf));
    let like = levels.flat().find((c) => c !== undefined);
    levels[level] = ids.map((id) => {
      const made = engine.addCharacter(id, figures.materials[i]!, like);
      made.visible = false;
      like ??= made;
      return made;
    });
  };
  const shown: Shown[] = people.map((person) => ({ person, levels: [], now: -1 }));
  const load = async (level: Level): Promise<unknown> =>
    Promise.all(
      shown.map(async ({ person, levels }, i) => {
        if (only && !(only.people.includes(i) && only.levels.includes(level))) return;
        await embody(person, i, level, levels);
      }),
    );
  const rest = (): void => {
    foundry?.close();
    foundry = undefined;
  };
  // Everybody from afar first, so that a match can begin.
  const far = load(0);
  let work: Promise<unknown> = far
    .then(() => load(1))
    // Phones do without the finest: 13 MB, and the next one keeps its normals.
    .then(() => (lean && !only ? undefined : load(2)))
    .finally(rest);
  const ready = work;

  const pick = (s: Shown, away: number): number => {
    // A level stays a little beyond its limit, so that nobody flickers between two.
    const reach = (level: number, metres: number): number => metres * (s.now >= level ? 1.12 : 1);
    let fine = 0;
    for (const o of shown) if (o !== s && o.now >= (lean ? 1 : 2)) fine++;
    const crowd = fine < FINE ? 1 : 0.5;
    const middle = near[1] * (lean ? crowd : 1);
    let want = away < reach(2, near[0] * crowd) ? 2 : away < reach(1, middle) ? 1 : 0;
    if (only) return only.levels.at(-1)!;
    while (want > 0 && !s.levels[want]) want--;
    return s.levels[want] ? want : -1;
  };

  return {
    figures,
    /** Everybody can be shown, from afar. */
    far,
    /** Everybody can be shown at any level. */
    ready,
    /** Somebody else in the place of person `i`; until the promise is kept, the one before stays. */
    async replace(i: number, person: Person): Promise<void> {
      const levels: Shown["levels"] = [];
      const made = work.then(async () => {
        for (const level of lean ? ([0, 1] as const) : ([0, 1, 2] as const))
          await embody(person, i, level, levels);
      });
      work = made.finally(rest);
      await work;
      for (const c of shown[i]!.levels[shown[i]!.now] ?? []) c.visible = false;
      shown[i] = { person, levels, now: -1 };
    },
    /** Shows person `i` as `rig` stands, or not at all. */
    show(i: number, rig: Rig | null): void {
      const s = shown[i]!;
      let want = -1;
      if (rig) {
        const { position, fov } = engine.camera;
        const away =
          Math.hypot(
            position[0]! - rig.at[0]!,
            position[1]! - rig.at[1]!,
            position[2]! - rig.at[2]!,
          ) *
          (Math.tan(fov / 2) / LENS);
        want = pick(s, away);
      }
      if (want !== s.now) {
        for (const c of s.levels[s.now] ?? []) c.visible = false;
        for (const c of s.levels[want] ?? []) c.visible = true;
        s.now = want;
      }
      if (!rig || want < 0) return;
      const { matrices } = s.levels[want]![0]!;
      toMatrices(rig, matrices);
      const { scale } = s.person;
      for (let m = 0; m < matrices.length; m += 16)
        for (let c = 0; c < 11; c++) matrices[m + c]! *= scale;
    },
    /** For the lab: which level everybody shows. */
    levelOf: (i: number): number => shown[i]!.now,
  };
}
