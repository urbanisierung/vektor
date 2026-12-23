//! Tests with the real room and real clients over a simulated bad network, in simulated time.

use std::collections::HashMap;
use std::time::{Duration, Instant};

use bytes::Bytes;
use sim::glam::Vec3;
use sim::input::{BTN_BOOST, BTN_HANDBRAKE, Input};
use sim::predict::Client;
use sim::protocol::{MAX_PACKET, decode};
use tokio::sync::mpsc;

use crate::room::Room;

/// Simulated time advances in steps of 1 ms.
const FRAME_MS: f64 = 1000.0 / 60.0;

struct Random(u32);

impl Random {
    /// 0..1
    fn next(&mut self) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        f64::from(self.0) / 4_294_967_296.0
    }
}

/// One way. Times in ms.
#[derive(Clone, Copy)]
struct Network {
    delay: f64,
    jitter: f64,
    loss: f64,
}

const PERFECT: Network = Network {
    delay: 0.0,
    jitter: 0.0,
    loss: 0.0,
};
const BAD: Network = Network {
    delay: 80.0,
    jitter: 20.0,
    loss: 0.05,
};

/// Packets in flight. Jitter reorders them.
#[derive(Default)]
struct Pipe(Vec<(f64, Bytes)>);

impl Pipe {
    fn send(&mut self, now: f64, bytes: Bytes, net: Network, random: &mut Random) {
        if random.next() >= net.loss {
            let jitter = (random.next() * 2.0 - 1.0) * net.jitter;
            self.0.push((now + net.delay + jitter, bytes));
        }
    }
    fn arrived(&mut self, now: f64) -> Vec<Bytes> {
        self.0
            .extract_if(.., |(at, _)| *at <= now)
            .map(|(_, bytes)| bytes)
            .collect()
    }
}

struct Peer {
    client: Client,
    slot: usize,
    from_room: mpsc::Receiver<Bytes>,
    up: Pipe,
    down: Pipe,
    next_frame: f64,
    owed: f64,
    /// Own position by tick, as first predicted.
    predicted: HashMap<u32, Vec3>,
    max_correction: f32,
}

impl Peer {
    fn join(room: &mut Room, phase: f64) -> Self {
        let (tx, from_room) = mpsc::channel(8);
        Self {
            client: Client::new(),
            slot: room.join(tx).unwrap(),
            from_room,
            up: Pipe::default(),
            down: Pipe::default(),
            next_frame: phase,
            owed: 0.0,
            predicted: HashMap::new(),
            max_correction: 0.0,
        }
    }
}

/// Lively driving: the input changes several times a second.
fn drive(tick: u32, slot: usize) -> Input {
    let t = f64::from(tick) / 60.0 + slot as f64 * 1.7;
    let mut buttons = 0;
    if (t * 0.7).sin() > 0.8 {
        buttons |= BTN_HANDBRAKE;
    }
    if (t * 0.3).sin() > 0.7 {
        buttons |= BTN_BOOST;
    }
    Input {
        steer: ((t * 1.3).sin() * 120.0) as i8,
        throttle: (170.0 + (t * 2.1).sin() * 80.0) as u8,
        brake: if (t * 0.9).sin() > 0.9 { 200 } else { 0 },
        buttons,
    }
}

struct Run {
    room: Room,
    peers: Vec<Peer>,
    net: Network,
    random: Random,
    ms: u64,
    server_ticks: u64,
    /// True positions by tick and slot.
    truth: HashMap<(u32, usize), Vec3>,
    keep_history: bool,
    slowest_tick: Duration,
    tick_time: Duration,
}

impl Run {
    fn new(players: usize, net: Network) -> Self {
        let mut room = Room::new(sim::mode::Mode::default());
        let peers = (0..players)
            .map(|i| Peer::join(&mut room, 5.0 + 2.0 * i as f64))
            .collect();
        Self {
            room,
            peers,
            net,
            random: Random(0x2545_f491),
            ms: 0,
            server_ticks: 0,
            truth: HashMap::new(),
            keep_history: true,
            slowest_tick: Duration::ZERO,
            tick_time: Duration::ZERO,
        }
    }

    fn seconds(&mut self, seconds: u64) {
        let end = self.ms + seconds * 1000;
        while self.ms < end {
            self.ms += 1;
            self.millisecond();
        }
    }

