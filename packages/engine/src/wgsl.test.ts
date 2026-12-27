import { expect, test } from "vite-plus/test";
import { stripWgsl } from "../wgsl.mjs";

test("comments and empty lines go, lines and column 0 stay", () => {
  const code = `// head
struct A {
    a: f32, // why
}

/* a /* nested */ one
   over lines */
fn f(x: f32) -> f32 {
  if x > 0.0 {
    return x/*y*/+1.0;
  }
  return x / 2.0; // half
}
`;
  expect(stripWgsl(code)).toBe(
    "struct A {\n a: f32,\n}\nfn f(x: f32) -> f32 {\n if x > 0.0 {\n return x +1.0;\n }\n return x / 2.0;\n}\n",
  );
});
