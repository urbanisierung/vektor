import { expect, test } from "vite-plus/test";
import { LESSON_STEPS, lessonText } from "./lesson";

test("in touch mode no key is named", () => {
  for (const step of LESSON_STEPS) {
    const [caps, words] = lessonText(step, true);
    expect([...caps, words].join(" ")).not.toMatch(/\bEsc\b|Mouse|Shift|\b[WASDEBFMX]\b/);
  }
  expect(lessonText("leave", true)[0]).toEqual(["✕"]);
});

test("a keyboard brings the old words back", () => {
  expect(lessonText("leave", false)[0]).toEqual(["Esc", "Esc"]);
});
