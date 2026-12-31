//! Drone Heist: drones steal data from a museum, security shoots them down. Rules, flight and the
//! building; netcode is `netplay`. Plan: docs/plan/arcade/heist-sim.md.
#![no_std]

mod bot;
mod cues;
pub mod draw;
pub mod drone;
pub mod level;
pub mod nav;
pub mod rover;
pub mod rules;
#[cfg(test)]
mod tests;
pub mod weapon;
pub mod world;

use drone::Drone;
use netplay::{Cues, Game, Input, Reader, TICK_HZ, Turn, Who, Writer, glam::Vec3, solid};
use rover::Rover;
pub use world::World;

/// The building holds at most this many solids.
pub const MAX_SOLIDS: usize = 512;
pub type Solids = solid::Level<MAX_SOLIDS>;

/// Four drones and up to two operators.
pub const SEATS: usize = 6;
pub const TERMINALS: usize = 5;
/// Terminals that must be decrypted before the vent on the roof opens.
pub const NEEDED: u32 = 3;
pub const TURRETS: usize = 8;
pub const ROVERS: usize = 2;
pub const NODES: usize = TURRETS + ROVERS;
pub const BOLTS: usize = 4;
/// `World::terminals` of a decrypted one: two ticks each.
pub const HACKED: u8 = 240;
/// Two bits each in `World::doors`.
pub const DOORS: usize = 16;
/// One bit each.
pub const LASERS: usize = 16;
pub const PANES: usize = 64;
pub const ROUND_TICKS: u32 = 240 * TICK_HZ;

/// ABI (`Button` in packages/heist-wasm/src/index.ts).
pub mod button {
    /// Drone: climb. Security: next turret or rover.
    pub const UP: u16 = 1;
    /// Drone: sink. Security: previous one.
    pub const DOWN: u16 = 2;
    /// Drone: cloak. Security: EMP.
    pub const SPECIAL: u16 = 4;
    /// Security: laser. Rover: also drives with x and y.
    pub const FIRE: u16 = 8;
    /// Security: the bits above this hold 1 + the node to take over at once, 0 for none: turrets
    /// first, then rovers.
    pub const NODE_SHIFT: u32 = 8;
}

/// ABI (`CueKind`). What `Cue::kind` says; `seat` is a drone's unless noted, 255 for nobody.
pub mod cue {
    /// A laser shot: from the muzzle along `dir`, `strength` metres long. `seat`: the node.
    pub const SHOT: u32 = 0;
    /// Drone hit: at the drone, `strength` 0..1 of its health.
    pub const HIT: u32 = 1;
    /// Glass broke. `seat`: the pane; `dir` where the shards fly.
    pub const GLASS: u32 = 2;
    /// `seat`: the terminal.
    pub const HACK_START: u32 = 3;
    /// While decrypting, `strength` 0..1 done. `seat`: the terminal.
    pub const PING: u32 = 4;
    pub const HACKED: u32 = 5;
    /// `seat`: the door; `strength` 0 opens, 1 closes, 2 locks.
    pub const DOOR: u32 = 6;
    pub const ALARM: u32 = 7;
    pub const ALARM_OVER: u32 = 8;
    /// An EMP left the muzzle. `seat`: the node.
    pub const EMP: u32 = 9;
    pub const EMP_BURST: u32 = 10;
    pub const STUN: u32 = 11;
    /// Bumped into something at `strength` m/s.
    pub const BUMP: u32 = 12;
    /// Shot down or wrecked.
    pub const CRASH: u32 = 13;
    pub const CLOAK: u32 = 14;
    pub const ESCAPE: u32 = 15;
    /// The vent on the roof opened.
    pub const HATCH: u32 = 16;
    /// `strength`: seconds left, 0 is the start.
    pub const COUNTDOWN: u32 = 17;
    pub const ROUND_OVER: u32 = 18;
}

/// ABI (`Phase`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Phase {
    #[default]
    Lobby = 0,
    Countdown = 1,
    Playing = 2,
    Results = 3,
}

/// ABI (`Role`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Role {
    /// Nobody in this seat.
    #[default]
    None = 0,
    Drone = 1,
    Security = 2,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Operator {
    /// The turret or, from TURRETS on, the rover they control.
    pub node: u8,
    pub yaw: u16,
    pub pitch: i16,
    /// The low buttons of the last tick, to notice a new press.
    pub held: u8,
    /// Ticks until the next EMP, whatever node it comes from.
    pub emp: u8,
}

