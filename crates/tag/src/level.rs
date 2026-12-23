//! The courtyard. This list is the only description of the level: the runners collide with it and
//! the client draws it.
//!
//! Seen from above, -Z is north. Three tiers: the plaza (0 m), terraces (`T1`) on all four sides and
//! two islands in the middle, balconies (`T2`) above them. Ways that never touch the plaza:
//!
//! - `T1` ring: north, west (wall-run over the gap), south, east.
//! - `T1` cross: glass bridge north, canyon wall-run between the islands, stones south and east,
//!   glass bridge and free-standing wall west.
//! - `T2`: north, glass bridge south, east balcony, wall-run north, beam back. West and south-west
//!   balcony by the long bridge, down the long ramp.

use crate::Solids;
use netplay::{
    glam::{Quat, Vec3, vec3},
    solid::Solid,
};

/// ABI (`Kind`). What a solid is made of and how it is drawn.
pub mod kind {
    /// The ground: burns in Lava.
    pub const PLAZA: u8 = 0;
    pub const CONCRETE: u8 = 1;
    pub const STEEL: u8 = 2;
    pub const GLASS: u8 = 3;
}
use kind::{CONCRETE, GLASS, PLAZA, STEEL};

pub const HALF: f32 = 24.0;
pub const WALL: f32 = 14.0;
/// Terraces.
pub const T1: f32 = 3.0;
/// Balconies.
pub const T2: f32 = 6.5;
/// Of a stair flight.
pub const RISE: f32 = 0.25;
const TREAD: f32 = 0.4;

struct Plan {
    list: [Solid; crate::MAX_SOLIDS],
    len: usize,
}

impl Plan {
    fn put(&mut self, solid: Solid) {
        self.list[self.len] = solid;
        self.len += 1;
    }

    /// x, y and z, each from and to.
    fn add(&mut self, kind: u8, x: [f32; 2], y: [f32; 2], z: [f32; 2]) {
        let (min, max) = (vec3(x[0], y[0], z[0]), vec3(x[1], y[1], z[1]));
        self.put(Solid::span(min, max, kind, 0));
    }

    /// A flight that climbs from `foot` towards `dir` (a unit step along X or Z) by `height`.
    fn stairs(&mut self, foot: Vec3, dir: Vec3, width: f32, height: f32) {
        let steps = (height / RISE + 0.5) as usize;
        let side = vec3(dir.z, 0.0, dir.x).abs() * (width * 0.5);
        let end = foot + dir * (steps as f32 * TREAD);
        for i in 0..steps {
            let from = foot + dir * (i as f32 * TREAD) - side;
            let to = end + Vec3::Y * ((i + 1) as f32 * RISE) + side;
            self.put(Solid::span(from.min(to), from.max(to), CONCRETE, 0));
        }
    }

    /// A slab whose upper face goes from the middle of one edge to the middle of the other.
    fn ramp(&mut self, low: Vec3, high: Vec3, width: f32) {
        const THICK: f32 = 0.5;
        let along = high - low;
        let flat = vec3(along.x, 0.0, along.z);
        let side = flat.cross(Vec3::Y).normalize();
        let normal = side.cross(along).normalize();
        let rot = Quat::from_mat3(&netplay::glam::Mat3::from_cols(
            side,
            normal,
            side.cross(normal),
        ));
        let half = vec3(width, THICK, along.length()) * 0.5;
        let center = (low + high - normal * THICK) * 0.5;
        self.put(Solid::new(center, half, CONCRETE, 0).turned(rot));
    }

    /// A glass walkway between two steel girders.
    fn bridge(&mut self, x: [f32; 2], top: f32, z: [f32; 2]) {
        self.add(GLASS, x, [top - 0.2, top], z);
        let y = [top - 0.45, top - 0.2];
        if x[1] - x[0] > z[1] - z[0] {
            self.add(STEEL, x, y, [z[0], z[0] + 0.2]);
            self.add(STEEL, x, y, [z[1] - 0.2, z[1]]);
        } else {
            self.add(STEEL, [x[0], x[0] + 0.2], y, z);
            self.add(STEEL, [x[1] - 0.2, x[1]], y, z);
        }
    }

    fn outside(&mut self) {
        let (h, out) = (HALF, HALF + 1.0);
        self.add(PLAZA, [-out, out], [-1.0, 0.0], [-out, out]);
        let y = [0.0, WALL];
        self.add(CONCRETE, [-out, out], y, [-out, -h]);
        self.add(CONCRETE, [-out, out], y, [h, out]);
        self.add(CONCRETE, [-out, -h], y, [-h, h]);
        self.add(CONCRETE, [h, out], y, [-h, h]);
    }

