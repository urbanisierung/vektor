/** The real sim and the real story without a page, for the pilot. */
// @ts-expect-error: the page has no types of Node.
import { readFile } from "node:fs/promises";
import { CommandKind, flag, LAYOUT, openValley, Place, type Valley } from "@vektor/longshadow-wasm";
import { loadSim, type Sim } from "@vektor/shell";
import { createStory, type Story } from "../story";
import type { StoryWindow } from "../story/window";
import type { Host } from "./pilot";
import { createNav, type Nav } from "./nav";

export interface Bare extends Host {
  sim: Sim;
  valley: Valley;
  story: Story;
  nav: Nav;
  /** All that was said and shown, in order. */
  log: string[];
  save(): Uint8Array;
  load(save: Uint8Array): void;
  start(place?: number): void;
}

export async function bare(loud = false): Promise<Bare> {
  const sim = await loadSim(await readFile("../../packages/longshadow-wasm/dist/sim.wasm"), LAYOUT);
  const valley = openValley(sim);
  const log: string[] = [];
  let choices: readonly string[] = [];
  const note = (who: string | null, text?: string) => {
    if (who !== null) log.push(`${who}: ${text}`);
  };
  const view: StoryWindow = {
    talk(who, text, list = []) {
      choices = list;
      note(who, text);
    },
    pick() {},
    note: (title, say) => note(title, say?.join(" ")),
    journal() {},
    ending: note,
    voice: note,
    notice: note,
    prompt() {},
  };
  const story = createStory(sim, valley, {} as HTMLElement, true, undefined, () => view);
  const fight = sim.exports["fight"] as (i: number, tick: number) => bigint;
  const start = (place: number = Place.haverley): void => {
    story.reset();
    sim.solo(0, 1, place, 1);
    sim.step();
    sim.takeCues();
    sim.view(1);
  };
  start();
  return {
    sim,
    valley,
    story,
    log,
    start,
    nav: createNav(sim, valley),
    floats: sim.floats,
    words: sim.words,
    has: (i) => flag(sim, i),
    async step(controls) {
      sim.setControls(controls);
      sim.step();
      sim.view(1);
      sim.takeCues();
      story.update(1 / 60, 0);
    },
    turn: (hour) => valley.command(CommandKind.turnTo, hour),
    near: () => story.near,
    busy: () => story.busy,
    choices: () => choices,
    use: () => story.use(),
    next: (choice) => story.next(choice),
    fight(i, tick) {
      const packed = fight(i, tick);
      const low = Number(packed & 0xffffffffn);
      return {
        x: ((low << 24) >> 24) / 127,
        y: ((low << 16) >> 24) / 127,
        buttons: low >>> 16,
        yaw: (Number((packed >> 32n) & 0xffffn) / 65536) * 2 * Math.PI,
        pitch: 0,
      };
    },
    say: (what) => void (loud && console.log(what)),
    save: () => valley.save(),
    load(save) {
      story.reset();
      sim.solo(0, 1, 0, 1);
      if (!valley.restore(save)) throw new Error("the save is refused");
      sim.step();
      sim.takeCues();
      sim.view(1);
    },
  };
}
