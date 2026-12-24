/** Sixty thousand people. */
import type { Part, Stage } from "../part";
import type { Seats } from "./seats";

export function createFans(_stage: Stage, seats: Promise<Seats>): Part {
  return {
    async settle() {
      await seats;
    },
    update() {},
  };
}
