//! One match: the authoritative world and the players in it. Pure and synchronous.

use bytes::Bytes;
use sim::input::Input;
use sim::level::Level;
use sim::mode::{Match, Mode};
use sim::protocol::{MAX_PACKET, Packet, Snapshot, VERSION, encode};
use sim::world::World;
use sim::{MAX_CARS, TICK_HZ};
use tokio::sync::mpsc;

/// Inputs are buffered this many ticks ahead.
const RING: u32 = 64;
/// Ticks in a row a missing input repeats the last one before the car goes neutral.
const NEUTRAL_AFTER: u32 = TICK_HZ;
/// Ticks between two Names packets caused by renames.
pub(crate) const RENAME_EVERY: u32 = TICK_HZ / 2;
/// `input_tick` inside an encoded snapshot: after the type byte and the tick.
const INPUT_TICK_AT: std::ops::Range<usize> = 5..9;

struct Player {
    out: mpsc::Sender<Bytes>,
    ring: [Option<(u32, Input)>; RING as usize],
    last: Input,
    /// Tick of the newest real input applied.
    input_tick: u32,
    missed: u32,
    /// Cleaned, zero padded.
    name: [u8; 16],
    /// Has said Hello.
    greeted: bool,
    /// Keeps the seat without a connection.
    held: bool,
}

/// What others get to see of a name from a Hello: the valid UTF-8 at its start without control,
/// invisible and direction-changing characters.
pub(crate) fn clean(raw: &[u8; 16]) -> [u8; 16] {
    let valid = raw.utf8_chunks().next().map_or("", |c| c.valid());
    let visible: String = valid
        .chars()
        .filter(|c| {
            !c.is_control()
                && !matches!(c, '\u{200B}'..='\u{200F}' | '\u{2028}'..='\u{202E}'
                    | '\u{2060}'..='\u{2069}' | '\u{FEFF}' | '\u{061C}' | '\u{00AD}'
                    | '\u{180E}' | '\u{E0000}'..='\u{E007F}')
        })
        .collect();
    let mut name = [0; 16];
    let kept = visible.trim().as_bytes();
    name[..kept.len()].copy_from_slice(kept);
    name
}

impl Player {
    /// A full queue drops the packet: a slow reader must not hold up the room.
    fn send(&self, bytes: Bytes) {
        let _ = self.out.try_send(bytes);
    }
}

pub struct Room {
    pub(crate) world: World,
    pub(crate) game: Match,
    players: [Option<Player>; MAX_CARS],
    /// A name changed since the last Names packet.
    renamed: bool,
    /// Tick of the last Names packet.
    named_at: u32,
    /// Makes the next tick panic.
    #[cfg(test)]
    pub(crate) broken: bool,
}

impl Room {
    pub fn new(mode: Mode) -> Self {
        Self {
            world: World::new(Level::deck9()),
            game: Match::new(mode),
            players: Default::default(),
            renamed: false,
            named_at: 0,
            #[cfg(test)]
            broken: false,
        }
    }

    pub fn len(&self) -> usize {
        self.players.iter().flatten().count()
    }

    /// Takes the lowest free seat; `None` when the room is full. Dropping the receiver of `out`
    /// gives the seat back.
    pub fn join(&mut self, out: mpsc::Sender<Bytes>) -> Option<usize> {
        self.purge();
        let slot = self.players.iter().position(Option::is_none)?;
        self.sit(slot, out);
        Some(slot)
    }

    /// Takes this seat, or takes it over from the player's last connection.
    pub fn sit(&mut self, slot: usize, out: mpsc::Sender<Bytes>) {
        let name = self.players[slot].as_ref().map(|p| p.name);
        self.players[slot] = Some(Player {
            out,
            ring: [None; RING as usize],
            last: Input::default(),
            input_tick: 0,
            missed: 0,
            name: name.unwrap_or_default(),
            greeted: false,
            held: false,
        });
        if name.is_none() {
            self.world.spawn(slot);
        }
    }

