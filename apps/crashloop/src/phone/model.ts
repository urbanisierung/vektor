/** What the phone decides, apart from how it looks. */
import type { CharacterId } from "@vektor/incidents";
import type { Said, TalkView } from "../story/view";

export interface Message extends Said {
  /** "#incidents" or "@bob". */
  readonly chat: string;
}

/** The chat that a line belongs to; null when it is not for the messenger. */
export function chatOf(said: Said): string | null {
  if (said.via !== "chat") return null;
  if (said.channel) return `#${said.channel}`;
  const other = said.dm ?? (said.mine ? undefined : said.who);
  return other ? `@${other}` : null;
}

export function keep<T>(list: T[], item: T, most = 300): void {
  list.push(item);
  if (list.length > most) list.splice(0, list.length - most);
}

export const unreadIn = (messages: readonly Message[], chat: string, readUpTo: number): number =>
  messages.filter((m) => m.chat === chat && !m.mine && m.n > readUpTo).length;

/** One person, without a pause of five minutes of the building's clock: one block. */
export const grouped = (before: Said | undefined, line: Said): boolean =>
  before !== undefined &&
  before.who === line.who &&
  before.mine === line.mine &&
  line.clock - before.clock < 300;

export function replies(talks: readonly TalkView[], who: CharacterId) {
  const own = talks
    .filter((talk) => talk.with === who)
    .toSorted((a, b) => Number(b.matters) - Number(a.matters));
  const options = own.flatMap((talk) =>
    talk.options.map((option) => ({ talk: talk.id, ...option })),
  );
  return {
    options,
    matters: own.some((talk) => talk.matters),
    thinking: own.length > 0 && options.length === 0,
  };
}

export function peopleOrder(
  ids: readonly CharacterId[],
  of: (id: CharacterId) => { matters: boolean; unread: number; latest: number },
): CharacterId[] {
  return ids
    .map((id) => ({ id, ...of(id) }))
    .toSorted(
      (a, b) =>
        Number(b.matters) - Number(a.matters) ||
        Number(b.unread > 0) - Number(a.unread > 0) ||
        b.latest - a.latest,
    )
    .map((person) => person.id);
}

/** Where the phone opens: the messenger, unless the pager has an incident to offer. */
export const restingTab = (offering: boolean): "crumbs" | "pager" =>
  offering ? "pager" : "crumbs";

const two = (value: number): string => String(value).padStart(2, "0");

export function clockText(seconds: number): string {
  const minutes = Math.floor(seconds / 60) % (24 * 60);
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
}

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

/** How long a subtitle stays, in milliseconds. */
export const readingTime = (text: string): number => Math.max(3000, 60 * text.length);

/** A call or an announcement after 15 seconds of silence is a new one. Times in milliseconds. */
export const newBroadcast = (last: number | undefined, now: number): boolean =>
  last === undefined || now - last > 15_000;

/** The pager's noise: at once, then every 2.5 seconds, eight times at most. */
export function createAlarm(beep: () => void) {
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = (): void => {
    clearInterval(timer);
    timer = undefined;
  };
  return {
    start(): void {
      stop();
      let left = 7;
      beep();
      timer = setInterval(() => {
        beep();
        if (--left === 0) stop();
      }, 2500);
    },
    stop,
  };
}
