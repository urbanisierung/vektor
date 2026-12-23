/** `amtool alert` and `amtool silence`, inside the Alertmanager container. */
import type { Container, Output } from "../../api";
import type { Json } from "../../util/json";
import { err, goError, out, parseUrl } from "../lib";
import { unix } from "./eval";
import { duration } from "./lex";

interface Given {
  words: string[];
  flags: Record<string, string>;
}
const SHORT: Record<string, string> = {
  c: "comment",
  d: "duration",
  a: "author",
  o: "output",
  q: "quiet",
};

function split(args: readonly string[]): Given {
  const given: Given = { words: [], flags: {} };
  for (let i = 0; i < args.length; i++) {
    const [, long, short, inline] = /^(?:--([\w.]+)|-(\w))(?:=(.*))?$/s.exec(args[i]!) ?? [];
    const name = long ?? (short && (SHORT[short] ?? short));
    if (!name) given.words.push(args[i]!);
    else if (/^(quiet|expired|silenced|active)$/.test(name)) given.flags[name] = inline ?? "true";
    else given.flags[name] = inline ?? args[++i] ?? "";
  }
  return given;
}

interface Matching {
  name: string;
  value: string;
  isRegex: boolean;
  isEqual: boolean;
}

/** A first word without "=" is the alertname. */
function matchers(words: readonly string[]): Matching[] {
  return words.map((w, i) => {
    const [, name, op, raw] = /^(\w+)(=~|!~|!=|=)(.*)$/s.exec(w) ?? [];
    if (!name && i > 0) throw new Error(`bad matcher format: ${w}`);
    const value = (raw ?? w).replace(/^"(.*)"$/s, "$1");
    return {
      name: name ?? "alertname",
      value,
      isRegex: Boolean(op?.endsWith("~")),
      isEqual: !op?.startsWith("!"),
    };
  });
}

const holds = (labels: Record<string, string>, all: readonly Matching[]): boolean =>
  all.every((m) => {
    const has = labels[m.name] ?? "";
    const yes = m.isRegex ? new RegExp(`^(?:${m.value})$`).test(has) : has === m.value;
    return yes === m.isEqual;
  });

/** Columns, two spaces between them. */
function table(rows: string[][]): string {
  const width = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)) + 2);
  return rows.map((r) => `${r.map((cell, i) => cell.padEnd(width[i]!)).join("")}\n`).join("");
}

const when = (time: string): string => `${time.slice(0, 19).replace("T", " ")} UTC`;
const written = (m: Json): string =>
  `${m.name}${m.isEqual ? (m.isRegex ? "=~" : "=") : m.isRegex ? "!~" : "!="}"${m.value}"`;

export function amtool(c: Container, args: readonly string[]): Output {
  const { words, flags } = split(args);
  const server = flags["alertmanager.url"] ?? "http://localhost:9093";
  const at = parseUrl(server);
  if (!at) return err(`amtool: error: invalid alertmanager url "${server}"\n`);
  const ask = (method: string, path: string, body?: unknown): { status: number; body: Json } => {
    const reply = c.dial(at.host, at.port, {
      protocol: "http",
      method,
      path,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    if (reply.error !== undefined)
      throw new Error(`Get "${server}${path}": ${goError(reply, at.host, at.port)}`);
    return { status: reply.status, body: reply.body ? JSON.parse(reply.body) : "" };
  };
  const [command = "", verb = ""] = words;
  try {
    if (command === "alert") {
      const rest = words.slice(verb === "query" ? 2 : 1);
      if (verb === "add") {
        const labels = Object.fromEntries(matchers(rest).map((m) => [m.name, m.value]));
        ask("POST", "/api/v2/alerts", [{ labels }]);
        return out("");
      }
      const wanted = matchers(rest);
      const found = (ask("GET", "/api/v2/alerts").body as Json[]).filter(
        (a) => a.status.state === "active" && holds(a.labels, wanted),
      );
      return out(
        table([
          ["Alertname", "Starts At", "Summary", "State"],
          ...found.map((a) => [
            a.labels.alertname ?? "",
            when(a.startsAt),
            a.annotations.summary ?? "",
            a.status.state,
          ]),
        ]),
      );
    }
    if (command === "silence" && verb === "add") {
      const wanted = matchers(words.slice(2));
      if (!wanted.length) return err("amtool: error: no matchers specified\n");
      if (!flags["comment"]) return err("amtool: error: comment required by config\n");
      const length = duration(flags["duration"] ?? "1h");
      if (length === undefined)
        return err(`amtool: error: unknown unit in duration "${flags["duration"]}"\n`);
      const now = unix(c.now);
      const reply = ask("POST", "/api/v2/silences", {
        matchers: wanted,
        startsAt: new Date(now * 1000).toISOString(),
        endsAt: new Date((now + length) * 1000).toISOString(),
        createdBy: flags["author"] ?? "root",
        comment: flags["comment"],
      });
      if (reply.status >= 300) return err(`amtool: error: ${reply.body}\n`);
      return out(`${reply.body.silenceID}\n`);
    }
    if (command === "silence" && verb === "expire") {
      for (const id of words.slice(2)) {
        const { status } = ask("DELETE", `/api/v2/silence/${id}`);
        if (status >= 300)
          return err(`amtool: error: [DELETE /silence/{silenceID}][${status}] deleteSilence\n`);
      }
      return out("");
    }
    if (command === "silence") {
      const wanted = matchers(words.slice(verb === "query" ? 2 : 1));
      const state = flags["expired"] ? "expired" : "active";
      const found = (ask("GET", "/api/v2/silences").body as Json[]).filter(
        (s) =>
          s.status.state === state &&
          wanted.every((w) => s.matchers.some((m: Json) => written(m) === written(w))),
      );
      if (flags["quiet"]) return out(found.map((s) => `${s.id}\n`).join(""));
      return out(
        table([
          ["ID", "Matchers", "Ends At", "Created By", "Comment"],
          ...found.map((s) => [
            s.id,
            s.matchers.map(written).join(" "),
            when(s.endsAt),
            s.createdBy,
            s.comment,
          ]),
        ]),
      );
    }
  } catch (error) {
    return err(`amtool: error: ${(error as Error).message}\n`);
  }
  return err(`amtool: error: expected command but got "${command}"\n`);
}
