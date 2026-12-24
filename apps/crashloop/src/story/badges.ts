/** What Bob says when somebody asks him for the badge of a door. */
import type { Talk } from "@vektor/incidents";
import type { Right } from "../building/plan";

const LINES: Record<Right, { say: string; reply: readonly string[] }> = {
  security: {
    say: "Bob, I stand before your door. May I come in?",
    reply: [
      "Nobody has ever asked. They pull at it, and then they go away.",
      "It is open for you now. I have put you in the visitors' book. Do not touch the badge printer.",
    ],
  },
  vault: {
    say: "Bob, may I have the badge for the vault?",
    reply: [
      "What for?",
      "No. Do not tell me. If I know it, I have to write a policy about it.",
      "You may go in. What you see there, you have not seen. What you unseal, you have unsealed.",
    ],
  },
  controlplane: {
    say: "Bob, may I have the badge for the control plane?",
    reply: [
      "*sigh* The last three people with this badge were Kevin, Kevin, and a cleaning robot.",
      "The robot broke less. The door is open for you. Walk slowly, and do not lean on etcd.",
    ],
  },
};
export const RIGHTS = Object.keys(LINES) as Right[];

/** Also the id of its only option. */
const PREFIX = "badge-";
export const badgeTalk = (right: Right): Talk => {
  const id = PREFIX + right;
  return { id, with: "bob", options: [{ id, delay: 3, ...LINES[right] }] };
};
export const badgeOf = (talk: string): Right | undefined =>
  RIGHTS.find((right) => PREFIX + right === talk);
