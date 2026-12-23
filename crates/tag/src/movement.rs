//! One runner: a kinematic capsule. So far it only walks, falls and jumps.

use crate::{Solids, button};
use netplay::{
    Input, Reader, Writer,
    glam::{Quat, Vec3},
    solid::Capsule,
};

pub const RADIUS: f32 = 0.35;
pub const HEIGHT: f32 = 1.8;
const SPEED: f32 = 7.0;
const JUMP: f32 = 6.5;
const GRAVITY: f32 = 18.0;

/// ABI (`Move`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Move {
    #[default]
    Ground = 0,
    Air = 1,
    Slide = 2,
    WallLeft = 3,
    WallRight = 4,
    Mantle = 5,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Runner {
    pub active: bool,
    /// Between the feet.
    pub pos: Vec3,
    pub vel: Vec3,
    pub yaw: u16,
    pub pitch: i16,
    pub state: Move,
    /// Ticks in `state`, saturating.
    pub since: u8,
    /// Ticks until the next lunge.
    pub lunge: u8,
    /// Ticks of grace left on the burning plaza.
    pub grace: u8,
}

impl Runner {
    pub fn at(pos: Vec3) -> Self {
        Self {
            active: true,
            pos,
            ..Self::default()
        }
    }

    pub fn step(&mut self, level: &Solids, input: Input, dt: f32) {
        (self.yaw, self.pitch) = (input.yaw, input.pitch);
        let (x, y) = (f32::from(input.x) / 127.0, f32::from(input.y) / 127.0);
        let wish = Quat::from_rotation_y(input.yaw_f()) * Vec3::new(x, 0.0, -y);
        let wish = wish.clamp_length_max(1.0);
        let up = if self.state == Move::Ground && input.pressed(button::JUMP) {
            JUMP
        } else {
            self.vel.y - GRAVITY * dt
        };
        self.vel = wish * SPEED + Vec3::Y * up;
        let shape = Capsule {
            pos: self.pos + Vec3::Y * (HEIGHT * 0.5),
            half: HEIGHT * 0.5 - RADIUS,
            radius: RADIUS,
        };
        let moved = level.slide(&shape, self.vel, dt, |_| false);
        let ground = moved.hits[..moved.len].iter().any(|h| h.normal.y > 0.7);
        self.pos = moved.pos - Vec3::Y * (HEIGHT * 0.5);
        self.vel = moved.vel;
        let state = if ground { Move::Ground } else { Move::Air };
        self.since = if state == self.state {
            self.since.saturating_add(1)
        } else {
            0
        };
        self.state = state;
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.vec3(self.pos);
        w.vec3(self.vel);
        w.u16(self.yaw);
        w.u16(self.pitch as u16);
        w.u8(self.state as u8);
        w.u8(self.since);
        w.u8(self.lunge);
        w.u8(self.grace);
    }

    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        Some(Self {
            active: true,
            pos: r.vec3()?,
            vel: r.vec3()?,
            yaw: r.u16()?,
            pitch: r.u16()? as i16,
            state: match r.u8()? {
                0 => Move::Ground,
                1 => Move::Air,
                2 => Move::Slide,
                3 => Move::WallLeft,
                4 => Move::WallRight,
                5 => Move::Mantle,
                _ => return None,
            },
            since: r.u8()?,
            lunge: r.u8()?,
            grace: r.u8()?,
        })
    }
}
