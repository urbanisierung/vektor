import { expect, test } from "vite-plus/test";
import { manifestsFor } from "./manifests";
import { parseYaml } from "./yaml";

const said = (text: string): string => {
  try {
    return JSON.stringify(parseYaml(text));
  } catch (error) {
    return (error as Error).message;
  }
};
const pod = (...lines: string[]): string => ["spec:", "  containers:", ...lines].join("\n");

test("reads what people write", () => {
  expect(said("a: 1\nb: [x, 'y z', {c: d}]\nc:\n- k: v # note\n  l: yes\n- m\n")).toBe(
    '{"a":1,"b":["x","y z",{"c":"d"}],"c":[{"k":"v","l":true},"m"]}',
  );
  expect(
    said("a: |\n  one\n   two\nb: >-\n  one\n  two\n\n  three\nc: 0755\nd: http://x:1\n"),
  ).toBe('{"a":"one\\n two\\n","b":"one two\\nthree","c":493,"d":"http://x:1"}');
  expect(said('{"a": {"b": [1, "c"]}, "d": null}')).toBe('{"a":{"b":[1,"c"]},"d":null}');
});

// Every line below is what sigs.k8s.io/yaml prints for the same text.
test("complains as Go does", () => {
  expect(said(pod("  - name: a", "    image b"))).toBe("yaml: line 5: could not find expected ':'");
  expect(said(pod("  - command:", "    - etcd", "    --a=b", "    image: x"))).toBe(
    "yaml: line 6: could not find expected ':'",
  );
  expect(said(pod("  - name: a", "     image: b"))).toBe(
    "yaml: line 4: mapping values are not allowed in this context",
  );
  expect(said(pod("  - name: a", "   image: b"))).toBe("yaml: line 3: did not find expected key");
  expect(said(pod("\t- name: a"))).toBe(
    "yaml: line 3: found character that cannot start any token",
  );
  // A dash too far in is no error: it belongs to the line before.
  expect(said(pod("  - command:", "    - etcd", "      - --a=b"))).toBe(
    '{"spec":{"containers":[{"command":["etcd - --a=b"]}]}}',
  );
});

test("the manifests of kubeadm are pods", () => {
  const files = manifestsFor("control-1", "10.0.0.10");
  expect(Object.keys(files)).toHaveLength(4);
  for (const [name, text] of Object.entries(files)) {
    const { metadata, spec } = parseYaml(text);
    expect(`${metadata.name}.yaml`).toBe(name);
    expect(spec.containers[0].command[0]).toBe(metadata.name);
  }
});
