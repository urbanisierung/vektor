/** The aids in the picture: where one really goes, where to aim, the sign over a place. */
import type { Camera } from "@vektor/engine";
import { Flag, Plane, World } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import "./aids.css";
import type { Aid } from "./lesson";
import { type Field, placeOn } from "./fields";
import { whites } from "./lamps";
import { createScreen } from "./screen";
import { AIM } from "./ways";

/** Seconds that a new aid says what it is. */
const NAMED = 9;
/** The path is shown from this speed on, metres per second. */
const MOVES = 12;
/** Nearer than this the lamps themselves are plain to see, metres. */
const LAMPS = 750;

export interface AidsHost {
  sim: Sim;
  camera: Camera;
  aids(): readonly Aid[];
  field(): Field;
  /** Of the field, metres above the sea. */
  ground(): number;
  /** What the sign names. */
  goal(): { name: string; along: number; off: number } | null;
}

const MARKER = `<svg width="60" height="30" viewBox="-30 -15 60 30"><circle r="8"/><path d="M-8 0H-24M8 0H24M0-8V-14"/></svg>`;
const BRACKETS = `<svg width="44" height="30" viewBox="-22 -15 44 30"><path d="M-13-10H-19V10H-13M13-10H19V10H13"/></svg>`;

export function createAids(root: HTMLElement, host: AidsHost) {
  const { sim, camera } = host;
  const screen = createScreen();
  const box = document.createElement("div");
  box.className = "sa";
  box.hidden = true;
  root.prepend(box);
  const make = (name: string, inner: string) => {
    const node = document.createElement("div");
    node.className = name;
    node.innerHTML = inner;
    node.hidden = true;
    box.append(node);
    return { node, x: NaN, y: NaN, since: 0, named: false };
  };
  const marker = make("sa-marker", `${MARKER}<span>Here you really go</span>`);
  const aim = make("sa-aim", `${BRACKETS}<span>Aim here</span>`);
  /** The four lamps beside the runway are specks from afar: here they are larger. */
  const lamps = make(
    "sa-lamps",
    "<p><i></i><i></i><i></i><i></i></p><span>The lamps, closer up</span>",
  );
  const four = [...lamps.node.querySelectorAll("i")];
  let lit = -1;
  const mark = make("sa-mark", "<b></b><i></i>");
  const sign = mark.node.querySelector("b")!;
  const at = new Float64Array(3);
  /** A named place: said anew only when it changes. */
  let named = "";
  let signed = -1;
  let shown = true;
  let naming: typeof marker | null = null;

  const put = (it: typeof marker, on: boolean, dt: number): void => {
    if (it.node.hidden === on) it.node.hidden = !on;
    if (!on) {
      if (naming === it) naming = null;
      return;
    }
    // One after the other: three names at once explain nothing.
    const fresh = it.since < NAMED && (naming === null || naming === it);
    if (fresh) {
      it.since += dt;
      naming = it;
    } else if (naming === it) naming = null;
    if (fresh !== it.named) it.node.classList.toggle("named", (it.named = fresh));
    if (Math.abs(it.x - at[0]!) < 0.4 && Math.abs(it.y - at[1]!) < 0.4) return;
    it.x = at[0]!;
    it.y = at[1]!;
    it.node.style.transform = `translate(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px)`;
  };

  return {
    get on(): boolean {
      return shown;
    },
    toggle(): boolean {
      return (shown = !shown);
    },
    /** They say again what they are. */
    renew(): void {
      marker.since = aim.since = lamps.since = 0;
    },
    /** Once per frame, after the camera. */
    update(dt: number): void {
      const aids = host.aids();
      const some =
        shown &&
        (aids.includes("lamps") ||
          aids.includes("marker") ||
          aids.includes("aim") ||
          aids.includes("mark"));
      if (box.hidden === some) box.hidden = !some;
      if (!some) return;
      const f = sim.floats;
      screen.look(camera, innerWidth, innerHeight);
      const [vx, vy, vz] = [f[Plane.vel]!, f[Plane.vel + 1]!, f[Plane.vel + 2]!];
      const carried = (sim.words[World.flags]! & (Flag.touches | Flag.floats)) !== 0;
      const moves = !carried && Math.hypot(vx, vz) > MOVES;
      put(marker, aids.includes("marker") && moves && screen.way(at, vx, vy, vz), dt);
      const field = host.field();
      let on = false;
      if (aids.includes("aim") && !carried) {
        const [x, z] = placeOn(field, AIM, 0);
        on = screen.place(at, x, host.ground(), z);
      }
      put(aim, on, dt);
      on = false;
      if (aids.includes("lamps") && !carried) {
        const [x, z] = placeOn(field, AIM, 0);
        const [dx, dz] = [f[Plane.pos]! - x, f[Plane.pos + 2]! - z];
        const away = dz * Math.cos(field.heading) - dx * Math.sin(field.heading);
        on = away > LAMPS && screen.place(at, x, host.ground(), z);
        const white = whites(f[Plane.pos + 1]! - host.ground(), away);
        if (on && white !== lit) {
          lit = white;
          for (let i = 0; i < 4; i++) four[i]!.className = i < white ? "white" : "";
        }
      }
      put(lamps, on, dt);
      on = false;
      const goal = aids.includes("mark") ? host.goal() : null;
      if (goal) {
        const [x, z] = placeOn(field, goal.along, goal.off);
        on = screen.place(at, x, host.ground() + 40, z);
        const far = Math.hypot(x - f[Plane.pos]!, z - f[Plane.pos + 2]!);
        const tenths = Math.round(far / 100);
        if (goal.name !== named || tenths !== signed) {
          named = goal.name;
          signed = tenths;
          sign.textContent =
            far > 300
              ? `${goal.name.replace(/^the /, "")}, ${(tenths / 10).toFixed(1)} km`
              : goal.name;
        }
      }
      put(mark, on, dt);
    },
  };
}
export type Aids = ReturnType<typeof createAids>;
