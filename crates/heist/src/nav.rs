//! Ways through the museum. Rooms are convex boxes and portals the openings between them, so a
//! shortest path over the portals is a list of straight legs, free except for furniture.

use crate::{
    World,
    level::{self, ATRIUM, Bounds, CHIMNEY, HATCH, MEZZANINE, PORTALS, ROOMS, VENTS},
    world::door,
};
use netplay::glam::Vec3;

/// The rovers' way upstairs, which is no portal of the building.
pub const RAMP: usize = PORTALS.len();
const NODES: usize = PORTALS.len() + 1;
/// The two ends of the ramp, on the floors.
const FOOT: Vec3 = Vec3::new(4.6, 0.4, 4.0);
const HEAD: Vec3 = Vec3::new(4.6, level::UPPER + 0.4, -12.6);
/// Extra metres for a way through glass that is still whole.
const GLASS_COST: f32 = 15.0;

/// What may be passed.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Options {
    /// Wheels: doors on the floor and the ramp, no vents, no galleries. Locked doors open.
    pub rover: bool,
    pub vents_only: bool,
    pub doors: bool,
    /// Plan through whole glass, at a price.
    pub glass: bool,
    /// Extra metres for crossing each room.
    pub danger: [f32; ROOMS.len()],
}

impl Default for Options {
    fn default() -> Self {
        Self {
            rover: false,
            vents_only: false,
            doors: true,
            glass: false,
            danger: [0.0; ROOMS.len()],
        }
    }
}

/// The portals to pass, in order.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Route {
    pub portals: [u8; NODES],
    pub len: usize,
    /// Metres, with the extras.
    pub cost: f32,
}

impl Route {
    pub fn first(&self) -> Option<usize> {
        (self.len > 0).then(|| usize::from(self.portals[0]))
    }
}

pub fn is_duct(room: usize) -> bool {
    (VENTS..CHIMNEY).contains(&room)
}

/// The room of `p`, or the nearest one for a point in an opening.
pub fn room_near(p: Vec3) -> usize {
    level::room_at(p).unwrap_or_else(|| {
        let apart = |r: &Bounds| p.distance_squared(p.clamp(r.min, r.max));
        (0..ROOMS.len())
            .min_by(|a, b| apart(&ROOMS[*a]).total_cmp(&apart(&ROOMS[*b])))
            .unwrap_or(ATRIUM)
    })
}

pub fn rooms_of(portal: usize) -> [usize; 2] {
    PORTALS.get(portal).map_or([ATRIUM, MEZZANINE], |p| p.rooms)
}

fn is_vent(portal: usize) -> bool {
    rooms_of(portal).into_iter().any(is_duct)
}

/// A front of glass: no door, on the floor plan between the atrium and a side room.
fn is_front(portal: usize) -> bool {
    PORTALS
        .get(portal)
        .is_some_and(|p| p.door.is_none() && !is_vent(portal) && !p.rooms.contains(&MEZZANINE))
}

/// The first broken pane in a front.
pub fn broken(world: &World, portal: usize) -> Option<Vec3> {
    let b = PORTALS.get(portal)?.bounds;
    (0..level::PANE_COUNT)
        .filter(|i| world.panes >> i & 1 != 0)
        .map(|i| level::pane(i).center())
        .find(|c| b.contains(*c))
}

/// Where a portal is, seen from `room`.
pub fn place(portal: usize, room: usize) -> Vec3 {
    match PORTALS.get(portal) {
        Some(p) => p.bounds.center(),
        None if room == MEZZANINE => HEAD,
        None => FOOT,
    }
}

/// What it costs to pass, None for a way that is shut.
fn toll(world: &World, portal: usize, opt: &Options) -> Option<f32> {
    let Some(p) = PORTALS.get(portal) else {
        return (opt.rover && !opt.vents_only).then_some(0.0);
    };
    let hatch = p.door == Some(HATCH);
    if hatch {
        return (!opt.rover && world.door(HATCH) == door::OPEN).then_some(0.0);
    }
    if opt.vents_only {
        return is_vent(portal).then_some(0.0);
    }
    if opt.rover {
        return (opt.doors && p.door.is_some()).then_some(0.0);
    }
    if let Some(d) = p.door {
        return (opt.doors && world.door(d) != door::LOCKED).then_some(0.0);
    }
    if is_front(portal) && broken(world, portal).is_none() {
        return opt.glass.then_some(GLASS_COST);
    }
    Some(0.0)
}

