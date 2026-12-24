/** Fingers: the left half of the screen walks, the right half looks. */
export interface Touch {
  /** -1 to 1. */
  x: number;
  y: number;
  /** Pixels since the last call. */
  take(): readonly [number, number, number];
}

export function createTouch(root: HTMLElement, canvas: HTMLElement): Touch {
  const stick = document.createElement("div");
  stick.className = "stick away";
  root.append(stick);
  let walker = -1;
  let looker = -1;
  const from = [0, 0];
  const last = [0, 0];
  const moved: [number, number, number] = [0, 0, 0];
  const others = new Map<number, [number, number]>();
  let spread = 0;
  const out = { x: 0, y: 0 };
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    root.classList.add("by-touch");
    others.set(e.pointerId, [e.clientX, e.clientY]);
    if (e.clientX < innerWidth * 0.42 && walker < 0) {
      walker = e.pointerId;
      from[0] = e.clientX;
      from[1] = e.clientY;
      stick.style.left = `${e.clientX}px`;
      stick.style.top = `${e.clientY}px`;
      stick.classList.remove("away");
    } else if (looker < 0) {
      looker = e.pointerId;
      last[0] = e.clientX;
      last[1] = e.clientY;
    }
    spread = 0;
  });
  addEventListener("pointermove", (e) => {
    const at = others.get(e.pointerId);
    if (!at) return;
    at[0] = e.clientX;
    at[1] = e.clientY;
    if (others.size === 2) {
      const [a, b] = [...others.values()] as [[number, number], [number, number]];
      const now = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (spread > 0) moved[2] += Math.log(now / spread) * 6;
      spread = now;
    }
    if (e.pointerId === walker) {
      const [dx, dy] = [(e.clientX - from[0]!) / 50, (e.clientY - from[1]!) / 50];
      const l = Math.max(1, Math.hypot(dx, dy));
      out.x = dx / l;
      out.y = -dy / l;
    } else if (e.pointerId === looker) {
      moved[0] += e.clientX - last[0]!;
      moved[1] += e.clientY - last[1]!;
      last[0] = e.clientX;
      last[1] = e.clientY;
    }
  });
  const up = (e: PointerEvent): void => {
    others.delete(e.pointerId);
    spread = 0;
    if (e.pointerId === walker) {
      walker = -1;
      out.x = out.y = 0;
      stick.classList.add("away");
    } else if (e.pointerId === looker) looker = -1;
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  const taken: [number, number, number] = [0, 0, 0];
  return {
    get x() {
      return out.x;
    },
    get y() {
      return out.y;
    },
    take() {
      for (let i = 0; i < 3; i++) {
        taken[i] = moved[i]!;
        moved[i] = 0;
      }
      return taken;
    },
  };
}
