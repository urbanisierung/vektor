import { expect, test } from "vite-plus/test";
import { furnishingBody } from "./bodies";
import { STAGE } from "./stage";

const BARE = new Set(["monitor", "laptop", "whiteboardframe", "rollingboard"]);

test("no monitor is dark and no board is blank, and no room has the same one twice", () => {
  for (const [area, list] of Object.entries(STAGE)) {
    const seen = new Set<string>();
    for (const f of list.filter((x) => BARE.has(x.model))) {
      expect(f.screen, `${area}/${f.name}`).toBeDefined();
      expect(seen.has(f.screen!), `${area}/${f.name} shows ${f.screen} again`).toBe(false);
      seen.add(f.screen!);
      expect(furnishingBody(f).model!.sheets).toHaveLength(1);
    }
  }
});
