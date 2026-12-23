import { expect, test } from "vite-plus/test";
import type { Manifest } from "../api";
import { baseline, kubectl, small } from "../testing";

const loaf = (name: string, spec: string, version = "v1"): string =>
  `apiVersion: hyperloaf.example/${version}\nkind: Loaf\nmetadata:\n  name: ${name}\nspec: ${spec}\n`;

const apply = async (
  c: ReturnType<typeof baseline>,
  text: string,
  verb = "create",
): Promise<string> => (await kubectl(c, `${verb} -f l.yaml`, { files: { "l.yaml": text } })).out;

test("a Loaf is checked against its schema, in both its versions", async () => {
  const c = baseline();
  c.advance(60);
  expect(await apply(c, loaf("x", "{plan: x}"))).toContain(
    'The Loaf "x" is invalid: spec.plan: Unsupported value: "x": supported values: "crumb", "baguette", "sourdough", "baguette-royale"',
  );
  let out = await apply(c, loaf("x", "{engines: 12, version: new}"));
  expect(out).toContain("spec.plan: Required value");
  expect(out).toContain(
    "spec.engines: Invalid value: 12: spec.engines in body should be less than or equal to 9",
  );
  expect(out).toContain(`spec.version in body should match '^\\d+\\.\\d+\\.\\d+$'`);
  out = await apply(c, loaf("x", "{plan: crumb, hopes: high}"));
  expect(out).toContain('strict decoding error: unknown field "spec.hopes"');
  out = await apply(c, loaf("x", "{plan: crumb, engines: two}"));
  expect(out).toContain('spec.engines in body must be of type integer: "string"');

  expect(await apply(c, loaf("tiny", "{plan: crumb}"))).toContain("created");
  expect(c.get("loaf/tiny")!["spec"]).toEqual({ plan: "crumb", engines: 1, version: "3.4.1" });
  c.advance(40);
  out = (await kubectl(c, "get loaves")).out;
  expect(out).toMatch(/NAME\s+PLAN\s+ENGINES\s+VERSION\s+READY\s+AGE/);
  expect(out).toMatch(/tiny\s+crumb\s+1\s+3\.4\.1\s+1\/1\s+40s/);
  out = (await kubectl(c, "get loaf tiny -o jsonpath={.status.conditions[0].reason}")).out;
  expect(out).toBe("AllEnginesReady");

  out = (await kubectl(c, "get loaves.v1beta1.hyperloaf.example loaf-orbit -o yaml")).out;
  expect(out).toContain(
    "Warning: hyperloaf.example/v1beta1 Loaf is deprecated; use hyperloaf.example/v1 Loaf",
  );
  expect(out).toContain("apiVersion: hyperloaf.example/v1beta1");
  expect(out).toContain("slices: 3");
  expect(out).not.toContain("engines:");
  out = await apply(c, loaf("old", "{plan: baguette, slices: 2}", "v1beta1"));
  expect(out).toContain("loaf.hyperloaf.example/old created");
  expect(c.get("loaf/old")!["spec"].engines).toBe(2);
  expect(c.get("loaf/old")!.apiVersion).toBe("hyperloaf.example/v1");

  out = (await kubectl(c, "explain loaf.spec")).out;
  expect(out).toContain("What the customer pays for.");
  out = (await kubectl(c, "api-versions")).out;
  expect(out).toContain("hyperloaf.example/v1\nhyperloaf.example/v1beta1");

  c.patch("loaf-system/deployment/loaf-operator", { spec: { replicas: 0 } });
  c.advance(40);
  out = (await kubectl(c, "get loaves.v1beta1.hyperloaf.example")).out;
  expect(out).toContain(
    'conversion webhook for hyperloaf.example/v1, Kind=Loaf failed: Post "https://loaf-operator.loaf-system.svc:9443/convert?timeout=30s": no endpoints available for service "loaf-operator"',
  );
  expect((await kubectl(c, "get loaves")).out).toContain("loaf-orbit");
});

