//! Measures of the pitch, metres. x runs from goal to goal, z across, y up; the origin is the centre spot.

/// From the centre to a goal line and to a touch line.
pub const HALF_LENGTH: f32 = 52.5;
pub const HALF_WIDTH: f32 = 34.0;
/// Goal: from its middle to the inside of a post, height of the bar's lower edge, radius of posts and bar, depth of the net.
pub const GOAL_HALF: f32 = 3.66;
pub const GOAL_HEIGHT: f32 = 2.44;
pub const POST: f32 = 0.06;
pub const NET_DEPTH: f32 = 2.0;
/// The penalty area: depth from the goal line, half its width; the goal area; the penalty spot.
pub const BOX_DEPTH: f32 = 16.5;
pub const BOX_HALF: f32 = 20.16;
pub const SMALL_DEPTH: f32 = 5.5;
pub const SMALL_HALF: f32 = 9.16;
pub const SPOT: f32 = 11.0;
/// What opponents keep away from a restart; the centre circle too.
pub const CIRCLE: f32 = 9.15;

/// Whether a place lies in the penalty area at the end `side` (-1 or 1 in x).
pub fn in_box(x: f32, z: f32, side: f32) -> bool {
    let deep = x * side;
    deep > HALF_LENGTH - BOX_DEPTH && deep < HALF_LENGTH && z.abs() < BOX_HALF
}
