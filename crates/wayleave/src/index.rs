//! Which things lie near a place: numbers in squares of 64 m.
use crate::PLAY;
use crate::maths::V2;

const SIZE: f32 = 64.0;
const SIDE: usize = 64;

#[derive(Clone, Default)]
pub struct Index(Vec<Vec<u32>>);

fn span(low: f32, high: f32) -> core::ops::RangeInclusive<usize> {
    let at = |v: f32| (((v + PLAY) / SIZE).max(0.0) as usize).min(SIDE - 1);
    at(low)..=at(high)
}
impl Index {
    fn squares(low: V2, high: V2) -> impl Iterator<Item = usize> {
        span(low.z, high.z).flat_map(move |j| span(low.x, high.x).map(move |i| j * SIDE + i))
    }
    pub fn add(&mut self, id: u32, low: V2, high: V2) {
        self.0.resize(SIDE * SIDE, Vec::new());
        for at in Self::squares(low, high) {
            self.0[at].push(id);
        }
    }
    pub fn remove(&mut self, id: u32, low: V2, high: V2) {
        for at in Self::squares(low, high) {
            if let Some(list) = self.0.get_mut(at) {
                list.retain(|&other| other != id);
            }
        }
    }
    /// Everything whose squares touch the box, each once, in rising order.
    pub fn near(&self, low: V2, high: V2) -> Vec<u32> {
        let mut out: Vec<u32> = Self::squares(low, high)
            .filter_map(|at| self.0.get(at))
            .flatten()
            .copied()
            .collect();
        out.sort_unstable();
        out.dedup();
        out
    }
}
