import { expect, test, vi } from "vite-plus/test";
import { codeFrom, createParty, type PartyState } from "./party";

const page = (href: string) => ({
  href,
  show(next: string) {
    this.href = next;
  },
});
const packet = (body: unknown): Uint8Array => {
  const text = new TextEncoder().encode(JSON.stringify(body));
  return new Uint8Array([0x90, ...text]);
};
const state = (more: Partial<PartyState>): PartyState => ({
  code: "ABC234",
  you: 0,
  host: 0,
  round: 0,
  playing: false,
  mode: 0,
  least: 1,
  seats: 8,
  members: [{ place: 0, here: true, name: "Ada" }],
  ...more,
});
const SNAPSHOT = new Uint8Array([0x82, 1]);

function setup(href = "https://a.test/tag/play/index.html?tier=low&room=ABC234&offline") {
  const sim = { receive: vi.fn(), disconnect: vi.fn() };
  const where = page(href);
  const party = createParty(sim, where);
  const sent: number[][] = [];
  party.opened({ send: (p) => void sent.push([...p]) });
  return { sim, where, party, sent };
}

test("a code is read from what people type and paste", () => {
  expect(codeFrom(" abc-234 ")).toBe("ABC234");
  expect(codeFrom("https://a.test/play/?server=x&room=ABC234#a")).toBe("ABC234");
  for (const bad of ["", "ABC23", "ABC2345", "ABC230", "ABC23\u00e9"])
    expect(codeFrom(bad)).toBeNull();
});

test("a link leads into its room and shows nothing else of the page", () => {
  const { party, where } = setup();
  expect(party.code).toBe("ABC234");
  expect(party.link).toBe("https://a.test/tag/play/?room=ABC234");
  expect(party.address("/ws/tag")).toMatch(/^\/ws\/tag\?room=ABC234&key=[0-9a-f]{32}$/);
  party.leave();
  expect(where.href).not.toContain("room=");
  expect(where.href).toContain("tier=low");
  expect(party.address("/ws/tag")).toBe("/ws/tag");
});

test("a room of one's own gets a code that the server takes", () => {
  const { party, where } = setup("https://a.test/play/");
  expect(party.code).toBeNull();
  party.create();
  expect(codeFrom(party.code!)).toBe(party.code);
  expect(where.href).toBe(`https://a.test/play/?room=${party.code}`);
});

test("the sim hears the server only during a match, and each match starts from nothing", () => {
  const { sim, party } = setup();
  party.receive(SNAPSHOT);
  expect(sim.receive).not.toHaveBeenCalled();
  party.receive(packet(state({ playing: true, round: 1 })));
  party.receive(SNAPSHOT);
  expect(sim.receive).toHaveBeenCalledTimes(1);
  expect(sim.disconnect).not.toHaveBeenCalled();
  // The state in between was lost.
  party.receive(packet(state({ playing: true, round: 2 })));
  expect(sim.disconnect).toHaveBeenCalledTimes(1);
  party.receive(packet(state({ round: 2 })));
  expect(sim.disconnect).toHaveBeenCalledTimes(2);
  party.receive(SNAPSHOT);
  expect(sim.receive).toHaveBeenCalledTimes(1);
});

test("listeners hear of changes only", () => {
  const { party } = setup();
  const heard = vi.fn();
  party.onChange(heard);
  party.receive(packet(state({})));
  party.receive(packet(state({})));
  expect(heard).toHaveBeenCalledTimes(1);
  expect(party.isHost).toBe(true);
  party.receive(packet(state({ host: 1 })));
  expect(heard).toHaveBeenCalledTimes(2);
  expect(party.isHost).toBe(false);
});

test("who is removed is out, and commands go as bytes", () => {
  const { party, sent } = setup();
  party.chooseMode(2);
  party.start();
  expect(sent).toEqual([
    [0x40, 3, 2],
    [0x40, 1, 0],
  ]);
  party.receive(packet({ gone: "removed" }));
  expect(party.removed).toBe(true);
  expect(party.code).toBeNull();
});

test("outside a private room everything is the sim's", () => {
  const { sim, party } = setup("https://a.test/play/");
  party.receive(SNAPSHOT);
  expect(sim.receive).toHaveBeenCalledTimes(1);
});
