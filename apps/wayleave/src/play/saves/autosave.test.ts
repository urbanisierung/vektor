import { Stat } from "@vektor/wayleave-wasm";
import { describe, expect, test } from "vite-plus/test";
import { createAutosave } from "./autosave";
import { memoryShelf } from "./store";

function setup(day = 0) {
  const stats = new Float32Array(19);
  stats[Stat.day] = day;
  stats[Stat.people] = 12;
  stats[Stat.money] = 300;
  let saves = 0;
  const city = { stats, save: () => Uint8Array.of(++saves), refresh: () => {} };
  const shelf = memoryShelf();
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible" as DocumentVisibilityState,
  });
  const auto = createAutosave(city, shelf, { name: () => "Ashby", page });
  const hide = (state: DocumentVisibilityState) => {
    page.visibilityState = state;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  return { stats, shelf, auto, hide, saves: () => saves };
}

const trap = (): never => {
  throw new Error("trap");
};

describe("autosave", () => {
  test("saves once when the month changes", async () => {
    const { stats, shelf, auto, saves } = setup(5);
    auto.update();
    stats[Stat.day] = 29.9;
    auto.update();
    expect(saves()).toBe(0);
    stats[Stat.day] = 30;
    auto.update();
    auto.update();
    expect(saves()).toBe(1);
    expect(await shelf.get("auto")).toMatchObject({
      slot: "auto",
      name: "Ashby",
      day: 30,
      people: 12,
      money: 300,
    });
  });

  test("saves when the page is hidden, until disposed", () => {
    const { auto, hide, saves } = setup();
    hide("visible");
    expect(saves()).toBe(0);
    hide("hidden");
    expect(saves()).toBe(1);
    auto.dispose();
    hide("hidden");
    expect(saves()).toBe(1);
  });

  test("a sim that fails does not stop the game", () => {
    const page = Object.assign(new EventTarget(), { visibilityState: "hidden" as const });
    const stats = new Float32Array(19);
    const auto = createAutosave({ stats, save: trap, refresh: () => {} }, memoryShelf(), {
      name: "A",
      page,
    });
    stats[Stat.day] = 40;
    expect(() => auto.update()).not.toThrow();
  });
});
