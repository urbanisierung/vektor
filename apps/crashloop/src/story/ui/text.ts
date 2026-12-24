/** The packs' little markup, `code` and **bold**, as nodes. */
import { el } from "../../dom";

export interface Span {
  kind: "plain" | "code" | "bold";
  text: string;
}

export function spans(text: string): Span[] {
  return text
    .split(/(`[^`]+`|\*\*[^*]+\*\*)/)
    .filter((part) => part !== "")
    .map((part) => {
      if (part.length > 2 && part.startsWith("`") && part.endsWith("`"))
        return { kind: "code", text: part.slice(1, -1) };
      if (part.length > 4 && part.startsWith("**") && part.endsWith("**"))
        return { kind: "bold", text: part.slice(2, -2) };
      return { kind: "plain", text: part };
    });
}

export const rich = (text: string): (Node | string)[] =>
  spans(text).map(({ kind, text: inner }) =>
    kind === "plain" ? inner : el(kind === "code" ? "code" : "strong", "", inner),
  );
