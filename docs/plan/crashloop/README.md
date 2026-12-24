# CrashLoopBackOff: plan

**Goal:** a first person game in a building that is a Kubernetes cluster. Something is broken. The player
walks through the building, reads notes and handbooks, begs for access in the messenger, sits down at
terminals and repairs it with the real kubectl. Ten incidents with up to ten problems each. It must be
very funny and look as real as Deck 9.

**How to use this plan.** Each workstream is one session. Read this file, your brief and
`docs/agents/project.md`, nothing else up front. Use the superpowers skills (`subagent-driven-development`,
`test-driven-development`, `verification-before-completion`) and the caveman skill for chat. Subagents:
Sonnet 5.6 to implement, Haiku 5.5 to search, at most three at once on different files. Code, comments,
commits and docs are normal English. Write only what is needed.

Source: Adam's message of 2026-12-23. "Super entertaining and funny", "memes everywhere", "super realistic".

## Decisions

| Question                              | Decision                                                                                                          | Why                                                                                                                                                                                                                                     |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Real kubectl?                         | **The original kubectl 1.38**, compiled to WebAssembly (`packages/kubectl`)                                       | Every flag, error text, `describe`, `-o jsonpath` and completion is genuine. 19 MB once, in the background; a command takes about 0.2 s. Only HTTP, `exec` and the editor lead to our code                                              |
| Real cluster?                         | Simulated API server, controllers, kubelets, network and apps in TypeScript (`packages/cluster`), in a Web Worker | The page is static files. K3s in an emulated Linux in the browser exists (k8s.now) but takes 115 MB, about 2 GB of memory and no part of it can be tested or sped up; real clusters on a server cost money per player and can be abused |
| Other programs (helm, vault, psql, …) | Rebuilt: true syntax and output for the part that the incidents need. An honest error for the rest                | Each original would need its own server or 20 MB more                                                                                                                                                                                   |
| How do faults work?                   | Only as changes to objects or through a program in a pod, never as a script "now show error 7"                    | Symptoms come out of the simulation, so every real way to the solution works                                                                                                                                                            |
| Incidents and the cluster             | Each incident starts from the healthy baseline. Inside one, problems build on each other                          | The test plays exactly what the player gets                                                                                                                                                                                             |
| Players                               | One, offline, progress in `localStorage`                                                                          |                                                                                                                                                                                                                                         |

## What exists

```bash
bash scripts/setup.sh                                  # once, in the background
pnpm --filter "@vektor/crashloop..." build             # kubectl needs Go; a minute the first time
pnpm --filter @vektor/crashloop play /tmp/out          # headless: walks to the laptop and types commands
pnpm --filter @vektor/crashloop shot /tmp/a.png "shot=desk,console&settle=3&tier=low" 960x540
ONLY=friday-deploy pnpm --filter @vektor/incidents test   # plays one incident with the real kubectl
```

| Piece                            | Where                                                       |
| -------------------------------- | ----------------------------------------------------------- |
| kubectl, its files, its host     | `packages/kubectl`                                          |
| Contract of the cluster          | `packages/cluster/src/api.ts`                               |
| The healthy cluster, all names   | `packages/cluster/src/baseline/index.ts`                    |
| Behaviour of images              | `packages/cluster/src/apps/`                                |
| Command line and its programs    | `packages/cluster/src/shell/`                               |
| Format of all content, `SKILLS`  | `packages/incidents/src/format.ts`; pattern: `example.ts`   |
| Player of solutions, checks      | `packages/incidents/src/{check,validate}.ts`                |
| Content by author                | `packages/incidents/src/packs/<author>/`                    |
| Building, walking, screens, pods | `apps/crashloop/src/{building,walk,terminal,pods,cluster}/` |

All of it runs together; looks are flat boxes. Not there yet: story, messenger, pager, handbook, sound,
pictures on surfaces (`createPicture` is a stub), Services and volumes in 3D, helm, vault, argocd, HPA,
cert-manager, webhooks, `port-forward`, `debug`, fields in `explain`.

## The company

**Hyperloaf GmbH, "Toast as a Service".** Connected toasters all over the world phone home. Every customer has
a cluster of their own, which `loaf-operator` makes from a `Loaf` object. Do not rename what is in the baseline.

```text
internet > ingress-nginx > console-frontend > console-backend > accounts-db, redis, sso, rabbitmq
                                              console-backend > Loaf objects > loaf-operator
rabbitmq > billing-worker > accounts-db        rabbitmq > mailer
toasters > ingress-nginx > <customer>/toaster-gateway > toast-engine > db     archiver: engine > db
vault > external-secrets > Secrets             prometheus > alertmanager > the player's pager
```

