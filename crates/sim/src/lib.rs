//! Deterministic 60 Hz simulation shared by the server (native) and the client (Wasm).
//! No clocks, no randomness, no allocation, no std. Trig goes through glam's libm feature.
#![no_std]

pub mod bot;
pub mod car;
mod contact;
pub mod input;
pub mod level;
pub mod mode;
pub mod nav;
pub mod predict;
pub mod protocol;
pub mod tyre;
pub mod vehicle;
pub mod world;

pub use glam;

pub const TICK_HZ: u32 = 60;
pub const DT: f32 = 1.0 / TICK_HZ as f32;
pub const MAX_CARS: usize = 8;
pub const WHEELS: usize = 4;