    /// A held seat stays taken though nobody is connected.
    pub fn hold(&mut self, slot: usize, held: bool) {
        if let Some(player) = &mut self.players[slot] {
            player.held = held;
        }
    }

    pub fn leave(&mut self, slot: usize) {
        if self.players.get_mut(slot).and_then(Option::take).is_some() {
            self.world.despawn(slot);
            self.game.leave(slot);
            self.send_names();
        }
    }

    /// Lets every player go: dropping the senders ends their sessions.
    pub fn dismiss(&mut self) {
        self.players = Default::default();
    }

    /// Frees the seats whose receiver is gone.
    pub(crate) fn purge(&mut self) {
        for slot in 0..MAX_CARS {
            if self.players[slot]
                .as_ref()
                .is_some_and(|p| !p.held && p.out.is_closed())
            {
                self.leave(slot);
            }
        }
    }

    /// Handles a client packet; other packet types are ignored.
    pub fn packet(&mut self, slot: usize, packet: &Packet) {
        let now = self.world.tick;
        let Some(Some(player)) = self.players.get_mut(slot) else {
            return;
        };
        let mut first = false;
        let reply = match *packet {
            Packet::Hello { ref name, .. } => {
                let name = clean(name);
                first = !player.greeted;
                // Renames wait for `tick`, so that a client cannot flood the room.
                self.renamed |= name != player.name;
                (player.name, player.greeted) = (name, true);
                Packet::Welcome {
                    version: VERSION,
                    slot: slot as u8,
                    tick: now,
                }
            }
            Packet::Ping { stamp } => Packet::Pong { stamp, tick: now },
            Packet::Inputs {
                tick, len, inputs, ..
            } => {
                for (age, input) in inputs.iter().take(usize::from(len)).enumerate() {
                    let at = tick.wrapping_sub(age as u32);
                    let ahead = at.wrapping_sub(now) as i32;
                    if ahead > 0 && ahead <= RING as i32 {
                        player.ring[(at % RING) as usize] = Some((at, *input));
                    }
                }
                return;
            }
            _ => return,
        };
        let mut buf = [0; MAX_PACKET];
        let n = encode(&reply, &mut buf);
        player.send(Bytes::copy_from_slice(&buf[..n]));
        if first {
            self.send_names();
        }
    }

    fn send_names(&mut self) {
        (self.renamed, self.named_at) = (false, self.world.tick);
        let mut mask = 0;
        let mut names = [[0; 16]; MAX_CARS];
        for (i, player) in self.players.iter().enumerate() {
            if let Some(player) = player {
                mask |= 1 << i;
                names[i] = player.name;
            }
        }
        let mut buf = [0; MAX_PACKET];
        let n = encode(&Packet::Names { mask, names }, &mut buf);
        let bytes = Bytes::copy_from_slice(&buf[..n]);
        for player in self.players.iter().flatten() {
            player.send(bytes.clone());
        }
    }

    /// Advances one tick and, every second tick, sends each player a snapshot.
    pub fn tick(&mut self) {
        #[cfg(test)]
        assert!(!self.broken, "broken on purpose");
        self.purge();
        let tick = self.world.tick.wrapping_add(1);
        let mut inputs = [Input::default(); MAX_CARS];
        for (player, input) in self.players.iter_mut().zip(&mut inputs) {
            let Some(player) = player else { continue };
            match player.ring[(tick % RING) as usize] {
                Some((at, next)) if at == tick => {
                    (player.last, player.input_tick, player.missed) = (next, tick, 0);
                }
                _ => {
                    player.missed = player.missed.saturating_add(1);
                    if player.missed > NEUTRAL_AFTER {
                        player.last = Input::default();
                    }
                }
            }
            *input = player.last;
        }
        self.world.step(&inputs);
        self.game.step(&self.world);
        if self.world.tick.is_multiple_of(2) {
            self.broadcast(inputs);
        }
        // Again every second: datagrams can be lost.
        let due = self.renamed && self.world.tick.wrapping_sub(self.named_at) >= RENAME_EVERY;
        if due || self.world.tick.is_multiple_of(TICK_HZ) {
            self.send_names();
        }
    }

