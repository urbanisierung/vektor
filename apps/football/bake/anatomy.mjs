/**
 * Bakes src/squad/body/anatomy.bin: skin of head, neck, arms, hands and legs, fitted to the rest pose of packages/people, and
 * what makes faces differ. Source: base mesh, targets and weights of MakeHuman, released as CC0 1.0 (its LICENSE.md, section C;
 * every file used says so). None of its code is used.
 *   git clone --depth 1 https://github.com/makehumancommunity/makehuman ~/makehuman
 *   node bake/anatomy.mjs ~/makehuman
 */
import { readFileSync, writeFileSync } from "node:fs";
import { ARM, AVERAGE, bone, restPose } from "../../../packages/people/src/skeleton.ts";

const data = `${process.argv[2]}/makehuman/data/`;
const HEIGHT = 1.8;
const read = (file) => {
  const text = readFileSync(data + file, "utf8");
  if (!/CC0/.test(text)) throw new Error(`${file} does not say CC0`);
  return text;
};
const lines = (text) => text.split("\n").filter((l) => l && l[0] !== "#");

// ---- source ----
const base = [];
const groups = {};
let group = "";
for (const line of lines(read("3dobjs/base.obj"))) {
  const [kind, ...rest] = line.trim().split(/\s+/);
  // It looks along +Z in decimetres, we along -Z in metres.
  if (kind === "v") base.push([-rest[0] / 10, rest[1] / 10, -rest[2] / 10]);
  else if (kind === "g") groups[(group = rest[0])] ??= [];
  else if (kind === "f") groups[group].push(rest.map((r) => Number.parseInt(r, 10) - 1));
}
const N = base.length;
const target = (file) =>
  lines(read(`targets/${file}.target`)).map((l) => {
    const [i, x, y, z] = l.trim().split(/\s+/).map(Number);
    return [i, -x / 10, y / 10, -z / 10];
  });
const mixed = (parts) => {
  const v = base.map((p) => [...p]);
  for (const [file, w] of parts)
    for (const [i, ...d] of target(file)) for (let c = 0; c < 3; c++) v[i][c] += w * d[c];
  return v;
};
const PEOPLES = ["african", "asian", "caucasian"];
const macro = (people, muscle) =>
  mixed([
    ...PEOPLES.map((p) => [`macrodetails/${p}-male-young`, people[p] ?? 0]),
    ["macrodetails/universal-male-young-averagemuscle-averageweight", 1 - muscle],
    ["macrodetails/universal-male-young-maxmuscle-averageweight", muscle],
  ]);
const EVEN = { african: 1 / 3, asian: 1 / 3, caucasian: 1 / 3 };
/** Footballers: between the average and the bodybuilder. */
const MUSCLE = 0.35;

// ---- weights, on our bones ----
const rig = JSON.parse(read("rigs/default.mhskel"));
const file = JSON.parse(read("rigs/default_weights.mhw"));
const ours = (name) => {
  const s = name.endsWith(".L") ? "L" : name.endsWith(".R") ? "R" : "";
  const n = s ? name.slice(0, -2) : name;
  if (/^(root|pelvis|spine0[45])/.test(n)) return "hips";
  if (n === "spine03") return "spine";
  if (/^(spine0[12]|breast)/.test(n)) return "chest";
  if (/^(clavicle|shoulder)/.test(n)) return `clav${s}`;
  if (n === "neck01" || n === "neck02") return "neck";
  if (n.startsWith("upperarm")) return `arm${s}`;
  if (n === "lowerarm01") return `fore${s}`;
  if (n === "lowerarm02") return `twist${s}`;
  if (/^(wrist|metacarpal)/.test(n)) return `hand${s}`;
  const f = /^finger(\d)-(\d)$/.exec(n);
  if (f)
    return `${["thumb", "index", "middle", "ring", "little"][f[1] - 1]}${f[2] > 1 ? 2 : 1}${s}`;
  if (n.startsWith("upperleg")) return `thigh${s}`;
  if (n.startsWith("lowerleg")) return `shin${s}`;
  if (n === "foot") return `foot${s}`;
  if (n.startsWith("toe")) return `toe${s}`;
  if (/^(jaw|tongue|special04|oris0[127]|oris06\.)/.test(n) || (n === "oris06" && s)) return "jaw";
  if (n === "orbicularis03") return `lid${s}`;
  if (n === "eye") return `eye${s}`;
  return "head";
};
const pulls = Array.from({ length: N }, () => new Map());
for (const [name, list] of Object.entries(file.weights)) {
  const to = ours(name);
  for (const [i, w] of list) pulls[i].set(to, (pulls[i].get(to) ?? 0) + w);
}
// Lashes have no weights: they go with the lid beside them.
const weighted = [...new Set(groups.body.flat())];
for (const i of new Set(
  Object.entries(groups).flatMap(([n, f]) => (/eyelashes/.test(n) ? f.flat() : [])),
)) {
  const p = pulls[i];
  if (p.size) continue;
  const gap = (j) => Math.hypot(...base[i].map((x, c) => x - base[j][c]));
  let near = weighted[0];
  for (const j of weighted) if (gap(j) < gap(near)) near = j;
  for (const [k, w] of pulls[near]) p.set(k, w);
}
for (const p of pulls) {
  const sum = [...p.values()].reduce((a, b) => a + b, 0) || 1;
  for (const [k, w] of p) p.set(k, w / sum);
}

