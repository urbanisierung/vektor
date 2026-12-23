//! A tiny game and a delayed network, to test the client and the room against each other.
extern crate std;

use crate::{room::Room, wire::*, *};
use std::{vec, vec::Vec};

const DOOR: u16 = 1;
const TAG: u16 = 2;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
struct Body {
    here: bool,
    pos: Vec3,
    vel: Vec3,
}

#[derive(Clone, Debug, Default, PartialEq)]
struct Toy {
    bodies: [Body; 4],
    doors: u32,
    /// Where the last tag of each seat found seat 1.
    found: [f32; 4],
}

impl Game for Toy {
    const VERSION: u16 = 3;
    const SEATS: usize = 4;
    const FILL: usize = 3;
    type Level = ();
    type Bots = ();
    fn level() {}
    fn new(_: u32, _: u32) -> Self {
        Self::default()
    }
    fn join(&mut self, _: &(), seat: usize) {
        self.bodies[seat].here = true;
    }
    fn leave(&mut self, seat: usize) {
        self.bodies[seat] = Body::default();
    }
    fn seated(&self, seat: usize) -> bool {
        self.bodies[seat].here
    }
    fn step(&mut self, level: &(), turn: &Turn<'_, Self>) {
        for seat in 0..4 {
            let input = turn.inputs[seat];
            if self.bodies[seat].here {
                self.predict(level, seat, input, turn.tick);
            }
            if input.pressed(DOOR) {
                self.doors ^= 1 << seat;
            }
            if input.pressed(TAG) {
                self.found[seat] = turn.seen_by(seat).unwrap_or(self).bodies[1].pos.x;
            }
        }
    }
    fn predict(&mut self, _: &(), seat: usize, input: Input, _: u32) {
        let b = &mut self.bodies[seat];
        b.vel = b.vel * 0.9 + Vec3::new(f32::from(input.x), 0.0, f32::from(input.y)) * 0.01;
        b.pos += b.vel * DT;
    }
    fn write(&self, base: Option<&Self>, w: &mut Writer<'_>) {
        for b in &self.bodies {
            w.u8(b.here.into());
            w.vec3(b.pos);
            w.vec3(b.vel);
        }
        self.found.iter().for_each(|f| w.f32(*f));
        let same = base.is_some_and(|b| b.doors == self.doors);
        w.u8(same.into());
        if !same {
            w.u32(self.doors);
        }
    }
    fn read(base: Option<&Self>, r: &mut Reader<'_>) -> Option<Self> {
        let mut toy = Self::default();
        for b in &mut toy.bodies {
            *b = Body {
                here: r.u8()? != 0,
                pos: r.vec3()?,
                vel: r.vec3()?,
            };
        }
        for f in &mut toy.found {
            *f = r.f32()?;
        }
        toy.doors = if r.u8()? != 0 { base?.doors } else { r.u32()? };
        Some(toy)
    }
    fn pos(&self, seat: usize) -> Vec3 {
        self.bodies[seat].pos
    }
    fn drive(&self, _: &(), _: &mut (), _: usize, _: u32) -> Input {
        Input {
            x: 50,
            ..Input::default()
        }
    }
    fn bot_name(_: usize) -> &'static str {
        "Bot"
    }
    fn cues(old: &Self, new: &Self, who: Who, out: &mut Cues) {
        if who.world() && old.doors != new.doors {
            out.push(Cue::default());
        }
    }
}

/// Packets with the time they arrive.
type Queue = Vec<(u32, Vec<u8>)>;

struct Rig {
    room: Room<Toy>,
    client: Client<Toy>,
    seat: Option<usize>,
    up: Queue,
    down: Queue,
    now: u32,
    delay: u32,
    /// Drops every n-th packet to the client; 0 none.
    lose: u32,
    sent: u32,
    time: f32,
    bytes: usize,
    /// Largest correction since the last look.
    worst: f32,
    cues: usize,
}

impl Rig {
    fn new(delay: u32, lose: u32) -> Self {
        let mut room = Room::new(1);
        room.tick = 1001;
        Self {
            room,
            client: Client::new(),
            seat: None,
            up: vec![],
            down: vec![],
            now: 0,
            delay,
            lose,
            sent: 0,
            time: 0.0,
            bytes: 0,
            worst: 0.0,
            cues: 0,
        }
    }

    fn reply(&mut self, packet: &[u8]) {
        self.sent += 1;
        if self.lose == 0 || !self.sent.is_multiple_of(self.lose) {
            self.down.push((self.now + self.delay, packet.to_vec()));
        }
    }

    fn arrived(queue: &mut Queue, now: u32) -> Queue {
        let (due, wait) = std::mem::take(queue)
            .into_iter()
            .partition(|(t, _)| *t <= now);
        *queue = wait;
        due
    }

