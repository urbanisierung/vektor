//! Client side of the netcode: owns the predicted world. The own car runs ahead of the server so
//! that inputs arrive in time; a snapshot rewinds the world to the server's state and replays the
//! inputs since then. What that changes is drawn as an offset that fades out.

use crate::{
    MAX_CARS,
    bot::{self, Bots, Skill},
    car::Car,
    input::Input,
    level::Level,
    mode::{Match, Mode},
    protocol::{MAX_INPUTS, Packet, Reject, Snapshot, VERSION, decode, encode},
    world::{Event, World},
};
use glam::{Quat, Vec3};

const RING: usize = 128;
/// Ticks that an input should arrive before the server needs it.
const MARGIN: i32 = 2;
const MARGIN_MAX: i32 = 8;
/// Larger corrections (m) are not smoothed.
const SNAP: f32 = 3.0;
/// What is left of a visual offset after one tick.
const DECAY: f32 = 0.65;
const MAX_LEAD: i32 = 100;
/// Larger clock errors (ticks) are jumped over instead of stretching time.
const MAX_ERR: f64 = 20.0;
// In steps.
const HELLO: u32 = 30;
const PING: u32 = 30;
const PING_FAST: u32 = 6;
const FAST_PONGS: u32 = 5;
const MAX_RTT: u32 = 600;
const TIMEOUT: u32 = 180;
const RAISE_EVERY: u32 = 30;
const LOWER_AFTER: u32 = 1200;
/// A lead (ticks) this much below the usual one means that we were paused.
const PAUSED: f32 = 3.0;

/// `a - b` for counters that wrap.
fn diff(a: u32, b: u32) -> i32 {
    a.wrapping_sub(b) as i32
}

/// Drawn pose minus simulated pose.
#[derive(Clone, Copy, Debug)]
struct Offset {
    pos: Vec3,
    rot: Quat,
}

impl Offset {
    const ZERO: Self = Self {
        pos: Vec3::ZERO,
        rot: Quat::IDENTITY,
    };

    /// Keeps the drawn pose where it is when the simulated one moves from `old` to `new`.
    fn absorb(&mut self, old: &Car, new: &Car) {
        // Equal poses must leave no rounding error behind.
        if old.pos != new.pos || old.rot != new.rot {
            self.pos += old.pos - new.pos;
            self.rot = (self.rot * old.rot * new.rot.inverse()).normalize();
        }
    }

    /// False for NaN as well.
    fn is_small(&self) -> bool {
        self.pos.length() <= SNAP && self.rot.is_finite()
    }
}

/// Everything that belongs to one connection. `*_at` and `next_*` are values of `Client::now`.
#[derive(Clone, Debug)]
struct Session {
    /// Our slot, once the server accepted us.
    welcomed: Option<usize>,
    /// The name the server has welcomed.
    named: [u8; 16],
    /// The name in the last Hello.
    sent: [u8; 16],
    /// Tick of the newest snapshot. Valid while online.
    newest: u32,
    /// Usual number of ticks from a new snapshot to our tick.
    lead: f32,
    /// Our tick after the last hard jump. The server never saw most inputs up to it.
    jumped_to: u32,
    /// The tick we should be at minus `world.tick`. Valid with `pongs > 0`.
    err: f64,
    pongs: u32,
    /// Pongs for older pings say nothing: we were paused since.
    pings_from: u32,
    margin: i32,
    raised_at: u32,
    starved_at: u32,
    heard_at: u32,
    next_hello: u32,
    next_ping: u32,
}

impl Session {
    fn new(now: u32) -> Self {
        Self {
            welcomed: None,
            named: [0; 16],
            sent: [0; 16],
            newest: 0,
            lead: 6.0,
            jumped_to: 0,
            err: 0.0,
            pongs: 0,
            pings_from: now,
            margin: MARGIN,
            raised_at: now,
            starved_at: now,
            heard_at: now,
            next_hello: now,
            next_ping: now,
        }
    }
}

#[derive(Clone, Debug)]
pub struct Client {
    pub world: World,
    pub game: Match,
    /// What the player chose. Online, `game.mode` is the server's.
    pub mode: Mode,
    /// Our car.
    pub slot: usize,
    pub online: bool,
    /// Last input used for each car.
    pub inputs: [Input; MAX_CARS],
    /// Why the server did not let us in. Stays set until a server does.
    pub rejected: Option<Reject>,
    /// UTF-8, zero padded. Sent when a connection starts and when it changes.
    pub name: [u8; 16],
    /// Everyone's name by slot as the server tells it, zero for none.
    pub names: [[u8; 16]; MAX_CARS],
    /// Rises when `names` changes.
    pub names_revision: u32,
    /// Computer drivers of the offline match, 0 for free drive.
    opponents: usize,
    bots: Bots,
    prev: [Car; MAX_CARS],
    off: [Offset; MAX_CARS],
    prev_off: [Offset; MAX_CARS],
    /// Own inputs by tick.
    ring: [Input; RING],
    /// Counts steps and never jumps, unlike `world.tick`.
    now: u32,
    /// The world's events come from a replay.
    replayed: bool,
    inputs_due: bool,
    session: Session,
}