// ---- fitting: every bone's part turned, moved and stretched onto ours ----
const rest = restPose({ ...AVERAGE, height: HEIGHT });
const mine = (name) => [0, 1, 2].map((c) => rest[bone(name) * 3 + c]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len = (a) => Math.hypot(...a);
const unit = (a) => a.map((x) => x / len(a));
/** Rows: along, across, up from these. */
const frame = (along, across) => {
  const a = unit(along);
  const c = unit(
    sub(
      across,
      a.map((x) => x * dot(a, across)),
    ),
  );
  return [a, c, cross(a, c)];
};
/** p -> to + turned and stretched (p - from); `long` along the first axis, `wide` along the others. */
const fitting = (from, to, F, T, long, wide) => (p) => {
  const d = sub(p, from);
  const s = [dot(d, F[0]) * long, dot(d, F[1]) * wide, dot(d, F[2]) * wide];
  return [0, 1, 2].map((c) => to[c] + s[0] * T[0][c] + s[1] * T[1][c] + s[2] * T[2][c]);
};
/** p, turned by `angle` around an axis of unit length through `at`. */
const turned = (p, at, axis, angle) => {
  const d = sub(p, at);
  const [c, n, x] = [Math.cos(angle), Math.sin(angle), cross(axis, d)];
  return d.map((v, i) => at[i] + v * c + x[i] * n + axis[i] * dot(axis, d) * (1 - c));
};
function fit(v) {
  const joint = (name) => {
    const ids = rig.joints[`${name}____head`];
    return [0, 1, 2].map((c) => ids.reduce((s, i) => s + v[i][c], 0) / ids.length);
  };
  const ys = [...new Set(groups.body.flat())].map((i) => v[i][1]);
  const k = HEIGHT / (Math.max(...ys) - Math.min(...ys));
  const T = {};
  const FRONT = [0, 0, -1];
  const upright = [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ];
  const eyes = joint("eye.L").map((x, c) => (x + joint("eye.R")[c]) / 2);
  const size = HEIGHT / 1.7;
  T.head = fitting(
    eyes,
    [0, mine("head")[1] + 0.07 * size, -0.0725 * size - 0.0002],
    upright,
    upright,
    k,
    k,
  );
  T.jaw = T.lidL = T.lidR = T.eyeL = T.eyeR = T.head;
  // The chest hangs below our neck; the neck lies between the two.
  T.chest = fitting(joint("neck01"), [0, 1.478, 0.022], upright, upright, k, k * 0.96);
  T.hips = T.spine = T.clavL = T.clavR = T.chest;
  const [low, high] = [joint("neck01")[1], joint("neck03")[1] + 0.02];
  T.neck = (p) => {
    const t = Math.min(1, Math.max(0, (p[1] - low) / (high - low)));
    const [a, b] = [T.chest(p), T.head(p)];
    return a.map((x, c) => x + (b[c] - x) * t);
  };
  for (const s of ["L", "R"]) {
    const bend = (from, to, a, b, across, over, wide = k) => {
      const [F, G] = [sub(joint(to), joint(from)), sub(b, a)];
      return fitting(joint(from), a, frame(F, across), frame(G, over), len(G) / len(F), wide);
    };
    const arm = mine(`arm${s}`);
    const [elbow, wrist] = [mine(`fore${s}`), mine(`hand${s}`)];
    // The crook of the elbow and the thumb look ahead, the knuckles outwards.
    const toThumb = sub(joint(`finger2-1.${s}`), joint(`finger5-1.${s}`));
    const crook = cross(
      sub(joint(`lowerarm01.${s}`), joint(`upperarm01.${s}`)),
      cross(
        sub(joint(`wrist.${s}`), joint(`lowerarm01.${s}`)),
        sub(joint(`lowerarm01.${s}`), joint(`upperarm01.${s}`)),
      ),
    );
    T[`arm${s}`] = bend(`upperarm01.${s}`, `lowerarm01.${s}`, arm, elbow, crook, FRONT);
    const half = unit(crook).map((x, c) => x + unit(toThumb)[c]);
    T[`fore${s}`] = bend(`lowerarm01.${s}`, `wrist.${s}`, elbow, wrist, half, FRONT);
    T[`twist${s}`] = bend(`lowerarm01.${s}`, `wrist.${s}`, elbow, wrist, toThumb, FRONT);
    const side = s === "L" ? -1 : 1;
    const down = [side * ARM[0], ARM[1], 0];
    const hand = fitting(
      joint(`wrist.${s}`),
      wrist,
      frame(sub(joint(`finger3-1.${s}`), joint(`wrist.${s}`)), toThumb),
      frame(down, FRONT),
      k,
      k,
    );
    T[`hand${s}`] = hand;
    // Measured with the hand spread: the thumb comes nearer to the fingers, in two steps.
    const [root, middle, tip] = [1, 2, 3].map((n) => joint(`finger1-${n}.${s}`));
    const near = (angle, at, p) => {
      const spread = sub(hand(tip), hand(root));
      return turned(p, at, unit(cross(spread, down)), angle);
    };
    T[`thumb1${s}`] = (p) => near(0.3, hand(root), hand(p));
    T[`thumb2${s}`] = (p) => near(0.22, T[`thumb1${s}`](middle), T[`thumb1${s}`](p));
    // Our rest pose has straight fingers, which poses bend; at ease they are bent a little.
    const bent = (angle) => turned(down, [0, 0, 0], FRONT, side * angle);
    ["index", "middle", "ring", "little"].forEach((f, i) => {
      const joints = [1, 2, 3].map((n) => joint(`finger${i + 2}-${n}.${s}`));
      const over = frame(bent(0.1 + 0.03 * i), FRONT);
      const one = fitting(
        joints[0],
        hand(joints[0]),
        frame(sub(joints[1], joints[0]), toThumb),
        over,
        k,
        k,
      );
      T[`${f}1${s}`] = one;
      T[`${f}2${s}`] = fitting(
        joints[1],
        one(joints[1]),
        frame(sub(joints[2], joints[1]), toThumb),
        frame(bent(0.36 + 0.05 * i), FRONT),
        k,
        k,
      );
      if (s === "R") {
        const gap = (n, p) =>
          sub(p, mine(`${f}${n}${s}`))
            .map((x) => (x * 1000).toFixed(0))
            .join(" ");
        console.log(
          f,
          "off our knuckles, mm:",
          gap(1, one(joints[0])),
          "|",
          gap(2, one(joints[1])),
        );
      }
    });
    const [hip, knee, ankle] = [mine(`thigh${s}`), mine(`shin${s}`), mine(`foot${s}`)];
    T[`thigh${s}`] = bend(`upperleg01.${s}`, `lowerleg01.${s}`, hip, knee, FRONT, FRONT, k * 0.95);
    T[`shin${s}`] = bend(`lowerleg01.${s}`, `foot.${s}`, knee, ankle, FRONT, FRONT);
    T[`foot${s}`] = T[`toe${s}`] = T[`shin${s}`];
  }
  return {
    at: v.map((p, i) => {
      const out = [0, 0, 0];
      for (const [b, w] of pulls[i]) {
        const q = T[b](p);
        for (let c = 0; c < 3; c++) out[c] += q[c] * w;
      }
      return out;
    }),
    eyes: ["L", "R"].map((s) => T.head(joint(`eye.${s}`))),
    k,
  };
}
const fitted = fit(macro(EVEN, MUSCLE));

// ---- which faces, in which piece ----
const share = (i, test) => [...pulls[i]].reduce((s, [b, w]) => s + (test.test(b) ? w : 0), 0);
const at = fitted.at;
const PIECES = { head: [], armL: [], armR: [], legL: [], legR: [], lash: [] };
for (const f of groups.body) {
  const all = (test) => f.every((i) => test(i));
  if (all((i) => at[i][1] > 1.42 && Math.abs(at[i][0]) < 0.125 && share(i, /^(arm|fore)/) < 0.1))
    PIECES.head.push(f);
  for (const s of ["L", "R"]) {
    if (
      all(
        (i) =>
          share(i, new RegExp(`^(arm|fore|twist|hand|thumb|index|middle|ring|little).*${s}$`)) >
          0.35,
      )
    )
      PIECES[`arm${s}`].push(f);
    if (
      all(
        (i) =>
          at[i][1] < 0.76 && at[i][1] > 0.3 && share(i, new RegExp(`^(thigh|shin)${s}$`)) > 0.5,
      )
    )
      PIECES[`leg${s}`].push(f);
  }
}
// Only the upper ones: the lower are too fine to see.
for (const s of ["l", "r"]) PIECES.lash.push(...groups[`helper-${s}-eyelashes-2`]);

// ---- fewer triangles: edges fall onto one of their ends, the cheapest first ----
/** Adds a plane's quadric, then what a point costs by it. */
const plane = (q, n, d, w) => {
  const [a, b, c] = n;
  [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d].forEach(
    (x, k) => (q[k] += x * w),
  );
};
const error = (q, [x, y, z]) =>
  q[0] * x * x +
  2 * q[1] * x * y +
  2 * q[2] * x * z +
  2 * q[3] * x +
  q[4] * y * y +
  2 * q[5] * y * z +
  2 * q[6] * y +
  q[7] * z * z +
  2 * q[8] * z +
  q[9];

function simplify(triangles, points, want) {
  const faces = triangles.map((t) => [...t]);
  const alive = new Set(faces.keys());
  const around = new Map();
  const quadric = new Map();
  const touch = (i) => around.get(i) ?? around.set(i, new Set()).get(i);
  const Q = (i) => quadric.get(i) ?? quadric.set(i, new Float64Array(10)).get(i);
  const edges = new Map();
  const normal = (t) => cross(sub(points[t[1]], points[t[0]]), sub(points[t[2]], points[t[0]]));
  faces.forEach((t, f) => {
    const n = normal(t);
    const area = len(n) || 1e-12;
    const u = n.map((x) => x / area);
    for (const i of t) {
      touch(i).add(f);
      plane(Q(i), u, -dot(u, points[t[0]]), area);
    }
    for (let k = 0; k < 3; k++) {
      const [a, b] = [t[k], t[(k + 1) % 3]];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      edges.set(key, [...(edges.get(key) ?? []), f]);
    }
  });
  // Rims stay where they are.
  for (const [key, fs] of edges) {
    if (fs.length > 1) continue;
    const [a, b] = key.split(",").map(Number);
    const e = sub(points[b], points[a]);
    const n = unit(cross(e, unit(normal(faces[fs[0]]))));
    for (const i of [a, b]) plane(Q(i), n, -dot(n, points[a]), len(e) ** 2 * 20);
  }
  const cost = (a, b) => {
    const q = Q(a).map((x, k) => x + Q(b)[k]);
    const long = len(sub(points[a], points[b])) ** 2;
    return Math.max(0, error(q, points[b])) + long * 1e-7;
  };
  let queue = [];
  const push = (a, b) => queue.push([cost(a, b), a, b]);
  const refill = () => {
    queue = [];
    for (const f of alive) {
      const t = faces[f];
      for (let k = 0; k < 3; k++) {
        push(t[k], t[(k + 1) % 3]);
        push(t[(k + 1) % 3], t[k]);
      }
    }
    queue.sort((x, y) => x[0] - y[0]);
  };
  while (alive.size > want) {
    refill();
    const moved = new Set();
    let done = 0;
    for (const [, a, b] of queue) {
      if (alive.size <= want) break;
      if (moved.has(a) || moved.has(b)) continue;
      const mineOnly = [...touch(a)].filter((f) => alive.has(f));
      const keep = mineOnly.filter((f) => !faces[f].includes(b));
      const turned = keep.some((f) => {
        const t = faces[f];
        const n = normal(t);
        const m = normal(t.map((i) => (i === a ? b : i)));
        return dot(n, m) < 0.25 * len(n) * len(m);
      });
      if (turned || keep.length === mineOnly.length) continue;
      for (const f of mineOnly) {
        if (!keep.includes(f)) alive.delete(f);
        else {
          faces[f] = faces[f].map((i) => (i === a ? b : i));
          touch(b).add(f);
        }
      }
      Q(a).forEach((x, k) => (Q(b)[k] += x));
      for (const f of touch(b)) if (alive.has(f)) for (const i of faces[f]) moved.add(i);
      moved.add(a);
      if (++done > alive.size * 0.08) break;
    }
    if (!done) break;
  }
  return [...alive].map((f) => faces[f]);
}
const flat = (quads) =>
  quads.flatMap(([a, b, c, d]) =>
    d === undefined
      ? [[a, b, c]]
      : [
          [a, b, c],
          [a, c, d],
        ],
  );
/** Triangles of levels 1 and 0, and of 2 where the source has more than one sees. */
const FEW = {
  head: [1400, 260, 7600],
  armL: [520, 130, 2200],
  armR: [520, 130, 2200],
  legL: [260, 70],
  legR: [260, 70],
  lash: [0, 0],
};

// ---- numbers of our own, only for what is used ----
const number = new Map();
const used = [];
const mineOf = (i) => {
  if (!number.has(i)) number.set(i, used.push(i) - 1);
  return number.get(i);
};
const lists = {};
for (const [name, quads] of Object.entries(PIECES)) {
  const all = flat(quads);
  const [mid, far, near] = FEW[name].map((n) => (n ? simplify(all, at, n) : []));
  const levels = [far, mid, near ?? all];
  lists[name] = levels.map((l) => l.flat().map(mineOf));
  console.log(name, levels.map((l) => l.length).join(" "));
}

// ---- what makes people differ ----
const morphs = [];
const UNIT = 2 / 32767;
/** `d`: metres by which each used vertex moves; the last two are the middles of the eyes. */
const keep = (name, d) => {
  const list = [];
  d.forEach((p, i) => {
    const q = p.map((x) => Math.round(x / UNIT));
    if (Math.hypot(...p) > 1.2e-4) list.push([i, ...q]);
  });
  morphs.push({ name, list });
};
const between = (a, b) => [
  ...used.map((i) => sub(b.at[i], a.at[i])),
  ...a.eyes.map((e, k) => sub(b.eyes[k], e)),
];
for (const p of PEOPLES) keep(p, between(fitted, fit(macro({ [p]: 1 }, MUSCLE))));
keep("muscle", between(fitted, fit(macro(EVEN, 0.8))));
keep("slight", between(fitted, fit(macro(EVEN, 0))));
const PAIRS = {
  head: ["scale-horiz", "scale-vert", "fat", "scale-depth"],
  chin: ["height", "width", "prominent", "bones", "jaw-drop", "cleft"],
  forehead: ["nubian", "temple", "scale-vert"],
  nose: [
    "scale-horiz",
    "scale-vert",
    "scale-depth",
    "hump",
    "width1",
    "width2",
    "width3",
    "flaring",
    "volume",
    "point-width",
  ],
  mouth: [
    "scale-horiz",
    "upperlip-volume",
    "lowerlip-volume",
    "cupidsbow",
    "upperlip-height",
    "lowerlip-height",
  ],
};
const BOTH = {
  cheek: ["cheek-bones", "cheek-volume", "cheek-inner"],
  eyes: ["eye-scale", "eye-height2", "eye-bag"],
  ears: ["ear-scale", "ear-wing"],
};
const signed = [];
for (const [dir, names] of Object.entries(PAIRS))
  for (const n of names)
    signed.push([`${dir}-${n}`, [`${dir}/${dir}-${n}-decr`], [`${dir}/${dir}-${n}-incr`]]);
for (const [dir, names] of Object.entries(BOTH))
  for (const n of names)
    signed.push([
      n,
      [`${dir}/l-${n}-decr`, `${dir}/r-${n}-decr`],
      [`${dir}/l-${n}-incr`, `${dir}/r-${n}-incr`],
    ]);
const WAYS = [
  ["eye-trans", "eyes", "in", "out"],
  ["eye-corner2", "eyes", "down", "up"],
  ["eye-epicanthus", "eyes", "in", "out"],
  ["eye-eyefold-angle", "eyes", "down", "up"],
];
for (const [n, dir, a, b] of WAYS)
  signed.push([
    n,
    [`${dir}/l-${n}-${a}`, `${dir}/r-${n}-${a}`],
    [`${dir}/l-${n}-${b}`, `${dir}/r-${n}-${b}`],
  ]);
for (const [n, a, b] of [
  ["nose/nose-point", "down", "up"],
  ["nose/nose-curve", "concave", "convex"],
  ["nose/nose-base", "down", "up"],
  ["mouth/mouth-trans", "down", "up"],
  ["mouth/mouth-angles", "down", "up"],
  ["eyebrows/eyebrows-trans", "down", "up"],
  ["eyebrows/eyebrows-angle", "down", "up"],
])
  signed.push([n.split("/")[1], [`${n}-${a}`], [`${n}-${b}`]]);
const eyeIds = ["L", "R"].map((s) => rig.joints[`eye.${s}____head`]);
const face = (name, files) => {
  const moved = new Map();
  for (const f of files)
    for (const [i, ...d] of target(f))
      moved.set(
        i,
        (moved.get(i) ?? [0, 0, 0]).map((x, c) => x + d[c]),
      );
  const d = (i) => {
    // Only what the head carries; below it the shirt begins.
    const w = share(i, /^(head|jaw|lid|eye)/) + 0.5 * share(i, /^neck/);
    return (moved.get(i) ?? [0, 0, 0]).map((x) => x * fitted.k * w);
  };
  const eye = (ids) =>
    [0, 1, 2].map(
      (c) => (ids.reduce((s, i) => s + (moved.get(i)?.[c] ?? 0), 0) / ids.length) * fitted.k,
    );
  keep(name, [...used.map((i) => d(i)), ...eyeIds.map(eye)]);
};
for (const [name, less, more] of signed) {
  face(`${name}-`, less);
  face(`${name}+`, more);
}
for (const n of [
  "oval",
  "round",
  "rectangular",
  "square",
  "diamond",
  "triangular",
  "invertedtriangular",
  "age-incr",
])
  face(`head-${n}`, [`head/head-${n}`]);

// ---- file: length of the header, header, then arrays in its order ----
const count = used.length;
const position = new Int16Array((count + 2) * 3);
[...used.map((i) => at[i]), ...fitted.eyes].forEach((p, i) =>
  position.set(
    p.map((x) => Math.round(x / UNIT)),
    i * 3,
  ),
);
const joints = new Uint8Array(count * 4);
const weights = new Uint8Array(count * 4);
used.forEach((i, k) => {
  const best = [...pulls[i]].toSorted((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = best.reduce((s, [, w]) => s + w, 0);
  let left = 255;
  best.forEach(([b, w], n) => {
    joints[k * 4 + n] = bone(b);
    weights[k * 4 + n] = Math.round((w / sum) * 255);
    left -= weights[k * 4 + n];
  });
  weights[k * 4] += left;
});
const arrays = [position, joints, weights];
const header = { count, unit: UNIT, pieces: {}, morphs: {} };
for (const [name, levels] of Object.entries(lists)) {
  header.pieces[name] = levels.map((l) => l.length);
  for (const l of levels) arrays.push(new Uint16Array(l));
}
for (const { name, list } of morphs) {
  header.morphs[name] = list.length;
  arrays.push(
    new Uint16Array(list.map((l) => l[0])),
    new Int16Array(list.flatMap((l) => l.slice(1))),
  );
}
let head = JSON.stringify(header);
head += " ".repeat((4 - (head.length % 4)) % 4);
const chunks = [Buffer.from(new Uint32Array([head.length]).buffer), Buffer.from(head)];
for (const a of arrays) {
  chunks.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  if (a.byteLength % 4) chunks.push(Buffer.alloc(4 - (a.byteLength % 4)));
}
const out = Buffer.concat(chunks);
writeFileSync(new URL("../src/squad/body/anatomy.bin", import.meta.url), out);
console.log(
  count,
  "vertices,",
  morphs.length,
  "morphs,",
  out.length,
  "bytes; eyes",
  fitted.eyes
    .flat()
    .map((x) => x.toFixed(4))
    .join(" "),
);
