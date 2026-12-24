/** The 25 people of a match: who they are, what they wear, and their bodies. Index: home 0..10, away 11..21, officials 22..24. */
import { type Engine, isLean } from "@vektor/engine";
import { PLAYERS, SQUAD } from "@vektor/football-wasm";
import type { Rig } from "@vektor/people";
import type { Kit } from "../clubs/list";
import { type Footballer, squadOf } from "../clubs/squads";
import type { Fixture } from "../fixture";
import { createBodies, type Only } from "./body/bodies";
import { express } from "./body/express";
import { ROWS, type Wear, writeLook, writeState } from "./body/look";
import { boneRest, type Person, personOf } from "./body/person";
import { paintPrints } from "./body/prints";

export const OFFICIALS = 3;
const REFEREE: Kit = {
  shirt: "#16181c",
  second: "#d8ff3e",
  pattern: "plain",
  shorts: "#121316",
  socks: "#121316",
  print: "#d8ff3e",
};
/** Keepers stand out from both teams and the referee. */
const KEEPERS = ["#39d26a", "#f0662b", "#e53f8c", "#35b6e8"] as const;

const keeperKit = (kits: readonly [Kit, Kit], team: number): Kit => {
  const shirt = KEEPERS[(team * 2 + (kits[0].shirt.charCodeAt(1) % 2)) % KEEPERS.length]!;
  return {
    shirt,
    second: "#15181d",
    pattern: "sleeves",
    shorts: shirt,
    socks: shirt,
    print: "#15181d",
  };
};

export async function createCast(engine: Engine, fixture: Fixture, only?: Only) {
  const { device, quality } = engine.context;
  const clubs = [fixture.home, fixture.away] as const;
  const squads = clubs.map(squadOf) as [readonly Footballer[], readonly Footballer[]];
  const people: Person[] = [];
  for (let i = 0; i < PLAYERS; i++) {
    const f = squads[i < 11 ? 0 : 1][i % 11]!;
    people.push(personOf(f.seed, f.skills.height, i % 11 ? "player" : "keeper"));
  }
  for (let i = 0; i < OFFICIALS; i++)
    people.push(personOf(7919 * (i + 1) + squads[0][0]!.seed, 1.76 + 0.03 * i, "official"));
  const prints = paintPrints(
    device,
    { clubs, kits: fixture.kits, names: squads.flat().map((f) => f.name) },
    isLean(quality.tier) ? 0.5 : 1,
  );
  const bodies = await createBodies(engine, prints, people, only);
  const { data } = bodies.figures;
  const wear = (i: number, shirt: number): Wear => {
    if (i >= PLAYERS)
      return { kit: REFEREE, team: 0, number: 0, name: -1, captain: false, plain: true };
    const team = i < 11 ? 0 : 1;
    const keeper = i % 11 === 0;
    return {
      kit: keeper ? keeperKit(fixture.kits, team) : fixture.kits[team],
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
    ready: bodies.ready,
    /** Rest pose of a person at their real height. */
    restOf(i: number): Float32Array {
      const { kind, head, scale } = people[i]!;
      return boneRest(kind, head).map((v) => v * scale);
    },
    look: (i: number, sweat: number, dirt: number): void => writeState(data, i, sweat, dirt),
    write: (): void => bodies.figures.write(),
    /** Draws a person as `rig` stands, `mood` effort, joy, anger, pain; null: not at all. */
    show(i: number, rig: Rig | null, mood?: ArrayLike<number>): void {
      if (rig && mood) express(rig, mood);
      bodies.show(i, rig);
    },
    rows: ROWS,
  };
}
