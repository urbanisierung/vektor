/** Temporary: the menu and the display over the dark hall with a made-up match. `?ui=` picks one. */
import { LAYOUT, Kind, Match, Role, Seat, SEAT_STRIDE, TERMINALS_AT } from "@vektor/heist-wasm";
import {
  TURRET_STRIDE,
  TURRETS_AT,
  Turret,
  ROVERS_AT,
  ROVER_STRIDE,
  Rover,
} from "@vektor/heist-wasm";
import { NAME_BYTES, type Session, type Sim, SOLID_STRIDE } from "@vektor/shell";
import "@vektor/shell/shell.css";
import type { Kit, Part } from "../art/kit";
import { createControls } from "../play/controls";
import { createHud } from "../play/hud";
import { createMenu, type Screen } from "../play/menu";
import { loadSettings } from "../play/settings";
import { ui } from "../play/ui";

/** x, y, z, hx, hy, hz, kind */
const WALLS: number[][] = [
  [0, -0.2, 0, 20, 0.2, 15, Kind.marble],
  [0, 8.2, 0, 20, 0.2, 15, Kind.wall],
  [-13, 3.9, 0, 7, 0.1, 15, Kind.marble],
  [13, 3.9, 0, 7, 0.1, 15, Kind.marble],
  [0, 4, -15, 20, 4, 0.2, Kind.wall],
  [0, 4, 15, 20, 4, 0.2, Kind.wall],
  [-20, 4, 0, 0.2, 4, 15, Kind.wall],
  [20, 4, 0, 0.2, 4, 15, Kind.wall],
  [-6, 2, -10, 0.2, 2, 5, Kind.wall],
  [-6, 2, 9, 0.2, 2, 6, Kind.wall],
  [6, 2, -9, 0.2, 2, 6, Kind.wall],
  [6, 2, 10, 0.2, 2, 5, Kind.wall],
  [-13, 2, -3, 7, 2, 0.2, Kind.wall],
  [15, 2, 2, 5, 2, 0.2, Kind.wall],
  [-6, 2, -1, 0.1, 1.5, 4, Kind.glass],
  [6, 2, 1, 0.1, 1.5, 4, Kind.pane],
  [-6, 1.5, -4, 0.1, 1.5, 1, Kind.door],
  [6, 1.5, -2, 0.1, 1.5, 1, Kind.door],
  [6, 1.5, 4, 0.1, 1.5, 1, Kind.door],
  [-15, 0.8, -9, 2.5, 0.8, 0.5, Kind.rack],
  [-15, 0.8, -6.5, 2.5, 0.8, 0.5, Kind.rack],
  [0, 0.6, 0, 1.5, 0.6, 1.5, Kind.steel],
  [-7, 6, -7, 0.2, 2, 8, Kind.wall],
  [7, 6, 7, 0.2, 2, 8, Kind.wall],
  [13, 6, -3, 7, 2, 0.2, Kind.wall],
  [-13, 6, 5, 4, 1.5, 0.1, Kind.glass],
];