    fn millisecond(&mut self) {
        let now = self.ms as f64;
        let (net, random) = (self.net, &mut self.random);
        for peer in &mut self.peers {
            for bytes in peer.up.arrived(now) {
                self.room.packet(peer.slot, &decode(&bytes).unwrap());
            }
        }
        while self.server_ticks * 1000 / 60 < self.ms {
            self.server_ticks += 1;
            let start = Instant::now();
            self.room.tick();
            let took = start.elapsed();
            self.tick_time += took;
            self.slowest_tick = self.slowest_tick.max(took);
            if self.keep_history {
                for (slot, car) in self.room.world.cars.iter().enumerate() {
                    self.truth.insert((self.room.world.tick, slot), car.pos);
                }
            }
        }
        for peer in &mut self.peers {
            while let Ok(bytes) = peer.from_room.try_recv() {
                peer.down.send(now, bytes, net, random);
            }
            for bytes in peer.down.arrived(now) {
                peer.client.receive(&bytes);
                let off = peer.client.correction(peer.client.slot).length();
                peer.max_correction = peer.max_correction.max(off);
            }
            if now < peer.next_frame {
                continue;
            }
            peer.next_frame += FRAME_MS;
            peer.owed += f64::from(peer.client.time_scale());
            while peer.owed >= 1.0 {
                peer.owed -= 1.0;
                let input = drive(peer.client.world.tick.wrapping_add(1), peer.slot);
                peer.client.step(input);
                if self.keep_history {
                    let world = &peer.client.world;
                    peer.predicted.insert(world.tick, world.cars[peer.slot].pos);
                }
            }
            let mut buf = [0; MAX_PACKET];
            loop {
                match peer.client.transmit(&mut buf) {
                    0 => break,
                    n => {
                        let bytes = Bytes::copy_from_slice(&buf[..n]);
                        peer.up.send(now, bytes, net, random);
                    }
                }
            }
        }
    }

    /// Distances between prediction and truth of a peer's own car, for the last `ticks` ticks.
    fn errors(&self, peer: usize, ticks: u32) -> Vec<f32> {
        let (peer, now) = (&self.peers[peer], self.room.world.tick);
        (now - ticks..now)
            .filter_map(|t| {
                Some(
                    peer.predicted
                        .get(&t)?
                        .distance(self.truth[&(t, peer.slot)]),
                )
            })
            .collect()
    }
}

#[test]
fn a_perfect_network_needs_no_correction() {
    let mut run = Run::new(1, PERFECT);
    run.seconds(30);
    assert!(run.peers[0].client.online);
    assert_eq!(run.peers[0].max_correction, 0.0);
    let errors = run.errors(0, 1500);
    assert!(errors.len() > 1490);
    assert!(errors.iter().all(|e| *e == 0.0));
}

#[test]
fn a_bad_network_keeps_the_own_car_within_a_centimetre() {
    let mut run = Run::new(1, BAD);
    run.seconds(30);
    // The server catches up with the ticks the client was ahead.
    let lead = run.peers[0].client.world.tick - run.room.world.tick;
    let mut errors = run.errors(0, 600);
    errors.sort_by(f32::total_cmp);
    let within = errors.iter().filter(|e| **e < 0.01).count();
    println!(
        "lead {lead}, within 1 cm: {within} of {}, worst {:?}, max correction {}",
        errors.len(),
        errors.last(),
        run.peers[0].max_correction
    );
    assert!((6..=20).contains(&lead), "{lead}");
    assert_eq!(within, errors.len());
}

fn resident_kb() -> u64 {
    let status = std::fs::read_to_string("/proc/self/status").unwrap();
    let line = status.lines().find(|l| l.starts_with("VmRSS")).unwrap();
    line.split_whitespace().nth(1).unwrap().parse().unwrap()
}

/// `cargo test --release -p server soak -- --ignored --nocapture`
#[test]
#[ignore = "minutes; run in release"]
fn soak_eight_players_for_ten_minutes() {
    let mut run = Run::new(8, BAD);
    run.keep_history = false;
    run.seconds(60);
    let before = resident_kb();
    run.seconds(540);
    let after = resident_kb();
    let mean = run.tick_time / run.server_ticks as u32;
    println!(
        "tick mean {mean:?}, slowest {:?}, resident {before} -> {after} kB",
        run.slowest_tick
    );
    assert!(run.peers.iter().all(|p| p.client.online));
    assert!(mean < Duration::from_millis(1));
    assert!(after < before + 512);
}
