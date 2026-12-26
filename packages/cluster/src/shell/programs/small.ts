/** The very short ones. */
import type { Builtin } from "../types";

const say =
  (text: (context: Parameters<Builtin>[1]) => string, code = 0): Builtin =>
  (_, context) => {
    context.write(code ? 2 : 1, text(context));
    return code;
  };

export const whoami = say((c) => `${c.user}\n`);
export const hostname = say((c) => `${c.env["NODE"] ?? c.shell.host}\n`);
export const clear = say(() => "\x1b[2J\x1b[H");

const REFUSALS: Record<string, string> = {
  kubectl: "Your rights are in RBAC, not in sudo. RBAC also says no, but with more YAML.",
  rm: "Especially not for rm. There is a laminated sign about it.",
  su: "root is a shared account. Shared with nobody, since the audit.",
  make: "If it is a sandwich you want, the fridge is on the second floor. Label it.",
  reboot: "The last reboot took the coffee machine with it.",
  vim: "An editor with root is how /etc/hosts got a poem.",
};

/** On a node these need root, and whoever sits there is trusted with them. */
const ALLOWED = new Set(["crictl", "etcdctl", "journalctl", "systemctl"]);

export const sudo: Builtin = (args, context) => {
  const [name = ""] = args;
  if (ALLOWED.has(name) && context.shell.programs.has(name))
    return context.shell.invoke(args, {
      out: (t) => context.write(1, t),
      err: (t) => context.write(2, t),
      stdin: context.piped ? context.stdin : null,
      signal: context.signal,
      timers: context.timers,
    });
  const { history } = context.shell;
  const again = args[0] === "!!" || history.at(-1) === `sudo ${history.at(-2)}`;
  const why = again
    ? "You asked twice, so here it is kindly: still no. It is not you, it is the policy. Please file a ticket, and take a biscuit."
    : (REFUSALS[args[0] ?? ""] ?? "This incident will be reported to Kevin. Kevin left in 2021.");
  context.write(
    2,
    `[sudo] password for ${context.user}: \n${context.user} is not in the sudoers file. ${why}\n`,
  );
  return 1;
};
export const truth: Builtin = () => 0;
export const falsity: Builtin = () => 1;
export const help: Builtin = (_, context) => {
  const names = [...context.shell.programs.keys()].toSorted();
  context.write(
    1,
    `A small bash. Pipes, quotes, $VAR, $(…), &&, ||, ; and redirections work.\n\n${names.join("  ")}\n`,
  );
  return 0;
};
