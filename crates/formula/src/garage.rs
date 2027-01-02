//! What the player may change on the car. Every number runs from -1 to 1, and 0 is the good middle.

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Garage {
    /// Brakes: 1 more at the front, -1 more at the rear.
    pub brakes: f32,
    /// The differential on entry and on the throttle: 1 locks more.
    pub entry: f32,
    pub exit: f32,
    /// Wings: 1 more downforce and more drag. The front one is `World::wing`.
    pub rear: f32,
    /// 1 higher over the ground.
    pub height: f32,
    /// 1 stiffer.
    pub springs: f32,
    /// 1 more fuel than the race needs, -1 less.
    pub fuel: f32,
}

/// Share of the brakes at the front, by the setting.
pub fn front_brakes(set: f32) -> f32 {
    0.565 + 0.05 * set
}
