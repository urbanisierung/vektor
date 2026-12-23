//! Drone Heist: drones steal data from a museum, security shoots them down. Rules, flight and the
//! building; netcode is `netplay`. Plan: docs/plan/arcade/heist-sim.md.
#![no_std]

pub mod draw;
pub mod drone;
pub mod level;

use drone::Drone;
use netplay::{
    Cues, DT, Game, Input, Reader, TICK_HZ, Turn, Who, Writer,
    glam::{Quat, Vec3},
    solid,
};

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
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Turret {
    pub yaw: u16,
    pub pitch: i16,
    /// Ticks until it can fire again.
    pub cooldown: u8,
    /// Counts shots, so that a client sees each one. Where the last one ended.
    pub shots: u8,
    pub end: Vec3,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Rover {
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    pub ang_vel: Vec3,
    pub wheels: [f32; 4],
    pub cooldown: u8,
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
    /// Percent.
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
    pub ticks_left: u32,
    pub roles: [Role; SEATS],
    pub drones: [Drone; SEATS],
    pub operators: [Operator; SEATS],
    pub turrets: [Turret; TURRETS],
    pub rovers: [Rover; ROVERS],
    pub world: World,
    /// Bits by seat.
    pub escaped: u8,
    /// Who the player wants to be offline, from `options`.
    wish: Role,
}

impl Game for Heist {
    const VERSION: u16 = 1;
    const SEATS: usize = SEATS;
    const FILL: usize = 5;
    type Level = Solids;
    type Bots = ();

    fn level() -> Solids {
        level::museum()
    }

    /// `options`: 1 to play security offline, else a drone.
    fn new(_seed: u32, options: u32) -> Self {
        Self {
            phase: Phase::Playing,
            ticks_left: ROUND_TICKS,
            wish: if options == 1 {
                Role::Security
            } else {
                Role::Drone
            },
            ..Self::default()
        }
    }

    fn join(&mut self, _level: &Solids, seat: usize) {
        let guards = self.roles.iter().filter(|r| **r == Role::Security).count();
        self.roles[seat] = match seat {
            0 => self.wish,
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
                if let Some(turret) = self.turrets.get_mut(usize::from(operator.node)) {
                    (turret.yaw, turret.pitch) = (input.yaw, input.pitch);
                }
            }
        }
    }

    fn write(&self, base: Option<&Self>, w: &mut Writer<'_>) {
        w.u8(self.phase as u8);
        w.u32(self.ticks_left);
        w.u8(self.escaped);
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
                }
            }
        }
        for t in &self.turrets {
            w.u16(t.yaw);
            w.u16(t.pitch as u16);
            w.u8(t.cooldown);
            w.u8(t.shots);
            w.vec3(t.end);
        }
        for r in &self.rovers {
            w.vec3(r.pos);
            w.quat(r.rot);
            w.vec3(r.vel);
            w.vec3(r.ang_vel);
            r.wheels.iter().for_each(|l| w.f32(*l));
            w.u8(r.cooldown);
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
        let mut game = Self {
            phase: match r.u8()? {
                0 => Phase::Lobby,
                1 => Phase::Countdown,
                2 => Phase::Playing,
                3 => Phase::Results,
                _ => return None,
            },
            ticks_left: r.u32()?,
            escaped: r.u8()?,
            ..Self::default()
        };
        for seat in 0..SEATS {
            game.roles[seat] = match r.u8()? {
                0 => Role::None,
                1 => Role::Drone,
                2 => Role::Security,
                _ => return None,
            };
            match game.roles[seat] {
                Role::None => {}
                Role::Drone => game.drones[seat] = Drone::read(r)?,
                Role::Security => {
                    game.operators[seat] = Operator {
                        node: r.u8().filter(|n| usize::from(*n) < TURRETS + ROVERS)?,
                        yaw: r.u16()?,
                        pitch: r.u16()? as i16,
                    }
                }
            }
        }
        for t in &mut game.turrets {
            *t = Turret {
                yaw: r.u16()?,
                pitch: r.u16()? as i16,
                cooldown: r.u8()?,
                shots: r.u8()?,
                end: r.vec3()?,
            };
        }
        for rover in &mut game.rovers {
            *rover = Rover {
                pos: r.vec3()?,
                rot: r.quat()?,
                vel: r.vec3()?,
                ang_vel: r.vec3()?,
                wheels: [r.f32()?, r.f32()?, r.f32()?, r.f32()?],
                cooldown: r.u8()?,
            };
        }
        game.world = if r.u8()? != 0 {
            base?.world
        } else {
            World {
                doors: r.u32()?,
                lasers: r.u16()?,
                alert: r.u8()? != 0,
                panes: u64::from_le_bytes(r.take()?),
                terminals: r.take()?,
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
        room.game.wish = Role::None;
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
