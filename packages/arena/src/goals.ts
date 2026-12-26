/** What the judge looks for. */
import type { Check, Problem } from "@vektor/incidents";

/**
 * The game watches all the time, so its goals may be moments. The judge looks twice, whenever the player
 * is done: for these problems it needs a state that lasts as long as the repair.
 */
const LASTING: Readonly<Record<string, readonly Check[]>> = {
  // The game waits for the line of the last minute that says a badge was printed. There is only one badge.
  "badge-printer": [
    {
      run: "kubectl logs -n console -l app=badge-printer --tail=-1",
      prints: "printed: VISITOR / BAKER",
    },
    { that: "console/deployment/badge-printer", path: "status.readyReplicas", atLeast: 1 },
  ],
  // The game waits for the third pod. When the mails are sent, the autoscaler takes it away again.
  "traffic-unknown": [
    {
      run: `kubectl get hpa mailer -n console -o jsonpath='{.status.conditions[?(@.type=="ScalingActive")].status}'`,
      prints: "True",
    },
    { that: "console/deployment/mailer", path: "status.readyReplicas", atLeast: 1 },
  ],
};

/** The game waits until a queue is empty. But whether a new message lies in it for a second is luck. */
function lasting(check: Check): Check {
  const queue =
    "run" in check && /rabbitmqctl list_queues/.test(check.run) && /^(\S+)\t0$/.exec(check.prints);
  if (!queue) return check;
  return {
    run: `${check.run} | grep -cE '^${queue[1]}\\s+[0-9]$'`,
    prints: "1",
  };
}

export const goalOf = ({ id, goal }: Problem): readonly Check[] =>
  (Object.hasOwn(LASTING, id) ? LASTING[id]! : goal).map(lasting);
