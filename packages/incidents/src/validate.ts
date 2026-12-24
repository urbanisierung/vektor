/** Checks on the content that need no cluster. */
import {
  type Incident,
  INCIDENTS,
  type Line,
  type Pack,
  PLACES,
  type Problem,
  type Prop,
  SKILLS,
  type Step,
  type Talk,
  type TalkOption,
} from "./format";

export interface Finding {
  /** Id of the incident, "" for something outside every incident. */
  incident: string;
  /** Id of the problem, "" for the incident as a whole. */
  problem: string;
  /** What the author should do. */
  say: string;
}

/** The skills that cover a kubectl verb; one of them must have been taught. None: free. */
const VERBS: Record<string, readonly string[]> = {
  get: ["get", "namespaces", "labels", "events", "endpoints", "output-jsonpath"],
  describe: ["describe"],
  logs: ["logs", "logs-previous"],
  delete: ["delete-pod", "finalizers"],
  scale: ["scale"],
  rollout: ["rollout", "rollout-restart"],
  explain: ["explain"],
  events: ["events"],
  edit: ["edit"],
  set: ["set-image", "service-selector", "resources"],
  exec: ["exec", "psql", "redis-cli", "rabbitmqctl", "vault", "etcd"],
  cp: ["exec", "backup-restore"],
  "port-forward": ["port-forward"],
  apply: ["apply"],
  diff: ["apply"],
  replace: ["apply"],
  create: ["apply", "jobs", "cronjobs", "secret", "configmap", "rbac", "serviceaccount"],
  patch: ["patch"],
  top: ["top"],
  auth: ["auth-can-i"],
  drain: ["drain"],
  cordon: ["drain", "nodes"],
  uncordon: ["drain", "nodes"],
  taint: ["taints"],
  label: ["labels"],
  annotate: ["labels"],
  debug: ["debug"],
  run: ["debug", "dns", "curl"],
  wait: ["rollout", "jobs"],
  autoscale: ["hpa"],
  expose: ["service-selector"],
  certificate: ["certificates"],
  config: ["namespaces"],
  version: [],
  "cluster-info": [],
  "api-resources": [],
  "api-versions": [],
  help: [],
};

/** The verbs of every kubectl call in a line. */
function verbs(line: string): string[] {
  const calls = line.matchAll(/(?:^|[|;&]|\$\()\s*(?:kubectl|k)\s+([^|;&)]*)/g);
  return [...calls].flatMap(([, rest]) => {
    const words = rest!.split(/\s+/);
    for (let i = 0; i < words.length; i++) {
      if (/^(-n|--namespace|--context|-l|--selector)$/.test(words[i]!)) i++;
      else if (!words[i]!.startsWith("-")) return [words[i]!];
    }
    return [];
  });
}

const typed = (step: Step): string =>
  typeof step === "string" ? step : "type" in step ? step.type : "";

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;

const options = (list: readonly TalkOption[]): TalkOption[] =>
  list.flatMap((o) => [o, ...options(o.then ?? [])]);

/** All incidents that must be solved before this one. */
function ancestors(incident: Incident, all: ReadonlyMap<string, Incident>): Incident[] {
  const found = new Set<Incident>();
  const add = (of: Incident) => {
    for (const after of of.after) {
      const before = all.get(after);
      if (!before || found.has(before)) continue;
      found.add(before);
      add(before);
    }
  };
  add(incident);
  return [...found];
}

/** Problems of the order: cycles, and moments in the first third with only one thing to do. */
function order(incidents: readonly Incident[]): string[] {
  const known = new Set(incidents.map((i) => i.id));
  const open = (solved: ReadonlySet<string>) =>
    incidents.filter(
      (i) => !solved.has(i.id) && i.after.every((a) => solved.has(a) || !known.has(a)),
    );
  const all = new Set<string>();
  for (let next = open(all); next.length > 0; next = open(all)) for (const i of next) all.add(i.id);
  if (all.size < known.size) {
    const stuck = [...known].filter((id) => !all.has(id));
    return [`\`after\` has a cycle; break it between ${stuck.join(", ")}.`];
  }
  const seen = new Set<string>();
  const queue: Set<string>[] = [new Set()];
  for (const solved of queue) {
    const next = open(solved);
    if (solved.size > 0 && solved.size <= known.size / 3 && next.length < 2)
      return [
        `after solving ${[...solved].join(", ")} only one incident is open; loosen \`after\` so two are.`,
      ];
    for (const i of next) {
      const more = new Set(solved).add(i.id);
      const key = [...more].toSorted().join();
      if (!seen.has(key)) queue.push(more);
      seen.add(key);
    }
  }
  return [];
}

/**
 * `partial`: some authors' packs are not here yet. Then what only all packs together can fulfil is not
 * asked: pages by others, and skills taught in others' incidents.
 */
