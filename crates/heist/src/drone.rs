//! One drone: a sphere with thrust and drag that levels itself.

use crate::{Solids, World, button, level::Mount};
use netplay::{
    Input, Reader, Writer,
    glam::{Quat, Vec3},
    solid::Capsule,
};

pub const RADIUS: f32 = 0.28;
/// Ticks in sight until the alarm goes off.
pub const SEEN: u8 = 15;
/// Ticks of cloak, and until the next one.
pub const CLOAK: u8 = 180;
pub const RECHARGE: u16 = 720;
const THRUST: f32 = 18.0;
const DRAG: f32 = 2.2;
/// Radians of tilt per m/s^2.
const TILT: f32 = 0.03;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Drone {
    /// Flying. A drone that was shot down keeps its place but not this.
    pub alive: bool,
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    /// Angular velocity, rad/s.
    pub spin: Vec3,
    pub yaw: u16,
    pub pitch: i16,
    pub health: u8,
    /// Ticks of cloak left, then ticks until the next one.
    pub cloak: u8,
    pub recharge: u16,
    /// Ticks without control after an EMP.
    pub stunned: u8,
    /// Ticks in a guard's sight; raises the alarm at SEEN.
    pub seen: u8,
}

impl Drone {
    pub fn at(start: Mount) -> Self {
        Self {
            alive: true,
            pos: start.pos,
            yaw: start.yaw,
            health: 100,
            ..Self::default()
        }
    }

    pub fn step(&mut self, level: &Solids, world: &World, input: Input, dt: f32) {
        if !self.alive {
            return;
        }
        (self.yaw, self.pitch) = (input.yaw, input.pitch);
        let heading = Quat::from_rotation_y(input.yaw_f());
        let up = f32::from(u8::from(input.pressed(button::UP)))
            - f32::from(u8::from(input.pressed(button::DOWN)));
        let wish = Vec3::new(f32::from(input.x) / 127.0, up, -f32::from(input.y) / 127.0);
        let thrust = heading * wish.clamp_length_max(1.0) * THRUST;
        self.vel += (thrust - self.vel * DRAG) * dt;
        let shape = Capsule {
            pos: self.pos,
            half: 0.0,
            radius: RADIUS,
        };
        let moved = level.slide(&shape, self.vel, dt, |i| world.open(i));
        (self.pos, self.vel) = (moved.pos, moved.vel);
        let lean = heading.inverse() * thrust * TILT;
        let goal = heading * Quat::from_rotation_x(lean.z) * Quat::from_rotation_z(-lean.x);
        self.rot = self.rot.slerp(goal, 0.15).normalize();
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.u8(self.alive.into());
        w.vec3(self.pos);
        w.quat(self.rot);
        w.vec3(self.vel);
        w.vec3(self.spin);
        w.u16(self.yaw);
        w.u16(self.pitch as u16);
        w.u8(self.health);
        w.u8(self.cloak);
        w.u16(self.recharge);
        w.u8(self.stunned);
        w.u8(self.seen);
    }

    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        Some(Self {
            alive: r.u8()? != 0,
            pos: r.vec3()?,
            rot: r.quat()?,
            vel: r.vec3()?,
            spin: r.vec3()?,
            yaw: r.u16()?,
            pitch: r.u16()? as i16,
            health: r.u8()?,
            cloak: r.u8()?,
            recharge: r.u16()?,
            stunned: r.u8()?,
            seen: r.u8()?,
        })
    }
}
