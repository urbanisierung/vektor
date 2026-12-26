import { describe, expect, test } from "vite-plus/test";
import { islandsOf, keepIds, paste, sums } from "./set";

const pairs = (text: string): string[][] =>
  paste(text).cards.map((c) => [c.front, c.back, ...(c.hint ? [c.hint] : [])]);

describe("pasting", () => {
  test("two columns out of a spreadsheet, with a hint in a third one", () => {
    expect(pairs("der Hund\tdog\ndie Katze\tcat\tmeows\r\n")).toEqual([
      ["der Hund", "dog"],
      ["die Katze", "cat", "meows"],
    ]);
  });

  test("a cell with quotes, a separator and a line break", () => {
    expect(pairs('"a; b";"say ""hi"""\n"two\nlines";x')).toEqual([
      ["a; b", 'say "hi"'],
      ["two\nlines", "x"],
    ]);
  });

  test("a quote that is only a quote", () => {
    expect(pairs('"no" in German\tnein\nyes\tja')).toEqual([
      ['"no" in German', "nein"],
      ["yes", "ja"],
    ]);
  });

  test.each([
    ["Paris - France\nRome - Italy"],
    ["Paris = France\nRome = Italy"],
    ["Paris: France\nRome: Italy"],
    ["Paris,France\nRome,Italy"],
    ["| City | Land |\n|---|:--|\n| Paris | France |\n| Rome | Italy |"],
  ])("other separators: %s", (text) => {
    expect(pairs(text).slice(-2)).toEqual([
      ["Paris", "France"],
      ["Rome", "Italy"],
    ]);
  });

  test("Anki's text export: its head and HTML go", () => {
    expect(pairs("#separator:tab\n#html:true\n<b>eau</b>\twater<br>drink &amp; wash")).toEqual([
      ["eau", "water drink & wash"],
    ]);
  });

  test("less than and greater than signs are no HTML", () => {
    expect(pairs("3 < 5\ttrue\n5 < 3\tfalse")[0]).toEqual(["3 < 5", "true"]);
  });

  test("a head, doubles, and lines without an answer", () => {
    const { cards, skipped } = paste("Question\tAnswer\na\t1\na\t1\nalone\nb\t2");
    expect(cards.map((c) => c.front)).toEqual(["a", "b"]);
    expect(skipped).toEqual(["alone"]);
  });

  test("a rule makes sums, each once", () => {
    expect(sums("{2-3} x {2-3}")).toEqual([
      ["2 × 2", "4"],
      ["2 × 3", "6"],
      ["3 × 3", "9"],
    ]);
    expect(sums("{2-3} : {4-4}")).toEqual([
      ["8 ÷ 4", "2"],
      ["12 ÷ 4", "3"],
    ]);
    expect(sums("{1-2} - {1-2}")).toEqual([
      ["1 − 1", "0"],
      ["2 − 1", "1"],
      ["2 − 2", "0"],
    ]);
    expect(sums("2 x 3")).toBeNull();
    expect(paste("{2-12} × {2-12}\n7 x 8\t56").cards).toHaveLength(67);
  });

  test("nothing at all", () => {
    expect(paste(" \n")).toEqual({ cards: [], skipped: [] });
  });
});

test("cards with the same question keep their id and picture", () => {
  const old = [{ id: "one", front: "a", back: "1", picture: "data:x" }];
  const [a, b] = keepIds(old, paste("a\t2\nb\t3").cards);
  expect(a).toMatchObject({ id: "one", back: "2", picture: "data:x" });
  expect(b!.id).not.toBe("one");
});

test("a large set takes more islands", () => {
  expect([1, 40, 41, 100].map(islandsOf)).toEqual([1, 1, 2, 3]);
});
