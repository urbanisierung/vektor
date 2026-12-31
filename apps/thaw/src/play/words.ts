/** Short words that come when they are of use, and go. */
import { HOUR } from "../core/tuning";
import type { World } from "../core/world";
import { KEYS, type With } from "./hands";
import { keyLabels } from "@vektor/shell";

const [E, K, J] = [KEYS.ember, KEYS.parry, KEYS.thrust].map((k) => keyLabels([k[0]])[0]!) as [string, string, string]; // prettier-ignore
const NAMES = {
  ember: { keys: E, pad: "Y", touch: "Ember" },
  parry: { keys: K, pad: "B", touch: "Parry" },
  thrust: { keys: J, pad: "X", touch: "Thrust" },
} as const;
/** How often a word has been said, by its place in this list. */
export class Words {
  private said = new Map<string, number>();
  private now = "";
  /** What helps right now, or null. Each is said on three occasions at most, unless it is urgent. */
  next(world: World, by: With): string | null {
    const [id, text] = this.find(world, by);
    if (id !== this.now) {
      this.now = id;
      if (id) this.said.set(id, (this.said.get(id) ?? 0) + 1);
    }
    return id && (this.said.get(id) ?? 0) <= 3 ? text : null;
  }
  private find(world: World, by: With): readonly [string, string] {
    const { hero, run, hall } = world;
    if (hero.state === "lost" || hero.state === "leave") return NOTHING;
    const foe = world.foes[world.against];
    if (foe) {
      if (foe.doing === "kneel") return ["kneel", KNEEL[by]];
      if (foe.shield) return ["shield", SHIELD[by]];
      return ["fence", FENCE[by]];
    }
    if (hero.state === "rest") return ["rest", "The hour goes by. Let go to stand up."];
    if (run.runs && world.minute > HOUR - 5) return ["late", "The palace is coming down."];
    if (hero.state === "melt") return NOTHING;
    const at = world.near();
    const kind = hall.things[at]?.kind;
    if (kind === "guest") return ["guest", GUEST[by]];
    if (kind === "eskil") return ["eskil", ESKIL[by]];
    if (at >= 0 && kind !== undefined) return ["melt", ICE[by]];
    if (run.ember < 0.12) return ["ember", "The ember is low. Find a brazier."];
    if (run.warmth < 0.4) return ["cold", "She is cold. Stand by a fire."];
    const fire = hall.things[world.hearth];
    if (run.runs && fire && Math.abs(fire.x + 0.5 - hero.x) < 1.2 && Math.abs(fire.y - hero.y) < 0.5 && world.minute < HOUR - 2) return ["sit", SIT[by]]; // prettier-ignore
    return NOTHING;
  }
}
const NOTHING = ["", ""] as const;
type By = Record<With, string>;
const say = (what: (n: (name: keyof typeof NAMES) => string) => string): By => ({
  keys: what((n) => NAMES[n].keys),
  pad: what((n) => NAMES[n].pad),
  touch: what((n) => NAMES[n].touch),
});
const FENCE = say((n) => `${n("parry")} as the blow falls, then ${n("thrust")}.`);
const SHIELD = say(
  (n) => `The shield is ice. ${n("parry")} his blow, or hold ${n("ember")} to it.`,
);
const KNEEL = say((n) => `He yields. Hold ${n("ember")} to melt his blade and spare him, or ${n("thrust")}.`); // prettier-ignore
const GUEST = say((n) => `Somebody is in there. Hold ${n("ember")}.`);
const ESKIL = say((n) => `Eskil. Hold ${n("ember")}.`);
const ICE = say((n) => `Thin ice. Hold ${n("ember")}.`);
const SIT = say((n) => `Hold ${n("ember")} by the fire to let the hour go by.`);
