//! One match: the authoritative world and the players in it. Pure and synchronous.

use bytes::Bytes;
use sim::input::Input;
use sim::level::Level;
use sim::mode::Match;
use sim::protocol::{MAX_PACKET, Packet, Snapshot, VERSION, encode};
use sim::world::World;
use sim::{MAX_CARS, TICK_HZ};
use tokio::sync::mpsc;

/// Inputs are buffered this many ticks ahead.
const RING: u32 = 64;
/// Ticks in a row a missing input repeats the last one before the car goes neutral.
const NEUTRAL_AFTER: u32 = TICK_HZ;
/// `input_tick` inside an encoded snapshot: after the type byte and the tick.
const INPUT_TICK_AT: std::ops::Range<usize> = 5..9;

struct Player {
    out: mpsc::Sender<Bytes>,
    ring: [Option<(u32, Input)>; RING as usize],
    last: Input,
    /// Tick of the newest real input applied.
    input_tick: u32,
    missed: u32,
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
}

impl Room {
    pub fn new() -> Self {
        Self {
            world: World::new(Level::deck9()),
            game: Match::default(),
            players: Default::default(),
        }
    }

    pub fn len(&self) -> usize {
        self.players.iter().flatten().count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Takes the lowest free seat; `None` when the room is full. Dropping the receiver of `out`
    /// gives the seat back.
    pub fn join(&mut self, out: mpsc::Sender<Bytes>) -> Option<usize> {
        self.purge();
        let slot = self.players.iter().position(Option::is_none)?;
        self.players[slot] = Some(Player {
            out,
            ring: [None; RING as usize],
            last: Input::default(),
            input_tick: 0,
            missed: 0,
        });
        self.world.spawn(slot);
        Some(slot)
    }

    pub fn leave(&mut self, slot: usize) {
        if self.players.get_mut(slot).and_then(Option::take).is_some() {
            self.world.despawn(slot);
            self.game.leave(slot);
        }
    }

    /// Frees the seats whose receiver is gone.
    pub(crate) fn purge(&mut self) {
        for slot in 0..MAX_CARS {
            if self.players[slot]
                .as_ref()
                .is_some_and(|p| p.out.is_closed())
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
        let reply = match *packet {
            Packet::Hello { .. } => Packet::Welcome {
                version: VERSION,
                slot: slot as u8,
                tick: now,
            },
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
    }

    /// Advances one tick and, every second tick, sends each player a snapshot.
    pub fn tick(&mut self) {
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
        let mut room = Room::new();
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
        assert_eq!(drain(&mut rx), [welcome, welcome, pong]);
    }

    #[test]
    fn inputs_apply_at_their_tick_and_snapshots_carry_each_players_input_tick() {
        let mut room = Room::new();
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
        let mut room = Room::new();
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
        let mut room = Room::new();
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
        let mut room = Room::new();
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
        let mut room = Room::new();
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
        assert!(room.is_empty());
    }

    #[test]
    fn a_slow_reader_loses_packets_not_the_seat() {
        let mut room = Room::new();
        let (tx, _rx) = mpsc::channel(1);
        room.join(tx).unwrap();
        for _ in 0..10 {
            room.tick();
        }
        assert_eq!(room.len(), 1);
    }
}
