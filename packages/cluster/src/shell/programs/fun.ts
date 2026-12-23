/** Jokes. None of them changes the cluster or a file. */
import type { Builtin } from "../types";

const say =
  (text: string, code = 0): Builtin =>
  (_, context) => {
    context.write(code ? 2 : 1, `${text}\n`);
    return code;
  };

const TRAIN = String.raw`
      ====        ________      ________________
  _D _|  |_______/        \____|  TOAST CARGO  |
   |(_)---  |   H\________/ |   |  [] [] [] []  |
   /     |  |   H  |  |     |   |_______________|
  |      |  |   H  |__--------------------| [___]
  |/-=|___|=    ||    ||    ||    |_____/~\___/
   \_/      \O=====O=====O=====O_/      \_/    \_/
You meant ls. The train runs on time, unlike the invoice job.`;

const WISDOM = [
  "It is always DNS. When it is not DNS, it is a certificate. When it is not a certificate, check DNS again.",
  "A backup that was never restored is a rumour.",
  "kubectl get events, before the theory and not after it.",
  "The temporary workaround celebrates its third birthday today. Bring cake.",
  "`latest` is not a version. It is a surprise.",
  "Nothing is more permanent than `kubectl edit` in production.",
  "Read the log. No, all of it. The first error is the one, the other 4,000 are its fan club.",
  "A CrashLoopBackOff is just a pod that believes in second chances.",
  "You will meet a tall, dark stack trace.",
  "The person who wrote this script will return. They always return. At night.",
  "An alert that everybody ignores is a decoration.",
  "Two spaces will bring you joy. A tab will bring you a weekend.",
  "Somebody is about to say “quick question”. Leave the building.",
  "Your next outage is already in the calendar. It is called “small cleanup”.",
  "A pod without a limit has dreams. A node without memory has none.",
  "Whoever scales up at noon forgets to scale down at night. That is everybody.",
  "Tomorrow is a date. Check whether it exists.",
];

const fortune: Builtin = (_, context) => {
  const pick = (Math.floor(context.cluster.now) + context.shell.history.length) % WISDOM.length;
  context.write(1, `${WISDOM[pick]}\n`);
  return 0;
};

const cowsay: Builtin = (args, context) => {
  if (args[0]?.startsWith("-")) {
    context.write(2, `cowsay: unknown flag ${args[0]}\n`);
    return 1;
  }
  const text = (args.length > 0 ? args.join(" ") : context.stdin).replace(/\s+/g, " ").trim();
  const rows = text.match(/\S.{0,38}(?=\s|$)|\S{39}/g) ?? [""];
  const width = Math.max(...rows.map((r) => r.length));
  const edges = (i: number): string =>
    rows.length === 1 ? "<>" : i === 0 ? "/\\" : i === rows.length - 1 ? "\\/" : "||";
  const bubble = rows.map((r, i) => `${edges(i)[0]} ${r.padEnd(width)} ${edges(i)[1]}`);
  context.write(
    1,
    [
      ` ${"_".repeat(width + 2)}`,
      ...bubble,
      ` ${"-".repeat(width + 2)}`,
      String.raw`        \   ^__^`,
      String.raw`         \  (oo)\_______`,
      String.raw`            (__)\       )\/\
                ||----w |
                ||     ||`,
      "",
    ].join("\n"),
  );
  return 0;
};

const make: Builtin = (args, context) => {
  const [target] = args;
  if (target === "coffee") {
    context.write(
      1,
      "cc -O2 -o coffee beans.c water.c\n./coffee\nHTTP 418: I'm a toaster. The coffee machine is a different team's service.\n",
    );
    return 0;
  }
  context.write(
    2,
    target === undefined
      ? "make: *** No targets specified and no makefile found.  Stop.\n"
      : `make: *** No rule to make target '${target}'.  Stop.\n`,
  );
  return 2;
};

/** The original never stops; this one does before the terminal drowns. */
const yes: Builtin = (args, context) => {
  context.write(1, `${args.length > 0 ? args.join(" ") : "y"}\n`.repeat(40));
  context.write(2, "^C (somebody had to)\n");
  return 0;
};

export const fun: Record<string, Builtin> = {
  sl: say(TRAIN),
  cowsay,
  fortune,
  make,
  yes,
  ":q": say(
    "This is bash, not vim. You are already out. Enjoy it, it will not be this easy again.",
  ),
  ":wq": say("Nothing written, nothing quit. Muscle memory noted in your performance review."),
  shutdown: say(
    "shutdown: Access denied. 40,000 toasters and 11 lawyers would like a word first.",
    1,
  ),
  reboot: say(
    "reboot: Access denied. Turning it off and on again is a senior engineer's privilege.",
    1,
  ),
};
