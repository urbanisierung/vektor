import { describe, expect, it } from "vite-plus/test";
import { draw } from "./hand";
import { HALF, type P3 } from "./room";
import { World } from "./world";

const Y = 0.16;
const run = (world: World, seconds: number, each: () => void = () => {}): void => {
  for (let i = 0; i < seconds * 60; i++) {
    world.step();
    each();
  }
};
const kinds = (world: World): string[] =>
  world.events.map((e) => ("who" in e ? `${e.kind} ${e.who}` : e.kind));
const nose = (world: World): number[] => Array.from(world.trains[0]!.bodies[0]!.pos);

describe("a railway", () => {
  it("begins with a train that waits at an end, and goes on when track is drawn there", () => {
    const world = new World();
    run(world, 3);
    expect(world.trains[0]!.halt).toBe("end");
    const [x] = nose(world);
    draw(world, [
      [2.1, Y, 0],
      [8, Y, -2],
    ]);
    expect(world.net.edges).toHaveLength(2);
    expect(world.net.nodes).toHaveLength(3);
    run(world, 3);
    expect(nose(world)[0]).toBeGreaterThan(x! + 2.5);
  });

  it("goes round and round, and wagons follow the engine's way", () => {
    const world = new World();
    draw(world, [
      [2.1, Y, 0],
      [7, Y, -1.5],
      [7, Y, -6],
      [-6, Y, -6],
      [-9, Y, -3],
      [-5.3, Y, -0.4],
    ]);
    expect(world.net.nodes.every((n) => n.links.length === 2)).toBe(true);
    const seen: number[][] = [];
    run(world, 40, () => {
      const { bodies, speed } = world.trains[0]!;
      seen.push(Array.from(bodies[0]!.pos));
      // Coupled: always as far apart, straight or in a bend.
      const d = Math.hypot(...[0, 1, 2].map((k) => bodies[0]!.pos[k]! - bodies[1]!.pos[k]!));
      expect(d).toBeGreaterThan(1.45);
      expect(d).toBeLessThan(1.85);
      expect(speed).toBeLessThan(5);
    });
    expect(world.trains[0]!.gone).toBeGreaterThan(80);
    // Never a leap.
    for (let i = 1; i < seen.length; i++)
      expect(Math.hypot(...[0, 1, 2].map((k) => seen[i]![k]! - seen[i - 1]![k]!))).toBeLessThan(
        0.12,
      );
  });

  it("makes a switch where track leaves other track, and takes both ways in turn", () => {
    const world = new World();
    draw(world, [
      [2.1, Y, 0],
      [9, Y, 0],
    ]);
    draw(
      world,
      [
        [4, Y, 0],
        [8, Y, -4],
      ],
      2,
    );
    const node = world.net.nodes.find((n) => world.net.isSwitch(n))!;
    expect(node.links).toHaveLength(3);
    const ends = new Set<string>();
    run(world, 60, () => {
      if (world.trains[0]!.halt === "end") ends.add(nose(world).map(Math.round).join());
    });
    expect(ends.size).toBeGreaterThanOrEqual(3);
  });

  it("ends a 6 on itself", () => {
    const world = new World();
    draw(world, [
      [2.1, Y, 0],
      [6, Y, 0],
      [9, Y, -3],
      [6, Y, -6],
      [3, Y, -4],
      [4.5, Y, 0.1],
    ]);
    expect(world.net.nodes.filter((n) => n.links.length === 3)).toHaveLength(1);
  });

  it("does not lay track twice in one place", () => {
    const world = new World();
    draw(world, [
      [2.1, Y, 0],
      [9, Y, 0],
    ]);
    const { length } = world;
    draw(world, [
      [3, Y, 0],
      [8, Y, 0.1],
    ]);
    expect(world.length).toBeCloseTo(length, 3);
  });

  it("takes track away while tidying, but not from under a train", () => {
    const world = new World();
    draw(world, [
      [2.1, Y, 0],
      [9, Y, 0],
    ]);
    world.tidy = true;
    world.down(1, [8, 20, 0], [0, -1, 0]);
    world.move(1, [-3, 20, 0], [0, -1, 0]);
    world.up(1, [-3, 20, 0], [0, -1, 0]);
    expect(world.net.edges).toHaveLength(1);
  });

  it("lets two trains meet without going through each other", () => {
    const world = new World();
    draw(world, [
      [2.1, Y, 0],
      [7, Y, -1.5],
      [7, Y, -6],
      [-6, Y, -6],
      [-9, Y, -3],
      [-5.3, Y, -0.4],
    ]);
    expect(world.second()).toBe(true);
    world.trains[1]!.turnBack();
    let least = Infinity;
    let far = 0;
    run(world, 90, () => {
      far += world.trains[0]!.speed / 60;
      for (const a of world.trains[0]!.bodies)
        for (const b of world.trains[1]!.bodies)
          least = Math.min(least, Math.hypot(a.pos[0]! - b.pos[0]!, a.pos[2]! - b.pos[2]!));
    });
    expect(least).toBeGreaterThan(HALF);
    expect(far).toBeGreaterThan(60);
  });

  it("survives whatever a small hand draws", () => {
    let seed = 3;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let game = 0; game < 12; game++) {
      const world = new World();
      for (let k = 0; k < 14; k++) {
        let p: P3 = [random() * 24 - 12, Y, random() * 18 - 9];
        const way: P3[] = [p];
        for (let i = 0; i < 2 + random() * 7; i++)
          way.push((p = [p[0] + random() * 10 - 5, Y, p[2] + random() * 10 - 5]));
        draw(world, way, k);
        if (k === 6) world.second();
        run(world, 4, () => {
          for (const t of world.trains)
            for (const b of t.bodies) if (!b.pos.every(Number.isFinite)) throw new Error("lost");
        });
      }
      for (const { points } of world.net.edges) {
        expect(points.every(Number.isFinite)).toBe(true);
        for (let i = 1; i < points.length; i += 3) expect(points[i]).toBeLessThan(16);
      }
      const again = new World();
      again.load(JSON.parse(JSON.stringify(world.save())));
      expect(again.net.edges).toHaveLength(world.net.edges.length);
      expect(again.net.nodes).toHaveLength(world.net.nodes.length);
      run(again, 5);
    }
    // A second of computing, but five and more where a dozen packages are tested at once.
  }, 30_000);
});