So one fault shows in several rooms: with the queue full, invoices stop, the backend slows, the console
answers 503 and Grandma phones. Customers: `loaf-grandma` (one toaster, everybody is afraid of her),
`loaf-megacorp` (40,000 toasters, 11 lawyers), `loaf-orbit` (space station, ping 600 ms).

**The cast**, shared by all authors (Dario owns the list and the voices, others may add two each):
`dana` Head of Customer Happiness, all caps when scared; `bob` Security, the whole department, long sighs;
`kevin` left in 2021, wrote everything, still in every `git blame`; `priya` staff engineer, brilliant, always
in another meeting; `marvin` junior, enthusiastic, deployed on Friday; `ute` finance, asks what a node costs;
`gertrud` Grandma, customer; `chad` CEO, read about AI on a plane; `botty` the chat bot, useless and proud.

**Running gags:** the last donut (replacement promised 13 months ago by "M.": never say who that is, Dario tells it), node-5 next to the coffee machine,
the toastmaster-2000 in `legacy` that nobody may touch, Kevin, the password post-its, "it is always DNS",
days since the last incident: 0.

Humour: about systems, meetings, habits and ourselves. Never about groups of people, never mean. Memes are
parodies in our own drawing: no photos, no characters, logos or texts that belong to somebody.

## The building

Two floors, about 60 x 45 m, `apps/crashloop/src/building/plan.ts`. Traffic walks in at the lobby.

| Place                                   | In Kubernetes               | In the building                                                            |
| --------------------------------------- | --------------------------- | -------------------------------------------------------------------------- |
| `lobby`                                 | Ingress                     | reception, revolving door, parcels are requests                            |
| `console`                               | namespace `console`         | bright product hall, the show room                                         |
| `customers`                             | `loaf-*`                    | three glass suites: a grandma's parlour, a corporate lobby, a space module |
| `operator`                              | `loaf-system`, `argocd`     | a robot that builds suites from blueprints                                 |
| `platform`                              | `platform`, `cert-manager`  | pipes and machines: queue as a conveyor, cache as a fridge                 |
| `vault`                                 | Secrets                     | a bank vault, with post-its on its door                                    |
| `storage`                               | volumes                     | drawers and tanks with fill levels                                         |
| `nodes`                                 | nodes                       | six racks; pods are the glowing units in them                              |
| `controlplane`                          | API server, etcd, scheduler | a holy hall with one very important machine                                |
| `noc`                                   | `monitoring`                | wall of screens, incident board: here the player picks an incident         |
| `security`                              | RBAC, NetworkPolicy         | Bob's office, badge reader                                                 |
| `legacy`                                | `legacy`                    | dark, warm, humming; a sign says no                                        |
| `desk`, `kitchen`, `warroom`, `rooftop` |                             | own desk with the laptop, donuts, whiteboard, the uplink                   |

## Open world and learning curve

The player may walk everywhere at any time, read, talk, run errands and use every terminal, also without
an incident. Incidents are picked at the board in `noc` or by answering the pager. In the first third at
least two are open at any time. The table is fixed (`INCIDENTS` in `format.ts`), so that authors can work alone:

| #   | id                    | tier | Trains                                                                | after | Author |
| --- | --------------------- | ---- | --------------------------------------------------------------------- | ----- | ------ |
| 1   | `first-day`           | 1    | get, describe, logs, events, delete pod, scale, restart               |       | ada    |
| 2   | `friday-deploy`       | 2    | rollout, set image, ConfigMap, Secret, edit, probes, resources        | 1     | bruno  |
| 3   | `nobody-answers`      | 2    | Service, endpoints, DNS, Ingress, curl, port-forward, exec            | 1     | cleo   |
| 4   | `full-disk`           | 3    | PVC, StatefulSet, psql, backup job, CronJob                           | 2     | ada    |
| 5   | `traffic-jam`         | 3    | rabbitmqctl, redis-cli, HPA, top, OOM                                 | 2     | bruno  |
| 6   | `musical-chairs`      | 3    | nodes, taints, drain, quota, priority, PDB                            | 3     | cleo   |
| 7   | `keys-to-the-kingdom` | 3    | RBAC, can-i, ServiceAccount, vault, NetworkPolicy                     | 3     | ada    |
| 8   | `the-operator`        | 4    | CRD, operator, finalizers, webhooks, helm, patch                      | 4     | bruno  |
| 9   | `expired`             | 4    | cert-manager, openssl, registry, argocd, debug                        | 7     | cleo   |
| 10  | `toast-day`           | 5    | everything at once, then the control plane: etcd, static pods, crictl | 5, 6  | dario  |

