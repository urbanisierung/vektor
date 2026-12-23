import { describe, expect, it } from "vite-plus/test";
import { seeded } from "../random";
import { framed } from "./hosts";
import { MODELS } from "./index";

/** The faces other props are put on. */
const FACES: Readonly<Record<string, readonly string[]>> = {
  signstand: ["sheet"],
  easel: ["board"],
  pedestal: ["top"],
  lectern: ["top"],
  vitrine: ["inside"],
  workbench: ["top"],
  desk: ["top"],
  wirebasket: ["inside"],
  lettertray: ["top"],
  sideboard: ["top", "front"],
  servicetrolley: ["screen"],
  hookrack: ["hooks"],
  pictureframe: ["picture"],
  windowsill: ["top"],
  lacetable: ["top"],
  rollingboard: ["board"],
  fridge: ["door", "top"],
  counter: ["top"],
};

describe("hosts", () => {
  for (const [name, faces] of Object.entries(FACES))
    it(name, () => {
      const model = MODELS[name]!.make({ random: seeded(name) });
      expect(model.faces?.map((f) => f.name)).toEqual(faces);
    });

  it("gives the sign stand room for a whole A4 sheet", () => {
    const [face] = MODELS["signstand"]!.make({ random: seeded("s") }).faces!;
    expect([face!.width, face!.height]).toEqual([0.21, 0.297]);
    expect(face!.at[1]).toBeGreaterThan(1.1);
  });

  it("frames a drawing of any size", () => {
    for (const [w, h] of [
      [0.1, 0.15],
      [0.9, 0.6],
    ] as const) {
      const frame = framed(w, h);
      expect(frame.faces![0]).toMatchObject({ name: "picture", width: w, height: h });
      expect(frame.size[0]).toBeGreaterThan(w);
      expect(frame.size[1]).toBeGreaterThan(h);
    }
  });
});
