//! Drone Heist: drones steal data from a museum, security shoots them down. Rules, flight and the
//! building; netcode is `netplay`. Plan: docs/plan/arcade/heist-sim.md.
#![no_std]

pub mod draw;
pub mod drone;
pub mod level;
pub mod rover;
pub mod weapon;

use drone::Drone;
use netplay::{Cues, DT, Game, Input, Reader, TICK_HZ, Turn, Who, Writer, glam::Vec3, solid};
use rover::Rover;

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
}

/// The weapon of one node: a turret or the dome of a rover.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Gun {
    pub yaw: u16,
    pub pitch: i16,
    /// Ticks the laser has been charging.
    pub charge: u8,
    /// Ticks until the laser and the EMP can fire again.
    pub cooldown: u8,
    pub emp: u8,
    /// Counts shots of the laser, so that a client sees each one.
    pub shots: u8,
    /// Where the last one ended, in 1/64 m.
    pub end: [i16; 3],
}

impl Gun {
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
}

/// What players change in the building. Sent only when it changed.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct World {
    /// 0 open, 1 closed, 2 locked.
    pub doors: u32,
    /// Bit set: on.
    pub lasers: u16,
    pub alert: bool,
    /// Bit set: broken.
    pub panes: u64,
    /// How far each is decrypted, up to HACKED.
    pub terminals: [u8; TERMINALS],
}

impl World {
    /// Solids that let everything through now. Pass it to the queries of `Solids`.
    pub fn open(&self, solid: usize) -> bool {
        match level::part(solid) {
            level::Part::Fixed => false,
            level::Part::Door(i) => self.doors >> (2 * i) & 3 == 0,
            level::Part::Pane(i) => self.panes >> i & 1 != 0,
        }
    }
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
    /// What only `step` needs. Never sent.
    pub backstage: Backstage,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Backstage {
    /// The side that seat 0 always takes, None to take turns.
    pub wish: Role,
}

impl Heist {
    /// How many drones must escape to win.
    pub fn needed(&self) -> u32 {
        let drones = self.roles.iter().filter(|r| **r == Role::Drone).count();
        drones.div_ceil(2) as u32
    }
}

impl Game for Heist {
    const VERSION: u16 = 2;
    const SEATS: usize = SEATS;
    const FILL: usize = 5;
    type Level = Solids;
    type Bots = ();

    fn level() -> Solids {
        level::museum()
    }

    /// `options`: seat 0 takes turns like everybody (0, online), or is always security (1) or a
    /// drone (2).
    fn new(_seed: u32, options: u32) -> Self {
        Self {
            phase: Phase::Playing,
            ticks_left: ROUND_TICKS,
            backstage: Backstage {
                wish: match options {
                    1 => Role::Security,
                    2 => Role::Drone,
                    _ => Role::None,
                },
            },
            rovers: level::ROVERS.map(Rover::at),
            ..Self::default()
        }
    }

    fn join(&mut self, _level: &Solids, seat: usize) {
        let guards = self.roles.iter().filter(|r| **r == Role::Security).count();
        self.roles[seat] = match seat {
            0 if self.backstage.wish == Role::Security => Role::Security,
            0 => Role::Drone,
            _ if guards == 0 => Role::Security,
            _ => Role::Drone,
        };
        if self.roles[seat] == Role::Drone {
            self.drones[seat] = Drone::at(level::spawn(seat));
        }
    }

    fn leave(&mut self, seat: usize) {
        self.roles[seat] = Role::None;
        self.drones[seat] = Drone::default();
        self.operators[seat] = Operator::default();
    }

    fn seated(&self, seat: usize) -> bool {
        self.roles[seat] != Role::None
    }

    fn step(&mut self, level: &Solids, turn: &Turn<'_, Self>) {
        for seat in 0..SEATS {
            self.predict(level, seat, turn.inputs[seat], turn.tick);
        }
        self.ticks_left = self.ticks_left.saturating_sub(1);
    }

    fn predict(&mut self, level: &Solids, seat: usize, input: Input, _tick: u32) {
        match self.roles[seat] {
            Role::None => {}
            Role::Drone => self.drones[seat].step(level, &self.world, input, DT),
            Role::Security => {
                let operator = &mut self.operators[seat];
                (operator.yaw, operator.pitch) = (input.yaw, input.pitch);
                let wanted = (input.buttons >> button::NODE_SHIFT) as u8;
                if (1..=(TURRETS + ROVERS) as u8).contains(&wanted) {
                    operator.node = wanted - 1;
                }
                let node = usize::from(operator.node);
                (self.guns[node].yaw, self.guns[node].pitch) = (input.yaw, input.pitch);
            }
        }
    }

    fn write(&self, base: Option<&Self>, w: &mut Writer<'_>) {
        w.u8(self.phase as u8 | (self.winner as u8) << 4);
        w.u16(self.ticks_left as u16);
        w.u8(self.escaped);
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
                    }
                }
            }
        }
        for g in &mut game.guns {
            *g = Gun {
                yaw: r.u16()?,
                pitch: r.u16()? as i16,
                charge: r.u8()?,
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
                panes: u64::from_le_bytes(r.take()?),
                terminals: r
                    .take()
                    .filter(|t: &[u8; TERMINALS]| t.iter().all(|t| *t <= HACKED))?,
            }
        };
        Some(game)
    }

    fn pos(&self, seat: usize) -> Vec3 {
        self.drones[seat].pos
    }

    /// Flies in circles until the workstream gives the bots a head.
    fn drive(&self, _level: &Solids, _bots: &mut (), seat: usize, _skill: u32) -> Input {
        Input {
            y: 80,
            yaw: (self.ticks_left as u16)
                .wrapping_mul(150)
                .wrapping_add(seat as u16 * 9000),
            ..Input::default()
        }
    }

    fn bot_name(seat: usize) -> &'static str {
        ["Moth", "Wasp", "Gnat", "Hornet", "Cicada", "Mantis"][seat % SEATS]
    }

    fn cues(_old: &Self, _new: &Self, _who: Who, _out: &mut Cues) {}
}

#[cfg(test)]
mod tests {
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
    fn a_match_has_one_guard_and_a_drone_flies() {
        let mut client = Client::<Heist>::new();
        client.solo(4, 1, 0, 0);
        let guards = client.game.roles.iter().filter(|r| **r == Role::Security);
        assert_eq!(guards.count(), 1);
        let start = client.game.pos(0);
        for _ in 0..60 {
            client.step(Input {
                y: 127,
                ..Input::default()
            });
        }
        assert!((client.game.pos(0) - start).length() > 2.0);
    }
}
