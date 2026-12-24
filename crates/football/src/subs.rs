//! Substitutions: who waits to come on, the walk off, and what the computer changes.

use crate::World;
use crate::team::Setup;
use netplay::glam::Vec3;

pub fn exit(_: Vec3) -> Vec3 {
    Vec3::ZERO
}
pub fn holds(_: &World) -> bool {
    false
}
pub fn hurry(_: &mut World) {}
pub fn dead_ball(_: &mut World, _: &Setup) {}
pub fn run(_: &mut World) {}
