/** Silences: who is not told, until when. They are lost with the container. */
import type { Container, Reply } from "../../api";
import type { Json } from "../../util/json";
import { hash } from "../../util/random";
import { answer, page } from "../lib";
import { unix } from "./eval";
import { matcher, matches } from "./parse";
import type { Labels } from "./tsdb";

export const rfc = (t: number): string => new Date(t * 1000).toISOString();
export const hashHex = (text: string): string => hash(text).toString(16).padStart(8, "0");

export interface Silence {
  id: string;
  matchers: { name: string; value: string; isRegex: boolean; isEqual: boolean }[];
  startsAt: number;
  endsAt: number;
  updatedAt: number;
  createdBy: string;
  comment: string;
}

const silencesOf = (c: Container): Map<string, Silence> =>
  (c.memory["silences"] ??= new Map()) as Map<string, Silence>;

export function silencedBy(c: Container, labels: Labels): string[] {
  const now = unix(c.now);
  return [...silencesOf(c).values()]
    .filter(
      (s) =>
        s.startsAt <= now &&
        s.endsAt > now &&
        matches(
          labels,
          s.matchers.map((m) =>
            matcher(
              m.name,
              m.isRegex ? (m.isEqual ? "=~" : "!~") : m.isEqual ? "=" : "!=",
              m.value,
            ),
          ),
        ),
    )
    .map((s) => s.id);
}

const silenceState = (s: Silence, now: number): string =>
  s.endsAt <= now ? "expired" : s.startsAt > now ? "pending" : "active";

const silenceJson = (s: Silence, now: number) => ({
  id: s.id,
  matchers: s.matchers,
  startsAt: rfc(s.startsAt),
  endsAt: rfc(s.endsAt),
  updatedAt: rfc(s.updatedAt),
  createdBy: s.createdBy,
  comment: s.comment,
  status: { state: silenceState(s, now) },
});

function postSilence(c: Container, given: Json): Reply {
  const now = unix(c.now);
  if (!given?.matchers?.length || !given.matchers.every((m: Json) => m.name))
    return answer("invalid silence: at least one matcher required", 400);
  const startsAt = given.startsAt ? Date.parse(given.startsAt) / 1000 : now;
  const endsAt = Date.parse(given.endsAt ?? "") / 1000;
  if (Number.isNaN(endsAt) || endsAt < startsAt)
    return answer("invalid silence: end time must not be before start time", 400);
  if (endsAt < now) return answer("invalid silence: end time can't be in the past", 400);
  const hex = c.memory["ids"] as number | undefined;
  c.memory["ids"] = (hex ?? 0) + 1;
  const part = (n: number): string => hashHex(`${c.pod.metadata.name}/${c.now}/${hex ?? 0}/${n}`);
  const id =
    given.id ??
    `${part(1)}-${part(2).slice(0, 4)}-4${part(3).slice(0, 3)}-a${part(4).slice(0, 3)}-${part(5)}${part(6).slice(0, 4)}`;
  silencesOf(c).set(id, {
    id,
    matchers: given.matchers.map((m: Json) => ({
      name: m.name,
      value: m.value ?? "",
      isRegex: Boolean(m.isRegex),
      isEqual: m.isEqual !== false,
    })),
    startsAt,
    endsAt,
    updatedAt: now,
    createdBy: given.createdBy ?? "",
    comment: given.comment ?? "",
  });
  return answer({ silenceID: id });
}

/** `/api/v2/silences` and `/api/v2/silence/{id}`; undefined for other paths. */
export function silenceApi(
  c: Container,
  method: string,
  at: string,
  given: Json,
): Reply | undefined {
  const now = unix(c.now);
  if (at === "/api/v2/silences" && method === "POST") return postSilence(c, given);
  if (at === "/api/v2/silences")
    return answer([...silencesOf(c).values()].map((s) => silenceJson(s, now)));
  const [, id] = /^\/api\/v2\/silences?\/([^/]+)$/.exec(at) ?? [];
  if (!id) return undefined;
  const silence = silencesOf(c).get(id);
  if (!silence) return answer("", 404);
  if (method !== "DELETE") return answer(silenceJson(silence, now));
  if (silence.endsAt <= now) return answer("silence already expired", 500);
  silence.endsAt = silence.updatedAt = now;
  return page("");
}