    fn broadcast(&self, inputs: [Input; MAX_CARS]) {
        let mut buf = [0; MAX_PACKET];
        let snapshot = Packet::Snapshot(Snapshot {
            tick: self.world.tick,
            input_tick: 0,
            game: self.game,
            cars: self.world.cars,
            inputs,
        });
        let n = encode(&snapshot, &mut buf);
        for player in self.players.iter().flatten() {
            buf[INPUT_TICK_AT].copy_from_slice(&player.input_tick.to_le_bytes());
            player.send(Bytes::copy_from_slice(&buf[..n]));
        }
    }

    /// The input the last tick used for `slot`.
    #[cfg(test)]
    fn input(&self, slot: usize) -> Input {
        self.players[slot]
            .as_ref()
            .map(|p| p.last)
            .unwrap_or_default()
    }
}

#[cfg(test)]
mod tests {
    use bytes::Bytes;
    use sim::input::Input;
    use sim::mode::Mode;
    use sim::protocol::{MAX_INPUTS, MAX_PACKET, Packet, Snapshot, VERSION, decode};
    use tokio::sync::mpsc;

    use super::Room;

    fn join(room: &mut Room) -> (usize, mpsc::Receiver<Bytes>) {
        let (tx, rx) = mpsc::channel(256);
        (room.join(tx).unwrap(), rx)
    }

    fn throttle(throttle: u8) -> Input {
        Input {
            throttle,
            ..Input::default()
        }
    }

    fn inputs(tick: u32, newest_first: &[Input]) -> Packet {
        let mut all = [Input::default(); MAX_INPUTS];
        all[..newest_first.len()].copy_from_slice(newest_first);
        Packet::Inputs {
            tick,
            ack: 0,
            len: newest_first.len() as u8,
            inputs: all,
        }
    }

    fn drain(rx: &mut mpsc::Receiver<Bytes>) -> Vec<Packet> {
        std::iter::from_fn(|| rx.try_recv().ok())
            .map(|b| decode(&b).unwrap())
            .collect()
    }

    /// Ticks until the next snapshot and returns it.
    fn snapshot(room: &mut Room, rx: &mut mpsc::Receiver<Bytes>) -> Snapshot {
        drain(rx);
        loop {
            room.tick();
            for packet in drain(rx) {
                if let Packet::Snapshot(s) = packet {
                    return s;
                }
            }
        }
    }

    #[test]
    fn hello_and_ping_are_answered_at_once() {
        let mut room = Room::new(Mode::default());
        let (slot, mut rx) = join(&mut room);
        let hello = Packet::Hello {
            version: VERSION,
            name: [0; 16],
        };
        room.packet(slot, &hello);
        room.packet(slot, &hello);
        room.packet(slot, &Packet::Ping { stamp: 9 });
        let welcome = Packet::Welcome {
            version: VERSION,
            slot: 0,
            tick: 0,
        };
        let pong = Packet::Pong { stamp: 9, tick: 0 };
        let mut got = drain(&mut rx);
        got.retain(|p| !matches!(p, Packet::Names { .. }));
        assert_eq!(got, [welcome, welcome, pong]);
    }

