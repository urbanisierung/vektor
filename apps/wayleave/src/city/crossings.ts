/** What waits where roads meet: who gives way, where one can turn, how far the paint stays off. */
import { Extra } from "@vektor/newyork";
import { Form, Junction, LaidNode, LaidRoad, ROAD_WIDTHS, RoadKind } from "@vektor/wayleave-wasm";

interface Arm {
  id: number;
  kind: number;
  /** The road begins at the node. */
  start: boolean;
  ring: boolean;
  /** Out of the node. */
  x: number;
  z: number;
}

const fast = (kind: number) => kind === RoadKind.highway || kind === RoadKind.ramp;

/**
 * What `Extra` says about the ends of each road: who waits there, which sides a road leaves on, and how far the marks
 * stay away. By road id; the start's bits and the end's.
 */
export function atNodes(roads: Uint32Array, nodes: Uint32Array): Map<number, [number, number]> {
  const f = new Float32Array(roads.buffer, roads.byteOffset, roads.length);
  const arms = new Map<number, Arm[]>();
  for (let at = 0; at < roads.length; at += LaidRoad.words) {
    const look = roads[at + LaidRoad.look]!;
    const kind = look & 0xff;
    if (((look >> 8) & 0xff) === Form.tunnel) continue;
    if (kind === RoadKind.path || kind === RoadKind.railway) continue;
    const c = at + LaidRoad.curveF;
    for (const [end, p] of [
      [LaidRoad.from, 0],
      [LaidRoad.to, 4],
    ] as const) {
      const [dx, dz] = [f[c + 2]! - f[c + p]!, f[c + 3]! - f[c + p + 1]!];
      const n = Math.hypot(dx, dz) || 1;
      const node = roads[at + end]!;
      let list = arms.get(node);
      if (!list) arms.set(node, (list = []));
      list.push({
        id: roads[at + LaidRoad.id]!,
        kind,
        start: p === 0,
        ring: look >>> 24 !== 0,
        x: dx / n,
        z: dz / n,
      });
    }
  }
  const out = new Map<number, [number, number]>();
  for (let at = 0; at < nodes.length; at += LaidNode.words) {
    const junction = nodes[at + LaidNode.look]! & 0xff;
    const list = arms.get(nodes[at + LaidNode.id]!);
    if (!list || list.length < 3) continue;
    if (junction === Junction.end || junction === Junction.bend || junction === Junction.merge)
      continue;
    const first = [nodes[at + LaidNode.first]!, nodes[at + LaidNode.first + 1]!];
    for (const arm of list) {
      if (fast(arm.kind)) continue;
      const atStart = arm.start;
      const ring = arm.ring;
      // Right of the way along the road's points.
      const sign = atStart ? 1 : -1;
      let [across, any, left, right] = [0, 0, false, false];
      for (const other of list) {
        if (other === arm || fast(other.kind)) continue;
        const half = ROAD_WIDTHS[other.kind]! / 2;
        any = Math.max(any, half);
        if (Math.abs(arm.x * other.z - arm.z * other.x) > 0.42) across = Math.max(across, half);
        const side = sign * (arm.x * other.z - arm.z * other.x);
        right ||= side > 0.35;
        left ||= side < -0.35;
      }
      let code = 0;
      if (junction === Junction.lights || junction === Junction.stop) code = 2;
      else if (junction === Junction.round) code = ring ? 0 : 3;
      else if (junction === Junction.major) code = first.includes(arm.id) ? 0 : 1;
      // Who leaves a one-way road's start waits for nothing.
      if (atStart && arm.kind === RoadKind.oneWay) code = 0;
      const back = Math.min(127, Math.round((across || any) * 2));
      let bits = out.get(arm.id);
      if (!bits) out.set(arm.id, (bits = [0, 0]));
      bits[atStart ? 0 : 1] = atStart
        ? (code << Extra.start) |
          (left ? Extra.startLeft : 0) |
          (right ? Extra.startRight : 0) |
          (back << Extra.startBack)
        : (code << Extra.end) |
          (left ? Extra.endLeft : 0) |
          (right ? Extra.endRight : 0) |
          (back << Extra.endBack);
    }
  }
  return out;
}
