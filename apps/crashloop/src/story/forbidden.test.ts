import type { Problem } from "@vektor/incidents";
import { expect, test } from "vite-plus/test";
import { whoGrants } from "./forbidden";
import type { TalkView } from "./view";

const problem = {
  talks: [
    { id: "chat", with: "dana", options: [{ id: "hi", say: "Hi", reply: [] }] },
    {
      id: "key",
      with: "bob",
      options: [
        {
          id: "ask",
          say: "?",
          reply: [],
          // The format's own field name.
          // oxlint-disable-next-line unicorn/no-thenable
          then: [{ id: "please", say: "!", reply: [], grants: [{ role: "edit" }] }],
        },
      ],
    },
  ],
} as unknown as Problem;
const open = (id: string, who: string, option: string): TalkView => ({
  id,
  with: who,
  matters: true,
  options: [{ id: option, say: "" }],
});

test("a talk that still has something to give names its person", () => {
  expect(whoGrants(problem, [open("chat", "dana", "hi"), open("key", "bob", "ask")])).toBe("bob");
  expect(whoGrants(problem, [open("key", "bob", "please")])).toBe("bob");
});

test("nobody, when it was given or there is nothing to give", () => {
  expect(whoGrants(problem, [open("chat", "dana", "hi")])).toBeUndefined();
  expect(whoGrants(undefined, [])).toBeUndefined();
});
