/** Plays the whole test as a player does: looks at the world, walks, presses. `hands`: `walk(-1 | 0 | 1)` and `act()`. */
const look = (page) =>
  page.evaluate(() => {
    const { world } = window.tour.game;
    const things = [0, 1].map((i) => world.where(i));
    const { on, u, act, held, hopping, done, face, tick, backs } = world;
    return { on, u, act, held, hopping, done, face, tick, backs, things };
  });

export async function playWhole(page, hands, check, picture) {
  const until = async (what, test, seconds = 25) => {
    const end = Date.now() + seconds * 1000;
    for (;;) {
      const now = await look(page);
      if (test(now)) return now;
      if (Date.now() > end) throw new Error(`${what}: ${JSON.stringify(now)}`);
      await page.waitForTimeout(15);
    }
  };
  const go = async (to, near = 0.35) => {
    const { u } = await look(page);
    if (Math.abs(to - u) < near) return;
    const way = Math.sign(to - u);
    await hands.walk(way);
    await until(`walk to ${to}`, (w) => (to - w.u) * way < near);
    await hands.walk(0);
  };
  const act = async (name, then) => {
    await until(`"${name}" is offered`, (w) => w.act === name);
    await hands.act();
    return until(`${name} is done`, then, 6);
  };
  const hop = async (to) => {
    await hands.walk(1);
    await until(`hop to ${to}`, (w) => w.on === to && !w.hopping);
    await hands.walk(0);
  };
  const lift = async (i) => {
    const { things } = await until("the thing lies there", (w) => w.things[i].on === w.on);
    await go(things[i].u - 0.5);
    await act("lift", (w) => w.held === i);
  };
  // A wrong try first: the orchard hangs too high, and the pumpkin goes to the wrong side.
  await hands.walk(1);
  await page.waitForTimeout(2600);
  await hands.walk(0);
  check((await look(page)).on === 0, "at first the orchard hangs too high");
  check(await page.locator(".hint").isVisible(), "and the game says so");
  await picture("too-high");
  await lift(0);
  await picture("lifted");
  await hands.back();
  const again = await look(page);
  check(again.held < 0 && again.backs === 1 && again.things[0].on === 0, "a step back returns the pumpkin"); // prettier-ignore
  await lift(0);
  await go(-2.7, 0.2);
  await act("throw", (w) => w.held < 0);
  await hop(1);
  await picture("orchard");
  await lift(1);
  await go(2.7, 0.2);
  await act("throw", (w) => w.held < 0);
  await hop(2);
  await picture("windmill");
  await hop(3);
  const cut = async () => page.evaluate(() => window.tour.game.world.cut);
  await go(1.6);
  await act("cut", () => true);
  await page.waitForTimeout(900);
  check(await cut(), "the village is untied");
  await picture("sail");
  await hop(4);
  await go(1.2);
  await act("light", (w) => w.done > 0);
  await page.waitForTimeout(1500);
  await picture("lamp");
  await page.locator(".menu dl").waitFor({ timeout: 20_000 });
  await picture("results");
  check((await page.locator(".menu dd").last().textContent()) === "1", "the results count the step back"); // prettier-ignore
}