/// The shortest way from `from` in `start` to `to` in `goal`.
pub fn plan(
    world: &World,
    start: usize,
    from: Vec3,
    goal: usize,
    to: Vec3,
    opt: &Options,
) -> Option<Route> {
    let mut route = Route {
        portals: [0; NODES],
        len: 0,
        cost: from.distance(to),
    };
    if start == goal {
        return Some(route);
    }
    let tolls: [Option<f32>; NODES] = core::array::from_fn(|i| toll(world, i, opt));
    let mut dist = [f32::MAX; NODES];
    let mut prev = [u8::MAX; NODES];
    let mut done = [false; NODES];
    for i in 0..NODES {
        if let Some(t) = tolls[i]
            && rooms_of(i).contains(&start)
        {
            dist[i] = from.distance(place(i, start)) + t;
        }
    }
    let mut best = (f32::MAX, usize::MAX);
    loop {
        let mut at = usize::MAX;
        let mut low = best.0;
        for i in 0..NODES {
            if !done[i] && dist[i] < low {
                (at, low) = (i, dist[i]);
            }
        }
        if at == usize::MAX {
            break;
        }
        done[at] = true;
        let rooms = rooms_of(at);
        if rooms.contains(&goal) {
            let total = low + place(at, goal).distance(to);
            if total < best.0 {
                best = (total, at);
            }
        }
        for room in rooms {
            let danger = opt.danger.get(room).copied().unwrap_or(0.0);
            for next in 0..NODES {
                let Some(t) = tolls[next] else { continue };
                if done[next] || !rooms_of(next).contains(&room) {
                    continue;
                }
                let way = place(at, room).distance(place(next, room));
                // up or down the ramp
                let climb = if next == RAMP { 14.0 } else { 0.0 };
                let d = low + way + danger + t + climb;
                if d < dist[next] {
                    (dist[next], prev[next]) = (d, at as u8);
                }
            }
        }
    }
    let (cost, mut at) = best;
    if at == usize::MAX {
        return None;
    }
    let mut back = [0; NODES];
    let mut len = 0;
    while len < NODES {
        back[len] = at as u8;
        len += 1;
        if prev[at] == u8::MAX {
            break;
        }
        at = usize::from(prev[at]);
    }
    for i in 0..len {
        route.portals[i] = back[len - 1 - i];
    }
    (route.len, route.cost) = (len, cost);
    Some(route)
}

/// The room on the other side of `portal`.
pub fn beyond(portal: usize, room: usize) -> usize {
    let [a, b] = rooms_of(portal);
    if a == room { b } else { a }
}

/// Where to steer now to pass `portal` out of `room` without scraping the frame: on to its axis
/// first, then along it. `near` is true in and right before the opening.
pub fn through(world: &World, portal: usize, room: usize, pos: Vec3) -> (Vec3, bool) {
    let Some(p) = PORTALS.get(portal) else {
        return (pos, false);
    };
    let size = p.bounds.max - p.bounds.min;
    let a = size.min_position();
    let half = size[a] * 0.5;
    let next = beyond(portal, room);
    let mut centre = p.bounds.center();
    let side = (ROOMS[next].center()[a] - centre[a]).signum();
    // cross a wide opening where it is nearest
    let hole = is_front(portal).then(|| broken(world, portal)).flatten();
    if let Some(hole) = hole {
        centre = Vec3::new(centre.x, hole.y, hole.z);
    } else {
        for u in 0..3 {
            if u != a {
                let room_left = (size[u] * 0.5 - 0.6).max(0.0);
                centre[u] = pos[u].clamp(centre[u] - room_left, centre[u] + room_left);
            }
        }
        // over the rail of the mezzanine
        if p.door.is_none() && a == 2 && p.rooms.contains(&MEZZANINE) {
            centre.y = pos.y.clamp(5.7, 7.3);
        }
    }
    let mut lateral = pos - centre;
    let along = lateral[a] * side;
    lateral[a] = 0.0;
    let off = lateral.length();
    let narrow = (size.x + size.y + size.z - size.max_element() - size[a]) * 0.5 - 0.3;
    let tol = narrow.clamp(0.1, 0.45);
    let look = (1.2 - off * 4.0).max(0.0);
    let mut t = (along + look).clamp(-(half + 0.5), half + 0.9);
    if off > tol && along > -(half + 0.3) && along < half {
        // back out of the frame
        t = -(half + 0.5);
    }
    let mut target = centre;
    target[a] += side * t;
    (target, along > -(half + 1.2) && off < 1.5)
}

