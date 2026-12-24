import { describe, expect, it } from "vite-plus/test";
import { escape } from "./escape";

describe("Escape", () => {
  it("puts the tool down first, then the panel, then opens the menu", () => {
    expect(escape(true, true)).toBe("tool");
    expect(escape(false, true)).toBe("panel");
    expect(escape(false, false)).toBe("menu");
  });
});
