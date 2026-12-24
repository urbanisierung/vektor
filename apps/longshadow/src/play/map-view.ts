/** How the map is looked at: zoom, drag, pinch, tap and where it stands. No DOM. */

/** `x`, `z`: metres at the middle of the canvas. At `zoom` 1 the canvas shows the whole sheet. */
export interface View {
  zoom: number;
  x: number;
  z: number;
}

export const MAX_ZOOM = 4;

/** The view moved back so that nothing beyond the sheet shows. `extent`: metres across the sheet. */
export function clampView(view: View, extent: number): View {
  const zoom = Math.max(1, Math.min(MAX_ZOOM, view.zoom));
  const most = (extent / 2) * (1 - 1 / zoom);
  const hold = (v: number) => Math.max(-most, Math.min(most, v)) || 0;
  return { zoom, x: hold(view.x), z: hold(view.z) };
}

/** Metres under a pixel of a canvas `css` pixels wide. */
export function sheetPoint(view: View, extent: number, css: number, px: number, py: number) {
  const metres = extent / css / view.zoom;
  return { x: view.x + (px - css / 2) * metres, z: view.z + (py - css / 2) * metres };
}

/** Zoomed by `factor`; what is under the pixel stays there. */
export function zoomView(
  view: View,
  extent: number,
  css: number,
  px: number,
  py: number,
  factor: number,
): View {
  const at = sheetPoint(view, extent, css, px, py);
  const zoom = Math.max(1, Math.min(MAX_ZOOM, view.zoom * factor));
  const metres = extent / css / zoom;
  return clampView(
    { zoom, x: at.x - (px - css / 2) * metres, z: at.z - (py - css / 2) * metres },
    extent,
  );
}

/** Dragged by pixels: the sheet follows. */
export function panView(view: View, extent: number, css: number, dx: number, dy: number): View {
  const metres = extent / css / view.zoom;
  return clampView({ zoom: view.zoom, x: view.x - dx * metres, z: view.z - dy * metres }, extent);
}

/** Of one `WheelEvent.deltaY` in pixels. */
export const wheelFactor = (deltaY: number): number => Math.exp(-deltaY * 0.0015);

/** A tap moves less than this, in pixels, and a finger lets go sooner than this, in milliseconds. */
const SLOP = 10;
const HOLD = 400;

export interface Change {
  /** Pixels the fingers' middle moved. */
  dx: number;
  dy: number;
  /** How much further apart they are. */
  factor: number;
  /** Their middle now. */
  x: number;
  y: number;
}

interface Finger {
  x: number;
  y: number;
}

export function createGestures() {
  const down = new Map<number, Finger>();
  /** While the gesture may still be a tap. */
  let tap: { id: number; x: number; y: number; at: number; touch: boolean } | undefined;

  const middle = () => {
    let x = 0;
    let y = 0;
    for (const f of down.values()) {
      x += f.x / down.size;
      y += f.y / down.size;
    }
    let apart = 0;
    for (const f of down.values()) apart += Math.hypot(f.x - x, f.y - y) / down.size;
    return { x, y, apart };
  };

  return {
    /** Fingers or buttons that are down. */
    get size(): number {
      return down.size;
    },
    down(id: number, x: number, y: number, time: number, touch: boolean): void {
      tap = down.size === 0 ? { id, x, y, at: time, touch } : undefined;
      down.set(id, { x, y });
    },
    move(id: number, x: number, y: number): Change | undefined {
      const finger = down.get(id);
      if (!finger) return undefined;
      // What a tap has not moved yet is moved once it is a drag.
      if (tap && Math.hypot(x - tap.x, y - tap.y) < SLOP) return undefined;
      tap = undefined;
      const was = middle();
      finger.x = x;
      finger.y = y;
      const now = middle();
      return {
        dx: now.x - was.x,
        dy: now.y - was.y,
        factor: was.apart > 0 && now.apart > 0 ? now.apart / was.apart : 1,
        x: now.x,
        y: now.y,
      };
    },
    /** Where the tap was, if this ends one. */
    up(id: number, time: number): { x: number; y: number; touch: boolean } | undefined {
      if (!down.delete(id) || tap?.id !== id) return undefined;
      const { x, y, at, touch } = tap;
      tap = undefined;
      return touch && time - at >= HOLD ? undefined : { x, y, touch };
    },
    cancel(id: number): void {
      down.delete(id);
      tap = undefined;
    },
  };
}

/** Two columns of buttons with their gap and the margins. */
const BESIDE = 296;

/**
 * The sheet's width on a screen of `w` x `h`, and whether the buttons stand beside it: they do where a
 * finger drives and the screen is wide and low.
 */
export function mapLayout(w: number, h: number, coarse: boolean) {
  const side = coarse && w > h && h < 500;
  return {
    css: Math.floor(side ? Math.min(h - 16, w - BESIDE) : Math.min(w * 0.94, h * 0.84)),
    side,
  };
}
