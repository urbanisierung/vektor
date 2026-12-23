/** The little markup of messages: `code`, **bold** and *sighs*. Builds nodes, never HTML. */
import { el } from "./dom";

export interface Token {
  readonly kind: "text" | "code" | "bold" | "italic";
  readonly text: string;
}

const MARKS =
  /`([^`\n]+)`|\*\*((?:`[^`\n]*`|(?!\*\*)[^`\n])+)\*\*|(?<![*\w])\*([^*`\s](?:[^*`\n]*[^*`\s])?)\*(?![*\w])/g;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of text.matchAll(MARKS)) {
    if (match.index > end) tokens.push({ kind: "text", text: text.slice(end, match.index) });
    const [, code, bold, italic] = match;
    if (code !== undefined) tokens.push({ kind: "code", text: code });
    else if (bold !== undefined) tokens.push({ kind: "bold", text: bold });
    else tokens.push({ kind: "italic", text: italic! });
    end = match.index + match[0].length;
  }
  if (end < text.length) tokens.push({ kind: "text", text: text.slice(end) });
  return tokens;
}

export function rich(text: string): (Node | string)[] {
  return tokenize(text).map((token) => {
    if (token.kind === "text") return token.text;
    if (token.kind === "code") return el("code", "", token.text);
    if (token.kind === "italic") return el("em", "", token.text);
    return el("strong", "", ...rich(token.text));
  });
}
