//! Longshadow: an open world for one player where only what stands in the light goes on. Story and rules:
//! docs/plan/longshadow/story.md; who owns which file: docs/plan/longshadow/README.md.
//!
//! `Valley` is what never changes (land, places, plants), `World` is what does. A save is `World::write`.
#![no_std]

extern crate alloc;

pub mod draw;
pub mod flags;
pub mod foes;
pub mod held;
pub mod hero;
pub mod land;
pub mod light;
pub mod map;
pub mod maths;
pub mod now;
pub mod places;
pub mod plants;
pub mod runs;

use alloc::{boxed::Box, vec::Vec};
use flags::Flags;
use foes::{Arena, Foes, camps::Camp};
use held::{Held, HeldState};
use hero::Hero;
use land::Land;
use light::{Glow, Hour, Light, Lights};
use netplay::{
    Cue, Cues, Game, Input, Reader, Turn, Who, Writer,
    glam::Vec3,
    solid::{self, Field},
};
use now::{Near, Now};
use places::{Bell, Part, PlaceLamp, Spot, Zone};
use plants::Plants;

/// Bits of `Input::buttons` (`Button` in packages/longshadow-wasm).
pub mod button {
    pub const JUMP: u16 = 1;
    pub const SPRINT: u16 = 2;
    pub const STRIKE: u16 = 4;
    pub const GUARD: u16 = 8;
    /// Under water: dive.
    pub const DODGE: u16 = 16;
    pub const USE: u16 = 32;
    /// Short: on and off, with `GUARD` thrown. Long: set down.
    pub const LAMP: u16 = 64;
    /// In the air: opens. On the ground: plants it, or takes it back.
    pub const PARASOL: u16 = 128;
    /// Keeps her eyes on a foe, or lets go.
    pub const LOCK: u16 = 256;
}

/// What `Cue::kind` says (`CueKind`). `strength` and `dir` as noted; `seat` is 0 for Tam, 1 + index for a foe,
/// 255 for the world.
pub mod cue {
    pub const JUMP: u32 = 0;
    /// Strength: how fast she fell, m/s.
    pub const LAND: u32 = 1;
    /// Strength: `Hour` it leaves for.
    pub const TURN: u32 = 2;
    /// A held thing woke or was held. Strength: its index, plus 0.5 when it woke.
    pub const HELD: u32 = 3;
    /// Strength: the flag.
    pub const FLAG: u32 = 4;
    pub const SPLASH: u32 = 5;
    /// Out of breath.
    pub const TIRED: u32 = 6;
    /// Strength: embers lost.
    pub const HURT: u32 = 7;
    pub const ROLL: u32 = 8;
    /// Hands on rock: a hold, or an edge.
    pub const GRIP: u32 = 9;
    /// The parasol opens (1) or shuts (0).
    pub const OPEN: u32 = 10;
    /// Tools. Strength: how hard; of `LAMP` and `PLANT` 1 set down, 0 taken.
    pub const STRIKE: u32 = 11;
    pub const HIT: u32 = 12;
    pub const LAMP: u32 = 13;
    pub const PLANT: u32 = 14;
    /// She is back at the lamp she last rested at.
    pub const WAKE: u32 = 15;
    /// A bell. Strength: its index in `Valley::bells`.
    pub const BELL: u32 = 16;
    /// Her grip slips: little breath is left.
    pub const SLIP: u32 = 17;
    /// Wardens. It was held (0), or woke (0.5).
    pub const FOE_HELD: u32 = 32;
    /// Health it lost.
    pub const FOE_HIT: u32 = 33;
    /// It is sure that somebody is there.
    pub const FOE_NOTICE: u32 = 34;
    /// It begins a move, and strikes. Strength: which, see `foes::kinds::moves`.
    pub const FOE_WIND: u32 = 35;
    pub const FOE_BLOW: u32 = 36;
    /// Its works lie open.
    pub const FOE_OPEN: u32 = 37;
    pub const FOE_BREAK: u32 = 38;
    /// A clay ball burst.
    pub const BOLT: u32 = 39;
}

/// `command` of the browser module: what menus and talks do to the world.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Command {
    SetFlag(u16),
    ClearFlag(u16),
    /// Turn the light. Ignored while it turns, or without the hour's bell.
    TurnTo(Hour),
    /// To a place of `map::PLACES`: for stills, tests and the rest at a lamp.
    Warp(usize),
    /// Light Tam's lamp or cover it.
    Lamp(bool),
    /// For stills and tests: puts a warden 5 m in front of Tam that looks at her. Bits: 4 of its `Kind`, 4 of `extra`
    /// (the hour of a bell warden), 8 of its `act`, the rest ticks in it.
    Put(u32),
}

impl Command {
    /// Numbers of `CommandKind` in packages/longshadow-wasm.
    pub fn from_raw(kind: u32, value: u32) -> Option<Self> {
        Some(match kind {
            0 => Self::SetFlag(value.try_into().ok()?),
            1 => Self::ClearFlag(value.try_into().ok()?),
            2 => Self::TurnTo(Hour::from_u8(value.try_into().ok()?)?),
            3 => Self::Warp(value as usize),
            4 => Self::Lamp(value != 0),
            5 => Self::Put(value),
            _ => return None,
        })
    }
}

