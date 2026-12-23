//! The hour, and what lies in the light. The rule of the game: see `lit`.

use crate::{
    Valley, flags,
    maths::{mix, ramp, sin_cos},
};
use netplay::{Reader, Writer, glam::Vec3};

/// Ticks in which the sun moves to another hour.
pub const TURN: u8 = 180;
/// How far a lamp wakes held things, metres.
pub const LAMP: f32 = 6.0;
/// Shade from farther away than this is not looked for.
const FAR: f32 = 1600.0;

/// `Hour` in packages/longshadow-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Hour {
    /// Twenty to five, where it stopped.
    #[default]
    Held,
    Six,
    Nine,
    Noon,
    Dusk,
    Midnight,
}

/// Of the sun: compass degrees (0 north, 90 east) and degrees above the horizon.
const SUN: [(f32, f32); 6] = [
    (255.0, 20.0),
    (97.0, 7.0),
    (135.0, 32.0),
    (180.0, 54.0),
    (277.0, 5.0),
    (360.0, -35.0),
];

impl Hour {
    pub fn from_u8(v: u8) -> Option<Self> {
        use Hour::{Dusk, Held, Midnight, Nine, Noon, Six};
        [Held, Six, Nine, Noon, Dusk, Midnight]
            .get(usize::from(v))
            .copied()
    }
    /// Set once the player may turn to this hour.
    pub fn flag(self) -> u16 {
        flags::HOURS + self as u16
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Light {
    pub from: Hour,
    pub to: Hour,
    /// Ticks left until `to`.
    pub left: u8,
}

impl Light {
    pub fn turn(&mut self, to: Hour) {
        if !self.turning() && to != self.to {
            *self = Self {
                from: self.to,
                to,
                left: TURN,
            };
        }
    }
    pub fn turning(&self) -> bool {
        self.left > 0
    }
    pub fn step(&mut self) {
        self.left = self.left.saturating_sub(1);
    }

    /// Unit, towards the sun; below the horizon at midnight.
    pub fn sun(&self) -> Vec3 {
        let t = 1.0 - f32::from(self.left) / f32::from(TURN);
        let t = ramp(0.0, 1.0, t);
        let ((a, e), (b, f)) = (SUN[self.from as usize], SUN[self.to as usize]);
        let (sin, cos) = sin_cos(mix(a, b, t).to_radians());
        let (up, flat) = sin_cos(mix(e, f, t).to_radians());
        Vec3::new(sin * flat, up, -cos * flat)
    }

    /// Whether held matter at `p` goes on: the sun sees it, or one of the lamps is near.
    pub fn lit(&self, valley: &Valley, p: Vec3, lamps: &[Vec3]) -> bool {
        lamps.iter().any(|l| l.distance_squared(p) < LAMP * LAMP) || self.sees(valley, p)
    }

    fn sees(&self, valley: &Valley, p: Vec3) -> bool {
        let sun = self.sun();
        sun.y > 0.02
            && valley.field.shapes().ray(p, sun, FAR, |_| false).is_none()
            && valley.land.ray(p + Vec3::Y * 0.3, sun, FAR).is_none()
            && !valley.plants.shade(&valley.land, p, sun, FAR)
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.u8(self.to as u8);
    }
    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        let to = Hour::from_u8(r.u8()?)?;
        Some(Self {
            from: to,
            to,
            left: 0,
        })
    }
}
