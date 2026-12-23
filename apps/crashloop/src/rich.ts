/** The little markup of messages: `code` and **bold**. Builds nodes, never HTML. */
import { el } from "./dom";

export interface Token {
  readonly kind: "text" | "code" | "bold";
  readonly text: string;
}

const MARKS = /`([^`\n]+)`|\*\*((?:`[^`\n]*`|(?!\*\*)[^`\n])+)\*\*/g;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of text.matchAll(MARKS)) {
    if (match.index > end) tokens.push({ kind: "text", text: text.slice(end, match.index) });
    const code = match[1];
    tokens.push(
      code === undefined ? { kind: "bold", text: match[2] ?? "" } : { kind: "code", text: code },
    );
    end = match.index + match[0].length;
  }
  if (end < text.length) tokens.push({ kind: "text", text: text.slice(end) });
  return tokens;
}

export function rich(text: string): (Node | string)[] {
  return tokenize(text).map((token) => {
    if (token.kind === "text") return token.text;
    if (token.kind === "code") return el("code", "", token.text);
    return el("strong", "", ...rich(token.text));
  });
}