impl Client {
    /// Starts offline with one car in slot 0.
    pub fn new() -> Self {
        let mut world = World::new(Level::deck9());
        world.spawn(0);
        Self {
            opponents: 0,
            bots: Bots::new(&world, Skill::default()),
            prev: world.cars,
            world,
            game: Match::default(),
            mode: Mode::default(),
            slot: 0,
            online: false,
            inputs: [Input::default(); MAX_CARS],
            rejected: None,
            name: [0; 16],
            names: [[0; 16]; MAX_CARS],
            names_revision: 0,
            off: [Offset::ZERO; MAX_CARS],
            prev_off: [Offset::ZERO; MAX_CARS],
            ring: [Input::default(); RING],
            now: 0,
            replayed: false,
            inputs_due: false,
            session: Session::new(0),
        }
    }

    /// One predicted tick.
    pub fn step(&mut self, input: Input) {
        self.now = self.now.wrapping_add(1);
        if self.online {
            if self.now.wrapping_sub(self.session.heard_at) >= TIMEOUT {
                self.disconnect();
            } else {
                self.adjust_clock();
            }
        }
        self.prev_off = self.off;
        for off in &mut self.off {
            off.pos *= DECAY;
            off.rot = off.rot.slerp(Quat::IDENTITY, 1.0 - DECAY);
        }
        self.ring[self.world.tick.wrapping_add(1) as usize % RING] = input;
        self.tick();
        self.replayed = false;
        self.inputs_due = true;
    }

    fn adjust_clock(&mut self) {
        let stretch = f64::from(self.time_scale()) - 1.0;
        let s = &mut self.session;
        s.err -= stretch;
        if s.margin > MARGIN && self.now.wrapping_sub(s.starved_at) >= LOWER_AFTER {
            s.margin -= 1;
            s.err -= 1.0;
            s.starved_at = self.now;
        }
    }

    fn tick(&mut self) {
        self.prev = self.world.cars;
        self.inputs[self.slot] = self.ring[self.world.tick.wrapping_add(1) as usize % RING];
        if self.opponents > 0 {
            for slot in (0..MAX_CARS).filter(|s| *s != self.slot) {
                if self.world.cars[slot].active {
                    let goal = self.game.goal(&self.world, slot);
                    self.inputs[slot] = self.bots.drive(&self.world, slot, goal);
                }
            }
        }
        self.world.step(&self.inputs);
        if self.opponents > 0 {
            self.game.step(&self.world);
        }
    }

    /// Starts a new offline match against `count` computer drivers, or free drive with 0. `seed`
    /// decides who is infected first and how they drive. Ignored while online.
    pub fn set_opponents(&mut self, count: usize, skill: Skill, seed: u32) {
        if self.online {
            return;
        }
        self.opponents = count.min(MAX_CARS - 1);
        self.bots.restart(skill);
        self.game = Match::new(self.mode);
        self.world.tick = seed;
        let mut names = [[0; 16]; MAX_CARS];
        (0..MAX_CARS).for_each(|slot| self.world.despawn(slot));
        self.world.spawn(self.slot);
        for slot in (0..MAX_CARS)
            .filter(|s| *s != self.slot)
            .take(self.opponents)
        {
            self.world.spawn(slot);
            names[slot] = bot::NAMES[slot];
        }
        self.set_names(names);
        self.inputs = [Input::default(); MAX_CARS];
        self.ring = [Input::default(); RING];
        self.off = [Offset::ZERO; MAX_CARS];
        self.prev_off = self.off;
        self.prev = self.world.cars;
    }

    /// Computer drivers in the match; none online.
    pub fn opponents(&self) -> usize {
        self.opponents
    }

    /// Multiply the frame time with this: it keeps the inputs arriving just in time.
    pub fn time_scale(&self) -> f32 {
        let err = self.session.err;
        if !self.online || err.abs() < 0.5 {
            return 1.0;
        }
        1.0 + (err * 0.02).clamp(-0.05, 0.05) as f32
    }

    /// Goes offline: the own car drives on, the others vanish. Call it when the connection is
    /// lost; a new session starts with the next `transmit`.
    pub fn disconnect(&mut self) {
        self.online = false;
        self.opponents = 0;
        self.game = Match::new(self.mode);
        self.session = Session::new(self.now);
        self.set_names([[0; 16]; MAX_CARS]);
        for slot in (0..MAX_CARS).filter(|s| *s != self.slot) {
            self.world.despawn(slot);
            self.inputs[slot] = Input::default();
            self.off[slot] = Offset::ZERO;
            self.prev_off[slot] = Offset::ZERO;
        }
        if !self.world.cars[self.slot].active {
            self.world.spawn(self.slot);
        }
    }

    fn set_names(&mut self, names: [[u8; 16]; MAX_CARS]) {
        if self.names != names {
            self.names = names;
            self.names_revision = self.names_revision.wrapping_add(1);
        }
    }

    /// New contact events of the last `step`. Replayed ticks do not add any.
    pub fn events(&self) -> &[Event] {
        if self.replayed {
            &[]
        } else {
            self.world.events()
        }
    }

    /// How far the car is drawn from its simulated position. For tests and debugging.
    pub fn correction(&self, slot: usize) -> Vec3 {
        self.off[slot].pos
    }

