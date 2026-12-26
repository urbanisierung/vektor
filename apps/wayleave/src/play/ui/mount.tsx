import "@cascivo/themes/dark.css";
import { createRoot } from "react-dom/client";
import { Hud } from "./Hud";
import type { Actions } from "./store";
import "./hud.css";

export function mount(root: HTMLElement, act: Actions): void {
  createRoot(root).render(<Hud act={act} />);
}
