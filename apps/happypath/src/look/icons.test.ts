import { expect, test } from "vite-plus/test";
import { CASES, loadCase } from "../cases";
import { iconSvg, ITEMS } from "./icons";

test("every thing in a case has a picture and a name", () => {
  for (const id of CASES)
    for (const node of loadCase(id).nodes.values())
      for (const item of [...node.gives, ...node.takes, ...node.sends]) {
        expect(ITEMS[item], item).toBeTruthy();
        expect(iconSvg(item), item).toMatch(/d="M/);
      }
});