function fake(): Sim {
  const floats = new Float32Array(LAYOUT.floats);
  const words = new Uint32Array(LAYOUT.words);
  const solids = new Float32Array(WALLS.length * SOLID_STRIDE);
  WALLS.forEach((w, i) => solids.set([...w.slice(0, 6), 0, 0, 0, 1, w[6]!, 0], i * SOLID_STRIDE));
  const names = new Uint8Array(8 * NAME_BYTES);
  ["", "Wasp", "Gnat", "Hornet", "Warden"].forEach((n, i) =>
    new TextEncoder().encodeInto(n, names.subarray(i * NAME_BYTES)),
  );
  const drones = [
    [2.2, 1.6, 1.2],
    [-11, 2, -7],
    [12, 5.5, 8],
    [3, 1, -9],
  ];
  drones.forEach((p, i) => {
    const at = i * SEAT_STRIDE;
    floats.set([Role.drone, i === 3 ? 0 : 1, ...p], at + Seat.role);
    floats.set([0, 0, 0, 1, 3, 0, -2], at + Seat.rot);
    floats[at + Seat.yaw] = i * 1.3;
    floats[at + Seat.health] = 0.72;
    floats[at + Seat.cloak] = 0.6;
  });
  floats[4 * SEAT_STRIDE] = Role.security;
  floats[4 * SEAT_STRIDE + Seat.alive] = 1;
  floats[4 * SEAT_STRIDE + Seat.node] = 2;
  const turrets = [
    [-18, 7.7, -13, -0.8],
    [18, 7.7, -13, 0.8],
    [-18, 7.7, 13, -2.3],
    [18, 7.7, 13, 2.3],
    [-9, 3.7, 0, 1.6],
    [9, 3.7, 0, -1.6],
    [0, 7.7, -13, 3.1],
    [0, 3.7, 12, 0],
  ];
  turrets.forEach(([x, y, z, yaw], i) => {
    const at = TURRETS_AT + i * TURRET_STRIDE;
    floats.set([x!, y!, z!, yaw!, -0.4, 1], at + Turret.pos);
    floats[at + Turret.operator] = i === 2 ? 5 : i === 6 ? 6 : 0;
  });
  [
    [-2, 0.5, 9],
    [13, 0.5, -8],
  ].forEach((p, i) => {
    const at = ROVERS_AT + i * ROVER_STRIDE;
    floats.set([...p, 0, 0, 0, 1], at + Rover.pos);
  });
  floats.set([0, 1.2, 0, 15, 1.2, -10, -15, 1.2, -11, 14, 5.2, 10, -8, 1.2, 6], TERMINALS_AT);
  words[Match.phase] = 2;
  words[Match.ticksLeft] = 228 * 60;
  words.set([100, 100, 45, 0, 0], Match.terminals);
  words[Match.doors] = 0b10_01_00;
  words[Match.escaped] = 0b100;
  return {
    seats: 6,
    floats,
    words,
    solids,
    solidCount: WALLS.length,
    cues: new Float32Array(0),
    names,
    namesRevision: 1,
    seat: 0,
    status: 0,
    timeScale: 1,
    solo() {},
    setControls() {},
    step() {},
    view() {},
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
}

export function build(kit: Kit): Part {
  const params = new URLSearchParams(location.search);
  const mode = params.get("ui") ?? "menu";
  const sim = fake();
  const { floats, words } = sim;
  const session: Session = { paused: false, online: false, name: "", notice: "" };
  const settings = loadSettings();
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const controls = createControls(canvas, settings, sim, session);
  const hud = createHud(root, sim, session, settings);
  const menu = createMenu(root, settings, session, sim, { resume: controls.lock });
  kit.mesh(kit.materials.gold, 0).box([0, 0.3, 0], [0.3, 0.3, 0.3], 0.05);

  const screen = params.get("screen") as Screen | null;
  const security = mode === "security" || (mode === "map" && params.get("role") !== "drone");
  if (security) (sim as { seat: number }).seat = 4;
  if (mode === "menu") {
    if (screen === "pause") menu.open(true);
    else if (screen) menu.show(screen);
  } else {
    document.querySelector<HTMLElement>(".menu")!.hidden = true;
    ui.menuOpen = ui.title = false;
  }
  let frames = 0;
  return {
    update(frame) {
      // Something happens, so that the feed has lines.
      if (++frames === 3 && mode !== "menu") {
        words[Match.terminals + 3] = 8;
        floats[SEAT_STRIDE + Seat.alive] = 0;
        words[Match.alert] = +params.has("alert");
        if (params.has("vent")) words[Match.terminals + 2] = 100;
        if (params.has("late")) words[Match.ticksLeft] = 100 * 60;
      }
      if (mode === "results" && frames === 4) {
        words[Match.phase] = 3;
        words[Match.winner] = Role.drone;
      }
      if (mode === "map") ui.map = true;
      controls.update(frame.dt);
      ui.onboard = params.has("onboard");
      ui.touch = params.has("touch");
      if (mode !== "menu") menu.update(frame.dt);
      hud.update(frame.engine.camera, frame.dt);
      if (mode === "map" && frames === 4) hud.ping(-15, 1.2, -11);
    },
  };
}
