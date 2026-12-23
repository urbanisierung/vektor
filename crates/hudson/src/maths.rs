//! Maths without std, the same bits everywhere.

pub fn sqrt(v: f32) -> f32 {
    libm::sqrtf(v)
}
pub fn atan2(y: f32, x: f32) -> f32 {
    libm::atan2f(y, x)
}
pub fn asin(v: f32) -> f32 {
    libm::asinf(v.clamp(-1.0, 1.0))
}
pub fn exp(v: f32) -> f32 {
    libm::expf(v)
}
/// For numbers that fit into an i32.
pub fn floor(v: f32) -> f32 {
    let whole = v as i32 as f32;
    if whole > v { whole - 1.0 } else { whole }
}
/// 0 below `low`, 1 above `high`.
pub fn smooth(low: f32, high: f32, v: f32) -> f32 {
    let t = ((v - low) / (high - low)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
