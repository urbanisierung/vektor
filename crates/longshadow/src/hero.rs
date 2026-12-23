//! Tam: how she moves. A plain version that walks, jumps, climbs rock, glides and swims.

use crate::{
    Valley, button, cue,
    land::WALKABLE,
    maths::{sin_cos, toward},
    plants,
};
use netplay::{DT, Input, Reader, Writer, glam::Vec3, solid::Capsule};

/// Of her capsule. `pos` is between her feet.
pub const RADIUS: f32 = 0.32;
pub const HEIGHT: f32 = 1.7;
const WALK: f32 = 4.6;
const SPRINT: f32 = 7.6;
const CLIMB: f32 = 1.7;
const GLIDE: f32 = 9.5;
const SINK: f32 = 1.7;
const SWIM: f32 = 2.2;
const JUMP: f32 = 6.0;
const GRAVITY: f32 = 17.0;
/// Seconds of breath.
pub const BREATH: f32 = 12.0;
pub const EMBERS: u8 = 5;

/// `Act` in packages/longshadow-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Act {
    #[default]
    Ground,
    Air,
    Climb,
    Glide,
    Swim,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Hero {
    pub pos: Vec3,
    pub vel: Vec3,
    /// Radians, 0 looks along -Z and grows to the left.
    pub yaw: f32,
    pub act: Act,
    /// Ticks in this act.
    pub since: u16,
    /// Seconds left.
    pub breath: f32,
    pub embers: u8,
    pub lamp_on: bool,
    /// Buttons of the last tick, to see what is newly pressed.
    pub before: u16,
}

impl Hero {
    pub fn new(pos: Vec3) -> Self {
        Self {
            pos,
            breath: BREATH,
            embers: EMBERS,
            ..Self::default()
        }
    }
    pub fn at(land: &crate::land::Land, x: f32, z: f32) -> Self {
        Self::new(Vec3::new(x, land.height(x, z), z))
    }

    /// Where her light is, when it burns.
    pub fn lamp(&self) -> Option<Vec3> {
        self.lamp_on.then_some(self.pos + Vec3::Y)
    }

    fn become_(&mut self, act: Act) {
        if self.act != act {
            self.act = act;
            self.since = 0;
        }
    }

    pub fn step(&mut self, valley: &Valley, input: Input) {
        let pressed = input.buttons & !self.before;
        self.before = input.buttons;
        self.since = self.since.saturating_add(1);
        if pressed & button::LAMP != 0 {
            self.lamp_on = !self.lamp_on;
        }

        let (sin, cos) = sin_cos(input.yaw_f());
        let (x, y) = (f32::from(input.x) / 127.0, f32::from(input.y) / 127.0);
        // Along the ground, as the camera looks.
        let wish = Vec3::new(cos * x - sin * y, 0.0, -sin * x - cos * y).clamp_length_max(1.0);
        let land = &valley.land;
        let normal = land.normal(self.pos.x, self.pos.z);
        let uphill = Vec3::new(-normal.x, 0.0, -normal.z).normalize_or_zero();
        let steep = normal.y < WALKABLE;
        let on_land = self.pos.y <= land.height(self.pos.x, self.pos.z) + 0.05;
        let water = land.water(self.pos.x, self.pos.z);

        if water.is_some_and(|w| self.pos.y < w - 1.2) {
            self.become_(Act::Swim);
        } else if self.act == Act::Swim {
            self.become_(Act::Air);
        }
        let wants_up = steep && on_land && wish.dot(uphill) > 0.3 && self.breath > 0.0;
        match self.act {
            Act::Ground | Act::Air if wants_up => self.become_(Act::Climb),
            Act::Air if pressed & button::PARASOL != 0 && self.breath > 0.0 => {
                self.become_(Act::Glide)
            }
            Act::Glide if pressed & button::PARASOL != 0 || self.breath <= 0.0 => {
                self.become_(Act::Air)
            }
            Act::Climb if !steep || self.breath <= 0.0 => self.become_(Act::Air),
            _ => {}
        }

        let mut tired = false;
        match self.act {
            Act::Ground => {
                let sprints =
                    input.pressed(button::SPRINT) && self.breath > 0.0 && wish != Vec3::ZERO;
                tired = sprints;
                let speed = if sprints { SPRINT } else { WALK };
                self.vel = toward(self.vel, wish * speed, 45.0 * DT).with_y(0.0);
                if pressed & button::JUMP != 0 {
                    self.vel.y = JUMP;
                    self.become_(Act::Air);
                }
            }
            Act::Air => {
                let flat = toward(
                    self.vel.with_y(0.0),
                    wish * WALK.max(self.vel.with_y(0.0).length()),
                    9.0 * DT,
                );
                self.vel = flat.with_y((self.vel.y - GRAVITY * DT).max(-45.0));
            }
            Act::Glide => {
                tired = true;
                self.vel = toward(self.vel, (wish * GLIDE).with_y(-SINK), 14.0 * DT);
            }
            Act::Swim => {
                tired = wish != Vec3::ZERO;
                let float = (water.unwrap_or(self.pos.y) - 1.25 - self.pos.y) * 3.0;
                self.vel = toward(self.vel, (wish * SWIM).with_y(float), 12.0 * DT);
            }
            Act::Climb => {
                tired = true;
                let up = (Vec3::Y - normal * normal.y).normalize_or_zero();
                let side = up.cross(normal);
                self.vel = (up * wish.dot(uphill) + side * wish.dot(side)) * CLIMB;
                if pressed & button::JUMP != 0 {
                    self.vel = normal * 4.0 + Vec3::Y * 3.0;
                    self.become_(Act::Air);
                }
            }
        }
        self.breath = if tired {
            (self.breath - DT).max(0.0)
        } else if matches!(self.act, Act::Ground | Act::Swim) {
            (self.breath + 3.0 * DT).min(BREATH)
        } else {
            self.breath
        };
        if wish != Vec3::ZERO {
            let way = if self.act == Act::Climb { uphill } else { wish };
            self.yaw = libm::atan2f(-way.x, -way.z);
        }
        self.travel(valley);
    }

