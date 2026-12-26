//! Tyre force from slip: one combined curve for both directions.

use crate::maths::sqrt;
use netplay::glam::Vec2;

/// What a kind of tyre can do. Part of a car's data sheet.
#[derive(Clone, Copy, Debug)]
pub struct Tyre {
    /// Slip ratio and slip angle (about radians) at the peak.
    pub peak: [f32; 2],
    /// Friction at the wheel's share of the weight, front and rear.
    pub mu: [f32; 2],
    /// Friction lost per multiple of that load above it.
    pub falloff: f32,
    /// Friction never falls below this share of `mu` by load.
    pub floor: f32,
    /// Grip left in a long slide relative to the peak.
    pub slide: f32,
}

/// Speed floor for the slips, m/s: keeps them finite at a standstill.
pub const MIN_SPEED: f32 = 3.0;

impl Tyre {
    /// Peak force under `load`; `rest` is the load at rest.
    pub fn grip(&self, axle: usize, load: f32, rest: f32) -> f32 {
        load * self.mu[axle] * (1.0 - self.falloff * (load / rest - 1.0)).clamp(self.floor, 1.05)
    }

    /// The force (x along, y across), the secant stiffness of the force along per unit of slip
    /// ratio, and the combined slip, 1 at the peak.
    pub fn force(&self, ratio: f32, angle: f32, grip: f32) -> (Vec2, f32, f32) {
        let n = Vec2::new(ratio / self.peak[0], angle / self.peak[1]);
        let s = sqrt(n.length_squared());
        let secant = if s < 1.0 {
            1.5 - 0.5 * s * s
        } else {
            let t = ((s - 1.0) / 2.5).min(1.0);
            (1.0 - (1.0 - self.slide) * t * t * (3.0 - 2.0 * t)) / s
        };
        (n * (grip * secant), grip * secant / self.peak[0], s)
    }
}

#[cfg(test)]
mod tests {
    use crate::sheet::FORMULA;

    #[test]
    fn the_curve_peaks_at_one_and_both_directions_share_it() {
        let t = FORMULA.tyre;
        let across = |s: f32| t.force(0.0, s * t.peak[1], 1.0).0.y;
        assert!((across(1.0) - 1.0).abs() < 1e-6 && across(0.5) < 1.0 && across(0.5) > 0.5);
        assert!((across(9.0) - t.slide).abs() < 1e-5);
        let (both, _, _) = t.force(t.peak[0], t.peak[1], 1.0);
        assert!(both.length() <= 1.0 + 1e-6 && both.x < 0.9);
    }

    #[test]
    fn more_load_gives_more_force_but_less_friction() {
        let t = FORMULA.tyre;
        assert!(t.grip(0, 4000.0, 2000.0) > t.grip(0, 2000.0, 2000.0));
        assert!(t.grip(0, 4000.0, 2000.0) < 2.0 * t.grip(0, 2000.0, 2000.0));
    }
}
