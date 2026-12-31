/** Pieces of shaders for other shaders. Apart from terrain.ts, so that who needs a piece does not load the ground. */

/** The part of a shader before one of its functions: helpers without what comes after. */
export function before(code: string, name: string): string {
  const at = code.indexOf(`\nfn ${name}(`);
  if (at < 0) throw new Error(`no fn ${name} in the shader`);
  return code.slice(0, at + 1);
}
/** `struct Name { ... }` out of a shader. */
export function structOf(code: string, name: string): string {
  const at = code.indexOf(`struct ${name} {`);
  if (at < 0) throw new Error(`no struct ${name} in the shader`);
  return `${code.slice(at, code.indexOf("\n}", at))}\n}\n`;
}
