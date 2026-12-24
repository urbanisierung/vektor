import { expect, test } from "vite-plus/test";
import { diff, insertWord, normalise, wordAt } from "./words";

test("undoes what a phone's keyboard does to a command", () => {
  expect(normalise("get —all – ‘a’ “b” … x\u00a0y")).toBe(`get --all -- 'a' "b" ... x y`);
});

test("finds the word under a finger", () => {
  const line = 'Error: pod "web-1" (nginx:1.27), see deploy/web.';
  const at = (text: string): string | undefined => wordAt(line, line.indexOf(text))?.word;
  expect(at("rror")).toBe("Error");
  expect(at("eb-1")).toBe("web-1");
  expect(at("nginx")).toBe("nginx:1.27");
  expect(at("deploy")).toBe("deploy/web");
  expect(wordAt(line, line.indexOf("deploy") + 3)?.start).toBe(line.indexOf("deploy"));
  expect(wordAt(line, 6)).toBeNull();
  expect(wordAt(line, 200)).toBeNull();
});

test("puts a word into the line with the spaces it needs", () => {
  expect(insertWord("", 0, "web")).toEqual({ text: "web ", cursor: 4 });
  expect(insertWord("logs", 4, "web")).toEqual({ text: "logs web ", cursor: 9 });
  expect(insertWord("logs  -f", 5, "web")).toEqual({ text: "logs web -f", cursor: 9 });
  // The value of `name=` and the name behind a `deploy/` follow at once.
  expect(insertWord("image web=", 10, "nginx:2")).toEqual({
    text: "image web=nginx:2 ",
    cursor: 18,
  });
  expect(insertWord("logs deploy/", 12, "web")).toEqual({ text: "logs deploy/web ", cursor: 16 });
});

test("tells what was typed into a field", () => {
  expect(diff("kub", "kube")).toEqual({ removed: 0, added: "e" });
  expect(diff("kube", "kub")).toEqual({ removed: 1, added: "" });
  expect(diff("abc", "aXc")).toEqual({ removed: 1, added: "X" });
});