    /// Moves against walls, trunks and the ground.
    fn travel(&mut self, valley: &Valley) {
        let half = HEIGHT / 2.0 - RADIUS;
        let middle = Vec3::Y * (HEIGHT / 2.0);
        let body = Capsule {
            pos: self.pos + middle,
            half,
            radius: RADIUS,
        };
        let was = self.vel;
        let slide = valley.field.shapes().slide(&body, self.vel, DT, |_| false);
        self.pos = slide.pos - middle;
        self.vel = slide.vel;
        let mut stands = slide.hits[..slide.len]
            .iter()
            .any(|h| h.normal.y > WALKABLE);

        for plant in valley.plants.near(self.pos, 3.0) {
            let reach = plants::size(plant.kind).0 * plant.scale + RADIUS;
            let away = (self.pos - plant.pos).with_y(0.0);
            let d = away.length();
            if d < reach && d > 1e-4 && (self.pos.y - plant.pos.y).abs() < 6.0 {
                self.pos += away * (reach / d - 1.0);
            }
        }
        // The edge of the world.
        let edge = 1016.0;
        self.pos.x = self.pos.x.clamp(-edge, edge);
        self.pos.z = self.pos.z.clamp(-edge, edge);

        let ground = valley.land.height(self.pos.x, self.pos.z);
        let steep = valley.land.normal(self.pos.x, self.pos.z).y < WALKABLE;
        let gap = self.pos.y - ground;
        // Going downhill she keeps to the ground instead of hopping.
        let keeps = matches!(self.act, Act::Ground | Act::Climb) && gap < 0.4 && self.vel.y <= 0.1;
        if gap <= 0.0 || keeps {
            self.pos.y = ground;
            if self.act == Act::Climb {
                return;
            }
            stands = true;
            if steep && self.act != Act::Swim {
                // Too steep to stand: down it goes.
                let n = valley.land.normal(self.pos.x, self.pos.z);
                self.vel += (n * n.y - Vec3::Y) * (6.0 * DT);
            }
        }
        if stands && self.act != Act::Swim {
            self.become_(Act::Ground);
            self.vel.y = self.vel.y.max(0.0);
        } else if self.act == Act::Ground && was.y <= 0.0 {
            self.become_(Act::Air);
        }
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.vec3(self.pos);
        w.f32(self.yaw);
        w.u8(self.embers);
        w.u8(self.lamp_on.into());
    }
    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        let pos = r.vec3()?;
        Some(Self {
            yaw: r.f32()?,
            embers: r.u8()?,
            lamp_on: r.u8()? != 0,
            ..Self::new(pos)
        })
    }
}

pub fn cues(old: &Hero, new: &Hero, push: &mut impl FnMut(u32, u32, Vec3, f32)) {
    if old.act == Act::Ground && new.act == Act::Air && new.vel.y > 1.0 {
        push(cue::JUMP, 0, new.pos, 0.0);
    }
    if matches!(old.act, Act::Air | Act::Glide) && new.act == Act::Ground {
        push(cue::LAND, 0, new.pos, -old.vel.y);
    }
    if old.act != Act::Swim && new.act == Act::Swim {
        push(cue::SPLASH, 0, new.pos, -old.vel.y);
    }
}
