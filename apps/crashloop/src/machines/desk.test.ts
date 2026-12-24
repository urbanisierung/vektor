import { APPS, BASELINE, createCluster, type Manifest } from "@vektor/cluster";
import type { BatchDesc, MeshData } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { createView } from "../cluster/view";
import { createDesk, holesOf, slotsOf } from "./desk";
import { Stage } from "./stage";
import { Things } from "./things";
import type { World } from "./world";

const ingress = (name: string, ...rules: [host: string, ...services: string[]][]): Manifest => ({
  apiVersion: "networking.k8s.io/v1",
  kind: "Ingress",
  metadata: { name, namespace: "console" },
  spec: {
    rules: rules.map(([host, ...services]) => ({
      host,
      http: { paths: services.map((s) => ({ backend: { service: { name: s } } })) },
    })),
  },
});
const many = (n: number): Manifest[] =>
  Array.from({ length: n }, (_, i) => ingress(`i${i}`, [`h${100 + i}.hyperloaf.example`, "s"]));

test("one hole per host, sorted, with all its Services", () => {
  const holes = holesOf([
    ingress("b", ["www.hyperloaf.example", "web", "api"]),
    ingress("a", ["api.other.example", "api"], ["www.hyperloaf.example", "web"]),
  ]);
  expect(holes).toEqual([
    {
      host: "api.other.example",
      label: "api.other.example",
      services: ["api"],
      namespace: "console",
      ref: "console/ingress/a",
    },
    {
      host: "www.hyperloaf.example",
      label: "www",
      services: ["web", "api"],
      namespace: "console",
      ref: "console/ingress/a",
    },
  ]);
});

test("eleven hosts fit, more share the last regular hole", () => {
  expect(slotsOf(holesOf(many(11)))).toMatchObject({ more: 0, shown: { length: 11 } });
  expect(slotsOf(holesOf(many(14)))).toMatchObject({ more: 4, shown: { length: 10 } });
});

function setup(objects: Manifest[]) {
  const meshes: MeshData[] = [];
  const batches: { mesh: number; data: Float32Array }[] = [];
  const stage = new Stage({
    addMesh: (mesh) => (meshes.push(mesh) - 1) as never,
    addMaterial: () => 0 as never,
    addBatch: (desc: BatchDesc) => {
      (desc.transforms as unknown as { batch: { mesh: number } }).batch.mesh = desc.mesh as never;
      return { visible: true };
    },
    createTransforms: () => {
      const batch = { mesh: 0, data: new Float32Array() };
      batches.push(batch);
      return { batch, buffer: null as never, write: (m: Float32Array) => (batch.data = m.slice()) };
    },
  });
  const view = createView();
  view.take({ now: 1, revision: 1, changed: objects, gone: [] });
  const things = new Things();
  const desk = createDesk({ stage, view, things } as unknown as World);
  desk.change!([], []);
  const triangles = (): number => {
    stage.flush();
    let sum = 0;
    for (const { mesh, data } of batches)
      for (let i = 15; i < data.length; i += 16)
        if (data[i] === 1) sum += meshes[mesh]!.indices.length / 3;
    return sum;
  };
  /** What one sees when looking straight at a hole. */
  const look = (host: string) => {
    const [x, y] = desk.hole(host);
    return things.inspect([x, y + 0.1, 12.5], [0, 0, -1]);
  };
  return { desk, view, triangles, look };
}

test("parcels rest in front of their hole, unknown hosts in the last one", () => {
  const { desk } = setup(many(14));
  const first = desk.hole("h100.hyperloaf.example");
  expect(first[2]).toBeGreaterThan(11.4);
  expect(desk.hole("h106.hyperloaf.example")[1]).toBeLessThan(first[1]);
  // All that found no hole of their own share one.
  expect(desk.hole("h110.hyperloaf.example")).toEqual(desk.hole("h113.hyperloaf.example"));
  const unknown = desk.hole("nobody.example");
  expect(unknown).not.toEqual(desk.hole("h113.hyperloaf.example"));
  expect(unknown[0]).toBeGreaterThan(first[0]);
});

test("the label says what the last answer was", () => {
  const host = "console.hyperloaf.example";
  const cluster = createCluster({ apps: APPS, manifests: BASELINE });
  cluster.advance(2);
  const { desk, look } = setup([...cluster.changes(0).changed]);
  expect(look(host)).toMatchObject({
    title: host,
    kind: "Ingress",
    namespace: "console",
    ref: "console/ingress/console",
    state: "no answer yet",
    skill: "ingress",
    bad: false,
  });
  desk.answer(host, 503);
  expect(look(host)).toMatchObject({ state: "last answer 503", bad: true });
  desk.answer(host, 0);
  expect(look(host)).toMatchObject({ state: "last answer TIMEOUT", bad: true });
  desk.answer(host, 200);
  expect(look(host)).toMatchObject({ state: "last answer 200", bad: false });
  desk.answer("nobody.example", 404);
  expect(look("nobody.example")).toBeNull();
});

test("stays cheap, with the board full and a hole per host", () => {
  const { desk, triangles } = setup(many(14));
  // Without the board: the desk and its holes.
  const bare = triangles();
  for (const status of [200, 404, 503, 0]) desk.answer("h100.hyperloaf.example", status);
  desk.answer("nobody.example", 404);
  expect(bare).toBeLessThan(6_000);
  expect(triangles()).toBeLessThan(6_500);
});
