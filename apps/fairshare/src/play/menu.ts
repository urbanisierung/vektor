/** Title, rooms, pause, settings and what a room came to. All on office paper. */
import { isPhone, learned } from "@vektor/shell";
import { doneOf, isOpen, type Kept, nextOf, today } from "../core/keep";
import type { RoomData } from "../core/room";
import { ALL, ROOMS } from "../core/rooms";
import { appealOf } from "../core/rooms/appeals";
import { farewell } from "../core/rooms/wing5";
import type { World } from "../core/world";
import { el } from "./dom";
import { slip } from "./hud";
import { GAME } from "./learn";
import { WINGS } from "./words";

/** What was played: one of the rooms, the last of them, an appeal, the room of the day. */
export type Kind = "room" | "last" | "appeal" | "day";
export interface Menu {
  readonly open: boolean;
  home(): void;
  pause(room: RoomData): void;
  results(world: World, better: boolean, kind: Kind): void;
  close(): void;
}
interface Acts {
  enter(index: number): void;
  /** The room that is the same for all today. */
  today(): void;
  learn(): void;
  keys(): void;
  resume(): void;
  reset(): void;
  leave(): void;
  next(): void;
  again(): void;
  changed(): void;
  pressed(): void;
}
const row = (...nodes: (Node | false)[]): HTMLElement => el("div", { cls: "row" }, ...nodes);
/** Within the par is a stamp of its own. */
const stamp = (room: RoomData, count: number | undefined): string =>
  count === undefined ? "" : count <= room.par ? "Even" : `${count} / ${room.par}`;

