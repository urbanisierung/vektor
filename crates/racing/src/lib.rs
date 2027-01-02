//! What every racing game shares: a car made of a data sheet, the road as a ribbon, walls and car
//! contacts, laps, the ideal line and computer drivers. No game rules, no names, no clock, no
//! allocation per tick; the same bits in server and browser.
//!
//! Metres, seconds, kilograms, radians. y is up; a car looks along its own -z, right is +x.

pub mod car;
pub mod contact;
pub mod driver;
pub mod fine;
pub mod laps;
pub mod line;
pub mod maths;
pub mod ribbon;
pub mod sheet;
pub mod tyre;

pub use car::{Car, Control, Weather};
pub use netplay::{DT, glam};
pub use ribbon::{Edge, Node, Ribbon, Spot, Surface};
pub use sheet::{FORMULA, ROAD, Sheet};
