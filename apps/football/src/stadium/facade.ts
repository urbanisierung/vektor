/** The outside: walls, piers, gates. What one sees on the way in and from the air. */
import { crown, type Ground, type Stand } from "./ground";
import type { Home } from "./homes";
import { concrete, glow, type Kit, line, paint, steel } from "./kit";
import { along, lengths, point, rail, strip } from "./stands";

const BASE = 4.6;

function walls(kit: Kit, stand: Stand, home: Home): void {
  const { front } = stand;
  const { d, y } = crown(stand);
  const back = d + 0.4;
  const top = y + 1.6;
  const all = lengths(front, 0, front.length, kit.lean);
  const face = kit.of(home.wall);
  const cast = kit.of(concrete([0.4, 0.39, 0.37]));
  // The inner side over the last row, the coping, the wall down to the gates, the plinth.
  strip(kit.of(steel(home.steel)), front, all, [d - 0.02, y], [d - 0.02, top]);
  strip(cast, front, all, [d - 0.02, top], [back + 0.25, top]);
  strip(cast, front, all, [back + 0.25, top], [back + 0.25, top - 0.5]);
  strip(cast, front, all, [back + 0.25, BASE], [back + 0.25, BASE - 0.5]);
  strip(cast, front, all, [back, BASE], [back + 0.25, BASE]);
  if (home.wall.windows) {
    // Whole storeys and panes.
    const [across, up] = home.wall.windows;
    const [w, h] = home.wall.repeat!;
    const high = Math.max(1, Math.round((top - 0.5 - BASE) / (h / up))) / up;
    let u = 0;
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [point(front, all[i]!, back, BASE), point(front, all[i - 1]!, back, BASE)];
      const wide =
        Math.max(1, Math.round((Math.hypot(b[0] - a[0], b[2] - a[2]) / w) * across)) / across;
      const roof = top - 0.5;
      face.face(
        [a, b, [b[0], roof, b[2]], [a[0], roof, a[2]]],
        [
          [u, high],
          [u + wide, high],
          [u + wide, 0],
          [u, 0],
        ],
      );
      u += wide;
    }
  } else strip(face, front, all, [back, top - 0.5], [back, BASE]);
  // Gates between piers.
  const n = Math.max(4, Math.round(front.length / along(front, front.length / 2, back, 7.5)));
  const dark = kit.of(paint([0.03, 0.032, 0.035], 0.4));
  const lit = kit.of(glow([0.5, 0.46, 0.4], [0.9, 0.7, 0.42]));
  strip(dark, front, all, [back - 0.6, BASE - 0.5], [back - 0.6, 0]);
  const post = kit.of(steel(home.steel));
  for (let i = 0; i <= n; i++) {
    if (front.closed && i === n) break;
    const s = (i / n) * front.length;
    const w = along(front, s, back, 0.55);
    const [l, r] = [Math.max(0, s - w), Math.min(front.length, s + w)];
    strip(cast, front, [l, r], [back + 0.35, top - 0.5], [back + 0.35, 0]);
    for (const [e, out] of [
      [l, -1],
      [r, 1],
    ] as const) {
      const corners = [
        point(front, e, back - 0.6, 0),
        point(front, e, back + 0.35, 0),
        point(front, e, back + 0.35, top - 0.5),
        point(front, e, back - 0.6, top - 0.5),
      ];
      cast.face(out < 0 ? corners.toReversed() : corners);
    }
    if (i === n) break;
    const e = ((i + 1) / n) * front.length;
    const m = (s + e) / 2;
    const wide = (e - s) * 0.3;
    if (i % 2 === 0) strip(lit, front, [m - wide, m + wide], [back - 0.55, 3], [back - 0.55, 0.1]);
    if (!kit.lean) post.bar(point(front, m, back - 0.5, 0), point(front, m, back - 0.5, 3.4), 0.12);
  }
  rail(kit.of(line(home.steel)), front, 0, front.length, back + 0.1, top, 0.9, 3, kit.lean);
}

export function buildFacade(kit: Kit, ground: Ground, home: Home): void {
  for (const stand of ground.stands) walls(kit, stand, home);
}
