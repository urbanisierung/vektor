//! What the player can do. The page sends words; preview and deed go the same way through `City::plan`.
use crate::lots::Zone;
use crate::maths::{V2, v2};
use crate::transit::Wanted;

/// Why something can't be done. The page has a sentence for each.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Fault {
    Unknown = 1,
    Short = 2,
    Outside = 3,
    Water = 4,
    Steep = 5,
    Occupied = 6,
    Money = 7,
    NoRoad = 8,
    Nothing = 9,
    /// The scenario does not have it, or not yet.
    Locked = 10,
    /// Dearer than the council lets pass.
    Council = 11,
    /// No bank lends more.
    Credit = 12,
}

/// The first word is the number in brackets, the others follow in order; places are `f32` bits.
#[derive(Clone, Debug, PartialEq)]
pub enum Command {
    /// [1] kind of road, start, middle, end.
    Road { kind: u8, curve: [V2; 3] },
    /// [2] zone, then any number of places: every plot whose middle lies within `radius` of one of them.
    Zone {
        zone: Zone,
        radius: f32,
        places: Vec<V2>,
    },
    /// [3] place in the catalogue, where.
    Place { item: u8, at: V2 },
    /// [4] what stands or runs at a place.
    Remove { at: V2 },
    /// [5] zone, percent.
    Tax { zone: Zone, percent: f32 },
    /// [6] 0 stands, 1 to 3.
    Speed(u8),
    /// [15] question, answer: both from 0.
    Answer { question: u8, answer: u8 },
    /// [16] scenario, 0 for free play; then for free play the map, and 1 for a city without money worries. Everything there was is gone.
    Begin { scenario: u8, map: u32, rich: bool },
    /// [14] `How`, radius, metres, then the places of a stroke.
    Shape {
        how: How,
        radius: f32,
        metres: f32,
        stroke: Vec<V2>,
    },
    /// [13] 0 for a new line, else 1 + its number; then as in `Wanted`, places last.
    Line(Wanted),
    /// [10] service (`buildings::Service`, then the roads), percent: 50 to 150.
    Budget { of: u8, percent: f32 },
    /// [11] number in `POLICIES`, 1 in force.
    Policy { number: u8, on: bool },
    /// [12] 0, then the size: a place in `LOANS`.
    Loan { size: u8 },
    /// [12] 1, then the place among the loans that run: paid back at once.
    Repay { loan: u8 },
    /// [17] 0: no fires, storms, heat waves and floods but those of a scenario.
    Trouble(bool),
}

/// What a stroke does to the land. Under roads and buildings it stays as it is.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum How {
    /// Up by `metres` in the middle of the brush, nothing at its edge.
    Raise = 0,
    Lower = 1,
    /// As high as the land at the first place, `radius` to both sides, with banks.
    Level = 2,
    /// An even way from the height at the first place to that at the last.
    Slope = 3,
}

impl Command {
    pub fn from_words(words: &[u32]) -> Option<Self> {
        let f = |i: usize| {
            words
                .get(i)
                .copied()
                .map(f32::from_bits)
                .filter(|v| v.is_finite())
        };
        let p = |i: usize| Some(v2(f(i)?, f(i + 1)?));
        let n = |i: usize| words.get(i).map(|&w| w.min(255) as u8);
        Some(match words.first()? {
            1 => Self::Road {
                kind: n(1)?,
                curve: [p(2)?, p(4)?, p(6)?],
            },
            2 => Self::Zone {
                zone: Zone::from(n(1)?),
                radius: f(2)?.clamp(0.0, 200.0),
                places: (3..words.len().saturating_sub(1))
                    .step_by(2)
                    .filter_map(p)
                    .collect(),
            },
            3 => Self::Place {
                item: n(1)?,
                at: p(2)?,
            },
            4 => Self::Remove { at: p(1)? },
            5 => Self::Tax {
                zone: Zone::from(n(1)?),
                percent: f(2)?.clamp(0.0, 30.0),
            },
            6 => Self::Speed(n(1)?.min(3)),
            10 => Self::Budget {
                of: n(1)?,
                percent: f(2)?.clamp(50.0, 150.0),
            },
            11 => Self::Policy {
                number: n(1)?,
                on: n(2)? > 0,
            },
            12 => match n(1)? {
                0 => Self::Loan { size: n(2)? },
                1 => Self::Repay { loan: n(2)? },
                _ => return None,
            },
            17 => Self::Trouble(n(1)? > 0),
            13 => Self::Line(Wanted {
                line: (words.get(1)?.checked_sub(1)).map(|n| n as usize),
                kind: n(2)?,
                vehicles: n(3)?,
                fare: f(4)?,
                stops: (5..words
                    .len()
                    .saturating_sub(1)
                    .min(5 + 2 * crate::transit::MOST_STOPS))
                    .step_by(2)
                    .map(p)
                    .collect::<Option<_>>()?,
            }),
            15 => Self::Answer {
                question: n(1)?,
                answer: n(2)?,
            },
            16 => Self::Begin {
                scenario: n(1)?,
                map: words.get(2).copied().unwrap_or(1),
                rich: words.get(3) == Some(&1),
            },
            14 => Self::Shape {
                how: match n(1)? {
                    0 => How::Raise,
                    1 => How::Lower,
                    2 => How::Level,
                    3 => How::Slope,
                    _ => return None,
                },
                radius: f(2)?.clamp(8.0, 200.0),
                metres: f(3)?.clamp(0.0, 20.0),
                stroke: (4..words.len().saturating_sub(1).min(4 + 2 * 64))
                    .step_by(2)
                    .map(p)
                    .collect::<Option<_>>()?,
            },
            _ => return None,
        })
    }
}