A skill needs a handbook page near the first problem that uses it; the check enforces it. Help has three
levels: page, colleague, hint. No timer kills the player: pressure is theatre (messages, sirens). Stars for no
hints, for few commands, for a calm hand (nothing healthy broken).

## Workstreams

| Branch               | Brief                     | Owns                                                                                 | Model      |
| -------------------- | ------------------------- | ------------------------------------------------------------------------------------ | ---------- |
| `crashloop/cluster`  | [cluster](cluster.md)     | `packages/cluster` without `shell/`, `packages/kubectl`                              | Opus 5.6   |
| `crashloop/shell`    | [shell](shell.md)         | `packages/cluster/src/shell/`                                                        | Sonnet 5.6 |
| `crashloop/building` | [building](building.md)   | `apps/crashloop/src/{building,walk}`                                                 | Opus 5.6   |
| `crashloop/machines` | [machines](machines.md)   | `apps/crashloop/src/{pods,machines}`                                                 | Opus 5.6   |
| `crashloop/props`    | [props](props.md)         | `packages/engine` pictures, `apps/crashloop/src/props`                               | Opus 5.6   |
| `crashloop/game`     | [game](game.md)           | `apps/crashloop/src/{story,phone,book,terminal,cluster,sound}`, `game.ts`, `menu.ts` | Opus 5.6   |
| `crashloop/ada`      | [directors](directors.md) | `packages/incidents/src/packs/ada`                                                   | Opus 5.6   |
| `crashloop/bruno`    | [directors](directors.md) | `packages/incidents/src/packs/bruno`                                                 | Opus 5.6   |
| `crashloop/cleo`     | [directors](directors.md) | `packages/incidents/src/packs/cleo`                                                  | Opus 5.6   |
| `crashloop/dario`    | [directors](directors.md) | `packages/incidents/src/packs/dario`, cast, errands, props of the whole building     | Opus 5.6   |
| `crashloop/final`    | [final](final.md)         | everything, after the others                                                         | Opus 5.6   |

The first ten start together. Most useful order: cluster C1 and shell S1 first, because the directors' problems
wait for them.

## Contracts

| Between              | Where                                       | Rule                              |
| -------------------- | ------------------------------------------- | --------------------------------- |
| cluster ↔ everything | `packages/cluster/src/api.ts`               | additions only                    |
| content ↔ game       | `packages/incidents/src/format.ts`          | additions only, optional          |
| names                | `baseline/`, ids in this file               | never rename                      |
| page ↔ worker        | `apps/crashloop/src/cluster/protocol.ts`    | owned by game                     |
| rooms                | `plan.ts`: `Place`, spot names, station ids | building owns; add, do not rename |

Commit a contract change alone as `contract: ...`, merge it at once. A director who needs a behaviour that the cluster
lacks sets `waitsFor` and tells the coordinator in one line; cluster and shell search for `waitsFor` at every
merge and take the most frequent first.

**The other game:** an open world adventure is built on the same engine at the same time, in its own pull
request. It changes `sun, sunplan, sky, volume, cull, geometry, daylight`, `surface/vertex/opaque.wgsl` and the
screen and fog files in `packages/engine/src/renderer`. Leave those alone: our engine work goes into new files.

## Merging

1. `git fetch origin integration/crashloop && git merge FETCH_HEAD` into your branch, at every milestone.
2. Checks of what you touched: `pnpm --filter <package> test|typecheck|lint|format:check|build`. Look at a
   still of everything visible that you changed.
3. Push your branch, then `git push origin HEAD:integration/crashloop`. It only fast-forwards; if it is
   rejected, start again at 1. Never force.
4. If your session may push only to its own branch, push there and tell the coordinator branch and
   milestone; the others merge from it, and `final` merges it.

No pull request per workstream. `final` opens the only one, into `main`. **Nothing goes to `main` before: every push
there puts the public page online.** When you finish, report in five lines: done, not done, numbers measured,
contracts changed, stills (in `/mnt/project-files/crashloop/<name>/`).

## Budgets

| What                                     | Limit                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| GPU frame, `high`, 1440p, M2 or RTX 3060 | 8.3 ms                                                                    |
| Main thread per frame                    | 2 ms, no allocation; views of the cluster change at most 4 times a second |
| A simulated second in the worker         | 2 ms (now 0.1)                                                            |
| Lamps in the building                    | 256, few with shadows, culled by room                                     |
| Textures on `high`                       | 500 MB, pictures at most 64 MB of it                                      |
| Download before play                     | 1 MB gzip; kubectl loads behind the menu                                  |
| Every file                               | below 25 MiB (limit of Cloudflare Pages)                                  |

Cloud sessions have no GPU: report draws, lamps and bytes, never software frame times.
