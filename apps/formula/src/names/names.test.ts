import { describe, expect, it } from "vite-plus/test";
import { DRIVERS, SPONSORS, TEAMS, teamOf, TROPHY } from "./index";

const unique = (all: readonly string[]) => new Set(all).size === all.length;

describe("names", () => {
  it("has ten teams with a code and a story", () => {
    expect(TEAMS).toHaveLength(10);
    expect(unique(TEAMS.map((t) => t.name))).toBe(true);
    expect(unique(TEAMS.map((t) => t.short))).toBe(true);
    for (const team of TEAMS) {
      expect(team.short).toMatch(/^[A-Z]{3}$/);
      expect(team.story).not.toContain("\n");
    }
  });

  it("has twenty drivers from twenty countries", () => {
    expect(DRIVERS).toHaveLength(20);
    expect(unique(DRIVERS.map((d) => d.code))).toBe(true);
    expect(unique(DRIVERS.map((d) => d.country))).toBe(true);
    expect(unique(DRIVERS.map((d) => d.last))).toBe(true);
    for (const driver of DRIVERS) {
      expect(driver.code).toMatch(/^[A-Z]{3}$/);
      expect(driver.country).toMatch(/^[A-Z]{3}$/);
    }
  });

  it("has sponsors and a trophy", () => {
    expect(SPONSORS.length).toBeGreaterThanOrEqual(16);
    expect(unique(SPONSORS)).toBe(true);
    expect(TROPHY.name).not.toBe("");
    expect(TROPHY.story).not.toBe("");
  });

  it("gives the player the chosen team and keeps two cars a team", () => {
    for (let own = 0; own < 20; own++) {
      for (let chosen = 0; chosen < 10; chosen++) {
        const teams = Array.from({ length: 20 }, (_, car) => teamOf(car, own, chosen));
        expect(teams[own]).toBe(chosen);
        for (let team = 0; team < 10; team++) {
          expect(teams.filter((t) => t === team)).toHaveLength(2);
        }
      }
    }
  });

  it("leaves the cars alone when the player keeps the team", () => {
    for (let car = 0; car < 20; car++) expect(teamOf(car, 13, 3)).toBe(car % 10);
  });
});