/// The rovers' own net of points, with legs that are clear of all furniture: where `plan` says
/// through which rooms, this says how to drive. x, z and whether upstairs.
pub const STOPS: [(f32, f32, bool); 44] = [
    // 0: the corridor
    (0.0, -13.3, false),
    (-15.0, -13.3, false),
    (15.0, -13.3, false),
    // 3: server room
    (-15.0, -10.6, false),
    (-15.8, -5.8, false),
    (-15.4, -0.8, false),
    (-14.0, -0.8, false),
    (-8.8, -5.7, false),
    // 8: lower west
    (-14.0, 1.0, false),
    (-10.2, 7.0, false),
    (-10.2, 9.0, false),
    (-8.5, 7.0, false),
    // 12: atrium
    (-5.8, 7.4, false),
    (-5.6, -5.7, false),
    (0.0, -10.4, false),
    (1.4, -5.6, false),
    (1.6, 2.8, false),
    (2.2, 7.4, false),
    (4.6, 4.4, false),
    (5.8, 7.4, false),
    (5.8, -5.8, false),
    // 21: vault
    (8.8, -5.8, false),
    (15.8, -5.8, false),
    (15.0, -10.6, false),
    (14.6, -0.9, false),
    (14.0, -0.8, false),
    // 26: lower east
    (8.8, 7.0, false),
    (11.0, 7.0, false),
    (11.6, 3.4, false),
    (14.0, 1.0, false),
    // 30: mezzanine and the rooms north of it
    (4.6, -12.8, true),
    (0.0, -13.3, true),
    (-9.0, -13.3, true),
    (-9.2, -8.5, true),
    (-9.6, -3.0, true),
    (-14.0, -0.8, true),
    (9.0, -13.3, true),
    (14.8, -13.3, true),
    (16.2, -8.8, true),
    (14.0, -0.8, true),
    // 40: upper galleries
    (-14.0, 1.0, true),
    (-16.2, 2.8, true),
    (-16.0, 9.0, true),
    (15.6, 4.0, true),
];

const LEGS: [(u8, u8); 46] = [
    (0, 1),
    (0, 2),
    (1, 3),
    (3, 4),
    (4, 5),
    (5, 6),
    (6, 8),
    (4, 7),
    (7, 13),
    (8, 9),
    (9, 10),
    (9, 11),
    (11, 12),
    (12, 17),
    (17, 16),
    (16, 15),
    (15, 14),
    (14, 0),
    (13, 15),
    (17, 18),
    (16, 18),
    (17, 19),
    (19, 26),
    (15, 20),
    (20, 21),
    (21, 22),
    (22, 23),
    (23, 2),
    (22, 24),
    (24, 25),
    (25, 29),
    (26, 27),
    (27, 28),
    (28, 29),
    (18, 30),
    (30, 31),
    (31, 32),
    (32, 33),
    (33, 34),
    (34, 35),
    (35, 40),
    (31, 36),
    (36, 37),
    (37, 38),
    (38, 39),
    (40, 41),
];
const MORE_LEGS: [(u8, u8); 2] = [(41, 42), (39, 43)];

pub fn stop(i: usize, y: f32) -> Vec3 {
    let (x, z, _) = STOPS[i.min(STOPS.len() - 1)];
    Vec3::new(x, y, z)
}

