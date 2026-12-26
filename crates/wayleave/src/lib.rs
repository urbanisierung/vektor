//! Wayleave: a city that a player builds. One player, no server; deterministic, so that a list of commands is a replay.
//! Plan and contracts: docs/plan/wayleave/README.md. One module per part, each with one owner.
//! Places: metres, x east, z south, y above the water. The world is `2 * WORLD` a side, the player builds within `PLAY`.

pub mod buildings;
pub mod city;
pub mod command;
pub mod draw;
pub mod economy;
pub mod fields;
pub mod fleet;
pub mod growth;
pub mod index;
pub mod junctions;
pub mod land;
pub mod lots;
pub mod maps;
pub mod maths;
pub mod needs;
pub mod news;
pub mod policies;
pub mod relief;
pub mod roads;
pub mod scenario;
pub mod scenarios;
pub mod services;
pub mod traffic;
pub mod transit;
pub mod trouble;
pub mod undo;
pub mod ways;

pub use city::City;
pub use command::{Command, Fault, How};

/// Half the side of the world, and of the part that can be built on.
pub const WORLD: f32 = 4096.0;
pub const PLAY: f32 = 2048.0;
/// The picture is made anew in squares of this size.
pub const CHUNK: f32 = 256.0;
/// Chunks a side of the world.
pub const CHUNKS: usize = 32;
/// Steps of the sim to a day at speed 1; 60 steps a second.
pub const DAY: u32 = 60;
pub const MONTH: u32 = 30 * DAY;

/// The chunk at a place, inside the world.
pub fn chunk_of(x: f32, z: f32) -> usize {
    let at = |v: f32| (((v + WORLD) / CHUNK) as usize).min(CHUNKS - 1);
    at(z) * CHUNKS + at(x)
}
