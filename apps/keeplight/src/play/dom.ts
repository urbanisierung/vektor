/** Small helpers for the page. */
type Child = Node | string | null | undefined | false;
type Props<K extends keyof HTMLElementTagNameMap> = {
  [P in keyof HTMLElementTagNameMap[K]]?: HTMLElementTagNameMap[K][P] | undefined;
} & { cls?: string; aria?: Record<string, string>; data?: Record<string, string> };

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props<K> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const { cls, aria, data, ...rest } = props;
  const node = document.createElement(tag);
  Object.assign(node, rest);
  if (cls) node.className = cls;
  for (const [k, v] of Object.entries(aria ?? {})) node.setAttribute(`aria-${k}`, v);
  Object.assign(node.dataset, data);
  node.append(...children.filter((c): c is Node | string => Boolean(c)));
  return node;
}

export const button = (text: string, onclick: () => void, cls = ""): HTMLButtonElement =>
  el("button", { type: "button", cls: `btn ${cls}`.trim(), onclick }, text);

/** "1 lamp", "2 lamps". */
export const many = (n: number, one: string, more = `${one}s`): string =>
  `${n} ${n === 1 ? one : more}`;

/** Copies, and says so on the button for a moment. */
export async function copy(
  text: string,
  from: HTMLButtonElement,
  fallback?: HTMLInputElement | HTMLTextAreaElement,
): Promise<void> {
  const before = from.textContent;
  try {
    await navigator.clipboard.writeText(text);
    from.textContent = "Copied";
  } catch {
    // No right to the clipboard: at least it is selected.
    fallback?.select();
    from.textContent = "Press Ctrl+C";
  }
  setTimeout(() => (from.textContent = before), 1800);
}