fn legs() -> impl Iterator<Item = (usize, usize)> {
    let all = LEGS.iter().chain(&MORE_LEGS);
    all.map(|(a, b)| (usize::from(*a), usize::from(*b)))
}

/// The stop after `from` on the shortest drive to `to`.
pub fn drive_on(from: usize, to: usize) -> usize {
    const N: usize = STOPS.len();
    if from >= N || to >= N || from == to {
        return to.min(N - 1);
    }
    // from the goal backwards, so that the answer is the neighbour of `from`
    let mut dist = [f32::MAX; N];
    let mut toward = [to; N];
    let mut done = [false; N];
    dist[to] = 0.0;
    for _ in 0..N {
        let open = (0..N).filter(|i| !done[*i] && dist[*i] < f32::MAX);
        let Some(at) = open.min_by(|a, b| dist[*a].total_cmp(&dist[*b])) else {
            break;
        };
        if at == from {
            break;
        }
        done[at] = true;
        for (a, b) in legs() {
            let next = match at {
                _ if at == a => b,
                _ if at == b => a,
                _ => continue,
            };
            let d = dist[at] + stop(at, 0.0).distance(stop(next, 0.0));
            if d < dist[next] {
                (dist[next], toward[next]) = (d, at);
            }
        }
    }
    toward[from]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::level::{ROVERS, TERMINALS, spawn};

    #[test]
    fn vents_alone_lead_from_every_start_to_every_terminal() {
        let world = World::closed();
        let opt = Options {
            vents_only: true,
            ..Options::default()
        };
        for seat in 0..4 {
            let from = spawn(seat).pos;
            for to in TERMINALS {
                let way = plan(&world, room_near(from), from, room_near(to), to, &opt);
                assert!(way.is_some(), "{seat} to {to}");
            }
        }
    }

    #[test]
    fn a_rover_has_a_way_to_every_ground_floor_room() {
        let world = World::closed();
        let opt = Options {
            rover: true,
            ..Options::default()
        };
        for rover in ROVERS {
            let from = rover.pos;
            for (room, bounds) in ROOMS.iter().enumerate().take(level::CORRIDOR + 1) {
                let way = plan(&world, room_near(from), from, room, bounds.center(), &opt);
                let way = way.expect("no way");
                for i in &way.portals[..way.len] {
                    assert!(usize::from(*i) != RAMP && !is_vent(usize::from(*i)));
                }
            }
            // and up the ramp
            let up = level::UPPER_EAST;
            assert!(plan(&world, room_near(from), from, up, ROOMS[up].center(), &opt).is_some());
        }
    }

    #[test]
    fn a_rover_can_drive_every_leg() {
        use crate::level::Part;
        let level = level::museum();
        let height = |i: usize| if STOPS[i].2 { level::UPPER + 0.5 } else { 0.5 };
        for (a, b) in legs() {
            if STOPS[a].2 != STOPS[b].2 {
                continue; // the ramp: `rover_climbs_the_ramp`
            }
            let (from, to) = (stop(a, height(a)), stop(b, height(b)));
            let ball = netplay::solid::Capsule {
                pos: from,
                half: 0.0,
                radius: 0.36,
            };
            let doors = |i| matches!(level::part(i), Part::Door(_));
            let hit = level.sweep(&ball, to - from, doors);
            assert!(hit.is_none(), "{a} to {b}: {:?}", hit.map(|h| h.point));
        }
        for i in 1..STOPS.len() {
            assert!(drive_on(0, i) != 0, "no drive to {i}");
        }
    }

    #[test]
    fn the_hatch_is_a_way_only_when_open() {
        let mut world = World::closed();
        let at = Vec3::new(0.0, 2.0, 0.0);
        let out = Vec3::new(0.0, 9.3, -7.6);
        let opt = Options::default();
        assert!(plan(&world, ATRIUM, at, CHIMNEY, out, &opt).is_none());
        world.set_door(HATCH, door::OPEN);
        assert!(plan(&world, ATRIUM, at, CHIMNEY, out, &opt).is_some());
    }
}
