/** Files that lie about themselves: they end in an error, not in gigabytes of memory or a page that hangs. */
import { expect, test } from "vite-plus/test";
import { readGltf } from "./gltf";

const file = (json: object): ArrayBuffer =>
  new TextEncoder().encode(JSON.stringify({ asset: { version: "2.0" }, ...json }))
    .buffer as ArrayBuffer;
const data = `data:application/octet-stream;base64,${btoa("\0".repeat(36))}`;
/** One triangle whose positions are `accessor`, with `view` as its only buffer view. */
const triangle = (accessor: object, view: object = {}): ArrayBuffer =>
  file({
    buffers: [{ uri: data, byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36, ...view }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", ...accessor }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
  });

test.each([
  ["more numbers than the file has", { count: 150_000_000 }, /beyond its buffer view/],
  ["a count below zero", { count: -1 }, /whole number/],
  ["half a vertex", { count: 1.5 }, /whole number/],
  ["a count that is text", { count: "3" }, /whole number/],
  ["an offset below zero", { byteOffset: -12 }, /whole number/],
  ["zeros without a buffer, by the gigabyte", { bufferView: undefined, count: 4e8 }, /too many/],
  ["a type that every object has", { type: "constructor" }, /not supported/],
])("accessor: %s", async (_, accessor, message) => {
  await expect(readGltf(triangle(accessor))).rejects.toThrow(message);
});

test.each([
  ["begins before the buffer", { byteOffset: -4, byteLength: 40 }],
  ["has a length below zero", { byteLength: -36 }],
  ["has a stride below zero", { byteStride: -12 }],
])("buffer view: %s", async (_, view) => {
  await expect(readGltf(triangle({}, view))).rejects.toThrow(/whole number/);
});

test("packed data that unpacks to gigabytes is refused before it is unpacked", async () => {
  const packed = { buffer: 0, byteLength: 36, byteStride: 256, count: 1e8, mode: "ATTRIBUTES" };
  const view = { extensions: { EXT_meshopt_compression: packed } };
  const meshopt = {
    ready: Promise.resolve(),
    decodeGltfBuffer: () => expect.unreachable("it was unpacked"),
  };
  await expect(readGltf(triangle({}, view), undefined, { meshopt })).rejects.toThrow(/too many/);
});

test("a chain of a hundred thousand nodes is read", async () => {
  const nodes = Array.from({ length: 100_000 }, (_, i) =>
    i < 99_999 ? { children: [i + 1] } : {},
  );
  const { nodes: read } = await readGltf(file({ nodes, scenes: [{ nodes: [0] }] }));
  expect(read.length).toBe(100_000);
  expect(read[99_999]!.parent).toBe(99_998);
});

test("a node that is its own grandchild is refused", async () => {
  const nodes = [{ children: [1] }, { children: [0] }];
  await expect(readGltf(file({ nodes, scenes: [{ nodes: [0] }] }))).rejects.toThrow(/two parents/);
});

test("nodes keep their order: a child after its parent, before its uncles", async () => {
  const nodes = [
    { name: "a", children: [1, 3] },
    { name: "b", children: [2] },
    { name: "c" },
    { name: "d" },
  ];
  const { nodes: read } = await readGltf(file({ nodes, scenes: [{ nodes: [0] }] }));
  expect(read.map((n) => [n.name, n.parent])).toEqual([
    ["a", -1],
    ["b", 0],
    ["c", 1],
    ["d", 0],
  ]);
});