const toaster: Manifest = {
  apiVersion: "apiextensions.k8s.io/v1",
  kind: "CustomResourceDefinition",
  metadata: { name: "toasters.example.com" },
  spec: {
    group: "example.com",
    scope: "Namespaced",
    names: { plural: "toasters", singular: "toaster", kind: "Toaster" },
    versions: [
      {
        name: "v1",
        served: true,
        storage: true,
        subresources: {
          status: {},
          scale: { specReplicasPath: ".spec.slots", statusReplicasPath: ".status.slots" },
        },
        additionalPrinterColumns: [
          { name: "Slots", type: "integer", jsonPath: ".spec.slots" },
          { name: "Name Tag", type: "string", jsonPath: ".spec.tag", priority: 1 },
        ],
        schema: {
          openAPIV3Schema: {
            type: "object",
            properties: {
              spec: {
                type: "object",
                "x-kubernetes-validations": [
                  { rule: "self.min <= self.slots", message: "too few slots" },
                  { rule: "!has(self.tag) || self.tag.size() > 0" },
                ],
                properties: {
                  slots: { type: "integer" },
                  min: { type: "integer", default: 1 },
                  color: {
                    type: "string",
                    "x-kubernetes-validations": [{ rule: "self == oldSelf" }],
                  },
                  tag: { type: "string", nullable: true },
                  port: { "x-kubernetes-int-or-string": true },
                  extra: { type: "object", "x-kubernetes-preserve-unknown-fields": true },
                  bag: { type: "object" },
                },
              },
              status: { type: "object", properties: { slots: { type: "integer" } } },
            },
          },
        },
      },
    ],
  },
};

const one = (spec: string): string =>
  `apiVersion: example.com/v1\nkind: Toaster\nmetadata: {name: t}\nspec: ${spec}\nstatus: {slots: 9}\n`;

test("a definition of one's own: rules, subresources, columns", async () => {
  const c = small();
  const bad = JSON.stringify(toaster).replace("self.min <= self.slots", "self.min.matches('x')");
  let out = await apply(c, bad);
  expect(out).toContain(
    "compilation failed: ERROR: <input>:1:10: undeclared reference to 'matches'",
  );
  expect(await apply(c, JSON.stringify(toaster))).toContain("created");
  out = await apply(c, one("{slots: 0, color: red}"));
  expect(out).toContain('spec: Invalid value: "object": too few slots');
  out = await apply(c, one("{slots: 2, color: red, port: http, extra: {a: 1}, tag: null}"));
  expect(out).toContain("created");
  expect(c.get("default/toaster/t")!["status"]).toBeUndefined();
  out = await apply(c, one("{slots: 2, color: blue, bag: {a: 1}}"), "replace");
  expect(out).toContain('unknown field "spec.bag.a"');
  out = (
    await kubectl(c, ["patch", "toaster", "t", "--type=merge", "-p", '{"spec":{"color":"blue"}}'])
  ).out;
  expect(out).toContain('spec.color: Invalid value: "string": failed rule: self == oldSelf');
  out = (await kubectl(c, "scale toaster t --replicas=5")).out;
  expect(out).toContain("scaled");
  expect(c.get("default/toaster/t")!["spec"].slots).toBe(5);
  expect(c.get("default/toaster/t")!.metadata["generation"]).toBe(2);
  out = (await kubectl(c, "get toasters")).out;
  expect(out).toMatch(/NAME\s+SLOTS\n/);
  out = (await kubectl(c, "get toasters -o wide")).out;
  expect(out).toContain("NAME TAG");
});

test("the owners of fields are no unknown fields", async () => {
  const c = baseline();
  c.advance(60);
  await apply(c, loaf("tiny", "{plan: baguette}"), "apply --server-side");
  const { out } = await kubectl(c, `patch loaf tiny --type merge -p {"spec":{"engines":2}}`);
  expect(out).toBe("loaf.hyperloaf.example/tiny patched\n");
});
