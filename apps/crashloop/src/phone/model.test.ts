import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import type { Said, TalkView } from "../story/view";
import {
  chatOf,
  clockText,
  createAlarm,
  grouped,
  initials,
  keep,
  newBroadcast,
  peopleOrder,
  readingTime,
  replies,
  restingTab,
  unreadIn,
} from "./model";

const said = (n: number, more: Partial<Said> = {}): Said => ({
  n,
  who: "bob",
  text: "no",
  via: "chat",
  clock: n,
  ...more,
});

describe("chatOf", () => {
  test("channels and direct messages", () => {
    expect(chatOf(said(1, { channel: "incidents" }))).toBe("#incidents");
    expect(chatOf(said(1))).toBe("@bob");
    expect(chatOf(said(1, { who: "you", mine: true, dm: "bob" }))).toBe("@bob");
  });
  test("only chat lines have one", () => {
    expect(chatOf(said(1, { via: "page" }))).toBeNull();
    expect(chatOf(said(1, { who: "you", mine: true }))).toBeNull();
  });
});

describe("messages", () => {
  test("keeps the newest, up to the limit", () => {
    const messages: { n: number }[] = [];
    for (let n = 1; n <= 5; n += 1) keep(messages, { n }, 3);
    expect(messages.map((m) => m.n)).toEqual([3, 4, 5]);
  });
  test("counts lines of others after the last read one", () => {
    const messages = [
      { ...said(1), chat: "@bob" },
      { ...said(2), chat: "@bob" },
      { ...said(3, { mine: true }), chat: "@bob" },
      { ...said(4), chat: "#general" },
    ];
    expect(unreadIn(messages, "@bob", 1)).toBe(1);
    expect(unreadIn(messages, "#general", 0)).toBe(1);
  });
  test("groups one person's lines while they are close", () => {
    expect(grouped(said(1), said(2))).toBe(true);
    expect(grouped(undefined, said(2))).toBe(false);
    expect(grouped(said(1), said(2, { who: "dana" }))).toBe(false);
    expect(grouped(said(1), said(900))).toBe(false);
  });
});

const talk = (id: string, matters: boolean, ...options: string[]): TalkView => ({
  id,
  with: "bob",
  matters,
  options: options.map((option) => ({ id: option, say: option })),
});
describe("replies", () => {
  test("what matters comes first", () => {
    const found = replies([talk("chat", false, "hi"), talk("ask", true, "access?")], "bob");
    expect(found.options.map((o) => `${o.talk}/${o.id}`)).toEqual(["ask/access?", "chat/hi"]);
    expect(found).toMatchObject({ matters: true, thinking: false });
  });
  test("thinking while there is nothing to say", () => {
    expect(replies([talk("ask", true)], "bob")).toMatchObject({ thinking: true, options: [] });
    expect(replies([talk("ask", true)], "dana")).toMatchObject({ thinking: false, matters: false });
  });
});

describe("peopleOrder", () => {
  test("matters, then unread, then latest, then as before", () => {
    const order = peopleOrder(["a", "b", "c", "d"], (id) => ({
      matters: id === "d",
      unread: id === "c" ? 2 : 0,
      latest: id === "b" ? 9 : 0,
    }));
    expect(order).toEqual(["d", "c", "b", "a"]);
  });
});

describe("words", () => {
  test("clock, initials and reading time", () => {
    expect(clockText(3 * 3600 + 7 * 60 + 59)).toBe("03:07");
    expect(clockText(86_400 + 60)).toBe("00:01");
    expect(initials("Dana Crumb")).toBe("DC");
    expect(initials("kevin")).toBe("K");
    expect(readingTime("hi")).toBe(3000);
    expect(readingTime("x".repeat(100))).toBe(6000);
  });
  test("a long silence starts a new call or announcement", () => {
    expect(newBroadcast(undefined, 0)).toBe(true);
    expect(newBroadcast(1000, 16_000)).toBe(false);
    expect(newBroadcast(1000, 16_001)).toBe(true);
  });
});

describe("alarm", () => {
  afterEach(() => vi.useRealTimers());
  test("beeps at once and again, at most eight times", () => {
    vi.useFakeTimers();
    const beep = vi.fn();
    const alarm = createAlarm(beep);
    alarm.start();
    expect(beep).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(beep).toHaveBeenCalledTimes(8);
    expect(vi.getTimerCount()).toBe(0);
  });
  test("stops, and starts over", () => {
    vi.useFakeTimers();
    const beep = vi.fn();
    const alarm = createAlarm(beep);
    alarm.start();
    vi.advanceTimersByTime(2500);
    alarm.stop();
    vi.advanceTimersByTime(10_000);
    expect(beep).toHaveBeenCalledTimes(2);
    alarm.start();
    alarm.start();
    expect(vi.getTimerCount()).toBe(1);
  });
});

test("the phone rests on the messenger unless the pager offers something", () => {
  expect([restingTab(false), restingTab(true)]).toEqual(["crumbs", "pager"]);
});
