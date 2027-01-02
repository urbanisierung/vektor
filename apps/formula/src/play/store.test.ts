import { CIRCUITS } from "../circuits";
import { USUAL_HELP } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import type { Tape } from "@vektor/formula-wasm/tape";
import { createGhost, createStore, medalFor } from "./store";

const memory = (start?: string) => {
  const map = new Map<string, string>(start === undefined ? [] : [["purple-sector", start]]);
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
};

const STYRIA = CIRCUITS[0];

test("defaults, and what was saved comes back", () => {
  const disk = memory();
  const store = createStore(disk);
  expect([store.settings.help, store.settings.camera]).toEqual([USUAL_HELP, "chase"]);
  store.settings.team = 3;
  store.save();
  store.record(STYRIA, 70);
  const again = createStore(disk);
  expect(again.settings.team).toBe(3);
  expect(again.best("spielberg")).toBe(70);
});

test("bad data and no storage do no harm", () => {
  for (const bad of ["{", "null", "7", '{"v":99,"settings":{"team":3}}']) {
    expect(createStore(memory(bad)).settings.team).toBe(0);
  }
  const odd = createStore(
    memory(
      '{"v":1,"settings":{"team":99,"number":"x","text":7,"volume":-1,"camera":"sky"},"best":{"spielberg":-3},"champ":{"results":5}}',
    ),
  );
  expect(odd.settings).toMatchObject({ team: 0, number: 7, text: 1, volume: 0.8, camera: "chase" });
  expect(odd.best("spielberg")).toBe(0);
  expect(odd.champ).toBeNull();
  const none = createStore({
    getItem: () => {
      throw new Error("no");
    },
    setItem: () => {
      throw new Error("full");
    },
  });
  none.save();
  expect(none.record(STYRIA, 70).best).toBe(true);
});

test("medals by lap time, told once", () => {
  expect(medalFor(STYRIA.medals, 0)).toBeNull();
  expect(medalFor(STYRIA.medals, STYRIA.medals.gold)).toBe("gold");
  expect(medalFor(STYRIA.medals, STYRIA.medals.gold + 0.001)).toBe("silver");
  expect(medalFor(STYRIA.medals, STYRIA.medals.bronze + 1)).toBeNull();
  const store = createStore(memory());
  expect(store.record(STYRIA, STYRIA.medals.silver)).toEqual({ best: true, medal: "silver" });
  expect(store.record(STYRIA, STYRIA.medals.bronze)).toEqual({ best: false, medal: null });
  expect(store.record(STYRIA, STYRIA.medals.silver - 0.1)).toEqual({ best: true, medal: null });
});

const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => i % 251).buffer;

test("a tape is kept per track and comes back", () => {
  const disk = memory();
  createStore(disk).keepTape("spielberg", bytes(105_616));
  const again = createStore(disk);
  expect(new Uint8Array(again.tape("spielberg")!)).toEqual(new Uint8Array(bytes(105_616)));
  expect(again.tape("monza")).toBeNull();
});

test("a tape too large or spoilt is none, and a full storage does no harm", () => {
  const disk = memory();
  const store = createStore(disk);
  store.keepTape("spielberg", bytes(200_000));
  expect(store.tape("spielberg")).toBeNull();
  disk.setItem("purple-sector.tape.spielberg", "%%%");
  expect(store.tape("spielberg")).toBeNull();
  const full = createStore({
    getItem: () => null,
    setItem: () => {
      throw new Error("full");
    },
  });
  full.keepTape("spielberg", bytes(100));
  expect(full.tape("spielberg")!.byteLength).toBe(100);
});

test("the ghost: the tape is put back, a better lap kept, the view written in a trial only", () => {
  const store = createStore(memory());
  store.keepTape("spielberg", bytes(100));
  let opened = 0;
  let better = false;
  const tape: Tape = {
    time: 70,
    delta: 0.5,
    update: () => better,
    at: (time, out) => time < 70 && ((out[0] = time), true),
    save: () => bytes(60),
    open: (t) => ((opened = t.byteLength), true),
    clear: () => {},
  };
  const view = { delta: 0, ghost: null as Float32Array | null };
  const ghost = createGhost(tape, store, "spielberg");
  expect(opened).toBe(100);
  ghost(view, true, 12);
  expect([view.delta, view.ghost![0], view.ghost!.length]).toEqual([0.5, 12, 9]);
  ghost(view, true, 80);
  expect(view.ghost).toBeNull();
  better = true;
  ghost(view, true, 1);
  expect(store.tape("spielberg")!.byteLength).toBe(60);
  ghost(view, false, 1);
  expect([view.delta, view.ghost]).toEqual([0, null]);
});

test("every camera comes back", () => {
  for (const camera of ["cockpit", "nose", "pod"] as const) {
    const disk = memory();
    const store = createStore(disk);
    store.settings.camera = camera;
    store.save();
    expect(createStore(disk).settings.camera).toBe(camera);
  }
});

test("the limit of the steering is added once to what was saved before it had a bit", () => {
  // Traction was turned off: that stays.
  const disk = memory('{"v":1,"settings":{"help":190}}');
  const store = createStore(disk);
  expect(store.settings.help).toBe(190 + 256);
  store.settings.help = 190;
  store.save();
  expect(createStore(disk).settings.help).toBe(190);
  expect(createStore(memory('{"v":1,"settings":{"help":0}}')).settings.help).toBe(256);
});

test("a setup is kept per track, and nonsense is the middle; what was told stays told", () => {
  const disk = memory();
  const store = createStore(disk);
  store.keepSetup("spielberg", { ...store.setup("spielberg"), rear: 0.5 });
  store.told.add("lock");
  const again = createStore(disk);
  expect([again.setup("spielberg").rear, again.setup("monza").rear]).toEqual([0.5, 0]);
  expect([again.told.has("lock"), again.told.has("flat")]).toEqual([true, false]);
  const odd = createStore(
    memory('{"v":1,"setups":{"a":{"rear":7,"entry":"x","exit":1}},"told":5}'),
  );
  expect(odd.setup("a")).toMatchObject({ rear: 0, entry: 0, exit: 1 });
});
