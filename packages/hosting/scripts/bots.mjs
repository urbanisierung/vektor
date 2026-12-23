// Fills one room with simulated players and says whether the server keeps an even pace:
//   pnpm --filter @vektor/hosting run bots [seconds=60] [address=the one from fly.toml] [players=a full room]
// The address picks the game: .../ws is Deck 9, .../ws/tag Parkour Tag, .../ws/heist Drone Heist.
// The server sends 30 states a second. A processor that is held back sends them late, in bursts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gameServer, root } from "./server.mjs";

const [seconds = "60", url = gameServer(), players] = process.argv.slice(2);
// Deck 9 has its own packets; the other games share theirs (crates/netplay/src/wire.rs).
const game = /\/ws\/(tag|heist)$/.exec(new URL(url).pathname)?.[1];
const PLAYERS = Number(players ?? (game === "heist" ? 6 : 8));
const TICK_HZ = 60;
const WARM_UP = 5000;
const source = game ? `crates/${game}/src/lib.rs` : "crates/sim/src/protocol.rs";
const protocol = readFileSync(join(root, source), "utf8");
const version = Number(/VERSION: u16 = (\d+)/.exec(protocol)?.[1]);

const gaps = [];
const trips = [];
const paces = [];
let failure = "";
let first = 0;
const begun = performance.now();

function player(n) {
  const socket = new WebSocket(url);
  socket.binaryType = "arraybuffer";
  let tick = 0;
  let seen = 0;
  let last = 0;
  let start;
  const send = (size, write) => {
    const packet = new DataView(new ArrayBuffer(size));
    write(packet);
    if (socket.readyState === WebSocket.OPEN) socket.send(packet);
  };
  socket.addEventListener("open", () => {
    first ||= performance.now();
    send(19, (p) => {
      p.setUint8(0, 0x01);
      p.setUint16(1, version, true);
      for (const [i, c] of [...`Bot ${n + 1}`].entries()) p.setUint8(3 + i, c.charCodeAt(0));
    });
  });
  socket.addEventListener("close", () => {
    failure ||= "a connection was refused or lost";
  });
  socket.addEventListener("message", ({ data }) => {
    const now = performance.now();
    const packet = new DataView(data);
    const type = packet.getUint8(0);
    if (type === 0x84)
      failure = `the server refused (${packet.getUint8(1) ? "full" : "other version"})`;
    if (type === 0x81) {
      tick = packet.getUint32(4, true) + 10;
      setInterval(() => {
        tick++;
        send(game ? 19 : 14, (p) => {
          p.setUint8(0, 0x02);
          p.setUint32(1, tick, true);
          p.setUint32(5, seen, true);
          if (game) {
            p.setUint8(9, Math.min(tick - seen, 255));
            p.setUint8(10, 1);
            // Straight ahead while turning, now and then a jump or a shot.
            p.setInt8(12, 127);
            p.setUint16(13, tick % 90 < 4 ? 1 : 0, true);
            p.setUint16(15, (tick * (90 + n * 40)) & 0xffff, true);
          } else {
            p.setUint8(9, 1);
            // Full throttle, each with another steering angle, so that they meet and crash.
            p.setInt8(10, n * 30 - 105);
            p.setUint8(11, 255);
          }
        });
      }, 1000 / TICK_HZ);
      setInterval(() => {
        send(5, (p) => {
          p.setUint8(0, 0x03);
          p.setUint32(1, now32(), true);
        });
      }, 1000);
    }
    if (type === 0x83) trips.push(now32() - packet.getUint32(1, true));
    if (type === 0x82) {
      seen = packet.getUint32(1, true);
      if (now - begun > WARM_UP) {
        start ??= { now, seen };
        if (last) gaps.push(now - last);
        paces[n] = (seen - start.seen) / TICK_HZ / ((now - start.now) / 1000);
      }
      last = now;
    }
  });
}

const now32 = () => Math.round(performance.now());
const at = (list, share) => list.toSorted((a, b) => a - b)[Math.floor(list.length * share)] ?? NaN;

for (let n = 0; n < PLAYERS; n++) player(n);
setTimeout(
  () => {
    const late = at(gaps, 0.99);
    const pace = Math.min(...paces) * 100;
    if (!failure && gaps.length === 0) failure = "the server sent nothing";
    if (failure) {
      console.error(`FAILED: ${failure}`);
      process.exit(1);
    }
    console.log(`first player in after  ${((first - begun) / 1000).toFixed(1)} s`);
    console.log(`round trip             ${at(trips, 0.5)} ms`);
    console.log(
      `between states         ${at(gaps, 0.5).toFixed(0)} ms, 99 % under ${late.toFixed(0)} ms (ideal 33)`,
    );
    console.log(`game clock             ${pace.toFixed(1)} % of real time`);
    // Our own bar: at most two states in a row missing, and no slow motion.
    const smooth = late < 100 && pace > 99;
    console.log(
      smooth ? "SMOOTH" : "NOT SMOOTH: run it again; if it stays, see README.md, Not smooth",
    );
    process.exit(smooth ? 0 : 1);
  },
  WARM_UP + Number(seconds) * 1000,
);
