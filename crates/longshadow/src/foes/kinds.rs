//! All numbers of the wardens. Metres, seconds, radians; moves in ticks.

use super::Kind;

/// Of a sign, the last ticks in which it no longer follows her.
pub const COMMITS: u16 = 13;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Shape {
    /// A sweep in front of it; a `low` one can be jumped.
    Arc { reach: f32, half: f32, low: bool },
    /// Down on the point it aims at.
    Spot { radius: f32 },
    /// Itself, as it drives on.
    Body,
    /// A wave over the ground, to be jumped.
    Ring { reach: f32 },
    /// Throws a ball.
    Bolt,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Move {
    /// The sign beforehand, the blow, and what it takes to get back up.
    pub wind: u16,
    pub hit: u16,
    pub rest: u16,
    /// How far away she has to be.
    pub near: f32,
    pub far: f32,
    pub shape: Shape,
    pub embers: u8,
    /// The parasol is no help.
    pub breaks: bool,
    /// Speed while it strikes.
    pub drive: f32,
    /// How far it throws her, see `Hero::strike_at`.
    pub force: f32,
}

const fn arc(reach: f32, half: f32, low: bool) -> Shape {
    Shape::Arc { reach, half, low }
}

const fn act(times: [u16; 3], range: [f32; 2], shape: Shape, embers: u8) -> Move {
    Move {
        wind: times[0],
        hit: times[1],
        rest: times[2],
        near: range[0],
        far: range[1],
        shape,
        embers,
        breaks: false,
        drive: 0.0,
        force: if embers > 1 { 1.7 } else { 1.0 },
    }
}
const fn drive(m: Move, drive: f32) -> Move {
    Move { drive, ..m }
}
const fn breaks(m: Move) -> Move {
    Move { breaks: true, ..m }
}

/// Indices of `MOVES` (`MoveKind` in packages/longshadow-wasm).
pub mod moves {
    pub const SWING: u8 = 0;
    pub const MOW: u8 = 1;
    pub const REACH: u8 = 2;
    pub const PECK: u8 = 3;
    pub const CHARGE: u8 = 4;
    pub const BUMP: u8 = 5;
    pub const THROW: u8 = 6;
    pub const FLAIL: u8 = 7;
    pub const SWAT: u8 = 8;
    pub const THRUST: u8 = 9;
    pub const SWEEP: u8 = 10;
    pub const DROP: u8 = 11;
    pub const RING: u8 = 12;
    pub const GRAB: u8 = 13;
    pub const SNUFF: u8 = 14;
    pub const FLASH: u8 = 15;
    pub const STAMP: u8 = 16;
    pub const ROLL: u8 = 17;
    pub const RAKE: u8 = 18;
    pub const HAUL: u8 = 19;
}

/// The first three numbers of each are `MOVES` in packages/longshadow-wasm, and a test compares them.
pub const MOVES: [Move; 20] = [
    drive(act([40, 10, 48], [0.0, 3.0], arc(3.2, 1.45, true), 1), 1.0),
    drive(act([48, 70, 66], [2.6, 6.5], arc(2.8, 1.2, true), 1), 3.6),
    act([28, 8, 56], [2.0, 4.8], arc(5.0, 0.3, false), 1),
    act([34, 6, 52], [0.0, 2.8], Shape::Spot { radius: 1.0 }, 1),
    breaks(drive(act([55, 170, 95], [5.0, 24.0], Shape::Body, 2), 9.5)),
    drive(act([26, 10, 40], [0.0, 2.6], arc(2.2, 1.0, false), 1), 3.0),
    act([50, 2, 70], [4.0, 45.0], Shape::Bolt, 1),
    act([26, 12, 46], [0.0, 2.6], arc(2.6, 3.2, false), 1),
    act([38, 9, 46], [0.0, 3.0], arc(3.1, 1.1, false), 1),
    drive(act([30, 8, 50], [2.0, 4.6], arc(3.4, 0.35, false), 1), 6.0),
    // The large ones.
    act([44, 16, 34], [0.0, 9.0], arc(8.0, 3.2, true), 1),
    breaks(act(
        [44, 6, 34],
        [0.0, 13.0],
        Shape::Spot { radius: 1.9 },
        1,
    )),
    act([50, 45, 40], [0.0, 12.0], Shape::Ring { reach: 13.0 }, 1),
    act([38, 10, 44], [0.0, 6.5], arc(6.5, 0.45, false), 1),
    act([54, 12, 90], [0.0, 9.0], Shape::Spot { radius: 1.3 }, 1),
    act([42, 10, 64], [0.0, 20.0], arc(18.0, 0.2, false), 1),
    act([34, 8, 44], [0.0, 4.2], arc(3.8, 3.2, false), 1),
    breaks(drive(act([62, 150, 60], [5.0, 40.0], Shape::Body, 2), 11.0)),
    breaks(act(
        [50, 8, 54],
        [3.5, 16.0],
        Shape::Spot { radius: 1.6 },
        2,
    )),
    act([42, 14, 74], [0.0, 7.0], arc(6.6, 1.5, true), 1),
];

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Spec {
    pub height: f32,
    pub radius: f32,
    /// On its round, and after her; 0 never leaves its place.
    pub walk: f32,
    pub run: f32,
    /// How fast it gets up to speed, m/s².
    pub quick: f32,
    /// Radians a second.
    pub turn: f32,
    /// How far it sees her in the light.
    pub see: f32,
    /// Light blows of the striker it stands.
    pub hits: f32,
    /// Light blows close together that stagger it.
    pub poise: f32,
    /// The distance it likes to fight at.
    pub stand: f32,
    pub moves: &'static [u8],
}

const NONE: Spec = Spec {
    height: 1.0,
    radius: 0.0,
    walk: 0.0,
    run: 0.0,
    quick: 1.0,
    turn: 0.0,
    see: 0.0,
    hits: 1.0,
    poise: 9.0,
    stand: 1.0,
    moves: &[],
};

/// By `Kind`; of the last see `BELLS`.
pub const SPECS: [Spec; Kind::Bell as usize + 1] = [
    NONE,
    // Mower: a little slower than Tam walks, and wide.
    Spec {
        height: 2.3,
        radius: 0.6,
        walk: 1.3,
        run: 4.0,
        quick: 8.0,
        turn: 2.6,
        see: 28.0,
        hits: 7.0,
        poise: 2.0,
        stand: 2.6,
        moves: &[moves::SWING, moves::MOW],
    },
    // Picker: faster than she walks, long arms, thin legs.
    Spec {
        height: 3.4,
        radius: 0.5,
        walk: 1.8,
        run: 5.4,
        quick: 14.0,
        turn: 4.0,
        see: 30.0,
        hits: 5.0,
        poise: 1.5,
        stand: 3.6,
        moves: &[moves::REACH, moves::PECK],
    },
    // Roller: iron in front. Let it run into something.
    Spec {
        height: 2.2,
        radius: 1.1,
        walk: 1.2,
        run: 2.6,
        quick: 5.0,
        turn: 1.5,
        see: 24.0,
        hits: 7.0,
        poise: 6.0,
        stand: 7.0,
        moves: &[moves::CHARGE, moves::BUMP],
    },
    // Crow-scarer: never leaves its place.
    Spec {
        height: 2.6,
        radius: 0.4,
        turn: 2.4,
        see: 45.0,
        hits: 3.0,
        poise: 1.0,
        stand: 0.0,
        moves: &[moves::THROW, moves::FLAIL],
        ..NONE
    },
    // Lampbearer: shade does nothing until the lamp is broken.
    Spec {
        height: 2.5,
        radius: 0.5,
        walk: 1.2,
        run: 3.6,
        quick: 8.0,
        turn: 2.8,
        see: 26.0,
        hits: 7.0,
        poise: 2.0,
        stand: 2.8,
        moves: &[moves::SWAT, moves::THRUST],
    },
    NONE,
];

const LARGE: Spec = Spec {
    height: 5.6,
    radius: 1.4,
    walk: 1.6,
    run: 3.4,
    quick: 6.0,
    turn: 1.6,
    see: 60.0,
    hits: 15.0,
    poise: 99.0,
    stand: 4.5,
    moves: &[],
};

/// By the hour of the bell; the first is the Escapement.
pub const BELLS: [Spec; 6] = [
    // The Escapement: stands in the middle of the works and moves only on the beat.
    Spec {
        height: 7.0,
        walk: 0.0,
        run: 0.0,
        moves: &[moves::SWEEP, moves::DROP, moves::RING],
        ..LARGE
    },
    // Six, the Topper: arms for the crowns of trees. It was made to put out lamps in the wood.
    Spec {
        moves: &[moves::GRAB, moves::STAMP],
        ..LARGE
    },
    // Nine, the Dipper: lifts water, drinks light.
    Spec {
        run: 2.6,
        moves: &[moves::HAUL, moves::STAMP],
        ..LARGE
    },
    // Noon, the Leveller: a roller as large as a house.
    Spec {
        height: 4.2,
        radius: 1.9,
        stand: 9.0,
        moves: &[moves::ROLL, moves::STAMP],
        ..LARGE
    },
    // Dusk, the Rake: strikes at shadows.
    Spec {
        height: 7.5,
        run: 2.4,
        stand: 8.0,
        moves: &[moves::STAMP, moves::RAKE],
        ..LARGE
    },
    // Midnight, the Sinker: digs in the dark by its own lamps.
    Spec {
        run: 3.0,
        moves: &[moves::HAUL, moves::DROP, moves::STAMP],
        ..LARGE
    },
];