    fn tick(&mut self, input: Input) {
        self.now += 1;
        let mut buf = [0; MAX_PACKET];
        for (_, bytes) in Self::arrived(&mut self.up, self.now) {
            let tick = self.room.tick;
            let answer = match decode(&bytes).unwrap() {
                Packet::Hello { version, .. } => {
                    let seat = *self.seat.get_or_insert_with(|| self.room.join().unwrap());
                    let seat = seat as u8;
                    Packet::Welcome {
                        version,
                        seat,
                        tick,
                    }
                }
                Packet::Ping { stamp } => Packet::Pong { stamp, tick },
                Packet::Inputs {
                    tick,
                    ack,
                    behind,
                    len,
                    inputs,
                } => {
                    let inputs = &inputs[..usize::from(len)];
                    self.room
                        .inputs(self.seat.unwrap(), tick, ack, behind, inputs);
                    continue;
                }
                other => panic!("{other:?}"),
            };
            let n = encode(&answer, &mut buf);
            self.reply(&buf[..n]);
        }
        self.room.step();
        if let Some(seat) = self.seat.filter(|_| self.room.snapshot_due()) {
            let n = self.room.snapshot(seat, &mut buf);
            assert!(n > 0);
            self.bytes = n;
            self.reply(&buf[..n]);
        }
        for (_, bytes) in Self::arrived(&mut self.down, self.now) {
            self.client.receive(&bytes);
            self.worst = self.worst.max(self.client.correction().length());
        }
        self.time += self.client.time_scale();
        while self.time >= 1.0 {
            self.time -= 1.0;
            self.client.step(input);
            self.cues += self.client.cues().len();
            self.client.clear_cues();
        }
        loop {
            let n = self.client.transmit(&mut buf);
            if n == 0 {
                break;
            }
            self.up.push((self.now + self.delay, buf[..n].to_vec()));
        }
    }

    fn settle(&mut self) {
        (0..600).for_each(|_| self.tick(Input::default()));
        assert!(self.client.online);
        self.worst = 0.0;
        self.cues = 0;
    }
}

fn walk(t: u32) -> Input {
    Input {
        x: ((t / 20 % 5) as i8 - 2) * 50,
        y: 100,
        ..Input::default()
    }
}

#[test]
fn the_own_seat_is_predicted_without_corrections() {
    for (delay, lose) in [(0, 0), (3, 0), (8, 7)] {
        let mut rig = Rig::new(delay, lose);
        rig.settle();
        for t in 0..900 {
            rig.tick(walk(t));
        }
        assert!(rig.worst < 1e-5, "delay {delay}: {}", rig.worst);
        assert!(rig.client.game.pos(0).length() > 1.0);
        let lead = diff(rig.client.tick, rig.room.tick);
        assert!((delay as i32..delay as i32 + 11).contains(&lead), "{lead}");
    }
}

#[test]
fn others_are_drawn_smoothly_in_the_past() {
    let mut rig = Rig::new(4, 9);
    rig.settle();
    assert!(rig.room.is_bot(1));
    let mut last = f32::NAN;
    for _ in 0..300 {
        rig.tick(Input::default());
        let (a, b, alpha) = rig.client.view(1.0).of(1);
        let x = a.pos(1).lerp(b.pos(1), alpha).x;
        // A steady bot walks 5 / 60 m per tick.
        assert!(
            last.is_nan() || (0.04..0.13).contains(&(x - last)),
            "{}",
            x - last
        );
        last = x;
        let behind = (rig.room.game.pos(1).x - x) * 12.0;
        assert!((3.0..13.0).contains(&behind), "{behind} ticks behind");
    }
}

#[test]
fn a_hit_is_judged_on_what_the_player_saw() {
    let mut rig = Rig::new(3, 0);
    rig.settle();
    let (a, b, alpha) = rig.client.view(1.0).of(1);
    let saw = a.pos(1).lerp(b.pos(1), alpha).x;
    rig.tick(Input {
        buttons: TAG,
        ..Input::default()
    });
    (0..30).for_each(|_| rig.tick(Input::default()));
    let found = rig.room.game.found[0];
    // Within two ticks of walking; without looking back it would be about ten.
    assert!((found - saw).abs() < 0.17, "saw {saw}, judged {found}");
}

#[test]
fn a_change_is_repeated_until_it_arrives_and_then_left_out() {
    let mut rig = Rig::new(3, 3);
    rig.settle();
    let quiet = rig.bytes;
    rig.tick(Input {
        buttons: DOOR,
        ..Input::default()
    });
    let mut most = 0;
    for _ in 0..60 {
        rig.tick(Input::default());
        most = most.max(rig.bytes);
    }
    assert_eq!((most, rig.bytes), (quiet + 4, quiet));
    assert_eq!(rig.client.game.doors, 1);
    assert_eq!(rig.cues, 1, "seen once");
}

#[test]
fn bots_fill_the_room_and_make_place() {
    let mut room = Room::<Toy>::new(0);
    assert_eq!(room.join(), Some(0));
    let bots = |r: &Room<Toy>| (0..4).filter(|s| r.is_bot(*s)).count();
    assert_eq!(bots(&room), 2);
    assert_eq!(room.join(), Some(3), "an empty seat first");
    assert_eq!(bots(&room), 1);
    assert_eq!((room.join().is_some(), room.join().is_some()), (true, true));
    assert_eq!((bots(&room), room.join()), (0, None));
    (0..4).for_each(|s| room.leave(s));
    assert_eq!((bots(&room), room.players()), (0, 0));
}

#[test]
fn offline_a_match_runs_with_bots_and_losing_the_server_starts_one() {
    let mut client = Client::<Toy>::new();
    client.solo(2, 1, 5, 0);
    (0..60).for_each(|_| client.step(walk(0)));
    assert!(client.game.pos(2).x > 1.0 && client.names[1][0] == b'B');
    assert!(!client.game.seated(3));
    let mut rig = Rig::new(2, 0);
    rig.settle();
    (0..200).for_each(|_| rig.client.step(Input::default()));
    assert!(!rig.client.online && rig.client.game.seated(0));
}

#[test]
fn garbage_does_nothing() {
    let mut rig = Rig::new(1, 0);
    rig.settle();
    let mut seed = 7u32;
    for _ in 0..20_000 {
        let mut bytes = [0u8; 60];
        for b in &mut bytes {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            *b = (seed >> 24) as u8;
        }
        bytes[0] = 0x80 | bytes[0] & 7;
        rig.client.receive(&bytes[..1 + seed as usize % 59]);
    }
    assert!(rig.client.game.pos(0).is_finite());
}