    fn north(&mut self) {
        // a terrace on fins with a deep undercroft
        self.add(CONCRETE, [-24.0, 24.0], [2.5, T1], [-24.0, -17.0]);
        for i in 0..11 {
            let x = -20.2 + 4.0 * i as f32;
            // the flight up from the plaza is at 9..12
            if i != 7 {
                self.add(CONCRETE, [x, x + 0.4], [0.0, 2.5], [-18.6, -17.2]);
            }
        }
        self.stairs(vec3(10.5, 0.0, -12.2), Vec3::NEG_Z, 3.0, T1);
        // the balcony, its flight, and a roof on fins above
        self.add(CONCRETE, [-24.0, 10.0], [6.1, T2], [-24.0, -20.0]);
        self.stairs(vec3(15.6, T1, -22.75), Vec3::NEG_X, 2.5, T2 - T1);
        self.add(CONCRETE, [-24.0, 12.0], [10.6, 11.6], [-24.0, -17.5]);
        for i in 0..9 {
            let x = -20.2 + 4.0 * i as f32;
            self.add(CONCRETE, [x, x + 0.4], [T2, 10.6], [-24.0, -23.0]);
        }
    }

    fn west(&mut self) {
        for z in [[-17.0, -4.0], [5.0, 17.0]] {
            self.add(CONCRETE, [-24.0, -17.0], [2.5, T1], z);
            self.add(CONCRETE, [-24.0, -21.0], [0.0, 2.5], z);
            for i in 0..4 {
                let z = z[0] + 0.2 + i as f32 * (z[1] - z[0] - 0.8) / 3.0;
                self.add(CONCRETE, [-18.4, -17.2], [0.0, 2.5], [z, z + 0.4]);
            }
        }
        self.stairs(vec3(-12.2, 0.0, -14.0), Vec3::NEG_X, 3.0, T1);
        // a way out of the gap below the wall-run
        self.add(CONCRETE, [-20.0, -18.0], [0.0, 1.5], [-4.0, -2.0]);
        // the balcony turns the corner to the south
        self.add(CONCRETE, [-24.0, -17.0], [6.1, T2], [8.0, 24.0]);
        self.add(CONCRETE, [-19.0, -17.0], [T1, 4.75], [6.0, 8.0]);
        // a hanging volume over the wall-run
        self.add(CONCRETE, [-24.0, -20.0], [9.6, WALL], [-14.0, 3.0]);
    }

    fn south(&mut self) {
        self.add(CONCRETE, [-24.0, 24.0], [0.0, T1], [17.0, 24.0]);
        self.stairs(vec3(-12.0, 0.0, 12.2), Vec3::Z, 4.0, T1);
        self.ramp(vec3(13.0, 0.0, 7.0), vec3(13.0, T1, 17.0), 4.0);
        // the balcony and the long slope down
        self.add(CONCRETE, [-17.0, -4.0], [6.1, T2], [20.0, 24.0]);
        self.ramp(vec3(8.0, T1, 22.0), vec3(-4.0, T2, 22.0), 4.0);
        for i in 0..7 {
            let x = -20.2 + 2.6 * i as f32;
            self.add(CONCRETE, [x, x + 0.4], [9.6, WALL], [23.0, 24.0]);
        }
        self.add(CONCRETE, [2.5, 5.0], [0.0, 1.5], [15.0, 17.0]);
        // the tower
        self.add(CONCRETE, [19.0, 24.0], [T1, WALL], [19.0, 24.0]);
    }

    fn east(&mut self) {
        self.add(CONCRETE, [17.0, 24.0], [2.5, T1], [-17.0, 17.0]);
        self.add(CONCRETE, [19.5, 24.0], [0.0, 2.5], [-17.0, 17.0]);
        self.stairs(vec3(12.2, 0.0, -2.5), Vec3::X, 3.0, T1);
        // two balconies with a wall-run between them
        self.add(CONCRETE, [17.0, 24.0], [6.1, T2], [3.0, 13.0]);
        self.add(CONCRETE, [19.0, 24.0], [6.1, T2], [-21.0, -7.0]);
        self.add(CONCRETE, [18.0, 20.0], [T1, 4.75], [13.0, 15.0]);
        self.add(CONCRETE, [19.5, 21.5], [T1, 4.75], [-7.0, -5.0]);
        self.add(STEEL, [10.0, 19.0], [6.1, T2], [-20.9, -20.3]);
        for z in [3.4, 12.2] {
            self.add(CONCRETE, [17.2, 17.6], [T1, 6.1], [z, z + 0.4]);
        }
    }