/// Everything that never changes.
pub struct Valley {
    pub land: Land,
    pub field: Field,
    pub plants: Plants,
    pub streams: runs::Streams,
    pub held: Vec<Held>,
    pub lamps: Vec<PlaceLamp>,
    pub bells: Vec<Bell>,
    pub spots: Vec<Spot>,
    pub zones: Vec<Zone>,
    pub parts: Vec<Part>,
    pub camps: Vec<Camp>,
    pub arenas: [Option<Arena>; 6],
}

impl Valley {
    pub fn new() -> Self {
        let land = Land::new();
        let built = places::build(&land);
        let plants = Plants::new(&land, &built.solids);
        let streams = runs::Streams::new(&land);
        Self {
            field: Field::new(built.solids),
            held: built.held,
            lamps: built.lamps,
            bells: built.bells,
            spots: built.spots,
            zones: built.zones,
            parts: built.parts,
            camps: built.camps,
            arenas: built.arenas,
            land,
            plants,
            streams,
        }
    }

    /// Distance to land, walls and held things along the unit vector `dir`, at most `max`.
    pub fn ray(&self, world: Option<&World>, from: Vec3, dir: Vec3, max: f32) -> f32 {
        let near = world.map_or_else(Near::default, |w| Near::new(self, &w.held, from, max, None));
        let shapes = self.field.shapes().with(near.solids());
        let wall = shapes.ray(from, dir, max, |_| false);
        let max = wall.map_or(max, |h| h.t);
        let hit = match world {
            Some(w) => land::march(from, dir, max, |x, z| self.floor(&w.held, x, z)),
            None => self.land.ray(from, dir, max),
        };
        hit.unwrap_or(max)
    }

    /// The surface of a stream that stands at x, z, when it covers the ground.
    pub fn ice(&self, held: &HeldState, x: f32, z: f32) -> Option<f32> {
        let (stretch, level) = self.streams.at(&self.land, x, z)?;
        (held.runs.stands(stretch) && level > self.land.height(x, z)).then_some(level)
    }

    /// What one can stand on, walls and things aside.
    pub fn floor(&self, held: &HeldState, x: f32, z: f32) -> f32 {
        self.ice(held, x, z)
            .unwrap_or_else(|| self.land.height(x, z))
    }
}

impl Default for Valley {
    fn default() -> Self {
        Self::new()
    }
}

/// Everything that changes. Copied for every tick, so keep it small.
#[derive(Clone, Debug, PartialEq)]
pub struct World {
    pub hero: Hero,
    pub light: Light,
    pub flags: Flags,
    pub held: HeldState,
    pub foes: Foes,
    /// The bell that was struck in this tick, an index of `Valley::bells`.
    pub rung: Option<u8>,
}

impl World {
    /// Lamps, beams and what throws a shadow near Tam.
    pub fn lights(&self, valley: &Valley) -> Lights {
        // As far as held things go on.
        const NEAR: f32 = 146.0;
        let mut lights = Lights::default();
        lights.struck = self.flags.get(flags::HOUR_STRUCK);
        self.hero.light_up(&mut lights);
        self.foes.light_up(&mut lights);
        for lamp in &valley.lamps {
            let burns = lamp.needs.is_none_or(|f| self.flags.get(f));
            if burns && lamp.at.distance_squared(self.hero.pos) < NEAR * NEAR {
                lights.add(Glow::lamp(lamp.at));
            }
        }
        self.held.light_up(valley, self.hero.pos, &mut lights);
        lights
    }

    /// A bell that the striker meets gives its hour.
    fn ring(&mut self, valley: &Valley) {
        self.rung = None;
        let Some(blow) = self.hero.tools.blow else {
            return;
        };
        for (i, bell) in valley.bells.iter().enumerate() {
            if bell.at.distance(blow.at) > bell.reach + blow.reach
                || !bell.needs.is_none_or(|f| self.flags.get(f))
            {
                continue;
            }
            self.rung = Some(i as u8);
            if let Some(hour) = bell.hour {
                self.flags.set(flags::BELLS + hour as u16, true);
                self.flags.set(hour.flag(), true);
            }
            if let Some(flag) = bell.sets {
                self.flags.set(flag, true);
            }
        }
    }

    pub fn command(&mut self, valley: &Valley, command: Command) {
        match command {
            Command::SetFlag(flag) => self.flags.set(flag, true),
            Command::ClearFlag(flag) => self.flags.set(flag, false),
            Command::TurnTo(hour) => {
                if self.flags.get(hour.flag()) {
                    self.light.turn(hour);
                }
            }
            Command::Lamp(on) => self.hero.lamp_on = on,
            Command::Put(bits) => {
                let (sin, cos) = maths::sin_cos(self.hero.yaw);
                let at = self.hero.pos - Vec3::new(sin, 0.0, cos) * 5.0;
                let at = at.with_y(valley.land.height(at.x, at.z));
                self.foes.stage(bits, at, self.hero.yaw);
            }
            Command::Warp(place) => {
                if let Some(p) = map::PLACES.get(place) {
                    let burns = self.hero.lamp_on;
                    self.hero = Hero::at(&valley.land, p.x, p.z);
                    self.hero.lamp_on = burns;
                }
            }
        }
    }
}