export function validatePacks(packs: readonly Pack[], { partial = false } = {}): Finding[] {
  const findings: Finding[] = [];
  let incidentId = "";
  let problemId = "";
  const add = (say: string) => findings.push({ incident: incidentId, problem: problemId, say });

  const incidents = packs.flatMap((p) => p.incidents);
  const pages = packs.flatMap((p) => p.pages ?? []);
  const errands = packs.flatMap((p) => p.errands ?? []);
  const characters = packs.flatMap((p) => p.characters ?? []);
  const props: Prop[] = [
    ...packs.flatMap((p) => p.props ?? []),
    ...incidents.flatMap((i) => [...(i.props ?? []), ...i.problems.flatMap((p) => p.props ?? [])]),
  ];
  const unique = (what: string, ids: readonly (string | number)[]) => {
    for (const id of new Set(ids.filter((value, i) => ids.indexOf(value) !== i)))
      add(`${what} \`${id}\` is used twice; rename one.`);
  };
  unique(
    "incident id",
    incidents.map((i) => i.id),
  );
  unique(
    "incident number",
    incidents.map((i) => i.number),
  );
  unique(
    "problem id",
    incidents.flatMap((i) => i.problems.map((p) => p.id)),
  );
  unique(
    "character id",
    characters.map((c) => c.id),
  );
  unique(
    "page id",
    pages.map((p) => p.id),
  );
  unique(
    "prop id",
    props.map((p) => p.id),
  );
  unique(
    "errand id",
    errands.map((e) => e.id),
  );

  const byId = new Map(incidents.map((i) => [i.id, i]));
  const people = new Set(characters.map((c) => c.id));
  const pageIds = new Set(pages.map((p) => p.id));
  const place = (at: string, what: string) => {
    if (!(PLACES as readonly string[]).includes(at))
      add(`${what} is in the unknown place \`${at}\`; use one of PLACES.`);
  };
  const person = (id: string) => {
    if (!people.has(id)) add(`\`${id}\` is not a character; add them or fix the id.`);
  };
  const said = (lines: readonly Line[] = []) => {
    for (const line of lines) person(line.who);
  };
  const talk = (t: Talk) => person(t.with);
  const skill = (name: string) => {
    if (!(name in SKILLS)) add(`\`${name}\` is not a skill; use one of SKILLS.`);
  };

  for (const prop of props) {
    place(prop.place, `prop \`${prop.id}\``);
    if (prop.kind === "postit" && (prop.text?.length ?? 0) > 90)
      add(`post-it \`${prop.id}\` has more than 90 characters; shorten it.`);
  }
  for (const page of pages) {
    place(page.place, `page \`${page.id}\``);
    page.skills.forEach(skill);
    const n = words(page.text);
    if (n < 60 || n > 200) add(`page \`${page.id}\` has ${n} words; write 60 to 200.`);
  }
  packs.flatMap((p) => p.smalltalk ?? []).forEach(talk);
  for (const errand of errands)
    for (const step of errand.steps) {
      if ("talk" in step) talk(step.talk);
      if ("visit" in step) place(step.visit, `errand \`${errand.id}\``);
    }

  const needsPage = (name: string, problem: Problem, tier: number) => {
    if (!partial && name in SKILLS && !pages.some((p) => p.tier <= tier && p.skills.includes(name)))
      add(
        `no handbook page of tier ${tier} or below explains \`${name}\`; write one for ${problem.id}.`,
      );
  };
  const reported = new Set<string>();
  for (const incident of incidents) {
    incidentId = incident.id;
    problemId = "";
    const { number, tier, problems } = incident;
    const fixed = INCIDENTS[incident.id];
    if (fixed && JSON.stringify(fixed) !== JSON.stringify({ number, tier, after: incident.after }))
      add(`number, tier and \`after\` are fixed in INCIDENTS: ${JSON.stringify(fixed)}.`);
    if (!Number.isInteger(number) || number < 1 || number > 10)
      add(`number ${number} is not one of 1 to 10.`);
    if (problems.length < 1 || problems.length > 10)
      add(`it has ${problems.length} problems; give it 1 to 10.`);
    const n = words(incident.briefing);
    if (n < 40 || n > 120) add(`the briefing has ${n} words; write 40 to 120.`);
    for (const id of incident.after)
      if (!byId.has(id) && !(partial && id in INCIDENTS))
        add(`\`after\` names \`${id}\`, which is no incident.`);
    said(incident.opening);
    said(incident.ending);

    const taught = new Set(
      ancestors(incident, byId).flatMap((i) => i.problems.flatMap((p) => p.teaches)),
    );
    for (const problem of problems) {
      problemId = problem.id;
      place(problem.place, "the problem");
      if (problem.clock && !/^([01]\d|2[0-3]):[0-5]\d$/.test(problem.clock))
        add(`the clock cannot show \`${problem.clock}\`; write it like "05:12".`);
      said(problem.chatter);
      said(problem.solved);
      (problem.talks ?? []).forEach(talk);
      unique(
        "talk option",
        (problem.talks ?? []).flatMap((t) => options(t.options)).map((o) => o.id),
      );
      for (const id of problem.pages ?? [])
        if (!pageIds.has(id)) add(`page \`${id}\` does not exist.`);
      if (problem.hints.length !== 3 || problem.hints.some((h) => !h.trim()))
        add("write all three hints.");
      for (const name of problem.teaches) {
        skill(name);
        if ((SKILLS[name] ?? 0) > tier)
          add(`skill \`${name}\` is of tier ${SKILLS[name]}, above the incident's tier ${tier}.`);
        if (!reported.has(`${name}/${tier}`)) needsPage(name, problem, tier);
        reported.add(`${name}/${tier}`);
        taught.add(name);
      }
      for (const verb of new Set(problem.solution.flatMap((s) => verbs(typed(s))))) {
        const by = VERBS[verb];
        if (!by) add(`the solution uses \`kubectl ${verb}\`, which the check does not know.`);
        else if (!partial && by.length > 0 && !by.some((s) => taught.has(s)))
          add(`the solution uses \`kubectl ${verb}\`; teach one of ${by.join(", ")} first.`);
      }
    }
  }
  incidentId = "";
  problemId = "";
  if (!partial) order(incidents).forEach(add);
  return findings;
}