describe("passengers", () => {
  it("wish two at a time, the bear first", () => {
    const world = new World();
    run(world, 5);
    expect(world.riders.filter((p) => p.mood === "wishing").map((p) => p.who)).toEqual([
      "bear",
      "frog",
    ]);
  });

  it("takes the bear to the honey under the bed", () => {
    const world = new World();
    run(world, 4);
    draw(world, [
      [-5.2, Y, -0.4],
      [-8, Y, -1.5],
      [-10, 0, -4.4],
      [-13, 0, -3.6],
      [-14, 0, -2.6],
    ]);
    draw(world, [
      [2.1, Y, 0],
      [6, Y, 0.4],
      [6, Y, 5.6],
      [-3, Y, 4.4],
      [-9, Y, 1],
      [-8.5, Y, -1.6],
    ]);
    run(world, 90);
    expect(kinds(world)).toContain("aboard bear");
    expect(kinds(world)).toContain("arrive bear");
  });

  it("makes the owl happy with the night", () => {
    const world = new World();
    const owl = world.riders.find((p) => p.who === "owl")!;
    for (const p of world.riders) if (p !== owl) p.trips = 1;
    run(world, 3);
    expect(owl.mood).toBe("wishing");
    world.setNight(true);
    expect(owl.mood).toBe("happy");
  });

  it("step aside when track is laid over them", () => {
    const world = new World();
    draw(world, [
      [-3.4, Y, 1],
      [-3.4, Y, 7],
    ]);
    run(world, 3);
    const bear = world.riders[0]!;
    expect(world.net.near(bear.pos[0]!, bear.pos[1]!, bear.pos[2]!, 0.9)).toBeNull();
  });
});

describe("wishes", () => {
  it("never outnumber the seats, also when track pushes toys aside", () => {
    const world = new World();
    // Right through the bird and the sock.
    draw(world, [
      [2.1, Y, -0.2],
      [6, Y, -2],
      [5, Y, -5.6],
      [1.4, Y, -5.6],
      [-4, Y, -5],
      [-6.4, Y, -4.6],
      [-8, Y, -2],
      [-5.3, Y, -0.4],
    ]);
    let most = 0;
    run(world, 120, () => {
      const busy = world.riders.filter((p) => p.wants).length;
      most = Math.max(most, busy);
    });
    expect(most).toBe(2);
    expect(world.riders.find((p) => p.who === "bear")!.wants).toBe(true);
  });
});
