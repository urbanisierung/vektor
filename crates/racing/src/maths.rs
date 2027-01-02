//! Maths without std, the same bits everywhere.

pub fn sqrt(v: f32) -> f32 {
    libm::sqrtf(v.max(0.0))
}
pub fn atan2(y: f32, x: f32) -> f32 {
    libm::atan2f(y, x)
}
pub fn atan(v: f32) -> f32 {
    libm::atanf(v)
}
pub fn sin(v: f32) -> f32 {
    libm::sinf(v)
}
pub fn lerp(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}
/// 0 below `low`, 1 above `high`.
pub fn smooth(low: f32, high: f32, v: f32) -> f32 {
    let t = ((v - low) / (high - low)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
/// Value of a curve given as points with rising x; flat beyond its ends.
pub fn table(points: &[(f32, f32)], x: f32) -> f32 {
    let mut last = points[0];
    for p in points {
        if x <= p.0 {
            let span = p.0 - last.0;
            return if span > 0.0 {
                lerp(last.1, p.1, ((x - last.0) / span).max(0.0))
            } else {
                p.1
            };
        }
        last = *p;
    }
    last.1
}
