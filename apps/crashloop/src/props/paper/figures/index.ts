/** Figures for posters, stickers, mugs and whiteboards, and the way from a description to a picture. */
import type { Drawing } from "../../types";
import { POSTER_SAMPLES } from "../posters";
import { compose } from "./compose";
import { MOODS } from "./face";
import { PAPER_WHITE, Pen } from "./ink";
import { figure, LIBRARY, type Name } from "./library";

function sheet(cells: readonly [string, Name, object][], columns: number): Drawing {
  const rows = Math.ceil(cells.length / columns);
  return {
    width: columns * 100,
    height: rows * 112,
    density: 3,
    paint(c, random) {
      c.fillStyle = PAPER_WHITE;
      c.fillRect(0, 0, columns * 100, rows * 112);
      cells.forEach(([label, name, options], i) => {
        const [x, y] = [(i % columns) * 100, Math.floor(i / columns) * 112];
        figure(c, name, x + 5, y + 3, 90, random, options);
        new Pen(c, random).text(label, x + 50, y + 107, 7, { width: 96, weight: 500 });
      });
    },
  };
}

export { compose, understand } from "./compose";

const SCENES = [
  "a toaster in a burning kitchen, smiling, coffee in hand: 'this is within the error budget'",
  "distracted engineer looks at a new framework while the old monolith is upset",
  "a sleeping cat on the keyboard in the office at night",
  "a dinosaur chasing a developer in a server room",
  "three crying pods next to a burning database",
  "pie chart of: meetings, meetings about meetings, YAML, actual work",
  "toaster rejects reading the docs, likes restarting the pod",
  "before: a calm toaster in the office. after: a panicking toaster in a burning office",
  "expanding brain: kubectl get, kubectl describe, kubectl logs, asking Grandma",
  "a tower that rests on one tiny block: all of production, a bash script by Kevin",
  "sweating over two buttons: 'deploy on Friday' and 'explain why not'",
  "a skeleton waiting at a desk: 'any update on my ticket?'",
  "a venn diagram of fast, cheap and documented",
  "a duck in front of a laptop: 'have you tried explaining it to me?'",
  "the CEO on a plane in space: 'why is the toast down?'",
  "a line that goes up: number of YAML files",
  "wanted poster of a cat: 'for sleeping on the production keyboard'",
  "panel 1: a happy robot panel 2: a robot holding a red button panel 3: explosion",
  "org chart: CEO, VP of Toast, VP of Butter, VP of VPs",
  "a grandma under an umbrella next to a volcano",
  "evolution from fish to toaster: bare metal, VM, container, pod, toast",
  "quarterly synergy alignment",
];
const scene = (text: string): Drawing => ({
  width: 120,
  height: 120,
  density: 3,
  paint(c, random) {
    c.fillStyle = PAPER_WHITE;
    c.fillRect(0, 0, 120, 120);
    compose(c, text, { x: 4, y: 4, width: 112, height: 112 }, random);
  },
});

const POSES = ["stand", "sit", "run", "point", "shrug", "salute", "hold", "cheer", "facepalm"];

const all = (Object.keys(LIBRARY) as Name[]).map((n): [string, Name, object] => [n, n, {}]);

export const FIGURE_SAMPLES: Readonly<Record<string, Drawing>> = {
  "figures-mascot": sheet(
    [
      ...MOODS.map((mood): [string, Name, object] => [mood, "toaster", { mood }]),
      ...POSES.map((pose): [string, Name, object] => [pose, "toaster", { pose }]),
    ],
    6,
  ),
  "figures-all": sheet(all.slice(0, 48), 8),
  "figures-rest": sheet(all.slice(48), 8),
  ...Object.fromEntries(
    SCENES.map((d, i) => [`scene-${String(i + 1).padStart(2, "0")}`, scene(d)]),
  ),
  ...POSTER_SAMPLES,
};
