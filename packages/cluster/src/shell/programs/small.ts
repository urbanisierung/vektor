/** The very short ones. */
import type { Builtin } from "../types";

const say =
  (text: (context: Parameters<Builtin>[1]) => string, code = 0): Builtin =>
  (_, context) => {
    context.write(code ? 2 : 1, text(context));
    return code;
  };

export const whoami = say((c) => `${c.user}\n`);
export const hostname = say((c) => `${c.shell.host}\n`);
export const clear = say(() => "\x1b[2J\x1b[H");
export const man = say(
  () => "No manual pages on this machine. Read the handbook: the pages lie around the building.\n",
);
export const sudo = say(
  (c) =>
    `[sudo] password for ${c.user}: \n${c.user} is not in the sudoers file. This incident will be reported to Kevin. Kevin left in 2021.\n`,
  1,
);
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
