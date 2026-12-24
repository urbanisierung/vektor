/** The part of the page that the on-screen keyboard leaves free, as CSS variables on the root. */
export function followViewport(
  root: HTMLElement,
  win: Window = window,
  changed: () => void = () => {},
): () => void {
  const visual = win.visualViewport;
  if (!visual) return () => {};
  const abort = new AbortController();
  const write = (): void => {
    // iOS moves the page to show a field: what is in it keeps to the visible part by itself.
    if (win.scrollY !== 0) win.scrollTo(0, 0);
    root.style.setProperty("--view-top", `${visual.offsetTop}px`);
    root.style.setProperty("--view-height", `${visual.height}px`);
  };
  const follow = (): void => {
    write();
    changed();
  };
  visual.addEventListener("resize", follow, { signal: abort.signal });
  visual.addEventListener("scroll", follow, { signal: abort.signal });
  win.addEventListener("scroll", follow, { signal: abort.signal });
  write();
  return () => abort.abort();
}
