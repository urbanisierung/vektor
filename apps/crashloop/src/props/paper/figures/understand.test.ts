import { describe, expect, it } from "vite-plus/test";
import { setting } from "./type";
import { keywords, understand } from "./understand";

const names = (d: string) => understand(d).actors.map((a) => a.name);
const kinds = (d: string) => understand(d).relations.map((r) => r.kind);

describe("understand", () => {
  it("reads the calm toaster in the burning kitchen", () => {
    const s = understand(
      "a toaster in a burning kitchen, smiling, coffee in hand: 'this is within the error budget'",
    );
    expect(s).toMatchObject({
      place: "kitchen",
      burning: true,
      said: "this is within the error budget",
    });
    expect(s.actors[0]).toMatchObject({ name: "toaster", mood: "happy" });
    expect(s.relations).toEqual([{ a: 0, b: 1, kind: "holds" }]);
  });
  it("finds the distracted engineer", () => {
    const d = "distracted engineer looks at a new framework while the old monolith is upset";
    expect(understand(d).layout).toBe("distracted");
  });
  it("counts and takes plurals", () => {
    expect(understand("three pods crying").actors[0]).toMatchObject({
      name: "pod",
      count: 3,
      mood: "crying",
    });
    expect(understand("ducks").actors[0]!.count).toBe(3);
  });
  it("relates figures", () => {
    expect(kinds("a cat on a laptop")).toEqual(["on"]);
    expect(kinds("a dog under an umbrella")).toEqual(["under"]);
    expect(kinds("a developer in front of a server rack")).toEqual(["front"]);
    expect(kinds("a dinosaur chasing a robot")).toEqual(["chases"]);
    expect(kinds("a grandma next to a penguin")).toEqual(["beside"]);
    expect(kinds("a manager looks at a graph")).toEqual(["looks"]);
  });
  it("takes a cat on the keyboard as one figure", () => {
    expect(understand("a sleeping cat on the keyboard").actors).toEqual([
      { name: "cat", count: 1, mood: "sleeping", pose: "keyboard" },
    ]);
  });
  it("knows longer names before shorter ones", () => {
    expect(names("burnt toast and a house of cards")).toEqual(["burnt-toast", "house-of-cards"]);
    expect(names("the CEO on a plane")).toEqual(["ceo-on-plane"]);
  });
  it("sets things on fire", () => {
    expect(understand("the database is on fire").actors[0]).toMatchObject({ burning: true });
    expect(understand("a server room with a skeleton").place).toBe("servers");
  });
  it("splits panels", () => {
    expect(understand("before: a happy toaster. after: a crying toaster").panels).toHaveLength(2);
    expect(understand("panel 1: a pod panel 2: two pods panel 3: many pods").panels).toHaveLength(
      3,
    );
    expect(understand("first a calm dog, then an explosion").panels).toHaveLength(2);
  });
  it("knows the set-ups and their words", () => {
    expect(understand("pie chart of meetings, coffee and work")).toMatchObject({
      layout: "pie",
      labels: ["meetings", "coffee", "work"],
    });
    expect(understand("a venn diagram of fast, cheap and good").labels).toEqual([
      "fast",
      "cheap",
      "good",
    ]);
    expect(understand("a line that goes down: morale")).toMatchObject({
      layout: "line",
      trend: "down",
    });
    expect(understand("toaster rejects writing docs, likes asking in chat").labels).toEqual([
      "writing docs",
      "asking in chat",
    ]);
    expect(understand("sweating over two buttons: 'deploy' and 'go home'").layout).toBe("buttons");
    expect(understand("expanding brain: get, describe, logs").labels).toEqual([
      "get",
      "describe",
      "logs",
    ]);
    expect(understand("a tower that rests on one tiny block").layout).toBe("tower");
    expect(understand("wanted poster of a cat").layout).toBe("wanted");
    expect(understand("evolution from fish to toaster").layout).toBe("evolution");
    expect(understand("our org chart").layout).toBe("org");
    expect(understand("family tree of services").layout).toBe("family");
    expect(understand("a map of the cluster").layout).toBe("map");
    expect(understand("motivational scene with a snail").layout).toBe("motivation");
  });
  it("keeps the apostrophe inside a quote", () => {
    expect(understand("a duck saying 'it's always DNS'").said).toBe("it's always DNS");
  });
  it("falls back to the mascot and the words", () => {
    const s = understand("quarterly synergy alignment");
    expect(s.actors[0]!.name).toBe("toaster");
    expect(s.caption).toBe("quarterly synergy alignment");
    expect(understand("").actors).toHaveLength(1);
    expect(keywords("the joy of a YAML indent")).toBe("joy YAML indent");
  });
});

const measure = (t: string): number => t.length * 0.5;

describe("setting", () => {
  it("wraps and shrinks until the text fits", () => {
    const { size, lines } = setting("one two three four five six", 40, 30, measure, 20);
    expect(Math.max(...lines.map(measure)) * size).toBeLessThanOrEqual(40.001);
    expect((lines.length - 1) * size * 1.15 + size).toBeLessThanOrEqual(30);
  });
});

describe("evolution", () => {
  it("takes the stages after the colon and the figures before it", () => {
    const s = understand("evolution from fish to toaster: bare metal, VM, container");
    expect(s.labels).toEqual(["bare metal", "VM", "container"]);
    expect(s.actors.map((a) => a.name)).toEqual(["fish", "toaster"]);
  });
});
