/** A small sign over what one flies to, at the edge of the picture when it lies outside. */
import type { Camera } from "@vektor/engine";
import "./marker.css";

export interface Mark {
  /** Shares of the picture from its middle, -1..1: right and up. */
  x: number;
  y: number;
  /** It lies in the picture. */
  inside: boolean;
}
/** How near to the edge it may come, share of half the picture. */
const EDGE = 0.86;

/** Where a place is in the picture. Writes and returns `out`. */
export function aimAt(
  out: Mark,
  camera: Pick<Camera, "position" | "target" | "fov" | "roll">,
  aspect: number,
  x: number,
  y: number,
  z: number,
): Mark {
  const { position: p, target: t } = camera;
  let fx = t[0]! - p[0]!;
  let fy = t[1]! - p[1]!;
  let fz = t[2]! - p[2]!;
  const long = Math.hypot(fx, fy, fz) || 1;
  fx /= long;
  fy /= long;
  fz /= long;
  const flat = Math.hypot(fx, fz) || 1e-6;
  // Right of the view, level; then its own up.
  const rx = -fz / flat;
  const rz = fx / flat;
  const ux = -fy * rz;
  const uy = rz * fx - rx * fz;
  const uz = fy * rx;
  const dx = x - p[0]!;
  const dy = y - p[1]!;
  const dz = z - p[2]!;
  const ahead = dx * fx + dy * fy + dz * fz;
  const right = dx * rx + dz * rz;
  const up = dx * ux + dy * uy + dz * uz;
  const half = Math.tan(camera.fov / 2);
  const cos = Math.cos(camera.roll);
  const sin = Math.sin(camera.roll);
  // Behind one the way is still right, only the length is not.
  const depth = Math.max(Math.abs(ahead), 1e-3) * half;
  const a = right / depth;
  const b = up / depth;
  out.x = (a * cos + b * sin) / aspect;
  out.y = b * cos - a * sin;
  out.inside = ahead > 0 && Math.abs(out.x) < EDGE && Math.abs(out.y) < EDGE;
  if (!out.inside) {
    const most = Math.max(Math.abs(out.x), Math.abs(out.y), 1e-6);
    // What is behind is turned to, not looked down at.
    if (ahead <= 0) out.y *= 0.3;
    out.x *= EDGE / most;
    out.y *= EDGE / most;
  }
  return out;
}

export function createMarker(parent: HTMLElement, camera: Camera) {
  const node = document.createElement("div");
  node.className = "hd-mark";
  node.setAttribute("aria-hidden", "true");
  const sign = document.createElement("i");
  node.append(sign);
  node.hidden = true;
  parent.append(node);
  const at: Mark = { x: 0, y: 0, inside: true };
  let shownX = NaN;
  let shownY = NaN;
  let inside: boolean | null = null;
  let turn = NaN;
  return {
    hide(): void {
      if (!node.hidden) node.hidden = true;
    },
    /** Once per frame; writes only what has changed by a pixel. */
    show(x: number, y: number, z: number): void {
      aimAt(at, camera, innerWidth / innerHeight, x, y, z);
      const px = Math.round((0.5 + at.x / 2) * innerWidth);
      const py = Math.round((0.5 - at.y / 2) * innerHeight);
      if (node.hidden) node.hidden = false;
      if (px !== shownX || py !== shownY)
        node.style.transform = `translate(${(shownX = px)}px, ${(shownY = py)}px)`;
      if (at.inside !== inside) node.classList.toggle("out", !(inside = at.inside));
      const now = at.inside
        ? 45
        : Math.round((Math.atan2(at.x * innerWidth, at.y * innerHeight) * 180) / Math.PI) - 45;
      if (now !== turn) sign.style.transform = `rotate(${(turn = now)}deg)`;
    },
  };
}
