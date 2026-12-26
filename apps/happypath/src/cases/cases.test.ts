import { BpmnModdle } from "bpmn-moddle";
import { describe, expect, test } from "vite-plus/test";
import { CASES, FILES, loadCase, loadMinistry } from ".";
import ministry from "./ministry.bpmn?raw";
import { solve } from "./solve";

describe.each(CASES)("%s", (id) => {
  const c = loadCase(id);

  test("its happy path is as short as the file says", () => {
    expect(solve(c)).toMatchObject({ beats: c.par });
  });

  test("it cannot be closed without redrawing", () => {
    expect(solve(c, false)).toBeNull();
  });

  test("every end can be reached and has its words", () => {
    for (const node of c.nodes.values()) {
      if (node.kind !== "end" || node.scope || node.pool !== c.pool) continue;
      expect(node.good || node.bad, node.id).not.toBe("");
      if (node.good)
        expect(
          solve(c, true, (s) => s.over!.good && s.over!.node === node.id),
          node.id,
        ).not.toBeNull();
    }
  });

  test("everything has a place, a text and three hints", () => {
    expect(c.hints).toHaveLength(3);
    for (const node of c.nodes.values()) {
      expect(node.box.w, node.id).toBeGreaterThan(0);
      if (node.kind !== "sub" && node.name) expect(node.text || node.bad, node.id).not.toBe("");
    }
    for (const flow of c.flows.values()) expect(flow.points.length, flow.id).toBeGreaterThan(1);
  });
});

test("Grandma's pension needs the same ink twice", () => {
  const c = loadCase("pension");
  expect(solve(c)!.edits).toBeGreaterThan(c.ink);
});

test("the Ministry has a door for every case, and no end", () => {
  const nodes = [...loadMinistry().nodes.values()];
  expect(nodes.filter((n) => n.kind === "sub").map((n) => n.id)).toEqual(CASES);
  expect(nodes.some((n) => n.kind === "end")).toBe(false);
});

test.each([...Object.entries(FILES), ["ministry", ministry]])(
  "%s is valid BPMN",
  async (_, xml) => {
    const { warnings } = await new BpmnModdle().fromXML(xml);
    expect(warnings).toEqual([]);
  },
);