    /// The car to draw, `alpha` (0..=1) of the way from the previous tick to the current one.
    pub fn view(&self, slot: usize, alpha: f32) -> Car {
        let (a, b) = (&self.prev[slot], &self.world.cars[slot]);
        if !a.active || !b.active {
            return *b;
        }
        let (from, to) = (&self.prev_off[slot], &self.off[slot]);
        let mut car = *b;
        car.pos = a.pos.lerp(b.pos, alpha) + from.pos.lerp(to.pos, alpha);
        car.rot = from.rot.slerp(to.rot, alpha) * a.rot.slerp(b.rot, alpha);
        car.steer = a.steer + (b.steer - a.steer) * alpha;
        for (w, p) in car.wheels.iter_mut().zip(&a.wheels) {
            w.length = p.length + (w.length - p.length) * alpha;
            w.spin -= w.spin_vel * crate::DT * (1.0 - alpha);
        }
        car
    }

    pub fn receive(&mut self, packet: &[u8]) {
        match decode(packet) {
            Some(Packet::Welcome { version, slot, .. }) => {
                // Welcomes the name we sent, which may not be the current one any more.
                self.session.named = self.session.sent;
                if !self.online {
                    if version == VERSION {
                        self.session.welcomed = Some(usize::from(slot));
                        self.rejected = None;
                    } else {
                        self.rejected = Some(Reject::Version);
                    }
                }
            }
            Some(Packet::Reject(reason)) => {
                if !self.online {
                    self.rejected = Some(reason);
                }
            }
            Some(Packet::Pong { stamp, tick }) => self.pong(stamp, tick),
            Some(Packet::Snapshot(s)) => self.snapshot(&s),
            // Returns: it must not look like the first packet after a pause, see `snapshot`.
            Some(Packet::Names { names, .. }) => return self.set_names(names),
            _ => return,
        }
        self.session.heard_at = self.now;
    }

    fn pong(&mut self, stamp: u32, tick: u32) {
        let s = &mut self.session;
        let rtt = self.now.wrapping_sub(stamp);
        if rtt > MAX_RTT || diff(stamp, s.pings_from) < 0 {
            return;
        }
        let should_be = tick.wrapping_add(rtt).wrapping_add(s.margin as u32);
        let sample = f64::from(diff(should_be, self.world.tick));
        s.err += match s.pongs {
            0 => sample - s.err,
            1..FAST_PONGS => 0.5 * (sample - s.err),
            _ => 0.2 * (sample - s.err),
        };
        s.pongs = s.pongs.saturating_add(1);
    }

    fn snapshot(&mut self, snap: &Snapshot) {
        let Some(slot) = self.session.welcomed else {
            return;
        };
        let lead = diff(self.world.tick, snap.tick);
        let s = &mut self.session;
        if !self.online {
            // Without a pong we do not know where to jump to.
            if s.pongs > 0 && snap.cars[slot].active {
                self.online = true;
                self.opponents = 0;
                self.slot = slot;
                let lead = lead.saturating_add(round(self.session.err));
                self.jump(snap, lead);
                self.session.lead = lead.clamp(1, MAX_LEAD) as f32;
            }
            return;
        }
        if diff(snap.tick, s.newest) <= 0 {
            return;
        }
        // Packets that pile up during a pause or a slow frame arrive without a step in between.
        // Only the first says how far ahead we run; the host may still make up for the time.
        let fresh = s.heard_at != self.now;
        if lead <= 0 {
            self.jump(snap, 1);
            self.forget_clock();
        } else if fresh && (lead as f32) < s.lead - PAUSED {
            let lead = round(s.lead.into());
            self.jump(snap, lead);
            self.forget_clock();
        } else if s.err.abs() > MAX_ERR || lead > 120 {
            let lead = lead.saturating_add(round(s.err));
            self.jump(snap, lead);
            self.session.lead = lead.clamp(1, MAX_LEAD) as f32;
        } else {
            if fresh {
                s.lead += 0.1 * (lead as f32 - s.lead);
            }
            if snap.input_tick != snap.tick && diff(snap.tick, s.jumped_to) > 0 && s.err.abs() < 1.0
            {
                s.starved_at = self.now;
                if s.margin < MARGIN_MAX && self.now.wrapping_sub(s.raised_at) >= RAISE_EVERY {
                    s.raised_at = self.now;
                    s.margin += 1;
                    s.err += 1.0;
                }
            }
            self.correct(snap);
        }
    }

    /// After a pause the clock error is unknown until new pongs arrive.
    fn forget_clock(&mut self) {
        let s = &mut self.session;
        s.err = 0.0;
        s.pongs = 0;
        s.pings_from = self.now.wrapping_add(1);
        s.next_ping = s.pings_from;
    }

    /// Moves to `lead` ticks after the snapshot, as if the last input had been held.
    fn jump(&mut self, snap: &Snapshot, lead: i32) {
        let old = self.world.tick;
        let held = self.ring[old as usize % RING];
        let to = snap.tick.wrapping_add(lead.clamp(1, MAX_LEAD) as u32);
        self.ring = [held; RING];
        self.session.err += f64::from(diff(old, to));
        self.session.jumped_to = to;
        self.replay(snap, to);
        self.off = [Offset::ZERO; MAX_CARS];
        self.prev_off = [Offset::ZERO; MAX_CARS];
    }

