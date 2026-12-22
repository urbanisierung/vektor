//! Tyre force from slip: one combined curve for both directions on a wet deck.

use glam::Vec2;

/// Slip ratio at peak longitudinal grip.
pub const PEAK_RATIO: f32 = 0.10;
/// Slip (lateral over longitudinal speed, about radians) at peak lateral grip.
pub const PEAK_ANGLE: f32 = 0.14;
/// Peak friction coefficient at rest load.
pub const MU: f32 = 0.97;
/// Friction lost per multiple of rest load above it, so weight transfer costs grip.
const LOAD_FALLOFF: f32 = 0.03;
/// Grip left in a long slide relative to the peak; flat enough that drifts stay catchable.
const SLIDE: f32 = 0.88;
/// Speed floor for the slip ratios, m/s: keeps them finite at a standstill.
pub const MIN_SPEED: f32 = 3.0;

/// Peak force available under `load`, with `rest` being the quarter weight.
pub fn grip(load: f32, rest: f32) -> f32 {
    load * MU * (1.0 - LOAD_FALLOFF * (load / rest - 1.0)).clamp(0.8, 1.05)
}

/// Force per unit of peak grip over normalized slip `s` (1 = peak).
fn curve(s: f32) -> f32 {
    if s < 1.0 {
        s * (1.5 - 0.5 * s * s)
    } else {
        let t = ((s - 1.0) / 2.0).min(1.0);
        1.0 - (1.0 - SLIDE) * t * t * (3.0 - 2.0 * t)
    }
}

/// Returns the force (x longitudinal, y lateral), the secant stiffness of the longitudinal
/// force per unit of slip ratio, and the normalized combined slip.
pub fn force(ratio: f32, angle: f32, grip: f32) -> (Vec2, f32, f32) {
    let n = Vec2::new(ratio / PEAK_RATIO, angle / PEAK_ANGLE);
    let s = n.length();
    // curve(s) / s, which tends to 1.5 at zero.
    let secant = if s < 1.0 {
        1.5 - 0.5 * s * s
    } else {
        curve(s) / s
    };
    (n * (grip * secant), grip * secant / PEAK_RATIO, s)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn curve_peaks_at_one_and_falls_off_gently() {
        let f = |a: f32| force(0.0, a * PEAK_ANGLE, 1.0).0.y;
        assert!((f(1.0) - 1.0).abs() < 1e-6 && f(0.5) < 1.0 && f(0.5) > 0.5);
        assert!((f(3.0) - SLIDE).abs() < 1e-6 && (f(10.0) - SLIDE).abs() < 1e-6);
        assert!((f(-2.0) + f(2.0)).abs() < 1e-6);
    }

    #[test]
    fn combined_slip_shares_the_friction_circle() {
        let (f, _, _) = force(PEAK_RATIO, PEAK_ANGLE, 1000.0);
        assert!(f.length() <= 1000.0 && f.x < 900.0 && f.y < 900.0);
    }
}
