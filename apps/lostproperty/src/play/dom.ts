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
