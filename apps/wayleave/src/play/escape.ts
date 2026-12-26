/** What Escape does while playing: README, rule 5. The hands put the tool down themselves. */
export const escape = (holding: boolean, open: boolean): "tool" | "panel" | "menu" =>
  holding ? "tool" : open ? "panel" : "menu";
