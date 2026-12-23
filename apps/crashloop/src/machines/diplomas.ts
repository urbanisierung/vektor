/** Certificates and TLS Secrets: framed diplomas on the north wall of the security room. */
import { type Manifest, type Ref, START } from "@vektor/cluster";
import type { Material, MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { areaOf, roomOf } from "../building/plan";
import { refOf } from "../cluster/view";
import { fit, printable } from "./lettering";
import { LOOKS } from "./looks";
import { boxes, CUBE, engrave, sculpt } from "./shapes";
import { Group, Pose } from "./stage";
import type { Section, World } from "./world";

export type PaperStatus = "good" | "soon" | "expired" | "notready";

export interface Diploma {
  ref: Ref;
  kind: "Certificate" | "Secret";
  name: string;
  namespace: string;
  domain: string;
  /** "12 MAR 2027", or "" where nobody knows. */
  until: string;
  /** Milliseconds; NaN where nobody knows. */
  notAfter: number;
  ready: boolean;
  status: PaperStatus;
}

const MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
export function dateText(iso: string | undefined): string {
  const date = new Date(iso ?? NaN);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

const WEEK = 7 * 86_400_000;
export function statusAt(ready: boolean, notAfter: number, now: number): PaperStatus {
  if (notAfter <= now) return "expired";
  if (!ready) return "notready";
  return notAfter - now < WEEK ? "soon" : "good";
}

const RANK: Readonly<Record<PaperStatus, number>> = { expired: 0, notready: 1, soon: 2, good: 3 };

/** One for every Certificate, and one for every TLS Secret that no Certificate has made. Trouble first. */
export function papersOf(
  certificates: readonly Manifest[],
  secrets: readonly Manifest[],
  now: number,
): Diploma[] {
  const made = new Set<string>();
  const out: Diploma[] = certificates.map((c) => {
    const { name, namespace = "default" } = c.metadata;
    const { spec = {}, status = {} } = c;
    made.add(`${namespace}/${spec.secretName}`);
    const conditions: { type: string; status: string }[] = status.conditions ?? [];
    const ready = conditions.some((x) => x.type === "Ready" && x.status === "True");
    const notAfter = Date.parse(status.notAfter ?? "");
    return {
      ref: refOf(c),
      kind: "Certificate",
      name,
      namespace,
      domain: spec.dnsNames?.[0] ?? spec.commonName ?? "",
      until: dateText(status.notAfter),
      notAfter,
      ready,
      status: statusAt(ready, notAfter, now),
    };
  });
  for (const s of secrets) {
    const { name, namespace = "default" } = s.metadata;
    if (s["type"] !== "kubernetes.io/tls" || made.has(`${namespace}/${name}`)) continue;
    out.push({
      ref: refOf(s),
      kind: "Secret",
      name,
      namespace,
      domain: "",
      until: "",
      notAfter: NaN,
      ready: true,
      status: "good",
    });
  }
  return out.toSorted((a, b) => RANK[a.status] - RANK[b.status] || a.ref.localeCompare(b.ref));
}

const WORDS: Readonly<Record<PaperStatus, string>> = {
  good: "",
  soon: "expires soon",
  expired: "expired",
  notready: "not ready",
};
export function stateOfPaper({ status, until, kind }: Diploma): string {
  const date = until && `valid until ${until}`;
  if (status !== "good") return date ? `${WORDS[status]}, ${date}` : WORDS[status];
  return date || (kind === "Secret" ? "TLS key and certificate" : "ready");
}

const COLUMNS = [11.4, 12.13, 12.86, 13.59, 15.6, 16.33, 17.06, 17.79] as const;
const ROWS = [1.89, 1.51] as const;
export const FRAMES = COLUMNS.length * ROWS.length;
/** Middle of the frame: x in the world, height above the floor. */
export const frameAt = (i: number): readonly [x: number, y: number] => [
  COLUMNS[i % COLUMNS.length]!,
  ROWS[Math.floor(i / COLUMNS.length)]!,
];

const W = 0.31;
const H = 0.19;
const frame = (w: number, h: number, t: number, z: number, deep: number): MeshData =>
  boxes(
    [[0, h - t, z], [w, t, deep], 0.005],
    [[0, t - h, z], [w, t, deep], 0.005],
    [[t - w, 0, z], [t, h - 2 * t, deep], 0.005],
    [[w - t, 0, z], [t, h - 2 * t, deep], 0.005],
  );
const OAK = frame(W, H, 0.022, 0.022, 0.018);
const GILT = frame(W - 0.04, H - 0.04, 0.005, 0.03, 0.006);
const SHEET = boxes([
  [0, 0, 0.018],
  [W - 0.035, H - 0.035, 0.004],
]);
const BORDER = frame(W - 0.052, H - 0.052, 0.002, 0.024, 0.001);
const AMBER = frame(W - 0.062, H - 0.062, 0.005, 0.025, 0.002);
const SEAL = sculpt((m) => {
  const disc = (r: number, from: number, to: number, sides: number): void =>
    m.pipe(
      [
        [0, 0, from],
        [0, 0, to],
      ],
      r,
      sides,
    );
  disc(0.033, 0.022, 0.028, 18);
  disc(0.022, 0.028, 0.034, 9);
});
const RIBBONS = boxes(
  [
    [-0.012, -0.043, 0.025],
    [0.008, 0.022, 0.002],
  ],
  [
    [0.012, -0.043, 0.025],
    [0.008, 0.022, 0.002],
  ],
);
const STAMP = frame(0.17, 0.052, 0.007, 0, 0.002);
/** Lines that run from a blow near the upper left corner: x, y, length, turn. */
const CRACKS = [
  [-0.12, 0.07, 0.2, -0.5],
  [-0.12, 0.07, 0.14, -1.25],
  [-0.12, 0.07, 0.11, 2.55],
  [-0.12, 0.07, 0.07, 1.2],
  [-0.12, 0.07, 0.13, 0.12],
  [0.03, -0.012, 0.15, -0.95],
  [0.03, -0.012, 0.11, -0.12],
] as const;

const fitted = (text: string, size: number): string => printable(fit(text, size, 0.48));

/** A frame and all that is in it. `tilt` turns it about its middle. */
function hang(group: Group, at: Pose, paper: Diploma): void {
  const bad = paper.status === "expired" || paper.status === "notready";
  const tilt = bad ? (paper.name.length % 2 ? 0.11 : -0.11) : 0;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const turned = (x: number, y: number, z: number): V3 => [cos * x - sin * y, sin * x + cos * y, z];
  const put = (mesh: MeshData, look: Material, x = 0, y = 0): void => {
    const [px, py] = turned(x, y, 0);
    group.put([mesh, look, { castsShadow: false }], at, px, py, 0, 1, 1, 1, 0, 0, tilt);
  };
  const write = (
    look: Material,
    text: string,
    size: number,
    x: number,
    y: number,
    rz = 0,
  ): void => {
    engrave(group, look, at, fitted(text, size), size, turned(x, y, 0.0235), tilt + rz);
  };
  put(OAK, LOOKS.oak);
  put(GILT, LOOKS.brass);
  put(SHEET, LOOKS.paper);
  put(BORDER, LOOKS.ink);
  put(SEAL, LOOKS.brass, 0.19, -0.07);
  put(RIBBONS, LOOKS.red, 0.19, -0.07);
  write(LOOKS.ink, "CERTIFICATE", 0.02, 0, 0.102);
  write(LOOKS.ink, paper.name, 0.042, 0, 0.06);
  write(LOOKS.ink, paper.domain || paper.namespace, 0.025, 0, 0.018);
  if (paper.until) write(LOOKS.ink, `VALID UNTIL ${paper.until}`, 0.023, -0.04, -0.095);
  if (paper.status === "soon") {
    put(AMBER, LOOKS.waiting);
    write(LOOKS.ink, "EXPIRES SOON", 0.028, -0.04, -0.038);
  }
  if (!bad) return;
  // The stamp lies across it, and the glass is broken.
  const slant = 0.2;
  const [sx, sy] = turned(-0.03, -0.045, 0);
  group.put([STAMP, LOOKS.red], at, sx, sy, 0.034, 1, 1, 1, 0, 0, tilt + slant);
  const stamp = paper.status === "expired" ? "EXPIRED" : "NOT READY";
  engrave(group, LOOKS.red, at, stamp, 0.048, turned(-0.03, -0.045, 0.035), tilt + slant);
  for (const [x, y, length, turn] of CRACKS) {
    const [px, py] = turned(
      x + (Math.cos(turn) * length) / 2,
      y + (Math.sin(turn) * length) / 2,
      0,
    );
    group.put(
      [CUBE, LOOKS.chrome, { castsShadow: false }],
      at,
      px,
      py,
      0.038,
      length,
      0.0025,
      0.001,
      0,
      0,
      tilt + turn,
    );
  }
}

export function createDiplomas(world: World): Section {
  const { view, things, stage } = world;
  const room = roomOf("security");
  const { min } = areaOf("security");
  const hung = new Map<number, { signature: string; group: Group }>();
  let papers: Diploma[] = [];
  let wait = 0;

  const now = (): number => START + view.now * 1000;

  const change = (): void => {
    papers = papersOf(view.list("certificate"), view.list("secret"), now());
    const shown = papers.slice(0, FRAMES);
    for (let i = 0; i < FRAMES; i++) {
      const paper = shown[i];
      const known = hung.get(i);
      const signature = paper ? JSON.stringify(paper) : "";
      if (known?.signature === signature) continue;
      known?.group.remove();
      hung.delete(i);
      things.delete(`diploma ${i}`);
      if (!paper) continue;
      const [x, y] = frameAt(i);
      const pose = new Pose(x, min[1] + y, min[2]);
      const group = new Group(stage, room);
      hang(group, pose, paper);
      hung.set(i, { signature, group });
      things.set(`diploma ${i}`, {
        pose,
        min: [-W, -H, 0],
        max: [W, H, 0.05],
        describe: () => ({
          ref: paper.ref,
          title: paper.name,
          kind: paper.kind,
          namespace: paper.namespace,
          state: stateOfPaper(paper),
          skill: "certificates",
          bad: paper.status !== "good",
        }),
      });
    }
  };

  return {
    change,
    update(dt) {
      // Time alone can spoil a certificate.
      if ((wait -= dt) > 0) return;
      wait = 1;
      for (let i = 0; i < papers.length; i++) {
        const p = papers[i]!;
        if (p.kind === "Certificate" && statusAt(p.ready, p.notAfter, now()) !== p.status) {
          change();
          return;
        }
      }
    },
  };
}
