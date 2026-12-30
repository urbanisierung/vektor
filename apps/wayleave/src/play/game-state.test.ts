import { CHUNKS, Stat } from "@vektor/wayleave-wasm";
import { describe, expect, it, vi } from "vite-plus/test";
import { createGameState } from "./game-state";
import { memoryShelf } from "./saves/store";

function fake() {
  const stats = new Float32Array(19);
  stats[Stat.people] = 12;
  const versions = new Uint32Array(CHUNKS * CHUNKS).fill(1);
  let bytes = new Uint8Array([1]);
  return {
    stats,
    versions,
    refresh: vi.fn(),
    save: () => bytes,
    load: vi.fn((b: Uint8Array) => {
      if (b[0] === 0) return false;
      versions.fill(1);
      bytes = new Uint8Array(b);
      return true;
    }),
    act: vi.fn<(command: { do: string; map?: number }) => 0>(() => {
      versions.fill(1);
      return 0 as const;
    }),
  };
}

function setup({ titled = true } = {}) {
  const city = fake();
  const session = { paused: false };
  const store = memoryShelf();
  const fresh = vi.fn();
  const page = new EventTarget() as unknown as Document;
  Object.defineProperty(page, "visibilityState", { value: "hidden" });
  const game = createGameState({ city, session, store, fresh, titled, page });
  return { city, session, store, fresh, page, game };
}
const settle = () => new Promise((done) => setTimeout(done, 0));

describe("the game's state", () => {
  it("saves nothing by itself while the title stands", async () => {
    const { city, store, page, game } = setup();
    city.stats[Stat.day] = 45;
    game.month();
    page.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(await store.list()).toEqual([]);
  });

  it("autosaves each new month once the player plays", async () => {
    const { city, store, game } = setup();
    game.play();
    city.stats[Stat.day] = 31;
    game.month();
    await settle();
    expect((await store.get("auto"))?.day).toBe(31);
  });

  it("saves nothing of a city that is only tried, until it is kept", async () => {
    const { city, store, page, game } = setup();
    game.begin({ scenario: 1, name: "First Street" });
    game.hold();
    expect(game.titled).toBe(true);
    city.stats[Stat.day] = 45;
    game.month();
    page.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(await store.list()).toEqual([]);
    game.play();
    city.stats[Stat.day] = 75;
    game.month();
    await settle();
    expect((await store.get("auto"))?.day).toBe(75);
  });

  it("pauses for the menu and leaves the game as it was", () => {
    const { session, game } = setup({ titled: false });
    game.open();
    expect(session.paused).toBe(true);
    game.open();
    game.close();
    expect(session.paused).toBe(false);
    session.paused = true;
    game.open();
    game.close();
    expect(session.paused).toBe(true);
  });

  it("saves to a slot and loads it again, with every picture made anew", async () => {
    const { city, fresh, game } = setup({ titled: false });
    await game.save(3, "data:image/jpeg;base64,x");
    city.versions.fill(1);
    expect(await game.load(3)).toBe("");
    const first = city.versions[0]!;
    expect(first).toBeGreaterThan(1);
    expect(await game.load(3)).toBe("");
    expect(city.versions[0]).toBeGreaterThan(first);
    expect(fresh).toHaveBeenCalledTimes(2);
  });

  it("leaves the city alone when a save is no city, and says so", async () => {
    const { store, fresh, game } = setup({ titled: false });
    await game.save(0);
    const save = (await store.get(0))!;
    await store.set({ ...save, bytes: new Uint8Array([0]) });
    expect(await game.load(0)).toMatch(/damaged/);
    expect(await game.load(7)).toMatch(/empty/);
    expect(game.loadFile(new Uint8Array([1, 2, 3]))).toMatch(/not a Wayleave/);
    expect(fresh).not.toHaveBeenCalled();
  });

  it("writes a file it can read again", () => {
    const { game, fresh } = setup({ titled: false });
    expect(game.loadFile(game.file())).toBe("");
    expect(fresh).toHaveBeenCalled();
  });

  it("finds the latest save to continue with", async () => {
    const { store, game } = setup();
    expect(await game.latest()).toBeUndefined();
    await game.save(1);
    const save = (await store.get(1))!;
    await store.set({ ...save, slot: 2, when: save.when + 5 });
    expect((await game.latest())?.slot).toBe(2);
  });

  it("begins a scenario or a free city and plays it", () => {
    const { city, game, fresh } = setup();
    expect(game.begin({ scenario: 2, name: "Rush Hour" })).toBe(false);
    expect(city.act).toHaveBeenCalledWith({ do: "begin", scenario: 2, map: 1, rich: false });
    expect(game.name).toBe("Rush Hour");
    expect(game.titled).toBe(false);
    expect(fresh).toHaveBeenCalled();
  });

  it("carries a city on another land over a reload, and only that one", async () => {
    let land = 1;
    const carried = vi.fn(() => true);
    const city = fake();
    city.act.mockImplementation((c) => {
      land = c.map ?? 1;
      return 0;
    });
    const game = createGameState({
      city,
      session: { paused: false },
      store: memoryShelf(),
      fresh: vi.fn(),
      titled: true,
      page: Object.assign(new EventTarget(), {
        visibilityState: "visible",
      }) as unknown as Document,
      land: () => land,
      carry: carried,
    });
    expect(game.begin({ scenario: 0, map: 1, name: "A" })).toBe(false);
    expect(carried).not.toHaveBeenCalled();
    expect(game.begin({ scenario: 1, map: 4, name: "B" })).toBe(true);
    expect(carried).toHaveBeenCalledWith({ bytes: city.save(), name: "B", opening: 1 });
    await game.save(0);
    land = 9;
    expect(await game.load(0)).toBe("");
    expect(carried).toHaveBeenCalledTimes(1);
  });
});