    fn correct(&mut self, snap: &Snapshot) {
        let (old, old_prev) = (self.world.cars, self.prev);
        self.replay(snap, self.world.tick);
        for i in 0..MAX_CARS {
            let (off, prev_off) = (&mut self.off[i], &mut self.prev_off[i]);
            off.absorb(&old[i], &self.world.cars[i]);
            prev_off.absorb(&old_prev[i], &self.prev[i]);
            let same_car = old[i].active && self.world.cars[i].active;
            if !same_car || !off.is_small() || !prev_off.is_small() {
                *off = Offset::ZERO;
                *prev_off = Offset::ZERO;
            }
        }
    }

    /// Takes the server's state and predicts again up to tick `to`, which is after it.
    fn replay(&mut self, snap: &Snapshot, to: u32) {
        let old = self.world.cars;
        self.session.newest = snap.tick;
        self.game = snap.game;
        self.inputs = snap.inputs;
        self.world.cars = snap.cars;
        self.world.tick = snap.tick;
        while self.world.tick != to {
            self.tick();
        }
        self.replayed = true;
        // Not on the wire; without this the drawn wheels would jump.
        for (car, old) in self.world.cars.iter_mut().zip(&old) {
            for (wheel, old) in car.wheels.iter_mut().zip(&old.wheels) {
                wheel.spin = old.spin;
            }
        }
    }

    /// Writes the next packet to send into `buf` (at least MAX_PACKET bytes); 0 when there is
    /// none. Call until 0, and only while the connection is open: a Hello sent into nothing is not
    /// repeated for half a second.
    pub fn transmit(&mut self, buf: &mut [u8]) -> usize {
        self.next_packet().map_or(0, |p| encode(&p, buf))
    }

    fn next_packet(&mut self) -> Option<Packet> {
        let now = self.now;
        let s = &mut self.session;
        let may_join = !self.online && self.rejected != Some(Reject::Version);
        let renamed = self.online && self.name != s.named;
        if (may_join || renamed) && diff(now, s.next_hello) >= 0 {
            s.sent = self.name;
            s.next_hello = now.wrapping_add(HELLO);
            return Some(Packet::Hello {
                version: VERSION,
                name: self.name,
            });
        }
        // The server wants Hello first, and earlier packets may have gone nowhere.
        if s.welcomed.is_some() && diff(now, s.next_ping) >= 0 {
            let every = if s.pongs < FAST_PONGS {
                PING_FAST
            } else {
                PING
            };
            s.next_ping = now.wrapping_add(every);
            return Some(Packet::Ping { stamp: now });
        }
        if self.online && self.inputs_due {
            self.inputs_due = false;
            let tick = self.world.tick;
            // The server is past the snapshot, so older inputs are useless.
            let len = diff(tick, s.newest).clamp(1, MAX_INPUTS as i32) as u8;
            let mut inputs = [Input::default(); MAX_INPUTS];
            for (i, input) in (0..u32::from(len)).zip(&mut inputs) {
                *input = self.ring[tick.wrapping_sub(i) as usize % RING];
            }
            return Some(Packet::Inputs {
                tick,
                ack: s.newest,
                len,
                inputs,
            });
        }
        None
    }
}

/// `f64::round` needs std.
fn round(v: f64) -> i32 {
    (v + if v < 0.0 { -0.5 } else { 0.5 }) as i32
}

impl Default for Client {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    extern crate std;

    use super::*;
    use crate::{mode::Phase, protocol::MAX_PACKET};
    use std::{collections::BTreeMap, vec, vec::Vec};

    const ME: usize = 2;
    const BOT: usize = 5;

    /// A server with one player (`ME`), a car with constant input (`BOT`) and a delayed network.
    struct Rig {
        client: Client,
        world: World,
        game: Match,
        inputs: BTreeMap<u32, Input>,
        last: Input,
        input_tick: u32,
        bot: Input,
        now: u32,
        delay: u32,
        /// Drops, delays or repeats a packet to the client: the delivery times for packet `n`.
        fate: fn(n: u32, due: u32) -> Vec<u32>,
        sent: u32,
        up: Vec<(u32, Vec<u8>)>,
        down: Vec<(u32, Vec<u8>)>,
        time: f32,
        /// Client and server cars by tick.
        mine: BTreeMap<u32, [Car; MAX_CARS]>,
        theirs: BTreeMap<u32, [Car; MAX_CARS]>,
        worst: f32,
    }

    fn bytes(packet: &Packet) -> Vec<u8> {
        let mut buf = [0; MAX_PACKET];
        let n = encode(packet, &mut buf);
        buf[..n].to_vec()
    }

    fn wheel_input(tick: u32) -> Input {
        Input {
            steer: ((tick / 20 % 5) as i8 - 2) * 50,
            throttle: 200,
            ..Input::default()
        }
    }

    /// Without what is never sent.
    fn wire(mut cars: [Car; MAX_CARS]) -> [Car; MAX_CARS] {
        for w in cars.iter_mut().flat_map(|c| &mut c.wheels) {
            (w.spin, w.slip, w.grounded) = (0.0, 0.0, false);
        }
        cars
    }

