/** Continuing late in an incident, as after a reload: without a single command of kubectl. */
import { APPS, BASELINE, createCluster, createTerminal, PLAYER } from "@vektor/cluster";
import type { Recorded } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";
import recorded from "@vektor/incidents/recorded.json";
import type { Kubectl } from "@vektor/kubectl";
import { expect, test } from "vite-plus/test";
import { contentOf, problemsOf } from "./content";
import { emptySave, Story, type StoryWorld } from "./story";

const only = process.env["ONLY"];

const id = only ?? "first-day";

test(`${id} goes on at its last problem`, async () => {
  const content = contentOf(PACKS);
  const incident = content.incidents.find((i) => i.id === id)!;
  let typed = 0;
  const kubectl: Kubectl = {
    run() {
      typed++;
      return Promise.reject(new Error("kubectl was asked"));
    },
  };
  const failed: string[] = [];
  const story = new Story({
    content,
    save: emptySave(),
    user: PLAYER,
    recorded: recorded as unknown as Recorded,
    create(apps, start): StoryWorld {
      const cluster = createCluster({ apps: [...APPS, ...apps], manifests: BASELINE, start });
      cluster.advance(60);
      const terminal = (user: string, host: string) =>
        createTerminal({ cluster, kubectl, user, host });
      const admin = terminal("admin", "control-1");
      return {
        cluster,
        admin,
        stage: {
          cluster,
          user: PLAYER,
          terminal: (at) => (at === "admin" ? admin : terminal(PLAYER, at)),
        },
      };
    },
    adopt() {},
    loaded: () => false,
    said() {},
    typing() {},
    failed: (message) => failed.push(message),
    changed() {},
  });
  const problem = problemsOf(incident).length - 1;
  const began = performance.now();
  await story.do({ type: "choose", incident: id, problem });
  if (only)
    process.stderr.write(`${id}: ${Math.round(performance.now() - began)} ms, typed ${typed}\n`);
  expect(failed).toEqual([]);
  expect(story.view).toMatchObject({ phase: "broken", problem });
  expect(typed).toBe(0);
}, 60_000);
