import type { Prop } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";
import { describe, expect, it } from "vite-plus/test";
import { seeded } from "../random";
import { MODELS } from "./index";
import { MODEL_OF } from "./ofprop";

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
