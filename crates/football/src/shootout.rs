//! Penalties until one team has won.

use crate::World;
use crate::body::Want;
use crate::rules::Phase;
use crate::team::Setup;

pub fn begin(world: &mut World, _: &Setup) {
    world.enter(Phase::FullTime);
}
pub fn run(_: &mut World, _: &Setup) {}
pub fn want(_: &World, _: &Setup, _: usize) -> Want {
    Want::default()
}