    #[test]
    fn inputs_apply_at_their_tick_and_snapshots_carry_each_players_input_tick() {
        let mut room = Room::new(Mode::default());
        let (a, mut rx_a) = join(&mut room);
        let (_, mut rx_b) = join(&mut room);
        room.packet(a, &inputs(2, &[throttle(20), throttle(10)]));
        room.tick();
        assert_eq!(room.input(a), throttle(10));
        assert!(drain(&mut rx_a).is_empty(), "odd ticks send nothing");
        room.tick();
        assert_eq!(room.input(a), throttle(20));
        let (got_a, got_b) = (drain(&mut rx_a), drain(&mut rx_b));
        let (Packet::Snapshot(sa), Packet::Snapshot(sb)) = (got_a[0], got_b[0]) else {
            panic!("no snapshots");
        };
        assert_eq!((sa.tick, sa.input_tick, sb.input_tick), (2, 2, 0));
        assert_eq!(sa.inputs[a], throttle(20));
        assert_eq!(sa.cars, sb.cars);
    }

    #[test]
    fn a_missing_input_repeats_the_last_one_for_a_second() {
        let mut room = Room::new(Mode::default());
        let (a, mut rx) = join(&mut room);
        room.packet(a, &inputs(1, &[throttle(200)]));
        for _ in 0..61 {
            room.tick();
        }
        assert_eq!(room.input(a), throttle(200));
        room.tick();
        assert_eq!(room.input(a), Input::default());
        assert_eq!(snapshot(&mut room, &mut rx).input_tick, 1);
    }

    #[test]
    fn late_and_far_future_inputs_are_ignored() {
        let mut room = Room::new(Mode::default());
        let (a, mut rx) = join(&mut room);
        for _ in 0..100 {
            room.tick();
        }
        room.packet(a, &inputs(100, &[throttle(1)]));
        room.packet(a, &inputs(165, &[throttle(2)]));
        room.packet(a, &inputs(u32::MAX, &[throttle(3)]));
        for _ in 0..70 {
            room.tick();
        }
        assert_eq!(room.input(a), Input::default());
        assert_eq!(snapshot(&mut room, &mut rx).input_tick, 0);
        let edge = room.world.tick + 64;
        room.packet(a, &inputs(edge, &[throttle(4)]));
        for _ in 0..64 {
            room.tick();
        }
        assert_eq!(room.input(a), throttle(4));
    }

    #[test]
    fn floods_and_random_packets_change_nothing_they_should_not() {
        let mut room = Room::new(Mode::default());
        let (a, _rx) = join(&mut room);
        let mut seed = 1u32;
        let mut bytes = [0u8; MAX_PACKET];
        for _ in 0..20_000 {
            for b in &mut bytes[..64] {
                seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                *b = (seed >> 24) as u8;
            }
            bytes[0] &= 3;
            if let Some(packet) = decode(&bytes[..1 + seed as usize % 40]) {
                room.packet(a, &packet);
            }
            room.packet(a, &inputs(seed, &[throttle(5); MAX_INPUTS]));
        }
        room.packet(usize::MAX, &Packet::Ping { stamp: 0 });
        room.tick();
        assert_eq!(room.world.tick, 1);
    }

    #[test]
    fn a_full_room_refuses_and_leaving_or_closing_frees_the_seat() {
        let mut room = Room::new(Mode::default());
        let mut seats: Vec<_> = (0..8).map(|_| join(&mut room)).collect();
        assert_eq!(room.join(mpsc::channel(1).0), None);
        room.leave(3);
        assert!(!room.world.cars[3].active);
        assert_eq!(join(&mut room).0, 3);
        seats.remove(5);
        room.tick();
        assert!(!room.world.cars[5].active);
        seats.clear();
        room.tick();
        assert_eq!(room.len(), 0);
    }

    #[test]
    fn a_slow_reader_loses_packets_not_the_seat() {
        let mut room = Room::new(Mode::default());
        let (tx, _rx) = mpsc::channel(1);
        room.join(tx).unwrap();
        for _ in 0..10 {
            room.tick();
        }
        assert_eq!(room.len(), 1);
    }

    fn hello(name: &[u8]) -> Packet {
        let mut padded = [0; 16];
        padded[..name.len()].copy_from_slice(name);
        Packet::Hello {
            version: VERSION,
            name: padded,
        }
    }

