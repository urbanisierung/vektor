/** What the voice at the foot of the screen says about a beat. */
import type { Case } from "../rules/bpmn";
import type { Event } from "../rules/play";
import type { Session } from "../rules/session";
import { liveOf } from "../rules/session";
import { ITEMS } from "../look/icons";

export function tell(c: Case, before: Session, after: Session, events: Event[]): string {
  const live = liveOf(before);
  const lines: string[] = [];
  const textOf = (id: string): string => {
    const node = c.nodes.get(id)!;
    const lacks = node.needs.filter((i) => !before.state.bag[node.pool]!.includes(i));
    const nothing =
      node.kind === "task" && node.gives.length && lacks.length
        ? ` You lack: ${lacks.map((i) => ITEMS[i]!.toLowerCase()).join(" and ")}.`
        : "";
    return node.text + nothing;
  };
  for (const e of events) {
    if (e.type === "arrive" && e.token === live) lines.push(textOf(e.node));
    if (e.type === "snatch" && e.token === live) lines.push(c.nodes.get(e.to)!.text);
    if (e.type === "signal")
      lines.push(
        e.heard.length
          ? "The bell rings, and in the dark hall somebody hears it."
          : "The bell rings through an empty hall. Nobody is there yet to hear it.",
      );
    if (e.type === "split")
      return "You are two now. Play this one as far as it goes. Then change over: time goes back, and you play the other beside your own recording.";
    if (e.type === "join") return "Both are here. The gateway opens, and you are one again.";
  }
  const said = lines.filter(Boolean);
  if (said.length) return said.slice(-2).join(" ");
  // Nothing about the player: then what the others do.
  for (const e of events.toReversed())
    if (e.type === "arrive" && after.state.others.some((t) => t.id === e.token)) {
      const text = textOf(e.node);
      if (text) return text;
    }
  return "";
}
