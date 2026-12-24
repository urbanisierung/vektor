export function stripWgsl(code: string): string;
export function wgsl(): {
  name: string;
  apply: "build";
  enforce: "pre";
  load(id: string): Promise<string | undefined>;
};