/// The weapon of one node: a turret or the dome of a rover.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Gun {
    pub yaw: u16,
    pub pitch: i16,
    /// Ticks the laser has been charging.
    pub charge: u8,
    /// Ticks until the laser can fire again.
    pub cooldown: u8,
    /// `Operator::emp` of who controls it.
    pub emp: u8,
    /// Counts shots of the laser, so that a client sees each one.
    pub shots: u8,
    /// Where the last one ended, in 1/64 m.
    pub end: [i16; 3],
}

impl Gun {
    /// Every weapon ready, looking straight ahead.
    pub fn parked() -> [Self; NODES] {
        core::array::from_fn(|node| {
            let mount = level::TURRETS.get(node).copied();
            Self {
                yaw: mount.unwrap_or_else(|| level::ROVERS[node - TURRETS]).yaw,
                ..Self::default()
            }
        })
    }

    pub(crate) fn set_end(&mut self, at: Vec3) {
        self.end = (at * 64.0).to_array().map(|v| v as i16);
    }

    pub fn end(&self) -> Vec3 {
        let [x, y, z] = self.end.map(|v| f32::from(v) / 64.0);
        Vec3::new(x, y, z)
    }
}

/// An EMP on its way.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Bolt {
    /// 1 + the node that fired it, 0 for none.
    pub from: u8,
    pub pos: Vec3,
    pub yaw: u16,
    pub pitch: i16,
    /// Ticks for which the place where it burst is still told.
    pub burst: u8,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Heist {
    pub phase: Phase,
    /// Of the round that just ended.
    pub winner: Role,
    pub ticks_left: u32,
    pub roles: [Role; SEATS],
    pub drones: [Drone; SEATS],
    pub operators: [Operator; SEATS],
    /// Turrets first, then the rovers.
    pub guns: [Gun; NODES],
    pub rovers: [Rover; ROVERS],
    pub bolts: [Bolt; BOLTS],
    pub world: World,
    /// Ticks until the alarm is over.
    pub alarm: u16,
    /// Ticks for which the doors stay locked.
    pub lock: u16,
    /// Bits by seat.
    pub escaped: u8,
    /// How many drones must escape to win.
    pub needed: u8,
    /// What only `step` needs. Never sent.
    pub backstage: Backstage,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Backstage {
    /// The side that seat 0 always takes, None to take turns.
    pub wish: Role,
    /// Seat 0 learns to fly, alone.
    pub lesson: bool,
    /// The seat from which the next guards are chosen.
    pub turn: u8,
    /// Bits by seat: drones shot down in this round, and seats that got a second one.
    pub lost: u8,
    pub reborn: u8,
    /// Health of the drones whose players left, 0 for none: coming back does not repair.
    pub health: [u8; SEATS],
    /// What the match was made with; the bots draw their luck from it.
    pub seed: u32,
}

impl Game for Heist {
    /// Counts from 200: a game refuses the clients of the others, whose packets look alike.
    const VERSION: u16 = 204;
    const SEATS: usize = SEATS;
    const FILL: usize = 5;
    type Level = Solids;
    type Bots = bot::Bots;

    fn level() -> Solids {
        level::museum()
    }

    /// `options`: seat 0 takes turns like everybody (0, online), or is always security (1) or a
    /// drone (2). 3: a drone alone in a round that does not end, for the lesson.
    fn new(seed: u32, options: u32) -> Self {
        Self {
            backstage: Backstage {
                wish: match options {
                    1 => Role::Security,
                    2 | 3 => Role::Drone,
                    _ => Role::None,
                },
                lesson: options == 3,
                // a newcomer flies first
                turn: 1,
                seed,
                ..Backstage::default()
            },
            rovers: level::ROVERS.map(Rover::at),
            guns: Gun::parked(),
            world: World::closed(),
            ..Self::default()
        }
    }

    fn join(&mut self, _level: &Solids, seat: usize) {
        self.enter(seat);
    }

    fn leave(&mut self, seat: usize) {
        if self.flies(seat) {
            self.backstage.health[seat] = self.drones[seat].health;
        }
        self.roles[seat] = Role::None;
        self.drones[seat] = Drone::default();
        self.operators[seat] = Operator::default();
    }

    fn seated(&self, seat: usize) -> bool {
        self.roles[seat] != Role::None
    }

    fn step(&mut self, level: &Solids, turn: &Turn<'_, Self>) {
        let mut acts = [world::Act::default(); SEATS];
        for (seat, act) in acts.iter_mut().enumerate() {
            *act = self.act(level, seat, turn.inputs[seat]);
        }
        self.tend_guns(turn.tick);
        self.rest_rovers(level);
        if matches!(self.phase, Phase::Playing | Phase::Lobby) {
            self.fly_bolts(level);
            self.judge(turn, &acts);
        }
        if self.phase == Phase::Playing {
            self.guard_building(level);
        }
        self.close_doors();
        self.referee();
    }

    fn predict(&mut self, level: &Solids, seat: usize, input: Input, _tick: u32) {
        self.coast_rovers(0..seat);
        self.act(level, seat, input);
        self.coast_rovers(seat + 1..SEATS);
        self.foresee_clock();
    }

    fn write(&self, base: Option<&Self>, w: &mut Writer<'_>) {
        w.u8(self.phase as u8 | (self.winner as u8) << 4);
        w.u16(self.ticks_left as u16);
        w.u8(self.escaped);
        w.u8(self.needed);
        w.u16(self.alarm);
        w.u16(self.lock);
        for seat in 0..SEATS {
            w.u8(self.roles[seat] as u8);
            match self.roles[seat] {
                Role::None => {}
                Role::Drone => self.drones[seat].write(w),
                Role::Security => {
                    let o = &self.operators[seat];
                    w.u8(o.node);
                    w.u16(o.yaw);
                    w.u16(o.pitch as u16);
                    w.u8(o.held);
                    w.u8(o.emp);
                }
            }
        }
        for g in &self.guns {
            w.u16(g.yaw);
            w.u16(g.pitch as u16);
            w.bytes(&[g.charge, g.cooldown, g.emp, g.shots]);
            g.end.iter().for_each(|v| w.u16(*v as u16));
        }
        self.rovers.iter().for_each(|r| r.write(w));
        for b in &self.bolts {
            w.u8(b.from);
            if b.from != 0 {
                w.vec3(b.pos);
                w.u16(b.yaw);
                w.u16(b.pitch as u16);
                w.u8(b.burst);
            }
        }
        let same = base.is_some_and(|b| b.world == self.world);
        w.u8(same.into());
        if !same {
            w.u32(self.world.doors);
            w.u16(self.world.lasers);
            w.u8(self.world.alert.into());
            w.bytes(&self.world.panes.to_le_bytes());
            w.bytes(&self.world.terminals);
        }
    }

    fn read(base: Option<&Self>, r: &mut Reader<'_>) -> Option<Self> {
        let role = |raw| match raw {
            0 => Some(Role::None),
            1 => Some(Role::Drone),
            2 => Some(Role::Security),
            _ => None,
        };
        let head = r.u8()?;
        let mut game = Self {
            phase: match head & 15 {
                0 => Phase::Lobby,
                1 => Phase::Countdown,
                2 => Phase::Playing,
                3 => Phase::Results,
                _ => return None,
            },
            winner: role(head >> 4)?,
            ticks_left: r.u16()?.into(),
            escaped: r.u8()?,
            needed: r.u8()?,
            alarm: r.u16()?,
            lock: r.u16()?,
            ..Self::default()
        };
        for seat in 0..SEATS {
            game.roles[seat] = role(r.u8()?)?;
            match game.roles[seat] {
                Role::None => {}
                Role::Drone => game.drones[seat] = Drone::read(r)?,
                Role::Security => {
                    game.operators[seat] = Operator {
                        node: r.u8().filter(|n| usize::from(*n) < NODES)?,
                        yaw: r.u16()?,
                        pitch: r.u16()? as i16,
                        held: r.u8()?,
                        emp: r.u8()?,
                    }
                }
            }
        }
        for g in &mut game.guns {
            *g = Gun {
                yaw: r.u16()?,
                pitch: r.u16()? as i16,
                charge: r.u8().filter(|c| *c < weapon::CHARGE)?,
                cooldown: r.u8()?,
                emp: r.u8()?,
                shots: r.u8()?,
                end: [r.u16()? as i16, r.u16()? as i16, r.u16()? as i16],
            };
        }
        for rover in &mut game.rovers {
            *rover = Rover::read(r)?;
        }
        for bolt in &mut game.bolts {
            let from = r.u8().filter(|n| usize::from(*n) <= NODES)?;
            if from != 0 {
                *bolt = Bolt {
                    from,
                    pos: r.vec3()?,
                    yaw: r.u16()?,
                    pitch: r.u16()? as i16,
                    burst: r.u8()?,
                };
            }
        }
        game.world = if r.u8()? != 0 {
            base?.world
        } else {
            World {
                doors: r.u32()?,
                lasers: r.u16()?,
                alert: r.u8()? != 0,
                panes: r
                    .take()
                    .map(u64::from_le_bytes)
                    .filter(|p| p >> level::PANE_COUNT == 0)?,
                terminals: r
                    .take()
                    .filter(|t: &[u8; TERMINALS]| t.iter().all(|t| *t <= HACKED))?,
            }
        };
        Some(game)
    }

    fn pos(&self, seat: usize) -> Vec3 {
        match self.roles[seat] {
            Role::Security => self.muzzle(self.operators[seat].node.into()),
            _ => self.drones[seat].pos,
        }
    }

    fn drive(&self, level: &Solids, bots: &mut bot::Bots, seat: usize, skill: u32) -> Input {
        bots.drive(self, level, seat, skill)
    }

    fn bot_name(seat: usize) -> &'static str {
        ["Moth", "Wasp", "Gnat", "Hornet", "Cicada", "Mantis"][seat % SEATS]
    }

    fn cues(old: &Self, new: &Self, who: Who, out: &mut Cues) {
        cues::find(old, new, who, out);
    }
}

