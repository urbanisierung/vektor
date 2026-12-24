import { FORMATIONS, SKILLS, SQUAD } from "@vektor/football-wasm";
import { expect, test } from "vite-plus/test";
import { CLUBS } from "./list";
import { COACHES, REFEREES } from "./people";
import { coachOf, sheetOf, squadOf } from "./squads";

const played = SKILLS.filter((s) => s !== "keeping" && s !== "height" && s !== "left");
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

test("eighteen people per club, each his own, with two stars", () => {
  const all: string[] = [];
  for (const club of CLUBS) {
    const squad = squadOf(club);
    expect(squad).toHaveLength(SQUAD);
    expect(new Set(squad.map((p) => p.number)).size).toBe(SQUAD);
    expect(squad[0]!.number).toBe(1);
    expect(squad.filter((p) => p.star)).toHaveLength(2);
    expect(squad.flatMap((p, i) => (p.position === "GK" ? [i] : []))).toEqual([0, 11]);
    for (const p of squad) {
      all.push(`${p.first} ${p.name}`);
      expect(p.age).toBeGreaterThanOrEqual(17);
      expect(p.age).toBeLessThanOrEqual(36);
      expect(p.style.length).toBeGreaterThan(0);
      for (const s of SKILLS) {
        const v = p.skills[s];
        if (s === "height") {
          expect(v).toBeGreaterThanOrEqual(1.65);
          expect(v).toBeLessThanOrEqual(2.02);
        } else if (s === "left") expect([0, 1]).toContain(v);
        else {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(squadOf(club)).toEqual(squad);
    expect(sheetOf(club).squad).toEqual(squad.map((p) => p.skills));
    all.push(`${coachOf(club).first} ${coachOf(club).name}`);
  }
  expect(new Set(all).size).toBe(CLUBS.length * (SQUAD + 1));
  expect(Object.keys(COACHES).toSorted()).toEqual(CLUBS.map((c) => c.id).toSorted());
});

const at = (formation: string) =>
  squadOf(CLUBS.find((c) => FORMATIONS[c.formation] === formation)!)
    .slice(1, 11)
    .map((p) => p.position)
    .join(" ");

test("positions follow the formation", () => {
  expect(at("4-3-3")).toBe("LB CB CB RB DM CM CM LW ST RW");
  expect(at("3-5-2")).toBe("CB CB CB LM CM DM CM RM ST ST");
});

test("skills suit the position and stronger clubs are stronger", () => {
  for (const club of CLUBS) {
    const squad = squadOf(club);
    const eleven = squad.slice(1, 11);
    const level = mean(eleven.flatMap((p) => played.map((s) => p.skills[s])));
    expect(Math.abs(level - club.strength), club.id).toBeLessThan(0.03);
    expect(squad[0]!.skills.keeping).toBeGreaterThan(squad[11]!.skills.keeping);
    expect(Math.abs(squad[0]!.skills.keeping - club.strength)).toBeLessThan(0.06);
    for (const p of eleven) expect(p.skills.keeping).toBeLessThan(0.2);
    const of = (position: string, skill: "tackling" | "finishing") =>
      mean(eleven.filter((p) => p.position === position).map((p) => p.skills[skill]));
    expect(of("CB", "tackling")).toBeGreaterThan(of("ST", "tackling"));
    expect(of("ST", "finishing")).toBeGreaterThan(of("CB", "finishing"));
  }
});

test("referees", () => {
  expect(REFEREES.length).toBe(8);
  for (const r of REFEREES) expect(r.strictness >= 0 && r.strictness <= 1).toBe(true);
});
