// Shaders ship without comments: a Vite plugin for `?raw` imports of .wgsl, in builds only.

/**
 * Removes comments (block comments nest in WGSL, which has no strings) and empty lines. Lines stay,
 * and a line stays indented or not: the engine cuts functions out of shaders by that.
 */
export function stripWgsl(code) {
  let out = "";
  let depth = 0;
  for (let i = 0; i < code.length; i++) {
    const pair = code[i] + code[i + 1];
    if (pair === "/*") {
      depth++;
      i++;
    } else if (depth > 0) {
      if (pair === "*/") {
        i++;
        if (--depth === 0) out += " ";
      } else if (code[i] === "\n") out += "\n";
    } else if (pair === "//") {
      while (i + 1 < code.length && code[i + 1] !== "\n") i++;
    } else out += code[i];
  }
  const lines = out.split("\n").map((line) => line.trimEnd().replace(/^\s+/, " "));
  return lines.filter(Boolean).join("\n") + "\n";
}

export function wgsl() {
  return {
    name: "wgsl",
    apply: "build",
    enforce: "pre",
    async load(id) {
      if (!id.endsWith(".wgsl?raw")) return;
      const { readFile } = await import("node:fs/promises");
      const code = await readFile(id.slice(0, -"?raw".length), "utf8");
      return `export default ${JSON.stringify(stripWgsl(code))};`;
    },
  };
}