    impl Rig {
        fn new(delay: u32) -> Self {
            let mut world = World::new(Level::deck9());
            world.tick = 5000;
            world.spawn(ME);
            world.spawn(BOT);
            Self {
                client: Client::new(),
                world,
                game: Match {
                    ticks_left: 9,
                    ..Match::default()
                },
                inputs: BTreeMap::new(),
                last: Input::default(),
                input_tick: 0,
                bot: Input {
                    throttle: 90,
                    ..Input::default()
                },
                now: 0,
                delay,
                fate: |_, due| vec![due],
                sent: 0,
                up: vec![],
                down: vec![],
                time: 0.0,
                mine: BTreeMap::new(),
                theirs: BTreeMap::new(),
                worst: 0.0,
            }
        }

        fn synced(delay: u32) -> Self {
            let mut rig = Self::new(delay);
            rig.run(400);
            assert!(rig.client.online);
            rig.worst = 0.0;
            rig.mine.clear();
            rig
        }

        fn reply(&mut self, packet: &Packet) {
            for due in (self.fate)(self.sent, self.now + self.delay) {
                self.down.push((due, bytes(packet)));
            }
            self.sent += 1;
        }

        fn snapshot(&self) -> Snapshot {
            let mut inputs = [Input::default(); MAX_CARS];
            inputs[ME] = self.last;
            inputs[BOT] = self.bot;
            Snapshot {
                tick: self.world.tick,
                input_tick: self.input_tick,
                game: self.game,
                cars: self.world.cars,
                inputs,
            }
        }

        fn server(&mut self) {
            let now = self.now;
            for (_, packet) in self.up.extract_if(.., |p| p.0 <= now).collect::<Vec<_>>() {
                match decode(&packet).unwrap() {
                    Packet::Hello { .. } => self.reply(&Packet::Welcome {
                        version: VERSION,
                        slot: ME as u8,
                        tick: self.world.tick,
                    }),
                    Packet::Ping { stamp } => self.reply(&Packet::Pong {
                        stamp,
                        tick: self.world.tick,
                    }),
                    Packet::Inputs {
                        tick, len, inputs, ..
                    } => {
                        for i in 0..u32::from(len) {
                            self.inputs.insert(tick - i, inputs[i as usize]);
                        }
                    }
                    _ => panic!("server packet from a client"),
                }
            }
            if let Some(input) = self.inputs.remove(&(self.world.tick + 1)) {
                self.last = input;
                self.input_tick = self.world.tick + 1;
            }
            let mut inputs = [Input::default(); MAX_CARS];
            inputs[ME] = self.last;
            inputs[BOT] = self.bot;
            self.world.step(&inputs);
            self.theirs.insert(self.world.tick, self.world.cars);
            if self.world.tick.is_multiple_of(2) {
                self.reply(&Packet::Snapshot(self.snapshot()));
            }
        }

        fn client(&mut self) {
            let now = self.now;
            let (due, later) = self.down.drain(..).partition(|p| p.0 <= now);
            self.down = later;
            let mut due: Vec<_> = due;
            due.sort_by_key(|p| p.0);
            for (_, packet) in due {
                self.client.receive(&packet);
                self.worst = self.worst.max(self.client.correction(ME).length());
            }
            self.time += self.client.time_scale();
            while self.time >= 1.0 {
                self.time -= 1.0;
                self.client.step(wheel_input(self.client.world.tick));
                self.mine
                    .insert(self.client.world.tick, self.client.world.cars);
            }
            for packet in transmit(&mut self.client) {
                self.up.push((now + self.delay, packet));
            }
        }

        fn run(&mut self, ticks: u32) {
            for _ in 0..ticks {
                self.now += 1;
                self.client();
                self.server();
            }
        }

        /// Checks that both sides computed the same bits for each tick they share.
        fn assert_same(&self) {
            let mut n = 0;
            for (tick, cars) in &self.mine {
                if let Some(theirs) = self.theirs.get(tick) {
                    assert_eq!(wire(*cars), wire(*theirs), "tick {tick}");
                    n += 1;
                }
            }
            assert!(n > 100);
        }
    }

    fn transmit(client: &mut Client) -> Vec<Vec<u8>> {
        let mut out = vec![];
        let mut buf = [0; MAX_PACKET];
        loop {
            match client.transmit(&mut buf) {
                0 => return out,
                n => out.push(buf[..n].to_vec()),
            }
            assert!(out.len() < 10, "transmit never ends");
        }
    }

    fn lead(rig: &Rig) -> i32 {
        rig.client.world.tick.wrapping_sub(rig.world.tick) as i32
    }

    #[test]
    fn a_new_client_says_hello_and_pings_once_welcome() {
        let mut c = Client::new();
        let sent = transmit(&mut c);
        assert_eq!(sent.len(), 1);
        assert!(matches!(decode(&sent[0]), Some(Packet::Hello { .. })));
        c.receive(&bytes(&Packet::Welcome {
            version: VERSION,
            slot: 0,
            tick: 0,
        }));
        let sent = transmit(&mut c);
        assert_eq!(sent.len(), 1);
        assert_eq!(decode(&sent[0]), Some(Packet::Ping { stamp: 0 }));
        for _ in 0..30 {
            c.step(Input::default());
        }
        assert_eq!(transmit(&mut c).len(), 2);
    }

