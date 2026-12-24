/** Everything that can be drawn, for the gallery: samples, and all props of the packs as "prop-<id>". */
import type { Prop } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";
import { drawingOf, pageDrawing } from "./drawing";
import { FIGURE_SAMPLES } from "./paper/figures";
import { GROUND_ART } from "./paper/ground";
import { GROUND_BOARDS } from "./paper/ground-boards";
import { NOTICE_BOARDS } from "./paper/noticeboards";
import { PAPER_SAMPLES } from "./paper/papers";
import { SCREEN_SAMPLES } from "./paper/screens";
import { WORK_BOARDS } from "./paper/workboards";
import { DESK_SCREENS } from "./paper/workscreens";
import type { Drawing } from "./types";

export const ALL_PROPS: readonly Prop[] = PACKS.flatMap((pack) => [
  ...(pack.props ?? []),
  ...pack.incidents.flatMap((i) => [
    ...(i.props ?? []),
    ...i.problems.flatMap((p) => p.props ?? []),
  ]),
]);

export const SAMPLES: Readonly<Record<string, Drawing>> = {
  ...PAPER_SAMPLES,
  ...FIGURE_SAMPLES,
  ...SCREEN_SAMPLES,
  ...Object.fromEntries(Object.entries(DESK_SCREENS).map(([n, d]) => [`desk-${n}`, d])),
  ...Object.fromEntries(Object.entries(WORK_BOARDS).map(([n, d]) => [`board-${n}`, d])),
  ...Object.fromEntries(
    Object.entries({ ...GROUND_ART, ...GROUND_BOARDS }).map(([n, d]) => [`ground-${n}`, d]),
  ),
  ...Object.fromEntries(Object.entries(NOTICE_BOARDS).map(([n, d]) => [`cork-${n}`, d])),
  ...Object.fromEntries(
    ALL_PROPS.flatMap((p) => {
      const drawing = drawingOf(p);
      return drawing ? [[`prop-${p.kind}-${p.id}`, drawing]] : [];
    }),
  ),
  ...Object.fromEntries(
    PACKS.flatMap((p) => p.pages ?? []).map((p) => [`page-${p.id}`, pageDrawing(p)]),
  ),
};
