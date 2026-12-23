//! What there is to do. The texts are the page's; it knows a task by its `id`.
//! `TASKS` in packages/hudson-wasm/src/tasks.ts is the same list in the same order; its test compares them.

use crate::{HERON, KITE, WASP};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// Against the clock.
    Run,
    Landing,
    Errand,
    /// Flies by itself.
    Tour,
}

pub struct Task {
    pub id: &'static str,
    pub kind: Kind,
    /// Bits `1 << KITE` and so on: who can do it.
    pub machines: u8,
}

const K: u8 = 1 << KITE;
const H: u8 = 1 << HERON;
const W: u8 = 1 << WASP;

const fn task(id: &'static str, kind: Kind, machines: u8) -> Task {
    Task { id, kind, machines }
}

/// New ones go to the end: saves know them by index.
pub const TASKS: [Task; 13] = [
    task("bridge-run", Kind::Run, K | H | W),
    task("land-jfk", Kind::Landing, K),
    task("land-laguardia", Kind::Landing, K),
    task("land-newark", Kind::Landing, K),
    task("land-teterboro", Kind::Landing, K),
    task("land-east-river", Kind::Landing, H),
    task("land-upper-bay", Kind::Landing, H),
    task("land-heliport", Kind::Landing, W),
    task("land-roof", Kind::Landing, W),
    task("photo-sunset", Kind::Errand, K | H | W),
    task("parcel-pier", Kind::Errand, H | W),
    task("parcel-island", Kind::Errand, W),
    task("evening-tour", Kind::Tour, K | H | W),
];