    #[test]
    fn asking_for_a_server_does_not_change_offline_driving() {
        let (mut a, mut b) = (Client::new(), Client::new());
        for t in 0..500 {
            a.step(wheel_input(t));
            b.step(wheel_input(t));
            transmit(&mut b);
        }
        assert_eq!(a.world.cars, b.world.cars);
        assert_eq!(b.time_scale(), 1.0);
        assert!(!b.online);
    }

    #[test]
    fn no_delay_no_correction() {
        let mut rig = Rig::synced(0);
        rig.run(1000);
        assert_eq!(rig.worst, 0.0);
        rig.assert_same();
        assert_eq!(rig.client.slot, ME);
        assert_eq!(rig.client.game.ticks_left, 9);
        assert_eq!(rig.client.inputs[BOT], rig.bot);
    }

    #[test]
    fn constant_delay_no_correction_and_a_steady_lead() {
        let mut rig = Rig::synced(5);
        rig.run(1000);
        assert_eq!(rig.worst, 0.0);
        rig.assert_same();
        // Inputs need five ticks to get there, plus the margin.
        assert!((6..=9).contains(&lead(&rig)), "lead {}", lead(&rig));
    }

    #[test]
    fn lost_reordered_and_repeated_packets_do_no_harm() {
        let mut rig = Rig::synced(5);
        rig.fate = |n, due| match n % 7 {
            0 | 3 => vec![],
            1 => vec![due + 5],
            2 => vec![due, due, due + 9],
            _ => vec![due],
        };
        rig.run(1500);
        assert!(rig.client.online);
        assert_eq!(rig.worst, 0.0);
        rig.assert_same();
    }

    #[test]
    fn an_old_snapshot_is_ignored() {
        let mut rig = Rig::synced(0);
        let old = bytes(&Packet::Snapshot(rig.snapshot()));
        rig.run(10);
        let before = rig.client.world.cars;
        rig.client.receive(&old);
        assert_eq!(rig.client.world.cars, before);
    }

    #[test]
    fn a_late_server_gets_a_larger_margin() {
        let mut rig = Rig::synced(5);
        let before = lead(&rig);
        // Pongs still look fast, but nothing arrives in time.
        let mut s = rig.snapshot();
        for _ in 0..3 {
            rig.run(60);
            s = Snapshot {
                input_tick: 0,
                tick: rig.world.tick,
                ..rig.snapshot()
            };
            rig.client.receive(&bytes(&Packet::Snapshot(s)));
        }
        rig.run(60);
        assert!(lead(&rig) > before, "{} > {before}", lead(&rig));
        rig.run(6000);
        assert!(lead(&rig) <= before + 1, "margin shrinks again");
        assert_eq!(s.input_tick, 0);
    }

    #[test]
    fn a_longer_way_is_caught_up_by_stretching_time() {
        let mut rig = Rig::synced(2);
        rig.delay = 8;
        rig.run(1500);
        assert!(lead(&rig) >= 9, "lead {}", lead(&rig));
        rig.worst = 0.0;
        rig.run(300);
        assert_eq!(rig.worst, 0.0);
    }

    #[test]
    fn other_cars_appear_and_leave_without_a_slide() {
        let mut rig = Rig::synced(3);
        assert!(rig.client.view(BOT, 0.5).active);
        rig.world.despawn(BOT);
        rig.run(20);
        assert!(!rig.client.view(BOT, 0.5).active);
        rig.world.spawn(BOT);
        for _ in 0..20 {
            rig.run(1);
            assert_eq!(rig.client.correction(BOT), Vec3::ZERO);
        }
        assert!(rig.client.view(BOT, 0.5).active);
    }

    #[test]
    fn the_drawn_pose_is_continuous_over_a_correction_and_converges() {
        let mut rig = Rig::synced(5);
        // By now they lean on a wall, which would hide the correction. Start from the grid.
        rig.world.spawn(ME);
        rig.world.spawn(BOT);
        rig.run(41);
        for slot in [ME, BOT] {
            let car = &mut rig.world.cars[slot];
            car.pos += Vec3::new(0.7, 0.0, -0.4);
            car.rot = (Quat::from_rotation_y(0.2) * car.rot).normalize();
        }
        let packet = bytes(&Packet::Snapshot(rig.snapshot()));
        // Delivered at once, which must not look like the end of a pause.
        rig.client.session.lead = lead(&rig) as f32;
        let alphas = [0.0, 0.3, 0.5, 1.0];
        let draw = |c: &Client| [ME, BOT].map(|s| alphas.map(|a| c.view(s, a)));
        let before = draw(&rig.client);
        rig.client.receive(&packet);
        assert!(rig.client.correction(ME).length() > 0.5);
        for (a, b) in before
            .iter()
            .flatten()
            .zip(draw(&rig.client).iter().flatten())
        {
            assert!(a.pos.distance(b.pos) < 1e-3, "{} {}", a.pos, b.pos);
            assert!(a.rot.dot(b.rot).abs() > 0.99999);
            for (a, b) in a.wheels.iter().zip(&b.wheels) {
                assert!((a.spin - b.spin).abs() < 0.05);
            }
        }
        // The next tick starts where this one ended.
        let end = rig.client.view(ME, 1.0);
        rig.client.step(Input::default());
        assert!(end.pos.distance(rig.client.view(ME, 0.0).pos) < 1e-3);
        for _ in 0..30 {
            rig.client.step(Input::default());
        }
        assert!(rig.client.correction(ME).length() < 1e-4);
    }

