/** Vault's ACL policies, the part of HCL that they use: paths with capabilities. */
export const DEFAULT_POLICY = `# Allow tokens to look up their own properties
path "auth/token/lookup-self" {
    capabilities = ["read"]
}

# Allow tokens to renew themselves
path "auth/token/renew-self" {
    capabilities = ["update"]
}

# Allow tokens to revoke themselves
path "auth/token/revoke-self" {
    capabilities = ["update"]
}
`;

interface Rule {
  path: string;
  capabilities: string[];
}

export function parsePolicy(text: string): Rule[] {
  const code = text.replace(/^\s*(#|\/\/).*$/gm, "");
  return [...code.matchAll(/path\s+"([^"]*)"\s*\{([^}]*)\}/g)].map(([, path, body]) => ({
    path: path!,
    capabilities: [
      ...(/capabilities\s*=\s*\[([^\]]*)\]/.exec(body!)?.[1] ?? "").matchAll(/"(\w+)"/g),
    ].map((m) => m[1]!),
  }));
}

/** `+` is one segment, a `*` at the end is anything. */
function matches(pattern: string, path: string): boolean {
  const glob = pattern.endsWith("*");
  const source = (glob ? pattern.slice(0, -1) : pattern)
    .split("+")
    .map((part) => part.replace(/[.*?^${}()|[\]\\]/g, "\\$&"))
    .join("[^/]*");
  return new RegExp(`^${source}${glob ? "" : "$"}`).test(path);
}

/** The most exact path counts: the longer the part without a wildcard, the more exact. */
const weight = (pattern: string): number => {
  const wild = pattern.search(/[+*]/);
  return wild < 0 ? Number.MAX_SAFE_INTEGER : wild * 1000 + pattern.length;
};

export function allowed(policies: string[], path: string, capability: string): boolean {
  const found = policies.flatMap(parsePolicy).filter((r) => matches(r.path, path));
  const best = Math.max(...found.map((r) => weight(r.path)));
  const all = found.filter((r) => weight(r.path) === best).flatMap((r) => r.capabilities);
  return !all.includes("deny") && all.includes(capability);
}