impl Game for World {
    /// Also the version of a save: old ones are refused, so raise it only when `write` changes.
    const VERSION: u16 = 304;
    const SEATS: usize = 1;
    const FILL: usize = 0;
    type Level = Box<Valley>;
    type Bots = ();

    fn level() -> Self::Level {
        Box::default()
    }

    /// `options`: the place to start at, an index of `map::PLACES`.
    fn new(_seed: u32, options: u32) -> Self {
        let p = map::PLACES[(options as usize).min(map::PLACES.len() - 1)];
        let mut flags = Flags::default();
        flags.set(Hour::Held.flag(), true);
        Self {
            hero: Hero::new(Vec3::new(p.x, 0.0, p.z)),
            light: Light::default(),
            flags,
            held: HeldState::default(),
            foes: Foes::default(),
            rung: None,
        }
    }

    fn join(&mut self, valley: &Self::Level, _: usize) {
        self.hero = Hero::at(&valley.land, self.hero.pos.x, self.hero.pos.z);
    }
    fn leave(&mut self, _: usize) {}
    fn seated(&self, seat: usize) -> bool {
        seat == 0
    }

    fn step(&mut self, valley: &Self::Level, turn: &Turn<'_, Self>) {
        self.light.step();
        let before = self.held.clone();
        let foes = self.foes;
        let lights = self.lights(valley);
        let World { hero, flags, .. } = self;
        self.held
            .step(valley, &self.light, &lights, flags, hero.pos, turn.tick);
        let now = Now {
            valley,
            light: &self.light,
            lights: &lights,
            foes: &foes,
            flags: &self.flags,
            near: &Near::new(valley, &self.held, self.hero.pos, 4.0, self.hero.on),
            held: &self.held,
            before: &before,
            tick: turn.tick,
        };
        let deed = self.hero.step(&now, turn.inputs[0]);
        let asks = self.foes.step(&now, &mut self.hero);
        if let Some(flag) = asks.flag {
            self.flags.set(flag, true);
        }
        if let Some(hour) = asks.turn {
            self.light.turn(hour);
        }
        if let Some((mirror, way)) = deed.turn {
            self.held.turn(mirror.into(), way);
        }
        if let Some(flag) = deed.clears {
            self.flags.set(flag, false);
        }
        if let Some(flag) = deed.flag {
            self.flags.set(flag, true);
        }
        self.ring(valley);
        let deeds = &mut places::Deeds {
            hero: &mut self.hero,
            light: &self.light,
            lights: &lights,
            held: &mut self.held,
            flags: &mut self.flags,
            foes: &self.foes,
        };
        places::step(valley, deeds);
    }
    /// Never online.
    fn predict(&mut self, _: &Self::Level, _: usize, _: Input, _: u32) {}

    /// The save. What it leaves out (foes) starts anew.
    fn write(&self, _: Option<&Self>, w: &mut Writer<'_>) {
        w.u16(Self::VERSION);
        self.hero.write(w);
        self.light.write(w);
        self.flags.write(w);
        self.held.write(w);
    }
    fn read(_: Option<&Self>, r: &mut Reader<'_>) -> Option<Self> {
        if r.u16()? != Self::VERSION {
            return None;
        }
        Some(Self {
            hero: Hero::read(r)?,
            light: Light::read(r)?,
            flags: Flags::read(r)?,
            held: HeldState::read(r)?,
            foes: Foes::default(),
            rung: None,
        })
    }

    fn pos(&self, _: usize) -> Vec3 {
        self.hero.pos
    }
    fn drive(&self, valley: &Self::Level, (): &mut Self::Bots, _: usize, _: u32) -> Input {
        hero::bot::wander(self, valley)
    }
    fn bot_name(_: usize) -> &'static str {
        ""
    }

    fn cues(old: &Self, new: &Self, _: Who, out: &mut Cues) {
        let mut push = |kind, seat, pos, strength| {
            out.push(Cue {
                kind,
                seat,
                pos,
                dir: Vec3::ZERO,
                strength,
            });
        };
        hero::cues(&old.hero, &new.hero, &mut push);
        foes::cues(&old.foes, &new.foes, &mut push);
        if new.light.turning() && !old.light.turning() {
            push(cue::TURN, 255, new.hero.pos, f32::from(new.light.to as u8));
        }
        if let Some(bell) = new.rung {
            let hero = new.hero.pos;
            push(cue::BELL, 255, hero, f32::from(bell));
        }
        for flag in new.flags.new_since(&old.flags) {
            push(cue::FLAG, 255, new.hero.pos, f32::from(flag));
        }
    }
}

pub use solid::Solid;
