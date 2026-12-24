/**
 * The pattern for authors: one incident, two problems, everything a problem can have. Only the tests
 * use it. The company is Hyperloaf GmbH, "Toast as a Service".
 */
import type { Pack } from "./format";

const backend = "console/deployment/console-backend";
const ready = "http://console-backend:8080/ready";
const frontend = "console/deployment/console-frontend";

export const EXAMPLE: Pack = {
  author: "example",
  characters: [
    {
      id: "dana",
      name: "Dana Crumb",
      title: "Head of Customer Happiness",
      voice: "All caps when scared, which is often.",
      status: "📞 on a call with a toaster",
    },
    {
      id: "bob",
      name: "Bob Latch",
      title: "Security, the whole department",
      voice: "Long sighs, short sentences, approves things reluctantly.",
      status: "🔒 assume breach",
    },
  ],
  pages: [
    {
      id: "look-first",
      book: "Kubectl for the Recently Promoted",
      title: "Look Before You Leap",
      tier: 1,
      place: "desk",
      skills: ["get", "logs"],
      text: "Before you touch anything, look. `kubectl get pods -n console` lists the pods of one namespace with their state. **READY 0/1** means the container runs but is not fit for work. **CrashLoopBackOff** means it keeps dying and Kubernetes keeps hoping.\n\nThen ask the pod what it thinks: `kubectl logs -n console deployment/console-backend` prints the log of one pod of that Deployment. Read the last lines first. Errors are usually honest, and often rude. If you guess instead of reading, you will fix the wrong thing with great confidence.",
    },
    {
      id: "off-and-on",
      book: "Kubectl for the Recently Promoted",
      title: "Turning It Off and On Again",
      tier: 1,
      place: "desk",
      skills: ["rollout-restart"],
      text: "A container reads its environment variables once, when it starts. Change a Secret or a ConfigMap afterwards and the running pod keeps the old value, proudly, for ever.\n\nTo make a Deployment start fresh pods, use `kubectl rollout restart deployment console-backend -n console`. It replaces the pods a few at a time, so the service stays up if the new ones become ready. Watch them arrive with `kubectl get pods -n console`. This is the grown-up version of turning it off and on again, and it looks much better in the report.",
    },
    {
      id: "secrets",
      book: "The Little Book of Big Secrets",
      title: "Secrets, Barely",
      tier: 2,
      place: "vault",
      skills: ["secret", "edit"],
      text: "A Secret keeps values in **base64**. That is not encryption, it is a hat and a fake moustache. Decode a value with `echo aGVsbG8= | base64 -d` and encode one with `echo -n hello | base64`. The `-n` matters: without it you encode a line break too, and nobody can log in.\n\n`kubectl edit secret console-secrets -n console` opens the object in an editor. Change the value under `data`, save and close. You need the right to do that. Ask security nicely, then ask again. Pods that already run will not notice until they restart.",
    },
    {
      id: "services",
      book: "Networking for People Who Fear It",
      title: "The Service That Serves Nobody",
      tier: 2,
      place: "console",
      skills: ["describe", "endpoints", "service-selector"],
      text: "A Service finds its pods by **labels**, not by name and not by good intentions. `kubectl describe service console-backend -n console` shows the selector and the endpoints behind it. `kubectl get endpoints console-backend -n console` shows only the endpoints.\n\nNo endpoints means no pod matches the selector, or no matching pod is ready. Compare with `kubectl get pods -n console --show-labels`. One wrong letter is enough. Fix the selector with `kubectl edit service console-backend -n console`, and the endpoints appear at once.",
    },
  ],
  incidents: [
    {
      number: 1,
      id: "monday-hunter",
      title: "Somebody Set the Password",
      tagline: "It is Hunter2. It is always Hunter2.",
      tier: 2,
      briefing:
        'It is 3 a.m. and the Hyperloaf console is down. Customers cannot see their toasters, so they cannot see their toast, so they are phoning. Somebody did "a small security improvement" on Friday evening and went hiking where there is no signal. You are on call. You have a laptop, a lukewarm coffee and a post-it that nobody was supposed to write.',
      after: [],
      opening: [
        {
          who: "dana",
          text: "CONSOLE IS DOWN. A CUSTOMER IS DESCRIBING THEIR TOAST TO ME.",
          via: "page",
        },
      ],
      problems: [
        {
          id: "wrong-password",
          title: "Access Denied, Toast Delayed",
          place: "console",
          alert: "CRITICAL console-backend: 0 of 3 replicas ready",
          fault: [
            {
              patch: "console/secret/console-secrets",
              merge: { data: { DB_PASSWORD: "SHVudGVyMg==" } },
            },
            { patch: backend, merge: { spec: { replicas: 0 } } },
            { wait: 10 },
            { patch: backend, merge: { spec: { replicas: 3 } } },
          ],
          symptoms: [
            { that: backend, path: "status.readyReplicas", atMost: 0 },
            { log: backend, matches: "password authentication failed" },
          ],
          goal: [{ that: backend, path: "status.readyReplicas", atLeast: 3 }],
          solution: [
            "kubectl get pods -n console",
            "kubectl logs -n console deployment/console-backend",
            { say: "ask-edit" },
            {
              type: "kubectl edit secret console-secrets -n console",
              replace: [["SHVudGVyMg==", "YnV0dGVyLXNpZGUtdXA="]],
            },
            "kubectl rollout restart deployment console-backend -n console",
          ],
          teaches: ["get", "logs", "secret", "edit", "rollout-restart"],
          pages: ["look-first", "secrets", "off-and-on"],
          hints: [
            "The pods run but are not ready. They will tell you why if you read them.",
            "Compare the password in the Secret `console-secrets` with what you find near the kitchen.",
            "`kubectl edit secret console-secrets -n console`, put the base64 of the right password, then `rollout restart`.",
          ],
          access: [{ role: "edit", namespace: "console" }],
          talks: [
            {
              id: "bob-access",
              with: "bob",
              options: [
                {
                  id: "ask-edit",
                  say: "Bob, I need edit rights in console. It is on fire.",
                  reply: ["*sigh*", "Edit in `console`. Only console. I will know. I always know."],
                  grants: [{ role: "edit", namespace: "console" }],
                },
              ],
            },
          ],
          chatter: [{ who: "dana", text: "THE CUSTOMER SAYS THE TOAST IS GETTING COLD." }],
          solved: [{ who: "dana", text: "Console is up. I have stopped screaming, mostly." }],
          props: [
            {
              id: "db-postit",
              kind: "postit",
              place: "kitchen",
              where: "on the fridge door",
              text: "accounts db pw: butter-side-up\nDO NOT TELL BOB",
            },
          ],
        },
        {
          id: "lost-selector",
          title: "Ready, Willing, Unreachable",
          place: "console",
          alert: "CRITICAL console-frontend: backend refuses connections",
          fault: [
            {
              patch: "console/service/console-backend",
              merge: { spec: { selector: { app: "console-backand" } } },
            },
          ],
          settle: 30,
          symptoms: [{ reach: ready, from: frontend, status: 0 }],
          goal: [{ reach: ready, from: frontend, status: 200 }],
          solution: [
            "kubectl get endpoints console-backend -n console",
            "kubectl describe service console-backend -n console",
            {
              type: "kubectl edit service console-backend -n console",
              replace: [["console-backand", "console-backend"]],
            },
          ],
          alternatives: [
            [
              { say: "ask-again" },
              "kubectl set selector service console-backend app=console-backend -n console",
            ],
          ],
          teaches: ["endpoints", "describe", "service-selector"],
          pages: ["services"],
          hints: [
            "All pods are ready, yet nobody answers. Who sends the traffic to them?",
            "Look at the endpoints of the Service `console-backend`.",
            "The selector says `console-backand`. `kubectl edit service console-backend -n console`.",
          ],
          talks: [
            {
              id: "bob-again",
              with: "bob",
              options: [
                {
                  id: "ask-again",
                  say: "Bob, me again. Still console, still on fire.",
                  reply: ["You still have it. Please stop talking to me."],
                  grants: [{ role: "edit", namespace: "console" }],
                },
              ],
            },
          ],
          solved: [{ who: "bob", text: 'Somebody typed "backand". I am adding it to my list.' }],
        },
      ],
      ending: [{ who: "dana", text: "The customer says thank you. The toast did not make it." }],
      postmortem: {
        cause: "A password was rotated in the Secret only, and a selector was typed by hand.",
        impact: "No console for 40 minutes. One slice of toast, cold.",
        luck: "The right password was on the fridge. That is also the next incident.",
        actions: ["Take the post-it down", "Review changes made on Friday evening"],
      },
      props: [
        {
          id: "donut-note",
          kind: "postit",
          place: "kitchen",
          where: "on the empty donut box",
          text: "Ate the last donut. Will bring new ones tomorrow! - M. (13 months ago)",
        },
      ],
    },
  ],
};