#[cfg(test)]
mod game {
    use super::*;
    use netplay::{Client, host::soak_hash, room::Room, wire::MAX_PACKET};

    #[test]
    fn a_full_game_fits_a_packet_and_comes_back_bit_for_bit() {
        let mut room = Room::<Heist>::new(3);
        (0..SEATS).for_each(|_| assert!(room.join().is_some()));
        (0..200).for_each(|_| room.step());
        room.game.backstage = Backstage::default();
        let mut buf = [0; MAX_PACKET];
        assert!(room.snapshot(0, &mut buf) > 0);
        let mut w = Writer::new(&mut buf);
        room.game.write(None, &mut w);
        let n = w.finish().unwrap();
        assert_eq!(Heist::read(None, &mut Reader(&buf[..n])), Some(room.game));
    }

    #[test]
    fn soaks_are_repeatable() {
        assert_eq!(soak_hash::<Heist>(600), soak_hash::<Heist>(600));
    }

    #[test]
    fn predicting_does_what_the_server_does() {
        let level = Heist::level();
        for (options, role) in [(2, Role::Drone), (1, Role::Security)] {
            let mut game = Heist::new(1, options);
            game.join(&level, 0);
            game.join(&level, 1);
            let mut seed = 5_u32;
            let mut input = Input::default();
            for tick in 1..6000 {
                if tick % 20 == 1 {
                    seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                    let word = seed >> 8;
                    input = Input {
                        x: word as i8,
                        y: (word >> 6) as i8,
                        buttons: (word >> 12) as u16 & 15,
                        yaw: (word as u16).wrapping_mul(7),
                        pitch: (word >> 9) as i16 / 2,
                    };
                }
                let mut inputs = [Input::default(); netplay::MAX_SEATS];
                inputs[0] = input;
                let mut foreseen = game;
                foreseen.predict(&level, 0, input, tick);
                let phase = game.phase;
                game.step(&level, &Turn::new(tick, &inputs));
                assert_eq!(game.roles[0], role);
                if phase == Phase::Countdown {
                    assert_eq!(
                        (foreseen.phase, foreseen.ticks_left),
                        (game.phase, game.ticks_left)
                    );
                }
                if game.phase == Phase::Countdown && phase != Phase::Countdown {
                    continue;
                }
                if role == Role::Drone {
                    let (mut a, mut b) = (foreseen.drones[0], game.drones[0]);
                    // what others do to it
                    (a.health, a.alive, a.seen) = (0, true, 0);
                    (b.health, b.alive, b.seen) = (0, true, 0);
                    assert_eq!(a, b, "tick {tick}");
                } else {
                    assert_eq!(foreseen.operators[0], game.operators[0]);
                    let node = usize::from(game.operators[0].node);
                    let (mut a, b) = (foreseen.guns[node], game.guns[node]);
                    if a.shots == b.shots {
                        a.end = b.end;
                    }
                    assert_eq!(a, b, "tick {tick}");
                    if node >= TURRETS {
                        let i = node - TURRETS;
                        assert_eq!(foreseen.rovers[i], game.rovers[i], "tick {tick}");
                    }
                }
            }
        }
    }

    #[test]
    fn a_client_alone_flies_around() {
        let mut client = Client::<Heist>::new();
        let start = client.game.pos(0);
        for _ in 0..60 {
            client.step(Input {
                y: 127,
                ..Input::default()
            });
        }
        assert_eq!(client.game.phase, Phase::Lobby);
        assert!((client.game.pos(0) - start).length() > 2.0);
    }
}
