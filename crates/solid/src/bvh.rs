//! Nodes in depth-first order, one solid per leaf, walked without a stack.

use glam::Vec3;

use crate::{Hit, Solid};

/// Slack on every box, so rounding never culls what the narrow phase would hit.
pub const MARGIN: f32 = 0.01;

const INNER: usize = usize::MAX;

#[derive(Clone, Copy, Default)]
pub struct Node {
    min: Vec3,
    max: Vec3,
    /// The node after this subtree.
    skip: usize,
    solid: usize,
}

fn bounds(s: &Solid) -> (Vec3, Vec3) {
    let e = (s.rot * Vec3::X).abs() * s.half.x
        + (s.rot * Vec3::Y).abs() * s.half.y
        + (s.rot * Vec3::Z).abs() * s.half.z;
    (s.center - e, s.center + e)
}

/// Median split on the longest axis. `order` lists the solids of this subtree.
pub fn build(nodes: &mut [Node], solids: &[Solid], order: &mut [usize]) {
    fn split(nodes: &mut [Node], at: usize, solids: &[Solid], order: &mut [usize]) -> usize {
        let mut min = Vec3::INFINITY;
        let mut max = Vec3::NEG_INFINITY;
        let mut lo = Vec3::INFINITY;
        let mut hi = Vec3::NEG_INFINITY;
        for &i in order.iter() {
            let (a, b) = bounds(&solids[i]);
            min = min.min(a);
            max = max.max(b);
            lo = lo.min(solids[i].center);
            hi = hi.max(solids[i].center);
        }
        let mut next = at + 1;
        let solid = if order.len() == 1 {
            order[0]
        } else {
            let d = hi - lo;
            let axis = if d.x >= d.y && d.x >= d.z {
                0
            } else if d.y >= d.z {
                1
            } else {
                2
            };
            order.sort_unstable_by(|&a, &b| {
                solids[a].center[axis]
                    .total_cmp(&solids[b].center[axis])
                    .then(a.cmp(&b))
            });
            let (left, right) = order.split_at_mut(order.len() / 2);
            next = split(nodes, next, solids, left);
            next = split(nodes, next, solids, right);
            INNER
        };
        nodes[at] = Node {
            min,
            max,
            skip: next,
            solid,
        };
        next
    }
    if !order.is_empty() {
        split(nodes, 0, solids, order);
    }
}

/// A point moving from `from` by `delta * t`, against boxes grown by `grow`.
pub struct Path {
    from: Vec3,
    inv: Vec3,
    grow: Vec3,
}

impl Path {
    pub fn new(from: Vec3, delta: Vec3, grow: Vec3) -> Self {
        // huge rather than infinite, so that 0 * inv is never NaN
        let inv = |d: f32| if d.abs() > 1e-12 { 1.0 / d } else { 1e24 };
        Self {
            from,
            inv: Vec3::new(inv(delta.x), inv(delta.y), inv(delta.z)),
            grow,
        }
    }

    fn crosses(&self, node: &Node, max: f32) -> bool {
        let a = (node.min - self.grow - self.from) * self.inv;
        let b = (node.max + self.grow - self.from) * self.inv;
        a.min(b).max_element().max(0.0) <= a.max(b).min_element().min(max)
    }
}

/// The hit with the least `t`, the lowest index on a tie.
pub fn first(
    nodes: &[Node],
    path: &Path,
    max: f32,
    mut test: impl FnMut(usize) -> Option<Hit>,
) -> Option<Hit> {
    let mut best: Option<Hit> = None;
    let mut at = 0;
    while at < nodes.len() {
        let node = &nodes[at];
        if !path.crosses(node, best.map_or(max, |b| b.t)) {
            at = node.skip;
            continue;
        }
        if node.solid != INNER
            && let Some(hit) = test(node.solid)
            && best.is_none_or(|b| hit.t < b.t || (hit.t == b.t && hit.solid < b.solid))
        {
            best = Some(hit);
        }
        at += 1;
    }
    best
}

/// Every solid whose bounds meet the box from `min` to `max`.
pub fn touching(nodes: &[Node], min: Vec3, max: Vec3, mut visit: impl FnMut(usize)) {
    let mut at = 0;
    while at < nodes.len() {
        let node = &nodes[at];
        if node.min.cmpgt(max).any() || node.max.cmplt(min).any() {
            at = node.skip;
            continue;
        }
        if node.solid != INNER {
            visit(node.solid);
        }
        at += 1;
    }
}
