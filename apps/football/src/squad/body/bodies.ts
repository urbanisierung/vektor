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
const NEAR = { full: [7, 30], lean: [3.5, 14] } as const;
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
  const foundry = createFoundry();
  const skins = new Map<string, Promise<SkinId>>();
  const skinOf = (piece: Piece): Promise<SkinId> => {
    const key =
      piece.part === "body"
        ? `b${piece.kind}/${piece.level}`
        : `h${piece.person.seed}/${piece.level}`;
    let skin = skins.get(key);
    if (!skin) {
      skin = foundry.mould(piece).then((made) => engine.addSkin({ ...made, bones: BONES }));
      skins.set(key, skin);
    }
    return skin;
  };
  const shown: Shown[] = people.map((person) => ({ person, levels: [], now: -1 }));
  const load = async (level: Level): Promise<unknown> =>
    Promise.all(
      shown.map(async (s, i) => {
        if (only && !(only.people.includes(i) && only.levels.includes(level))) return;
        const pieces: Piece[] = [
          { part: "body", kind: s.person.kind, level },
          { part: "head", person: s.person, level },
        ];
        const ids = await Promise.all(pieces.map(skinOf));
        let like = s.levels.flat().find((c) => c !== undefined);
        s.levels[level] = ids.map((id) => {
          const made = engine.addCharacter(id, figures.materials[i]!, like);
          made.visible = false;
          like ??= made;
          return made;
        });
      }),
    );
  // Everybody from afar first, so that a match can begin.
  const ready = load(0)
    .then(() => load(1))
    .then(() => load(2))
    .finally(() => foundry.close());

  const pick = (s: Shown, away: number): number => {
    // A level stays a little beyond its limit, so that nobody flickers between two.
    const reach = (level: number, metres: number): number => metres * (s.now >= level ? 1.12 : 1);
    let want = away < reach(2, near[0]) ? 2 : away < reach(1, near[1]) ? 1 : 0;
    if (only) return only.levels.at(-1)!;
    while (want > 0 && !s.levels[want]) want--;
    return s.levels[want] ? want : -1;
  };

  return {
    figures,
    ready,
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
