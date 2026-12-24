/** Which images the registries have. */
import type { App, Manifest } from "../api";
import { BASELINE } from "../baseline";
import { tagOf } from "../store/defaults";
import type { Json } from "../util/json";

/** An `App` may say which other tags of its image there are. */
export interface Tagged extends App {
  tags?: readonly string[];
}

export interface Image {
  /** With registry host: "docker.io/library/redis". */
  full: string;
  /** Without: "library/redis", as in `App.image`. */
  name: string;
  tag: string;
}

export function parseImage(image: string): Image {
  const tag = tagOf(image);
  const path = image.replace(/@.*$/, "").replace(/:[^/:]*$/, "");
  const [first = "", ...rest] = path.split("/");
  const host = rest.length && /[.:]|^localhost$/.test(first) ? first : "docker.io";
  let name = host === first ? rest.join("/") : path;
  if (host === "docker.io" && !name.includes("/")) name = `library/${name}`;
  return { full: `${host}/${name}`, name, tag };
}

/** The hosts under which our own registry is known. */
export const OWN_HOSTS = ["registry.hyperloaf.example", "registry.platform:5000"];
export const isOwn = (image: string): boolean =>
  OWN_HOSTS.some((host) => image.startsWith(`${host}/`));

function imagesOf(manifests: readonly Manifest[]): string[] {
  return manifests.flatMap((m) => {
    const spec: Json = m["spec"];
    const pod = (spec?.jobTemplate?.spec ?? spec)?.template?.spec;
    return (pod?.containers ?? []).map((c: Json) => c.image);
  });
}

/** Images for a quick look around: `kubectl run -it --rm look --image=busybox`. Any tag. */
export const TOOLS = [
  "docker.io/library/busybox",
  "docker.io/library/alpine",
  "docker.io/library/debian",
  "docker.io/library/ubuntu",
  "docker.io/curlimages/curl",
  "docker.io/nicolaka/netshoot",
];

/** Others that everybody tries first. Any tag, too. */
const POPULAR = ["docker.io/library/nginx", "docker.io/library/httpd", "registry.k8s.io/pause"];

export class Images {
  private readonly tags = new Map<string, Set<string>>();

  constructor(apps: readonly Tagged[]) {
    for (const image of imagesOf(BASELINE)) this.add(image);
    for (const full of this.tags.keys()) {
      // The last one counts, as in the kubelet: an incident may bring a version of its own.
      const app = apps.findLast((a) => parseImage(full).name === a.image);
      for (const tag of app?.tags ?? []) this.add(`${full}:${tag}`);
    }
    for (const app of apps)
      if (app.tags && ![...this.tags.keys()].some((full) => parseImage(full).name === app.image))
        for (const tag of app.tags) this.add(`docker.io/${app.image}:${tag}`);
  }

  /** Repository and tags, as our own registry lists them. */
  catalog(): Map<string, string[]> {
    const found = new Map<string, string[]>();
    for (const [full, tags] of this.tags)
      if (isOwn(full)) found.set(parseImage(full).name, [...tags]);
    return found;
  }

  add(image: string): void {
    const { full, tag } = parseImage(image);
    const known = this.tags.get(full);
    if (known) known.add(tag);
    else this.tags.set(full, new Set([tag]));
  }

  /** Undefined when a node can pull it, else what containerd says. */
  trouble(image: string): string | undefined {
    const { full, tag } = parseImage(image);
    if (TOOLS.includes(full) || POPULAR.includes(full)) return undefined;
    const known = this.tags.get(full);
    if (known?.has(tag)) return undefined;
    const reference = `${full}:${tag}`;
    const start = `failed to pull and unpack image "${reference}": failed to resolve reference "${reference}"`;
    return known
      ? `rpc error: code = NotFound desc = ${start}: ${reference}: not found`
      : `rpc error: code = Unknown desc = ${start}: pull access denied, repository does not exist or may require authorization: server message: insufficient_scope: authorization failed`;
  }
}
