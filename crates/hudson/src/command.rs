//! What the page tells the sim besides the controls: weather, places, tasks.

use netplay::glam::Vec3;

/// The air as `Weather` of the page describes it.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Weather {
    /// Where the air goes, metres per second, 300 m up.
    pub wind: Vec3,
    /// 0 steady, 1 rough.
    pub gusts: f32,
    /// Warm air rising over the city, 0..1.
    pub thermals: f32,
    /// Hour of the day, 0..24.
    pub hour: f32,
    /// Metres above the sea at which the low clouds begin and end, and the share of the sky that they cover.
    pub base: f32,
    pub top: f32,
    pub cover: f32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Command {
    /// Wind, gusts, thermals.
    Wind(Vec3, f32, f32),
    Hour(f32),
    /// Real controls instead of easy ones.
    Real(bool),
    /// Fly on from a place, nose towards a heading (radians clockwise from north).
    Put(Vec3, f32),
    /// Begin a task of `TASKS`; None ends the one that runs.
    Task(Option<u32>),
    /// Change into another machine, right here.
    Machine(u8),
    Autopilot(bool),
    /// The pilot has taken a picture.
    Picture,
    /// Where the low clouds begin and end, metres above the sea, and how much of the sky they cover, 0..1.
    Clouds(f32, f32, f32),
    /// Stand still on the ground, a roof or, for the Heron, the water: x and z, nose towards a heading, engine on or off.
    Stand(f32, f32, f32, bool),
    /// Start or stop the engine. The Wasp's only while it stands.
    Engine(bool),
    /// Put the flaps' lever at a share of its way.
    Flaps(f32),
    /// After `Put`: as if it had flown at this speed (m/s) for long, the flaps where their lever is.
    Settle(f32),
}

impl Command {
    /// Numbers of `CommandKind` in packages/hudson-wasm. None: unknown, or numbers that make no sense.
    pub fn from_raw(kind: u32, v: [f32; 4]) -> Option<Self> {
        let [a, b, c, d] = v;
        if !v.iter().all(|v| v.is_finite()) {
            return None;
        }
        Some(match kind {
            0 => Self::Wind(
                Vec3::new(a, 0.0, b).clamp_length_max(25.0),
                c.clamp(0.0, 1.0),
                d.clamp(0.0, 1.0),
            ),
            1 => Self::Hour(a.clamp(0.0, 24.0)),
            2 => Self::Real(a != 0.0),
            3 => Self::Put(
                Vec3::new(
                    a.clamp(-20_000.0, 20_000.0),
                    b.clamp(0.0, 4000.0),
                    c.clamp(-20_000.0, 20_000.0),
                ),
                d,
            ),
            4 => Self::Task((a >= 0.0).then_some(a as u32)),
            5 => Self::Machine((a.max(0.0) as u8).min(crate::WASP)),
            6 => Self::Autopilot(a != 0.0),
            7 => Self::Picture,
            8 => Self::Stand(
                a.clamp(-20_000.0, 20_000.0),
                b.clamp(-20_000.0, 20_000.0),
                c,
                d != 0.0,
            ),
            9 => Self::Engine(a != 0.0),
            10 => Self::Flaps(a.clamp(0.0, 1.0)),
            11 => Self::Settle(a.clamp(0.0, 80.0)),
            20 => Self::Clouds(
                a.clamp(0.0, 9000.0),
                b.clamp(0.0, 9000.0),
                c.clamp(0.0, 1.0),
            ),
            _ => return None,
        })
    }
}