    #[test]
    fn a_large_error_snaps() {
        let mut rig = Rig::synced(5);
        rig.world.cars[ME].pos.x += if rig.world.cars[ME].pos.x > 0.0 {
            -10.0
        } else {
            10.0
        };
        rig.client.receive(&bytes(&Packet::Snapshot(Snapshot {
            tick: rig.world.tick,
            ..rig.snapshot()
        })));
        assert_eq!(rig.client.correction(ME), Vec3::ZERO);
    }

    #[test]
    fn replayed_ticks_add_no_events() {
        let mut rig = Rig::synced(3);
        rig.client.world.emit(Event::default());
        assert_eq!(rig.client.events().len(), 1);
        let packet = bytes(&Packet::Snapshot(rig.snapshot()));
        rig.client.receive(&packet);
        // Stands for a contact found by the replay.
        rig.client.world.emit(Event::default());
        assert!(rig.client.events().is_empty());
    }

    #[test]
    fn reject_is_reported_and_a_wrong_version_stops_hello() {
        let hellos = |c: &mut Client| {
            let mut n = 0;
            for _ in 0..120 {
                c.step(Input::default());
                n += transmit(c).iter().filter(|p| p[0] == 0x01).count();
            }
            n
        };
        let mut c = Client::new();
        c.receive(&bytes(&Packet::Reject(Reject::Full)));
        assert_eq!(c.rejected, Some(Reject::Full));
        assert_eq!(hellos(&mut c), 4);
        c.receive(&bytes(&Packet::Reject(Reject::Version)));
        assert_eq!(hellos(&mut c), 0);
        c.disconnect();
        assert_eq!(c.rejected, Some(Reject::Version));
        assert_eq!(hellos(&mut c), 0);
        c.receive(&bytes(&Packet::Welcome {
            version: VERSION + 1,
            slot: 0,
            tick: 0,
        }));
        assert_eq!(c.rejected, Some(Reject::Version));
    }

    #[test]
    fn silence_and_disconnect_go_offline_in_place_and_come_back() {
        for explicit in [false, true] {
            let mut rig = Rig::synced(3);
            let before = rig.client.world.cars[ME].pos;
            if explicit {
                rig.client.disconnect();
            } else {
                rig.client
                    .receive(&bytes(&Packet::Snapshot(rig.snapshot())));
                for _ in 0..179 {
                    rig.client.step(Input::default());
                }
                assert!(rig.client.online);
                rig.client.step(Input::default());
            }
            let c = &mut rig.client;
            assert!(!c.online);
            assert_eq!(c.time_scale(), 1.0);
            assert_eq!(c.game, Match::default());
            assert!(!c.world.cars[BOT].active);
            assert!(c.world.cars[ME].active);
            assert!(!explicit || c.world.cars[ME].pos == before);
            assert_eq!(transmit(c)[0][0], 0x01);
            rig.up.clear();
            rig.down.clear();
            rig.run(400);
            assert!(rig.client.online);
            rig.worst = 0.0;
            rig.run(200);
            assert_eq!(rig.worst, 0.0);
        }
    }

    #[test]
    fn a_paused_client_catches_up() {
        for pause in [30, 1000] {
            let mut rig = Rig::synced(4);
            for _ in 0..pause {
                rig.now += 1;
                rig.server();
            }
            rig.run(400);
            assert!(rig.client.online);
            assert!((4..=9).contains(&lead(&rig)), "lead {}", lead(&rig));
            rig.worst = 0.0;
            rig.run(200);
            assert_eq!(rig.worst, 0.0);
        }
    }

    #[test]
    fn inputs_are_on_time_again_soon_after_a_pause() {
        for delay in [3, 6] {
            for pause in [6, 12, 30, 120] {
                let mut rig = Rig::synced(delay);
                for _ in 0..pause {
                    rig.now += 1;
                    rig.server();
                }
                let mut late = 0;
                for _ in 0..400 {
                    rig.run(1);
                    late += u32::from(rig.input_tick != rig.world.tick);
                }
                assert!(
                    late <= 30,
                    "delay {delay}, pause {pause}: {late} ticks late"
                );
            }
        }
    }

    #[test]
    fn a_stalled_network_recovers() {
        let mut rig = Rig::synced(4);
        // 150 ticks of both directions arrive at once.
        rig.delay = 150;
        rig.run(150);
        rig.delay = 4;
        for p in rig.up.iter_mut().chain(&mut rig.down) {
            p.0 = p.0.min(rig.now + 4);
        }
        rig.run(800);
        assert!(rig.client.online);
        rig.worst = 0.0;
        rig.run(200);
        assert_eq!(rig.worst, 0.0);
        assert!((4..=13).contains(&lead(&rig)), "lead {}", lead(&rig));
    }

    #[test]
    fn ticks_may_wrap() {
        let mut rig = Rig::new(0);
        rig.client.world.tick = u32::MAX - 100;
        rig.run(400);
        assert!(rig.client.online);
        rig.worst = 0.0;
        rig.run(100);
        assert_eq!(rig.worst, 0.0);
    }