    /// The names packets received, each as (mask, names up to the padding).
    fn names(rx: &mut mpsc::Receiver<Bytes>) -> Vec<(u8, [String; 8])> {
        drain(rx)
            .into_iter()
            .filter_map(|p| match p {
                Packet::Names { mask, names } => Some((
                    mask,
                    names.map(|n| String::from_utf8(n.to_vec()).unwrap().replace('\0', "")),
                )),
                _ => None,
            })
            .collect()
    }

    #[test]
    fn names_go_to_everyone_on_a_change_a_leave_and_every_second() {
        let mut room = Room::new(Mode::default());
        let (a, mut rx_a) = join(&mut room);
        let (b, mut rx_b) = join(&mut room);
        room.packet(a, &hello(b"Ada"));
        let got = names(&mut rx_b);
        assert_eq!(
            (got.len(), got[0].0, got[0].1[a].as_str()),
            (1, 0b11, "Ada")
        );
        assert_eq!(names(&mut rx_a), got);
        room.packet(a, &hello(b"Ada"));
        assert!(names(&mut rx_b).is_empty(), "nothing changed");
        room.packet(a, &hello(b"Eve"));
        assert!(names(&mut rx_b).is_empty(), "a rename waits");
        for _ in 0..29 {
            room.tick();
        }
        assert!(names(&mut rx_b).is_empty());
        room.tick();
        assert_eq!(names(&mut rx_b)[0].1[a], "Eve");
        for _ in 0..29 {
            room.tick();
        }
        assert!(names(&mut rx_b).is_empty());
        room.tick();
        assert_eq!(names(&mut rx_b)[0].1[a], "Eve");
        room.leave(a);
        let got = names(&mut rx_b);
        assert_eq!((got[0].0, got[0].1[a].as_str()), (1 << b, ""));
    }

    #[test]
    fn a_first_hello_is_answered_with_names_even_without_one() {
        let mut room = Room::new(Mode::default());
        let (a, mut rx_a) = join(&mut room);
        room.packet(a, &hello(b"Ada"));
        let (b, mut rx_b) = join(&mut room);
        room.packet(b, &hello(b""));
        assert_eq!(names(&mut rx_b)[0].1[a], "Ada");
        drain(&mut rx_a);
        room.packet(b, &hello(b""));
        assert!(names(&mut rx_b).is_empty());
    }

    #[test]
    fn alternating_names_do_not_flood_the_room() {
        let mut room = Room::new(Mode::default());
        let mut seats: Vec<_> = (0..8).map(|_| join(&mut room)).collect();
        for _ in 0..60 {
            for name in [b"a", b"b", b"a", b"b"] {
                room.packet(0, &hello(name));
            }
            room.tick();
        }
        for (slot, rx) in &mut seats {
            let got = names(rx);
            assert!(got.len() <= 3, "{slot}: {}", got.len());
            assert_eq!(got.last().unwrap().1[0], "b");
        }
    }

    #[test]
    fn names_are_cleaned() {
        let cases: [(&[u8], &str); 8] = [
            ("a\u{61c}b\u{ad}c\u{180e}d".as_bytes(), "abcd"),
            ("\u{e0000}e\u{e0041}\u{e007f}".as_bytes(), "e"),
            (b" a\tb\n\x7f ", "ab"),
            ("\u{202e}x\u{200b}\u{feff}y".as_bytes(), "xy"),
            ("\u{2066}q\u{2028} ".as_bytes(), "q"),
            (b"ok\xffno", "ok"),
            (b"123456789012345\xc3", "123456789012345"),
            (" Zo\u{eb} \u{200f}".as_bytes(), "Zo\u{eb}"),
        ];
        for (raw, clean) in cases {
            let mut room = Room::new(Mode::default());
            let (a, mut rx) = join(&mut room);
            room.packet(a, &hello(raw));
            assert_eq!(names(&mut rx)[0].1[a], clean, "{raw:?}");
        }
    }
}
