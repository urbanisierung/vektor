import { Kit, type Model } from "@vektor/hudson/landmarks/model";

type Stuff = Parameters<Kit["near"]>[0];
/** Stone that glows evenly, and the same that only glimmers. */
const DIMMER: Partial<Record<Stuff, Stuff>> = {
  floodStone: "floodRing",
  floodStoneMid: "floodRingDim",
  floodStoneDim: "floodRingDim",
  floodCream: "floodRingPale",
  floodMarble: "floodRingMarble",
};
/** Metres: from here on real floodlights shine on a landmark, and its near shape is drawn. */
export const LIT = 520;

/**
 * The model for real floodlights, see `../floodlights.ts`: near by its walls only glimmer. From afar, without the lights, they glow as
 * before. So what a model has for `both` is built twice.
 */
export const relit = (model: Model): Model => ({
  ...model,
  far: LIT,
  build(kit) {
    const nowhere = new Kit();
    const part = (one: Partial<Pick<Kit, "near" | "far" | "both">>): Kit =>
      Object.assign(Object.create(kit) as Kit, { near: nowhere.near, far: nowhere.far }, one);
    const near: Kit["near"] = (stuff) => kit.near(DIMMER[stuff] ?? stuff);
    model.build(part({ near, both: near }));
    model.build(part({ far: kit.far, both: kit.far }));
  },
});
