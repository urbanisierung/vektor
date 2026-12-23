import type { Prop } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";
import { expect, test } from "vite-plus/test";
import { drawingOf } from "../drawing";
import { FORM_OF } from "./forms";
import { screenLook } from "./screens";
import { SIGN_OF } from "./signs";

const props: Prop[] = PACKS.flatMap((pack) => [
  ...(pack.props ?? []),
  ...pack.incidents.flatMap((i) => [
    ...(i.props ?? []),
    ...i.problems.flatMap((p) => p.props ?? []),
  ]),
]);
const of = (kind: string) => props.filter((p) => p.kind === kind);

const ids = (kind: string) => new Set(of(kind).map((p) => p.id));

test("every paper and screen of the game has a drawing with a size", () => {
  for (const kind of ["postit", "letter", "sign", "whiteboard", "screen"])
    for (const prop of of(kind)) {
      const drawing = drawingOf(prop)!;
      expect(drawing.width, prop.id).toBeGreaterThan(0);
      expect(drawing.height, prop.id).toBeGreaterThan(0);
    }
});

test("the tables name only props that exist", () => {
  const [letters, signs] = [ids("letter"), ids("sign")];
  for (const id of Object.keys(FORM_OF)) expect(letters.has(id), id).toBe(true);
  for (const id of Object.keys(SIGN_OF)) expect(signs.has(id), id).toBe(true);
});

test("a screen's words choose its look", () => {
  expect(screenLook("TOAST DAY\n00:58:12")).toBe("countdown");
  expect(screenLook("NOW PLAYING\nElevator")).toBe("player");
  expect(screenLook("ping home: 14 days")).toBe("terminal");
  expect(screenLook("TOAST DREAMS (beta)\n#1: toast")).toBe("app");
});
