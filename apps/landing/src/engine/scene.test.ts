import { meshProblem } from "@vektor/engine/meshes";
import { expect, test } from "vite-plus/test";
import { hoop } from "./scene";

test("the rings are sound meshes, thin and wide ones too", () => {
  expect(meshProblem(hoop(1.5, 0.075, 0.13))).toBeNull();
  expect(meshProblem(hoop(0.56, 0.06, 0.16))).toBeNull();
});
