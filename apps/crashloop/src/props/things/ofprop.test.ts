import type { Prop } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";
import { describe, expect, it } from "vite-plus/test";
import { drawingOf } from "../drawing";
import { seeded } from "../random";
import { MODELS } from "./index";
import { MODEL_OF, modelFor } from "./ofprop";

const props: Prop[] = PACKS.flatMap((p) => [
  ...(p.props ?? []),
  ...p.incidents.flatMap((i) => [...(i.props ?? []), ...i.problems.flatMap((q) => q.props ?? [])]),
]).filter((p) => p.kind === "thing" || p.kind === "food");

describe("MODEL_OF", () => {
  it("knows every thing and food of the packs", () => {
    expect(props.filter((p) => !MODEL_OF[p.id]).map((p) => p.id)).toEqual([]);
  });

  it("names no prop that is gone", () => {
    const ids = new Set(props.map((p) => p.id));
    expect(Object.keys(MODEL_OF).filter((id) => !ids.has(id))).toEqual([]);
  });

  for (const { id, text, picture } of props)
    it(id, () => {
      const model = MODELS[MODEL_OF[id]!]!.make({
        random: seeded(id),
        ...(text && { text }),
        ...(picture && { picture }),
      });
      expect(model.size.every((s) => Number.isFinite(s) && s > 0)).toBe(true);
    });
});

const unknown = (id: string, kind: Prop["kind"], more: Partial<Prop> = {}): Prop =>
  ({ id, kind, place: "desk", ...more }) as Prop;
const size = (p: Prop): string => JSON.stringify(modelFor(p).size);

describe("a prop that nobody knows", () => {
  it("is found by the words of its id, text or inspect", () => {
    const duck = JSON.stringify(MODELS["duck"]!.make({ random: seeded("x") }).size);
    expect(size(unknown("zz-rubber-duck", "thing"))).toBe(duck);
    expect(size(unknown("zz-9", "thing", { inspect: "A rubber duck." }))).toBe(duck);
  });

  it("is a labelled box when nothing fits, whatever its id", () => {
    for (const id of ["zz-qqq", "constructor", "toString", ""]) {
      const model = modelFor(unknown(id, "food"));
      expect(model.sheets.length, id).toBeGreaterThan(0);
      expect(
        model.size.every((s) => s > 0),
        id,
      ).toBe(true);
    }
  });

  it("is a mug with a print when it is a mug", () => {
    expect(modelFor(unknown("zz-mug", "mug", { text: "HI" })).sheets.length).toBeGreaterThan(0);
  });

  it("gets a drawing for every kind of paper", () => {
    const kinds = ["poster", "sticker", "mug", "postit", "letter", "sign", "whiteboard", "screen"];
    for (const kind of kinds)
      for (const id of ["zz-new", "constructor"])
        expect(drawingOf(unknown(id, kind as Prop["kind"]))!.width, kind).toBeGreaterThan(0);
  });
});