    fn middle(&mut self) {
        // two islands and the canyon between them: walls on piers, open below
        self.add(CONCRETE, [-3.5, 3.5], [0.0, T1], [-11.0, -6.0]);
        self.add(CONCRETE, [-3.5, 3.5], [0.0, T1], [6.0, 11.0]);
        for x in [-2.6, 2.1] {
            self.add(CONCRETE, [x, x + 0.5], [2.4, 7.5], [-6.0, 6.0]);
            for z in [-4.0, 2.8] {
                self.add(CONCRETE, [x, x + 0.5], [0.0, 2.4], [z, z + 1.2]);
            }
        }
        self.add(CONCRETE, [3.5, 5.0], [0.0, 1.5], [-9.0, -7.0]);
        self.add(CONCRETE, [-5.0, -3.5], [0.0, 1.5], [7.0, 9.0]);
        // to the north terrace, and to the west one
        self.bridge([-1.2, 1.2], T1, [-17.0, -11.0]);
        self.bridge([-17.0, -3.5], T1, [-9.7, -7.3]);
        // stones to the south and the east
        self.add(CONCRETE, [-1.5, 1.5], [0.0, T1], [13.0, 15.0]);
        self.add(CONCRETE, [6.5, 8.5], [0.0, T1], [-9.5, -7.5]);
        self.add(CONCRETE, [11.5, 13.5], [0.0, 3.6], [-9.5, -7.5]);
        // a free-standing wall to the west terrace
        self.add(CONCRETE, [-14.5, -6.0], [2.4, 6.0], [6.6, 7.1]);
        for x in [-13.5, -8.2] {
            self.add(CONCRETE, [x, x + 1.2], [0.0, 2.4], [6.6, 7.1]);
        }
        // the bridges between the balconies; the long one has a gap over the south island
        self.bridge([-17.0, -2.0], T2, [8.3, 10.7]);
        self.bridge([2.0, 17.0], T2, [8.3, 10.7]);
        self.bridge([5.8, 8.2], T2, [-20.0, -4.0]);
        self.bridge([5.8, 8.2], T2, [0.0, 8.3]);
        self.add(STEEL, [6.75, 7.25], [6.1, T2], [-4.0, 0.0]);
        for x in [-2.4, 2.1] {
            self.add(STEEL, [x, x + 0.3], [T1, 6.05], [10.4, 10.7]);
        }
        for z in [-10.6, 3.0] {
            self.add(STEEL, [5.8, 6.1], [0.0, 6.05], [z, z + 0.3]);
        }
        // girders from wall to wall, out of reach
        for z in [-14.0, -2.0, 10.0] {
            self.add(STEEL, [-24.0, 24.0], [12.0, 12.5], [z, z + 0.3]);
        }
    }
}

pub fn courtyard() -> Solids {
    let mut plan = Plan {
        list: [Solid::default(); crate::MAX_SOLIDS],
        len: 0,
    };
    plan.outside();
    plan.north();
    plan.west();
    plan.south();
    plan.east();
    plan.middle();
    Solids::new(&plan.list[..plan.len])
}

/// Where a runner starts; all of them are on the terraces.
pub fn spawn(seat: usize) -> Vec3 {
    const AT: [[f32; 2]; 8] = [
        [0.0, 18.5],
        [-6.0, -18.5],
        [18.3, 0.0],
        [-20.0, -8.0],
        [5.0, -18.5],
        [-19.0, 11.0],
        [18.3, -12.0],
        [-8.0, 18.5],
    ];
    let [x, z] = AT[seat % 8];
    vec3(x, T1 + 0.01, z)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::movement::{HEIGHT, RADIUS};
    use netplay::solid::Capsule;

    #[test]
    fn spawns_are_free_and_stand_on_a_terrace() {
        let level = courtyard();
        for seat in 0..8 {
            let shape = Capsule {
                pos: spawn(seat) + Vec3::Y * (HEIGHT * 0.5),
                half: HEIGHT * 0.5 - RADIUS,
                radius: RADIUS,
            };
            assert_eq!(level.overlap(&shape, |_| false), None, "{seat}");
            let floor = level.ray(shape.pos, Vec3::NEG_Y, 1.0, |_| false).unwrap();
            assert_ne!(level.solids()[floor.solid].kind, PLAZA);
        }
    }

    #[test]
    fn nothing_is_thinner_than_20_cm() {
        for s in courtyard().solids() {
            assert!(s.half.min_element() > 0.0999, "{s:?}");
        }
    }
}