export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  let from = (): void => menu.home();
  const button = (text: string, run: () => void, cls = ""): HTMLButtonElement =>
    el("button", { type: "button", cls: `btn ${cls}`.trim(), onclick() { acts.pressed(); run(); } }, text); // prettier-ignore
  const show = (kind: string, ...nodes: (Node | false | null)[]): void => {
    plate.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    plate.scrollTop = 0;
    if (!isPhone()) plate.querySelector<HTMLElement>(".play")?.focus({ preventScroll: true });
  };
  const slider = (name: "sound" | "music" | "look", text: string, least: number, most: number): HTMLElement => // prettier-ignore
    el("label", { cls: "slider" }, text, el("input", { type: "range", min: String(least), max: String(most), step: "0.05", value: String(kept[name]), oninput(e) { kept[name] = Number((e.target as HTMLInputElement).value); acts.changed(); } })); // prettier-ignore
  const settings = (): void => {
    const flip = el("input", { type: "checkbox", checked: kept.invert, onchange() { kept.invert = flip.checked; acts.changed(); } }); // prettier-ignore
    show("", el("h2", {}, "Settings"), slider("sound", "Sound", 0, 1), slider("music", "Music", 0, 1), slider("look", "Speed of the look", 0.2, 3), el("label", { cls: "flip" }, flip, "Mouse up looks down"), row(button("Back", () => from(), "play"))); // prettier-ignore
  };
  const rooms = (): void => {
    const next = nextOf(kept);
    show(
      "wide",
      el("h2", {}, "The rooms"),
      ...WINGS.map(([name, hour], wing) =>
        el(
          "section",
          { cls: "wing" },
          el("h3", {}, name, el("small", {}, hour)),
          el(
            "ol",
            {},
            ...ROOMS.flatMap((room, i) => {
              if (room.wing !== wing) return [];
              const open = isOpen(kept, i);
              const count = kept.best[room.id];
              const b = button("", () => acts.enter(i), `room ${count === undefined ? "" : "done"} ${i === next ? "play" : ""}`); // prettier-ignore
              b.disabled = !open;
              b.append(el("b", {}, String(i + 1)), el("span", {}, open ? room.name : "Later"), el("em", {}, stamp(room, count))); // prettier-ignore
              const more = appealOf(room.id);
              if (count === undefined || more < 0) return [el("li", {}, b)];
              const harder = ALL[ROOMS.length + more]!;
              const taken = kept.best[harder.id];
              const c = button("", () => acts.enter(ROOMS.length + more), `room ${taken === undefined ? "" : "done"}`); // prettier-ignore
              c.append(
                el("b", {}, "+"),
                el("span", {}, harder.name),
                el("em", {}, stamp(harder, taken)),
              );
              return [el("li", {}, b), el("li", {}, c)];
            }),
          ),
        ),
      ),
      row(button("Back", () => from())),
    );
  };
  const more = (): HTMLElement =>
    row(button("Rooms", rooms, "quiet"), button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet")); // prettier-ignore
  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    home() {
      from = menu.home;
      const done = doneOf(kept);
      const at = nextOf(kept);
      const fresh = done === 0;
      const lesson = button("Learn to play", acts.learn, learned(GAME) ? "quiet" : "");
      const text = fresh ? "First room" : done === ROOMS.length ? "From the beginning" : `Room ${at + 1}: ${ROOMS[at]!.name}`; // prettier-ignore
      show(
        "home",
        el("p", { cls: "house" }, "Department of Even Distribution"),
        el("h1", {}, "Fair Share"),
        el(
          "p",
          { cls: "says" },
          "Take size from one thing, give it to another. The sum stays the same.",
        ),
        row(button(text, () => acts.enter(at), "play")),
        row(
          lesson,
          button(
            kept.days[today()] === undefined ? "Room of the day" : "Room of the day, done",
            acts.today,
            "quiet",
          ),
        ),
        more(),
        !fresh && el("p", { cls: "small" }, `${done} of ${ROOMS.length} rooms signed off`),
      );
    },
    pause(room) {
      from = () => menu.pause(room);
      show(
        "",
        el("h2", {}, room.name),
        room.slips?.length ? el("div", { cls: "file" }, ...room.slips.map(slip)) : null,
        row(button("Go on", acts.resume, "play"), button("Room as it was", acts.reset)),
        more(),
        row(button("To the entrance", acts.leave, "quiet")),
      );
    },
    results(world, better, kind) {
      const { room, count } = world;
      const [halm, varga] = ["halm", "varga"].map((id) => world.things.find((t) => t.data.id === id)?.s ?? 0) as [number, number]; // prettier-ignore
      const bye = room.id === "last" ? farewell(halm, varga, world.me.s) : (room.bye ?? []);
      from = () => menu.results(world, better, kind);
      const next = kind === "room";
      const appeal = appealOf(room.id);
      const even = count <= room.par;
      show(
        "done",
        el("p", { cls: `stamp ${even ? "even" : ""}` }, even ? "Even" : "Signed off"),
        el("h2", {}, room.name),
        el("p", {}, `${count} ${count === 1 ? "transfer" : "transfers"}. ${count < room.par ? `Par is ${room.par}: nobody here thought that possible.` : even ? "It cannot be done in fewer, as far as we know." : `It can be done in ${room.par}.`}${better ? " Your best so far." : ""}`), // prettier-ignore
        bye.length > 0 && el("div", { cls: "file" }, ...bye.map(slip)),
        kind === "last" && el("p", { cls: "says" }, "That was the last room. The sum is the same as on your first day. Thank you for your work."), // prettier-ignore
        row(button(next ? "Next, please" : "To the entrance", next ? acts.next : acts.leave, "play"), button("Once more", acts.again)), // prettier-ignore
        kind === "day" && el("p", { cls: "small" }, "Tomorrow there is another."),
        appeal >= 0 && row(button(`An appeal has been lodged: ${ALL[ROOMS.length + appeal]!.name}`, () => acts.enter(ROOMS.length + appeal), "quiet")), // prettier-ignore
        kind !== "day" && kind !== "last" && row(button("Rooms", rooms, "quiet"), next && button("To the entrance", acts.leave, "quiet")), // prettier-ignore
      );
    },
    close() {
      all.hidden = true;
    },
  };
  return menu;
}
