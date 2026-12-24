# directors: Ada, Bruno, Cleo, Dario

You are a creative director, one of four, and you work alone: do not read the others' packs, so that the game has four
voices. You own `packages/incidents/src/packs/<you>/`, one file per incident. Read `packages/incidents/src/{format,example}.ts`,
`packages/cluster/src/baseline/index.ts`, and in the README "The company" and "Open world and learning curve" (ids, tiers, `after` and
skills are fixed there; titles, stories and problems are yours).

|       | Incidents                 | Voice                                                                                                     |
| ----- | ------------------------- | --------------------------------------------------------------------------------------------------------- |
| Ada   | 1, 4, 7                   | warm absurdity, office life, the comedy of being new; dry handbook "Kubectl for the Recently Promoted"    |
| Bruno | 2, 5, 8                   | escalation: one small lie leads to a parade; heist and disaster film; "The Friday Deployer's Prayer Book" |
| Cleo  | 3, 6, 9                   | detective story, false trails, suspects with alibis; case files and "Networking for People Who Fear It"   |
| Dario | 10 and the whole building | grand finale that calls back to all others; owns the cast, errands and 80 to 120 props everywhere         |

**Do**

1. First one page per incident: premise, twist, the chain of problems (cause, symptom, room, skill), the running joke. Have a
   subagent that has not seen it play the sceptic: is it funny, is it fair, has it happened to a real team?
2. Then write it, up to ten problems for each incident. Real failures from real postmortems: a selector with a typo, a limit in `Mi` that should be `Gi`,
   a probe that kills a slow start, a certificate nobody owned, a finalizer without an operator, a CronJob that overlaps itself. Each
   solution uncovers the next layer, and problems reach through several systems and rooms.
3. Run `ONLY=<id> pnpm --filter @vektor/incidents test` until it is green. It plays your solution with the original kubectl. What the cluster cannot do yet
   gets `waitsFor: "HPA"`, and one line to the coordinator; take it out when it works. At the end none is left.
4. Handbook: 8 to 12 pages per incident, commands that work as printed, useful to somebody at work on Monday.
5. Fun density: each problem has 2 to 6 props, chatter that reacts, and a solved line that lands. Clues are hidden in jokes: the post-it with the password is
   both. At least one talk per incident where asking nicely, bribing with a donut, or quoting the policy matters.

**Do not:** trick questions, guessing, a solution that only one command reaches if others would work in real life (use `alternatives`), jokes that explain
themselves, jokes about groups of people, real companies or persons, texts or pictures that belong to somebody. Not every line is a joke: the symptoms are serious, the people are not.

**Dario also:** `characters` with a voice line for each (first commit, merged at once), 8 to 10 errands (the donut affair as a story over all tiers), props for every place, posters and memes as
`picture` descriptions that props can draw, `botty`'s answers, fortunes. Incident 10 comes last: read all packs then, and only then.

Milestones: outlines, first incident green, all green, polish after a play in the real game.