    #[test]
    fn garbage_never_panics() {
        let mut seed = 1u32;
        let mut random = move || {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            seed
        };
        let mut rig = Rig::synced(1);
        for i in 0..20_000 {
            let mut packet = match random() % 4 {
                0 => (0..random() % 64).map(|_| random() as u8).collect(),
                1 => bytes(&Packet::Pong {
                    stamp: random() % 30_000,
                    tick: random(),
                }),
                2 => bytes(&Packet::Welcome {
                    version: VERSION,
                    slot: (random() % 8) as u8,
                    tick: random(),
                }),
                _ => bytes(&Packet::Snapshot(rig.snapshot())),
            };
            for _ in 0..random() % 4 {
                let at = random() as usize % packet.len().max(1);
                if let Some(b) = packet.get_mut(at) {
                    *b = random() as u8;
                }
            }
            rig.client.receive(&packet);
            if i % 3 == 0 {
                rig.client.step(Input::from_bits(random()));
                rig.client.view(i % MAX_CARS, 0.5);
                transmit(&mut rig.client);
            }
        }
        for t in [0x01, 0x02, 0x03] {
            rig.client.receive(&[t; 20]);
        }
    }

    fn names(mask: u8, letter: u8) -> Vec<u8> {
        let names = core::array::from_fn(|i| [u8::from(mask & (1 << i) != 0) * letter; 16]);
        bytes(&Packet::Names { mask, names })
    }

    #[test]
    fn names_are_kept_until_disconnect_and_count_their_changes() {
        let mut c = Client::new();
        assert_eq!((c.names, c.names_revision), ([[0; 16]; MAX_CARS], 0));
        c.step(Input::default());
        c.receive(&names(0b101, b'a'));
        assert_eq!(c.names[0], [b'a'; 16]);
        assert_eq!(c.names[2], [b'a'; 16]);
        assert_eq!(c.names_revision, 1);
        // Not a sign of the clock: a snapshot right after it still counts as the first.
        assert_eq!(c.session.heard_at, 0);
        c.receive(&names(0b101, b'a'));
        assert_eq!(c.names_revision, 1, "a repeat changes nothing");
        c.receive(&names(0b100, b'a'));
        assert_eq!(c.names[0], [0; 16]);
        assert_eq!(c.names_revision, 2);
        c.disconnect();
        assert_eq!(c.names, [[0; 16]; MAX_CARS]);
        assert_eq!(c.names_revision, 3);
        c.disconnect();
        assert_eq!(c.names_revision, 3);
    }

    #[test]
    fn a_new_name_says_hello_again_until_welcomed_without_disturbing_the_drive() {
        let mut rig = Rig::synced(5);
        let hellos = |rig: &Rig| {
            let sent = rig.up.iter().filter_map(|(_, p)| decode(p));
            sent.filter(|p| matches!(p, Packet::Hello { name, .. } if name == &[b'n'; 16]))
                .count()
        };
        rig.client.name = [b'n'; 16];
        rig.run(1);
        assert_eq!(hellos(&rig), 1);
        // Lost on the way: it is sent again.
        rig.up.clear();
        rig.run(31);
        assert_eq!(hellos(&rig), 1);
        rig.run(600);
        assert_eq!(hellos(&rig), 0, "welcomed, so no more");
        assert!(rig.client.online);
        assert_eq!(rig.client.slot, ME);
        assert_eq!(rig.worst, 0.0);
        rig.assert_same();
    }

    #[test]
    fn a_rename_while_a_welcome_is_in_flight_is_sent_again() {
        let mut rig = Rig::synced(5);
        let hello = |c: &mut Client, name: u8| {
            let want = [name; 16];
            (0..60).any(|_| {
                let sent = transmit(c);
                c.step(Input::default());
                sent.iter()
                    .any(|p| matches!(decode(p), Some(Packet::Hello { name, .. }) if name == want))
            })
        };
        let c = &mut rig.client;
        c.name = [b'a'; 16];
        assert!(hello(c, b'a'));
        c.name = [b'b'; 16];
        // Answers the first name only.
        c.receive(&bytes(&Packet::Welcome {
            version: VERSION,
            slot: ME as u8,
            tick: 0,
        }));
        assert!(hello(c, b'b'));
    }

    #[test]
    fn a_solo_match_runs_until_a_server_takes_over() {
        let mut c = Client::new();
        c.set_opponents(3, Skill::Normal, 7);
        assert_eq!(c.opponents(), 3);
        assert_eq!(c.world.cars.iter().filter(|c| c.active).count(), 4);
        assert!(c.names[0] == [0; 16] && c.names[1] != [0; 16]);
        for _ in 0..crate::mode::COUNTDOWN_TICKS + 60 {
            c.step(Input::default());
        }
        assert_eq!(c.game.phase, Phase::Playing);
        assert_ne!(c.game.marked, 0);
        assert!(c.world.cars[1..4].iter().any(|c| c.vel.length() > 3.0));
        c.set_opponents(0, Skill::Normal, 7);
        c.step(Input::default());
        assert_eq!((c.game, c.names), (Match::default(), [[0; 16]; MAX_CARS]));
        assert_eq!(c.world.cars.iter().filter(|c| c.active).count(), 1);
        c.set_opponents(7, Skill::Hard, 7);
        c.disconnect();
        assert_eq!(c.opponents(), 0);
    }
}
