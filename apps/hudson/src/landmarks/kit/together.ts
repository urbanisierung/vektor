/** Models made for one map on another one, several of them as one: from the air one sees a forum, not its columns. */
import type { V3 } from "@vektor/shell";
import { type Kit, make, type Model, placer } from "./model";

/** `by`: metres from the old place of a model to its new one. `more` is built besides, in the axes of the whole. */
export function together(
  id: string,
  at: V3,
  parts: readonly Model[],
  by: (part: Model) => V3,
  more?: (kit: Kit) => void,
): Model {
  return {
    id,
    at,
    marks: parts.flatMap((part) => part.marks ?? []),
    build(kit) {
      for (const part of parts) {
        const d = by(part);
        const put = placer({
          ...part,
          at: [0, 1, 2].map((k) => part.at[k]! + d[k]! - at[k]!) as unknown as V3,
        });
        const zero = put([0, 0, 0]);
        // The part itself builds, for it may ask for its old place.
        const { pieces, solids } = make(part);
        for (const { stuff, level, vertices, indices } of pieces) {
          for (let i = 0; i < vertices.length; i += 8) {
            const p = put([vertices[i]!, vertices[i + 1]!, vertices[i + 2]!]);
            const n = put([vertices[i + 3]!, vertices[i + 4]!, vertices[i + 5]!]);
            for (let k = 0; k < 3; k++) {
              vertices[i + k] = p[k]!;
              vertices[i + 3 + k] = n[k]! - zero[k]!;
            }
          }
          kit[level](stuff).part({ vertices, indices }, () => true);
        }
        for (const { a, b, wide, high, flags } of solids)
          kit.solid(put(a), put(b), wide, high, flags);
      }
      more?.(kit);
    },
  };
}
