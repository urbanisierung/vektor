/** The 25 people of a match: who they are, what they wear, and their bodies. Index: home 0..10, away 11..21, officials 22..24. */
import { type Engine, isLean } from "@vektor/engine";
import { PLAYERS, SQUAD } from "@vektor/football-wasm";
import type { Rig } from "@vektor/people";
import { styleOf } from "../clubs/kits";
import type { Kit } from "../clubs/list";
import { type Footballer, squadOf } from "../clubs/squads";
import { apart, type Fixture } from "../fixture";
import { createBodies, type Only } from "./body/bodies";
import { express } from "./body/express";
import { ROWS, type Wear, writeLook, writePull, writeState } from "./body/look";
import { boneRest, type Person, personOf } from "./body/person";
import { paintPrints } from "./body/prints";

export const OFFICIALS = 3;
const dressed = (shirt: Kit["shirt"], second: Kit["shirt"]): Kit => ({
  shirt,
  second,
  pattern: "plain",
  shorts: "#121316",
  socks: "#121316",
  print: second,
});
/** The referee is in black, but where a team is dark, too. */
const BLACK = dressed("#16181c", "#d8ff3e");
const SPARE = [dressed("#e8df2f", "#15181d"), dressed("#e2557f", "#15181d")];
const refereeFor = (kits: readonly Kit[]): Kit => {
  const clear = (kit: Kit): number =>
    Math.min(...kits.map((k) => Math.min(apart(k.shirt, kit.shirt), 1)));
  if (clear(BLACK) > 0.4) return BLACK;
  return clear(SPARE[0]!) >= clear(SPARE[1]!) ? SPARE[0]! : SPARE[1]!;
};

/** A seed for everybody's looks. Who would come out like somebody before them in the squad gets another, always the same one. */
export function looksOf(squad: readonly Footballer[]): number[] {
  const taken = new Set<string>();
  return squad.map(({ seed, skills }) => {
    for (let k = 0; ; k++) {
      const { tone, hair, beard } = personOf(seed + k * 7919, skills.height);
      const pale = tone[0] > 0.2 ? 1 : 0;
      const key = `${pale} ${hair.style} ${hair.color.join()}`;
      if (k < 20 && (taken.has(key) || (k < 10 && taken.has(`${pale} ${hair.style} ${beard}`))))
        continue;
      taken.add(key).add(`${pale} ${hair.style} ${beard}`);
      return seed + k * 7919;
    }
  });
}

export async function createCast(engine: Engine, fixture: Fixture, only?: Only) {
  const { device, quality } = engine.context;
  const clubs = [fixture.home, fixture.away] as const;
  const squads = clubs.map(squadOf) as [readonly Footballer[], readonly Footballer[]];
  const seeds = squads.map(looksOf);
  const people: Person[] = [];
  /** Who wears shirt `shirt` of the squad in place `i`. */
  const wearer = (i: number, shirt: number): Person => {
    const team = i < 11 ? 0 : 1;
    const f = squads[team][shirt]!;
    return personOf(seeds[team]![shirt]!, f.skills.height, i % 11 ? "player" : "keeper");
  };
  for (let i = 0; i < PLAYERS; i++) people.push(wearer(i, i % 11));
  for (let i = 0; i < OFFICIALS; i++)
    people.push(personOf(7919 * (i + 1) + squads[0][0]!.seed, 1.76 + 0.03 * i, "official"));
  const prints = await paintPrints(
    device,
    { clubs, kits: fixture.kits, names: squads.flat().map((f) => f.name) },
    isLean(quality.tier) ? 0.5 : 1,
  );
  const bodies = await createBodies(engine, prints, people, only);
  const { data } = bodies.figures;
  const referee = refereeFor([...fixture.kits, ...fixture.keepers]);
  const wear = (i: number, shirt: number): Wear => {
    if (i >= PLAYERS)
      return { kit: referee, team: 0, number: 0, name: -1, captain: false, plain: true };
    const team = i < 11 ? 0 : 1;
    return {
      kit: i % 11 ? fixture.kits[team] : fixture.keepers[team],
      ...(i % 11 && { style: styleOf(clubs[team]) }),
      team,
      number: squads[team][shirt]!.number,
      name: team * SQUAD + shirt,
      captain: i % 11 === 5,
    };
  };
  people.forEach((p, i) => writeLook(data, i, p, wear(i, i % 11)));
  bodies.figures.write();
  return {
    people,
    bodies,
    far: bodies.far,
    ready: bodies.ready,
    /** A substitute takes place `i`. */
    async replace(i: number, shirt: number): Promise<void> {
      const person = wearer(i, shirt);
      await bodies.replace(i, person);
      people[i] = person;
      writeLook(data, i, person, wear(i, shirt));
      bodies.figures.write();
    },
    /** Rest pose of a person at their real height. */
    restOf(i: number): Float32Array {
      const { kind, head, scale } = people[i]!;
      return boneRest(kind, head).map((v) => v * scale);
    },
    look: (i: number, sweat: number, dirt: number): void => writeState(data, i, sweat, dirt),
    pull: (i: number, turn: number, lean: number): void => writePull(data, i, turn, lean),
    write: (): void => bodies.figures.write(),
    /** Draws a person as `rig` stands, `mood` effort, joy, anger, pain; null: not at all. */
    show(i: number, rig: Rig | null, mood?: ArrayLike<number>): void {
      if (rig && mood) express(rig, mood, people[i]!.gaze);
      bodies.show(i, rig);
    },
    rows: ROWS,
  };
}
