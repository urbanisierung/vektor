import { expect, test } from "vite-plus/test";
import { MOST, parseCards } from "./postcards";

const good = { picture: "data:image/jpeg;base64,/9j/4AAQ=", title: "Paper Lane", day: 4 };
test("cards come back as they were", () => {
  expect(parseCards(JSON.stringify([good]))).toEqual([good]);
});
test("what is not a small JPEG with a title is left out", () => {
  const bad = [
    { ...good, picture: "https://example.org/a.jpg" },
    { ...good, picture: 'data:image/jpeg;base64,"><script>' },
    { ...good, picture: "data:image/svg+xml;base64,AAAA" },
    { ...good, day: -1 },
    { ...good, title: 7 },
    null,
    "x",
  ];
  expect(parseCards(JSON.stringify([...bad, good]))).toEqual([good]);
  expect(parseCards("{")).toEqual([]);
  expect(parseCards('{"a":1}')).toEqual([]);
  expect(parseCards(JSON.stringify(Array.from({ length: 40 }, () => good))).length).toBe(MOST);
});
