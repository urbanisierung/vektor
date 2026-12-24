import {
  type Sim,
  Match,
  MATCH_LEN,
  MAX_CARS,
  Mode,
  PARTS,
  Phase,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import { createHud } from "./hud";
import { ui } from "./ui";

/** Just enough DOM for the HUD: one node per selector, children in order. */
class Node {
  children: Node[] = [];
  parentElement: Node | null = null;
  found = new Map<string, Node>();
  textContent = "";
  className = "";
  innerHTML = "";
  hidden = false;
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  classList = { contains: () => false, toggle: () => false };
  ownerDocument = { createElement: () => new Node() };
  querySelector(s: string): Node {
    if (!this.found.has(s)) this.found.set(s, new Node());
    return this.found.get(s)!;
  }
  append(node: Node): void {
    this.appendChild(node);
  }
  appendChild(node: Node): Node {
    const old = node.parentElement?.children;
    old?.splice(old.indexOf(node), 1);
    node.parentElement = this;
    this.children.push(node);
    return node;
  }
  replaceChildren(...nodes: Node[]): void {
    this.children = nodes;
  }
  texts(): string[] {
    return [this.textContent, ...this.children.flatMap((c) => c.texts())].filter(Boolean);
  }
}

function setup() {
  Object.assign(globalThis, { window: { innerWidth: 800, innerHeight: 600 } });
  const root = new Node();
  const hud = createHud(
    root as unknown as HTMLElement,
    () => 0,
    () => "",
  );
  const el = root.children[0]!;
  const sim = {
    match: new Uint32Array(MATCH_LEN),
    telemetry: new Float32Array(MAX_CARS * TELEMETRY_STRIDE),
    transforms: new Float32Array(MAX_CARS * PARTS * 16),
    names: new Uint8Array(MAX_CARS * 16),
    namesRevision: 0,
    localSlot: 0,
    exits: new Float32Array([-29.5, 0, -12, 29.5, 0, 12, 0, 0, -19.5]),
    opponents: 0,
  };
  const camera = { position: [0, 5, 10], target: [0, 0, 0], fov: 1 };
  const car = (slot: number, here: boolean) => {
    sim.telemetry[slot * TELEMETRY_STRIDE + Tel.active] = +here;
  };
  const name = (slot: number, text: string) => {
    sim.names.fill(0, slot * 16, slot * 16 + 16);
    new TextEncoder().encodeInto(text, sim.names.subarray(slot * 16, slot * 16 + 16));
    sim.namesRevision++;
  };
  const update = () =>
    hud.update(sim as unknown as Sim, camera as never, 1 / 60, {
      total: 0,
      pending: 0,
      multiplier: 1,
    });
  const at = (s: string) => el.querySelector(s);
  const rows = () => at(".players").children.map((li) => li.children[1]!.textContent);
  const mark = (slot: number) => at(".marks").children[slot]!.children[1]!.textContent;
  const feed = () => at(".feed").texts();
  sim.match[Match.online] = 1;
  sim.match[Match.phase] = Phase.playing;
  car(0, true);
  car(1, true);
  return { sim, car, name, update, at, rows, mark, feed };
}

test("a player's name replaces the paint name everywhere, as soon as it arrives", () => {
  const h = setup();
  h.update();
  expect(h.rows().slice(0, 2)).toEqual(["You", "Blue"]);
  expect(h.mark(1)).toBe("Blue 0 m");
  h.name(1, "Zoë <b>");
  h.update();
  expect(h.rows()[1]).toBe("Zoë <b>");
  expect(h.mark(1)).toBe("Zoë <b> 0 m");

  h.sim.match[Match.phase] = Phase.results;
  h.sim.match[Match.marked] = 1;
  h.sim.match[Match.scores + 1] = 7;
  h.update();
  expect(h.at(".results h2").textContent).toBe("Zoë <b> wins");
  expect(h.at(".results ol").texts()).toContain("Zoë <b>");
  h.name(1, "Ada");
  h.update();
  expect(h.at(".results h2").textContent).toBe("Ada wins");
  expect(h.at(".results ol").texts()).toContain("Ada");
});

test("the feed uses names, also for who has already left", () => {
  const h = setup();
  h.update();
  h.name(2, "Ada");
  h.car(2, true);
  h.update();
  expect(h.feed()).toContain("Ada joined");
  h.sim.match[Match.marked] = 1 << 2;
  h.update();
  expect(h.feed()).toContain("Ada is infected");
  // The server drops the name before the car is gone from the snapshots.
  h.name(2, "");
  h.update();
  h.car(2, false);
  h.update();
  expect(h.feed()).toContain("Ada left");
  // Whoever takes the seat next does not inherit it.
  h.car(2, true);
  h.update();
  h.car(2, false);
  h.update();
  expect(h.feed()).toContain("Amber joined");
  expect(h.feed()).toContain("Amber left");
});

test("a name from an old session is never announced", () => {
  const h = setup();
  h.name(2, "Ada");
  h.car(2, true);
  h.update();
  h.sim.match[Match.online] = 0;
  h.name(2, "");
  h.update();
  h.sim.match[Match.online] = 1;
  h.update();
  h.car(2, false);
  h.update();
  expect(h.feed()).toContain("Amber left");
  expect(h.feed()).not.toContain("Ada left");
});

test("the notice of the online connection is shown as it changes", () => {
  const h = setup();
  h.update();
  expect(h.at(".notice").textContent).toBe("");
  ui.notice = "Connection lost. Reconnecting.";
  h.update();
  expect(h.at(".notice").textContent).toBe("Connection lost. Reconnecting.");
  ui.notice = "";
  h.update();
  expect(h.at(".notice").textContent).toBe("");
});

test("a solo match against AI cars is shown like an online one", () => {
  const h = setup();
  h.sim.match[Match.online] = 0;
  h.sim.opponents = 1;
  h.sim.match[Match.marked] = 1 << 1;
  h.update();
  expect(h.at(".players").hidden).toBe(false);
  expect(h.at(".time").hidden).toBe(false);
  expect(h.at(".status").textContent).toBe("Stay clean");
  h.sim.match[Match.marked] = 0b11;
  h.update();
  expect(h.feed()).toContain("You are infected");
});

test("a solo match started over puts nothing in the feed", () => {
  const h = setup();
  h.sim.match[Match.online] = 0;
  h.sim.opponents = 2;
  h.car(2, true);
  h.update();
  // Other cars, another one infected, and no step in between that would show the lobby.
  ui.restarts++;
  h.car(2, false);
  h.car(3, true);
  h.sim.match[Match.marked] = 1 << 3;
  h.sim.match[Match.phase] = Phase.countdown;
  h.update();
  expect(h.feed()).toEqual([]);
});

test("King of the Roof: the goal, the tag and the crown in the feed", () => {
  const h = setup();
  h.sim.match[Match.mode] = Mode.king;
  h.update();
  expect(h.at(".status").textContent).toBe("Get to the roof");
  const goal = h.at(".marks").children[MAX_CARS]!;
  expect(goal.hidden).toBe(false);
  expect(goal.texts()).toEqual(["Roof 20 m"]);
  h.sim.match[Match.marked] = 0b10;
  h.update();
  expect(h.at(".status").textContent).toBe("Take the crown");
  expect(goal.hidden).toBe(true);
  expect(h.feed()).toContain("Blue takes the crown");
  expect(h.at(".players").children[1]!.children[2]!.textContent).toBe("King");
  h.sim.match[Match.marked] = 0b01;
  h.update();
  expect(h.at(".status").textContent).toBe("Hold the roof");
  expect(h.feed()).toContain("You take the crown");
});

test("Escape: the open exit, the arrest meter and who got away", () => {
  const h = setup();
  h.sim.match[Match.mode] = Mode.escape;
  h.sim.match[Match.marked] = 0b10;
  h.sim.match[Match.arrest] = 40;
  h.update();
  expect(h.at(".status").textContent).toBe("Dodge the cops until an exit opens");
  expect(h.at(".arrest").hidden).toBe(false);
  expect(h.at(".arrest > i").style["transform"]).toBe("scaleX(0.4)");
  h.sim.match[Match.exit] = 2;
  h.sim.match[Match.arrest] = 0;
  h.update();
  expect(h.at(".arrest").hidden).toBe(true);
  expect(h.at(".status").textContent).toBe("Get to exit 2");
  expect(h.at(".marks").children[MAX_CARS]!.texts()).toEqual(["Exit 2 30 m"]);
  h.sim.match[Match.out] = 1;
  h.sim.match[Match.away] = 1;
  h.update();
  expect(h.at(".status").textContent).toBe("You got away");
  expect(h.feed()).toContain("You got away");
  h.sim.match[Match.phase] = Phase.results;
  h.update();
  expect(h.at(".results h2").textContent).toBe("1 got away");
});
