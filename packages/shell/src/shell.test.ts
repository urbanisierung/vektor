import { expect, test, vi } from "vite-plus/test";
import { solidsMesh } from "./boxes";
import { createOnline, type Session, simOf } from "./run";
import { packControls, type Sim, Status } from "./sim";

test("controls match the Rust bit layout", () => {
  const out = new Uint32Array(2);
  packControls({ x: -1, y: 1, buttons: 5, yaw: Math.PI, pitch: -Math.PI / 2 }, out);
  expect([out[0], out[1]]).toEqual([0x0005_7f81, 0x8001_8000]);
  packControls({ x: 0, y: 0, buttons: 0, yaw: -Math.PI / 2 - 4 * Math.PI, pitch: 0 }, out);
  expect(out[1]).toBe(0xc000);
});

test("a turned box has outward faces, wound counter-clockwise", () => {
  const r = Math.SQRT1_2; // a quarter turn about y
  const solids = new Float32Array([5, 0, 0, 1, 2, 3, 0, r, 0, r, 1, 0]);
  const mesh = solidsMesh(solids, () => true)!;
  expect(mesh.indices.length).toBe(36);
  const at = (i: number): number[] => [...mesh.vertices.subarray(i * 8, i * 8 + 6)];
  let reach = 0;
  for (let t = 0; t < 36; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(mesh.indices[t + k]!)) as [
      number[],
      number[],
      number[],
    ];
    const e = [0, 1, 2].map((k) => b[k]! - a[k]!) as [number, number, number];
    const f = [0, 1, 2].map((k) => c[k]! - a[k]!) as [number, number, number];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const normal = a.slice(3);
    expect(n[0]! * normal[0]! + n[1]! * normal[1]! + n[2]! * normal[2]!).toBeGreaterThan(0);
    const out = [a[0]! - 5, a[1]!, a[2]!];
    expect(out.reduce((s, v, k) => s + v * normal[k]!, 0)).toBeGreaterThan(0.9);
    reach = Math.max(reach, a[0]! - 5);
  }
  expect(reach).toBeCloseTo(3); // z turned into x
  expect(solidsMesh(solids, () => false)).toBeNull();
});

test("online play joins, sends and says what is wrong", () => {
  const session: Session = { paused: true, online: false, name: "Ada", notice: "" };
  const packets = [new Uint8Array([1])];
  const sim = {
    status: 0,
    setName: vi.fn(),
    receive: vi.fn(),
    transmit: () => packets.pop() ?? null,
    disconnect: vi.fn(),
  };
  const net = { state: "open", kind: "websocket", send: vi.fn(), close: vi.fn() } as const;
  const open = vi.fn(() => net);
  const online = createOnline(sim as never, session, "/ws/tag", open as never);
  online.pump();
  expect(open).not.toHaveBeenCalled();
  session.online = true;
  online.pump();
  expect(online.joining).toBe(true);
  expect(sim.setName).toHaveBeenCalledWith("Ada");
  expect(net.send).toHaveBeenCalledOnce();
  sim.status = Status.online;
  online.pump();
  expect(session.notice).toBe("");
  sim.status = 0;
  online.pump();
  expect(session.notice).toContain("Reconnecting");
  sim.status = Status.outdated;
  online.pump();
  online.pump();
  expect(session.notice).toContain("Reload");
  expect(net.close).toHaveBeenCalledOnce();
});

test("a game may bring its own simulation", async () => {
  const sim = {} as Sim;
  expect(await simOf({ sim: () => Promise.resolve(sim) })).toBe(sim);
});
