//! Computer players. A bot gets the game, the building and its own memory, and gives back the
//! input a player would send. It plays fair: what it knows of the other side is what its own side
//! can see or hear. Deterministic: what looks random is a hash of the seat and the clock.

use crate::{
    HACKED, Heist, NODES, Phase, ROVERS, Role, SEATS, Solids, TERMINALS, TICK_HZ, TURRETS, button,
    level::{self, ATRIUM, CHIMNEY, HATCH, LASERS, PORTALS, ROOMS},
    nav::{self, Options},
    weapon::aim,
    world::door,
};
use core::f32::consts::{FRAC_PI_2, PI, TAU};
use netplay::{
    Input,
    glam::{Vec2, Vec3},
    solid::Capsule,
};

/// Ticks between two plans of a way.
const PLAN: u32 = 30;
/// Above the roof, under the open sky.
const OUT: Vec3 = Vec3::new(0.0, 9.4, -7.6);
/// How far noise carries.
const EARSHOT: f32 = 9.0;
const NOISY: f32 = 4.0;
/// A bot that wants to move and stays this long within a metre is stuck.
const STUCK: u32 = 5 * TICK_HZ;
const NONE: u8 = u8::MAX;
const DEG: f32 = PI / 180.0;

struct Manner {
    // drones
    speed: f32,
    /// Ticks in a guard's sight until a drone notices.
    notice: u16,
    /// Seconds in hiding.
    wait: f32,
    /// Seconds of looking out of a vent before leaving it.
    peek: f32,
    /// Chance to cloak when seen.
    cloak: f32,
    // guards
    react: u16,
    /// Radians.
    error: f32,
    /// Radians a second.
    turn: f32,
    lead: f32,
    /// Chance a second to fire an EMP at a good target.
    emp: f32,
    /// Two guards lean on each other, so each is slower and sloppier than one alone: `react` and
    /// `error` against three drones, and against four, which need less going easy on.
    pair: [(u16, f32); 2],
}

const MANNERS: [Manner; 3] = [
    Manner {
        speed: 4.2,
        notice: 15,
        wait: 5.0,
        peek: 22.0,
        cloak: 0.2,
        react: 42,
        error: 5.0 * DEG,
        turn: 90.0 * DEG,
        lead: 0.0,
        emp: 0.15,
        pair: [(84, 8.0 * DEG), (64, 7.0 * DEG)],
    },
    Manner {
        speed: 6.0,
        notice: 14,
        wait: 6.0,
        peek: 18.0,
        cloak: 0.75,
        react: 24,
        error: 2.5 * DEG,
        turn: 140.0 * DEG,
        lead: 0.6,
        emp: 0.35,
        pair: [(84, 8.0 * DEG), (52, 6.0 * DEG)],
    },
    Manner {
        speed: 6.7,
        notice: 9,
        wait: 2.0,
        peek: 12.0,
        cloak: 1.0,
        react: 15,
        error: 1.2 * DEG,
        turn: 200.0 * DEG,
        lead: 1.0,
        emp: 0.6,
        pair: [(45, 7.2 * DEG), (36, 4.8 * DEG)],
    },
];

/// What one bot remembers.
#[derive(Clone, Copy, Debug)]
struct Brain {
    // moving
    room: u8,
    yaw: u16,
    goal: Vec3,
    plan_at: u32,
    next: u8,
    plan_room: u8,
    /// A point to go round the furniture by.
    via: Option<Vec3>,
    anchor: Vec3,
    anchor_at: u32,
    shaking: u32,
    stuck_since: u32,
    stuck_at: Vec3,
    // drone
    target: u8,
    spot: Vec3,
    health: u8,
    fleeing: bool,
    hide: Vec3,
    wait_until: u32,
    /// The mouth of a vent it has looked out of, and until when.
    mouth: u8,
    peek_until: u32,
    /// Bits by node: seen to be crewed.
    crewed: u16,
    danger: [u8; ROOMS.len()],
    scares: u8,
    avoid: u8,
    // guard
    seen: [u16; SEATS],
    last_pos: [Vec3; SEATS],
    last_at: [u32; SEATS],
    error: Vec2,
    switch_at: u32,
    noise: Vec3,
    noise_at: u32,
    progress: [u8; TERMINALS],
    hot_at: [u32; TERMINALS],
    watched_at: [u32; TERMINALS],
    alarmed: bool,
    patrol: u8,
    patrol_until: u32,
    /// The stop a rover drives to.
    stop: u8,
}

impl Default for Brain {
    fn default() -> Self {
        Self {
            room: NONE,
            yaw: 0,
            goal: Vec3::ZERO,
            plan_at: 0,
            next: NONE,
            plan_room: NONE,
            via: None,
            anchor: Vec3::ZERO,
            anchor_at: 0,
            shaking: 0,
            stuck_since: 0,
            stuck_at: Vec3::ZERO,
            target: NONE,
            spot: Vec3::ZERO,
            health: 100,
            fleeing: false,
            hide: Vec3::ZERO,
            wait_until: 0,
            mouth: NONE,
            peek_until: 0,
            crewed: 0,
            danger: [0; ROOMS.len()],
            scares: 0,
            avoid: NONE,
            seen: [0; SEATS],
            last_pos: [Vec3::ZERO; SEATS],
            last_at: [0; SEATS],
            error: Vec2::ZERO,
            switch_at: 0,
            noise: Vec3::ZERO,
            noise_at: 0,
            progress: [0; TERMINALS],
            hot_at: [0; TERMINALS],
            watched_at: [0; TERMINALS],
            alarmed: false,
            patrol: 0,
            patrol_until: 0,
            stop: NONE,
        }
    }
}

/// The memory of all bots of a match.
#[derive(Clone, Copy, Debug, Default)]
pub struct Bots {
    brains: [Brain; SEATS],
    /// Ticks played, over all rounds, so that rounds differ.
    ticks: u32,
    left: u32,
    phase: Phase,
    stuck: u8,
}

impl Bots {
    /// Bits by seat: bots that could not move for five seconds, in this round.
    pub fn stuck(&self) -> u8 {
        self.stuck
    }

    fn clock(&mut self, game: &Heist) {
        if game.ticks_left != self.left || game.phase != self.phase {
            self.ticks = self.ticks.wrapping_add(1);
            let new_round =
                game.phase != self.phase && matches!(game.phase, Phase::Countdown | Phase::Lobby);
            if new_round {
                self.brains = [Brain::default(); SEATS];
                self.stuck = 0;
            }
            (self.left, self.phase) = (game.ticks_left, game.phase);
        }
    }

    pub(crate) fn drive(&mut self, game: &Heist, level: &Solids, seat: usize, skill: u32) -> Input {
        if seat >= SEATS {
            return Input::default();
        }
        self.clock(game);
        let manner = &MANNERS[(skill as usize).min(2)];
        let mind = Mind {
            game,
            level,
            seat,
            manner,
            now: self.ticks,
            seed: game.backstage.seed,
        };
        match game.roles[seat] {
            Role::None => Input::default(),
            Role::Drone => {
                // the drones tell each other where they were seen
                let mut team = 0;
                for s in 0..SEATS {
                    if game.roles[s] == Role::Drone {
                        team |= self.brains[s].crewed;
                    }
                }
                self.brains[seat].crewed = team;
                let mut others = 0_u32;
                for (s, brain) in self.brains.iter().enumerate() {
                    let t = brain.target;
                    if s != seat && game.flies(s) && usize::from(t) < TERMINALS {
                        others += 1 << (4 * t);
                    }
                }
                let brain = &mut self.brains[seat];
                let input = mind.drone(brain, others);
                if brain.stuck_since != 0 && self.ticks > brain.stuck_since + STUCK {
                    self.stuck |= 1 << seat;
                }
                input
            }
            Role::Security => {
                let brain = &mut self.brains[seat];
                let input = mind.guard(brain);
                if brain.stuck_since != 0 && self.ticks > brain.stuck_since + STUCK {
                    self.stuck |= 1 << seat;
                }
                input
            }
        }
    }
}

fn mix(mut v: u32) -> u32 {
    v ^= v >> 16;
    v = v.wrapping_mul(0x7feb_352d);
    v ^= v >> 15;
    v = v.wrapping_mul(0x846c_a68b);
    v ^ v >> 16
}

/// The yaw that faces along `way`.
fn yaw_of(way: Vec3) -> u16 {
    if way.x == 0.0 && way.z == 0.0 {
        return 0;
    }
    let turn = Vec2::new(-way.z, -way.x).to_angle() / TAU;
    (turn * 65536.0) as i32 as u16
}

fn pitch_of(way: Vec3) -> f32 {
    Vec2::new(Vec2::new(way.x, way.z).length(), way.y).to_angle()
}

fn pitch_raw(angle: f32) -> i16 {
    (angle / FRAC_PI_2 * 32767.0).clamp(-32767.0, 32767.0) as i16
}

/// Radians from `b` to `a` as raw yaws.
fn yaw_between(a: u16, b: u16) -> f32 {
    f32::from(a.wrapping_sub(b) as i16) * (TAU / 65536.0)
}

fn flat(v: Vec3) -> Vec3 {
    Vec3::new(v.x, 0.0, v.z)
}

fn around(angle: f32) -> Vec3 {
    let v = Vec2::from_angle(angle);
    Vec3::new(v.x, 0.0, v.y)
}

struct Mind<'a> {
    game: &'a Heist,
    level: &'a Solids,
    seat: usize,
    manner: &'a Manner,
    now: u32,
    seed: u32,
}

impl Mind<'_> {
    /// 0..1, the same for the same question.
    fn chance(&self, what: u32, when: u32) -> f32 {
        let v = mix(self.seed ^ mix(what.wrapping_mul(97) + self.seat as u32) ^ mix(when));
        (v >> 8) as f32 / (1 << 24) as f32
    }

    /// Whether a ball of `radius` can go from `a` to `b`; doors that open by themselves let it.
    fn free(&self, a: Vec3, b: Vec3, radius: f32) -> bool {
        let shape = Capsule {
            pos: a,
            half: 0.0,
            radius,
        };
        let world = &self.game.world;
        let open = |i| {
            world.open(i)
                || matches!(level::part(i), level::Part::Door(d)
                    if world.door(d as usize) != door::LOCKED)
        };
        self.level.sweep(&shape, b - a, open).is_none()
    }

    fn empty(&self, p: Vec3, radius: f32) -> bool {
        let shape = Capsule {
            pos: p,
            half: 0.0,
            radius,
        };
        self.level
            .overlap(&shape, |i| self.game.world.open(i))
            .is_none()
    }

    fn options(&self, b: &Brain) -> Options {
        Options {
            danger: core::array::from_fn(|r| f32::from(b.danger[r]) * 0.5),
            ..Options::default()
        }
    }

    /// Where to steer now on the way from `pos` to `goal`, and how fast it may be taken.
    fn waypoint(&self, b: &mut Brain, pos: Vec3, goal: Vec3) -> (Vec3, f32, bool) {
        if let Some(room) = level::room_at(pos) {
            b.room = room as u8;
        }
        let room = match usize::from(b.room) {
            r if r < ROOMS.len() => r,
            _ => nav::room_near(pos),
        };
        let goal_room = nav::room_near(goal);
        if b.plan_room != room as u8 || self.now >= b.plan_at || b.goal.distance(goal) > 0.5 {
            let opt = self.options(b);
            let world = &self.game.world;
            let way = nav::plan(world, room, pos, goal_room, goal, &opt).or_else(|| {
                // locked in: wait at the door
                let mut open = *world;
                (0..HATCH).for_each(|d| open.set_door(d, door::CLOSED));
                nav::plan(&open, room, pos, goal_room, goal, &opt)
            });
            b.next = way.and_then(|w| w.first()).map_or(NONE, |p| p as u8);
            if b.plan_room != room as u8 || b.goal.distance(goal) > 0.5 {
                b.via = None;
            }
            (b.plan_room, b.plan_at, b.goal) = (room as u8, self.now + PLAN, goal);
            let (target, tight) = self.leg(b, room, pos, goal);
            if !tight && b.via.is_none() && !nav::is_duct(room) {
                b.via = self.detour(room, pos, target);
            }
        }
        let (mut target, near) = self.leg(b, room, pos, goal);
        if let Some(via) = b.via {
            if pos.distance(via) < 0.6 {
                (b.via, b.plan_at) = (None, 0);
            } else if !near {
                target = via;
            }
        }
        let next = usize::from(b.next);
        let mut limit = f32::MAX;
        let vent = near && b.next != NONE && nav::rooms_of(next).into_iter().any(nav::is_duct);
        if vent {
            limit = 3.2;
        } else if near {
            limit = 4.5;
        }
        if nav::is_duct(room) {
            limit = limit.min(4.5);
            // along the middle of the duct until abreast of the way out
            let r = ROOMS[room];
            let long = (r.max - r.min).max_position();
            let mouth = if b.next != NONE && next < PORTALS.len() {
                PORTALS[next].bounds.center()
            } else {
                goal
            };
            if (mouth[long] - pos[long]).abs() > 0.3 {
                let mut mid = r.center();
                let off = {
                    let mut o = pos - mid;
                    o[long] = 0.0;
                    o.length()
                };
                let step = if off > 0.16 { 0.15 } else { 1.6 };
                mid[long] = mouth[long].clamp(pos[long] - step, pos[long] + step);
                target = mid;
            }
        }
        (target, limit, nav::is_duct(room) || near)
    }

    /// The next point on the planned way, and whether it is in or before an opening.
    fn leg(&self, b: &Brain, room: usize, pos: Vec3, goal: Vec3) -> (Vec3, bool) {
        if b.next == NONE {
            return (goal, false);
        }
        nav::through(&self.game.world, b.next.into(), room, pos)
    }

    /// Over, under or beside what stands between `pos` and `to`.
    fn detour(&self, room: usize, pos: Vec3, to: Vec3) -> Option<Vec3> {
        let radius = 0.33;
        let ahead = pos.lerp(to, (5.0 / pos.distance(to).max(5.0)).min(1.0));
        if self.free(pos, ahead, radius) {
            return None;
        }
        let r = ROOMS[room];
        let side = flat(to - pos).normalize_or_zero().cross(Vec3::Y);
        let mid = pos.lerp(to, 0.4);
        let mut best = (f32::MAX, None);
        let mut consider = |p: Vec3| {
            if !r.contains(p) || !self.free(pos, p, radius) {
                return;
            }
            let through = self.free(p, to, radius);
            let cost = pos.distance(p) + p.distance(to) + if through { 0.0 } else { 30.0 };
            if cost < best.0 {
                best = (cost, Some(p));
            }
        };
        for off in [-6.0, -4.0, -2.0, 2.0, 4.0, 6.0] {
            consider(mid + side * off);
            consider(pos + side * off);
        }
        for y in [r.min.y + 1.2, r.max.y - 0.45] {
            consider(Vec3::new(pos.x, y, pos.z));
            consider(Vec3::new(mid.x, y, mid.z));
        }
        best.1
    }

    /// A direction near `dir` that is free of furniture for `len` metres.
    fn deflect(&self, pos: Vec3, dir: Vec3, len: f32, radius: f32) -> Vec3 {
        if self.free(pos, pos + dir * len, radius) {
            return dir;
        }
        let side = if self.seat.is_multiple_of(2) {
            1.0
        } else {
            -1.0
        };
        let angle = Vec2::new(dir.x, dir.z).to_angle();
        for (turn, up) in [
            (0.0, 1.0),
            (0.6, 0.0),
            (-0.6, 0.0),
            (1.2, 0.0),
            (-1.2, 0.0),
            (1.9, 0.0),
            (-1.9, 0.0),
        ] {
            let way = around(angle + turn * side) * flat(dir).length().max(0.3);
            let way = (way + Vec3::Y * (dir.y + up)).normalize_or_zero();
            if self.free(pos, pos + way * len, radius) {
                return way;
            }
        }
        dir
    }

    /// Notices a bot that wants to move and does not.
    fn progress(&self, b: &mut Brain, pos: Vec3, moving: bool) {
        if !moving || self.game.phase != Phase::Playing {
            (b.anchor, b.anchor_at, b.stuck_since) = (pos, self.now, 0);
            return;
        }
        if b.stuck_since == 0 || pos.distance(b.stuck_at) > 1.0 {
            (b.stuck_at, b.stuck_since) = (pos, self.now);
        }
        if pos.distance(b.anchor) > 0.7 {
            (b.anchor, b.anchor_at) = (pos, self.now);
        } else if self.now > b.anchor_at + 90 {
            b.shaking = self.now + 40;
            (b.anchor_at, b.plan_at, b.plan_room) = (self.now, 0, NONE);
        }
    }
}

// The drones.
impl Mind<'_> {
    fn turret_views(&self, b: &Brain, p: Vec3) -> u32 {
        let mut score = 0;
        for (n, t) in level::TURRETS.iter().enumerate() {
            let way = p - t.pos;
            let reach = way.length() < 22.0
                && yaw_between(yaw_of(way), t.yaw).abs() < 195.0 * DEG
                && pitch_of(way) < 45.0 * DEG;
            if reach && self.game.clear(self.level, t.pos, p) {
                score += if b.crewed >> n & 1 != 0 { 6 } else { 1 };
            }
        }
        score
    }

    /// Where to hover by a terminal: covered, if there is such a place.
    fn hover_spot(&self, b: &Brain, terminal: usize) -> Vec3 {
        let at = level::TERMINALS[terminal];
        let room = nav::room_near(at);
        let mut best = (u32::MAX, at + Vec3::Y * 0.7);
        for k in 0..16 {
            let way = around((k % 8) as f32 * (TAU / 8.0));
            let p = at + way * 1.35 + Vec3::Y * if k < 8 { 0.1 } else { 0.9 };
            if level::room_at(p) != Some(room) || !self.empty(p, 0.45) {
                continue;
            }
            let score = self.turret_views(b, p) * 16
                + (mix(self.seed ^ (k + 31 * self.seat as u32 + self.now / 1024)) & 15);
            if score < best.0 {
                best = (score, p);
            }
        }
        best.1
    }

    /// The terminal to go for: near, begun and not taken by another.
    fn choose_terminal(&self, b: &Brain, others: u32, pos: Vec3) -> u8 {
        let start = nav::room_near(pos);
        let mut best = (f32::MAX, NONE);
        for (i, at) in level::TERMINALS.iter().enumerate() {
            let done = self.game.world.terminals[i];
            if done >= HACKED {
                continue;
            }
            let opt = self.options(b);
            let room = nav::room_near(*at);
            let way = nav::plan(&self.game.world, start, pos, room, *at, &opt);
            let mut cost = way.map_or(200.0, |w| w.cost);
            cost += 40.0 * (others >> (4 * i) & 15) as f32;
            cost -= 25.0 * f32::from(done) / f32::from(HACKED);
            cost += 14.0 * self.chance(1 + i as u32, self.seed ^ u32::from(b.scares));
            if b.avoid == i as u8 {
                cost += 30.0;
            }
            if cost < best.0 {
                best = (cost, i as u8);
            }
        }
        best.1
    }

    /// Somewhere nobody watches: into a vent, or behind something.
    fn hiding_place(&self, b: &Brain, pos: Vec3) -> Vec3 {
        let room = match usize::from(b.room) {
            r if r < ROOMS.len() => r,
            _ => nav::room_near(pos),
        };
        if nav::is_duct(room) {
            // further along, out of the line through the opening
            let r = ROOMS[room];
            let long = (r.max - r.min).max_position();
            let eye = (0..NODES)
                .find(|n| {
                    b.crewed >> n & 1 != 0 && self.game.clear(self.level, self.game.muzzle(*n), pos)
                })
                .map(|n| self.game.muzzle(n));
            if let Some(eye) = eye {
                for off in [1.2, -1.2, 2.4, -2.4, 4.0, -4.0] {
                    let mut p = r.center();
                    p[long] = pos[long] + off;
                    if r.contains(p)
                        && !self.game.clear(self.level, eye, p)
                        && self.free(pos, p, 0.29)
                    {
                        return p;
                    }
                }
            }
            return pos;
        }
        let mut best = (f32::MAX, pos);
        for (i, p) in PORTALS.iter().enumerate() {
            if !p.rooms.contains(&room) {
                continue;
            }
            let next = nav::beyond(i, room);
            if !nav::is_duct(next) {
                continue;
            }
            let size = p.bounds.max - p.bounds.min;
            let a = size.min_position();
            let mut inside = p.bounds.center();
            inside[a] += (ROOMS[next].center()[a] - inside[a]).signum() * 0.65;
            // past the opening, out of sight of whoever looks in
            let long = (ROOMS[next].max - ROOMS[next].min).max_position();
            if long != a {
                let way = (ROOMS[next].center()[long] - inside[long]).signum();
                inside[long] += way * 1.3;
            }
            let far = pos.distance(inside);
            if far < best.0 {
                best = (far, inside);
            }
        }
        // behind something, if that is much nearer
        let barred = |p: Vec3| {
            LASERS
                .iter()
                .any(|l| flat(p - p.clamp(l.min, l.max)).length() < 0.7)
        };
        let watcher = (0..NODES).find(|n| {
            b.crewed >> n & 1 != 0 && self.game.clear(self.level, self.game.muzzle(*n), pos)
        });
        if let Some(n) = watcher {
            let eye = self.game.muzzle(n);
            let floor = ROOMS[room].min.y;
            for far in [1.5, 3.0, 4.5] {
                if far + 3.0 >= best.0 {
                    break;
                }
                for k in 0..8 {
                    let mut p = pos + around(k as f32 * (TAU / 8.0)) * far;
                    for y in [pos.y, floor + 0.8] {
                        p.y = y;
                        if level::room_at(p) == Some(room)
                            && !barred(p)
                            && !self.game.clear(self.level, eye, p)
                            && self.free(pos, p, 0.3)
                        {
                            return p;
                        }
                    }
                }
            }
        }
        best.1
    }

    fn drone(&self, b: &mut Brain, others: u32) -> Input {
        let game = self.game;
        let me = game.drones[self.seat];
        let mut input = Input {
            yaw: b.yaw,
            ..Input::default()
        };
        if !game.flies(self.seat) || game.phase == Phase::Results {
            b.stuck_since = 0;
            return input;
        }
        let pos = me.pos;
        if b.health < me.health {
            b.health = me.health;
        }
        let hurt = me.health < b.health;
        b.health = me.health;
        if self.now.is_multiple_of(128) {
            b.danger.iter_mut().for_each(|d| *d = d.saturating_sub(1));
        }
        // who sees me, to know which nodes have someone behind them
        let mut watched = false;
        if me.seen > 0 || hurt {
            for n in 0..NODES {
                if game.guard_at(n).is_some() && game.sees(self.level, n, self.seat) {
                    b.crewed |= 1 << n;
                    watched = true;
                }
            }
        }
        let playing = game.phase == Phase::Playing;
        let open = game.world.door(HATCH) == door::OPEN;
        let hurry = game.ticks_left < 45 * TICK_HZ;

        if !open {
            let target = usize::from(b.target);
            // lie low after a job, until the heat is off and the cloak is back
            if target < TERMINALS && game.world.terminals[target] >= HACKED && !hurry {
                b.fleeing = true;
                b.hide = self.hiding_place(b, pos);
                (b.wait_until, b.plan_room, b.target) = (0, NONE, NONE);
            }
            let target = usize::from(b.target);
            if target >= TERMINALS || game.world.terminals[target] >= HACKED {
                b.target = self.choose_terminal(b, others, pos);
                if usize::from(b.target) < TERMINALS {
                    b.spot = self.hover_spot(b, b.target.into());
                }
            }
        } else {
            b.target = NONE;
        }
        let terminal = usize::from(b.target);
        let hacking = terminal < TERMINALS
            && pos.distance(level::TERMINALS[terminal]) < 1.95
            && level::room_at(pos) == Some(nav::room_near(level::TERMINALS[terminal]));
        let done = if terminal < TERMINALS {
            f32::from(game.world.terminals[terminal]) / f32::from(HACKED)
        } else {
            0.0
        };

        // trouble
        let noticed = hurt || u16::from(me.seen) >= self.manner.notice && watched;
        let way_out = open && level::room_at(pos).is_some_and(|r| r == ATRIUM && pos.y > 5.0);
        if playing && noticed && me.cloak == 0 {
            let cloaks = me.recharge == 0 && self.chance(3, self.now / 90) < self.manner.cloak;
            if cloaks {
                input.buttons |= button::SPECIAL;
            }
            let finish = hacking && done > if cloaks { 0.6 } else { 0.85 } && me.health > 34;
            if !(hurry || way_out || finish || b.fleeing) {
                b.fleeing = true;
                b.hide = self.hiding_place(b, pos);
                b.wait_until = 0;
                b.scares = b.scares.saturating_add(1);
                let room = nav::room_near(pos);
                if !nav::is_duct(room) {
                    b.danger[room] = b.danger[room].saturating_add(16).min(60);
                }
                if b.scares.is_multiple_of(3) {
                    (b.avoid, b.target) = (b.target, NONE);
                }
                b.plan_room = NONE;
            }
        }
        if b.fleeing {
            if b.wait_until == 0 && pos.distance(b.hide) < 0.5 {
                let secs = self.manner.wait * (0.6 + 0.8 * self.chance(4, self.now));
                b.wait_until = self.now + (secs * TICK_HZ as f32) as u32;
            }
            // and a hurt one waits for its cloak
            let ready = me.health == 100 || me.recharge < 120 || self.manner.cloak < 0.5;
            let over = b.wait_until != 0 && self.now >= b.wait_until && ready;
            // no hiding place after all
            let lost = b.wait_until == 0 && self.now > b.anchor_at + 400;
            if over || lost || hurry {
                b.fleeing = false;
                if usize::from(b.target) < TERMINALS {
                    b.spot = self.hover_spot(b, b.target.into());
                }
            }
        }

        let goal = if b.fleeing {
            b.hide
        } else if open {
            OUT
        } else if terminal < TERMINALS {
            b.spot
        } else {
            pos
        };
        // under the open hatch: straight up
        let under = open
            && !b.fleeing
            && level::room_at(pos) != Some(CHIMNEY)
            && flat(pos - OUT).length() < 0.4
            && pos.y > 6.0;
        let (target, limit, tight) = if under {
            (OUT, 4.0, true)
        } else {
            self.waypoint(b, pos, goal)
        };
        // look out of a vent before leaving it, and sit out an alarm
        let mut peeking = false;
        let next = usize::from(b.next);
        let room = usize::from(b.room);
        if playing
            && !hurry
            && !b.fleeing
            && nav::is_duct(room)
            && next < PORTALS.len()
            && !nav::is_duct(nav::beyond(next, room))
            && nav::beyond(next, room) != CHIMNEY
            && pos.distance(PORTALS[next].bounds.center()) < 1.8
        {
            if b.mouth != b.next {
                // careful once shots have been fired
                let shot =
                    (0..SEATS).any(|s| game.roles[s] == Role::Drone && game.drones[s].health < 100);
                let care = if shot { 1.0 } else { 0.4 };
                let secs = self.manner.peek * care * (0.4 + 1.2 * self.chance(13, self.now));
                (b.mouth, b.peek_until) = (b.next, self.now + (secs * TICK_HZ as f32) as u32);
            }
            let charging = me.recharge > 0 && me.cloak == 0 && self.manner.cloak > 0.5;
            let long = self.now < b.peek_until + 12 * TICK_HZ;
            peeking = self.now < b.peek_until || long && (charging || game.world.alert);
            if !peeking && me.recharge == 0 && self.chance(14, self.now / 60) < self.manner.cloak {
                input.buttons |= button::SPECIAL;
            }
        }

        // the atrium under watch: cross it unseen
        if playing
            && me.cloak == 0
            && me.recharge == 0
            && level::room_at(pos) == Some(ATRIUM)
            && (open && pos.distance(OUT) < 9.0 || b.crewed != 0 && b.scares > 1)
            && self.chance(5, self.now / 120) < self.manner.cloak
        {
            input.buttons |= button::SPECIAL;
        }

        let to = target - pos;
        let dist = to.length();
        let arriving = goal.distance(pos);
        let pace = self.manner.speed * if b.fleeing { 1.35 } else { 1.0 };
        let mut speed = pace.min(limit).min(0.3 + arriving * 2.2);
        if b.next == NONE && !b.fleeing && hacking && arriving < 0.3 {
            speed = 0.0;
        }
        let mut dir = to / dist.max(1e-3);
        if !tight && dist > 0.6 {
            dir = self.deflect(pos, dir, dist.min(1.7), 0.33);
        }
        // over the light barriers
        let mut over = None;
        for (i, beam) in LASERS.iter().enumerate() {
            if game.world.lasers >> i & 1 == 0 && i % 2 != 0 {
                continue;
            }
            let ahead = pos + flat(dir) * 1.6;
            let (lo, hi) = (beam.min - Vec3::splat(0.35), beam.max + Vec3::splat(0.35));
            let on =
                |p: Vec3| p.x > lo.x && p.x < hi.x && p.z > lo.z && p.z < hi.z && p.y > lo.y - 0.2;
            if (on(ahead) || on(pos.lerp(ahead, 0.5))) && pos.y < hi.y {
                over = Some(beam.max.y + 0.45);
            }
        }
        let mut want = dir * speed.min(dist * 6.0);
        // height is not tied to the way ahead
        want.y = (to.y * 4.0).clamp(-4.5, 4.5);
        if !tight {
            want.y = (want.y + dir.y * 2.0).clamp(-4.5, 4.5);
        }
        if let Some(height) = over {
            want.y = ((height - pos.y) * 5.0).clamp(-4.0, 4.5);
            if pos.y < height - 0.35 {
                want *= Vec3::new(0.35, 1.0, 0.35);
            }
        }
        if speed == 0.0 {
            want = (b.spot - pos) * 2.0;
        }
        if peeking {
            want = Vec3::ZERO;
        }
        // jink while in the sights
        if (b.fleeing || me.health < 100) && me.seen > 0 && !tight && self.manner.cloak > 0.5 {
            let t = self.now as f32 * 0.2 + self.seat as f32 * 2.0;
            let wave = Vec2::from_angle(t);
            want += flat(dir).cross(Vec3::Y) * wave.x * 3.5 + Vec3::Y * wave.y * 2.0;
        }
        let waiting = peeking || b.fleeing && b.wait_until != 0;
        let moving = playing && !waiting && !hacking && arriving > 1.5;
        self.progress(b, pos, moving && me.stunned == 0);
        if self.now < b.shaking {
            let k = (b.shaking / 40).wrapping_add(self.seat as u32);
            want = around(self.chance(6, k) * TAU) * 2.5;
            want.y = if self.chance(7, k) < 0.5 { -2.0 } else { 2.0 };
        }

        // keys: a heading that turns smoothly, sticks relative to it
        if flat(want).length() > 1.0 {
            let goal = yaw_of(want);
            let turn = yaw_between(goal, b.yaw).clamp(-6.0 * netplay::DT, 6.0 * netplay::DT);
            b.yaw = b.yaw.wrapping_add((turn / TAU * 65536.0) as i32 as u16);
        }
        input.yaw = b.yaw;
        let ahead = aim(b.yaw, 0);
        let right = ahead.cross(Vec3::Y);
        let stick = Vec2::new(want.dot(right), want.dot(ahead)) / 9.0;
        let stick = stick.clamp_length_max(1.0) * 127.0;
        (input.x, input.y) = (stick.x as i8, stick.y as i8);
        // the up key that brings the climb nearest to the wish
        let mut best = (f32::MAX, 0);
        for (lift, key) in [(0.0, 0), (5.0, button::UP), (-5.0, button::DOWN)] {
            let vy = me.vel.y + ((lift - me.vel.y) * 9.0).clamp(-20.0, 20.0) * netplay::DT;
            let off = (vy - want.y).abs();
            if off < best.0 {
                best = (off, key);
            }
        }
        input.buttons |= best.1;
        input
    }
}

/// Where a rover goes on its rounds, as stops of `nav`: in sight of the terminals and through the
/// rooms that the turrets do not cover. The first TERMINALS belong to the terminals.
const ROUNDS: [usize; 10] = [4, 22, 27, 42, 38, 0, 33, 43, 15, 10];

/// Something a guard wants to look at, and how much.
#[derive(Clone, Copy)]
struct Interest {
    at: Vec3,
    weight: f32,
}

const INTERESTS: usize = TERMINALS + SEATS + 2;

// The guards.
impl Mind<'_> {
    /// Sees, hears and remembers.
    fn listen(&self, b: &mut Brain, node: usize) {
        let game = self.game;
        for s in 0..SEATS {
            if game.sees(self.level, node, s) {
                b.seen[s] = b.seen[s].saturating_add(1);
                (b.last_pos[s], b.last_at[s]) = (game.drones[s].pos, self.now);
            } else if self.now > b.last_at[s] + 20 {
                b.seen[s] = 0;
            }
            let d = &game.drones[s];
            let loud = game.flies(s)
                && d.cloak == 0
                && d.vel.length() > NOISY
                && (0..NODES).any(|n| game.muzzle(n).distance(d.pos) < EARSHOT);
            if loud && self.now > b.noise_at + 45 {
                // roughly from there
                let k = self.now + s as u32;
                let off = around(self.chance(8, k) * TAU) * 2.0;
                (b.noise, b.noise_at) = (d.pos + off, self.now);
            }
        }
        for i in 0..TERMINALS {
            let done = game.world.terminals[i];
            if done > b.progress[i] {
                b.hot_at[i] = self.now;
            }
            b.progress[i] = done;
            if b.seen.iter().all(|s| *s == 0) {
                let way = level::TERMINALS[i] - game.muzzle(node);
                let gun = &game.guns[node];
                if way.dot(aim(gun.yaw, gun.pitch)) > 0.82 * way.length()
                    && game.clear(self.level, game.muzzle(node), level::TERMINALS[i])
                {
                    b.watched_at[i] = self.now;
                }
            }
        }
        if game.world.alert && !b.alarmed {
            // a light barrier tells where it was crossed
            for (i, beam) in LASERS.iter().enumerate() {
                let crossed = (0..SEATS).any(|s| {
                    let p = game.drones[s].pos;
                    game.flies(s) && p.distance(p.clamp(beam.min, beam.max)) < 0.5
                });
                if game.world.lasers >> i & 1 != 0 && crossed {
                    (b.noise, b.noise_at) = (beam.center(), self.now);
                }
            }
        }
        b.alarmed = game.world.alert;
    }

    fn interests(&self, b: &Brain) -> [Interest; INTERESTS] {
        let mut list = [Interest {
            at: Vec3::ZERO,
            weight: 0.0,
        }; INTERESTS];
        let open = self.game.world.door(HATCH) == door::OPEN;
        let fresh = |at: u32, secs: u32| {
            let age = self.now.wrapping_sub(at);
            let span = secs * TICK_HZ;
            if at == 0 || age >= span {
                0.0
            } else {
                1.0 - age as f32 / span as f32
            }
        };
        for (i, at) in level::TERMINALS.iter().enumerate() {
            let done = self.game.world.terminals[i];
            let mut weight = 0.0;
            if done < HACKED && !open {
                let stale = self.now.wrapping_sub(b.watched_at[i]) as f32 / (20 * TICK_HZ) as f32;
                weight = 0.6 + stale.min(1.5) + f32::from(done) / f32::from(HACKED) * 2.0;
                weight += 14.0 * fresh(b.hot_at[i], 5);
            }
            list[i] = Interest {
                at: *at + Vec3::Y * 0.4,
                weight,
            };
        }
        for s in 0..SEATS {
            if self.game.flies(s) {
                list[TERMINALS + s] = Interest {
                    at: b.last_pos[s],
                    weight: 10.0 * fresh(b.last_at[s], 6),
                };
            }
        }
        list[TERMINALS + SEATS] = Interest {
            at: b.noise,
            weight: 5.0 * fresh(b.noise_at, 5),
        };
        list[TERMINALS + SEATS + 1] = Interest {
            at: Vec3::new(0.0, 7.3, -7.6),
            weight: if open { 30.0 } else { 0.0 },
        };
        list
    }

    fn covers(&self, node: usize, at: Vec3) -> f32 {
        let eye = self.game.muzzle(node);
        let way = at - eye;
        let far = way.length();
        let mount = &level::TURRETS[node];
        let pitch = pitch_of(way);
        let reach = far < 21.0
            && far > 0.5
            && yaw_between(yaw_of(way), mount.yaw).abs() < 170.0 * DEG
            && (-85.0 * DEG..25.0 * DEG).contains(&pitch);
        if !reach {
            return 0.0;
        }
        let mut seen = 0.0;
        for off in [Vec3::X, Vec3::NEG_X, Vec3::Z, Vec3::NEG_Z, Vec3::Y] {
            seen += f32::from(u8::from(self.game.clear(self.level, eye, at + off * 0.9)));
        }
        seen / 5.0 * (1.3 - far / 40.0)
    }

    /// The free turret that sees the most of what matters.
    fn best_turret(&self, list: &[Interest], node: usize) -> usize {
        let score = |n: usize| {
            list.iter()
                .filter(|i| i.weight > 0.05)
                .map(|i| i.weight * self.covers(n, i.at))
                .sum::<f32>()
        };
        let current = if node < TURRETS {
            score(node) * 1.25 + 0.3
        } else {
            0.0
        };
        let mut best = (current, node);
        for n in 0..TURRETS {
            if n == node || self.game.guard_at(n).is_some() {
                continue;
            }
            let s = score(n) * (0.85 + 0.3 * self.chance(9 + n as u32, self.now / 256));
            if s > best.0 {
                best = (s, n);
            }
        }
        best.1
    }

    fn guards(&self) -> usize {
        let roles = self.game.roles.iter();
        roles.filter(|r| **r == Role::Security).count()
    }

    /// With two guards, the one in the later seat drives.
    fn drives(&self) -> bool {
        let last = self.game.roles.iter().rposition(|r| *r == Role::Security);
        self.guards() > 1 && last == Some(self.seat)
    }

    /// The stop to start from: the nearest with a clear way to it.
    fn nearest_stop(&self, pos: Vec3) -> usize {
        let upstairs = pos.y > 2.3;
        let mut best = (f32::MAX, 0);
        for (i, stop) in nav::STOPS.iter().enumerate() {
            if stop.2 != upstairs {
                continue;
            }
            let at = nav::stop(i, pos.y + 0.15);
            let mut far = at.distance(pos + Vec3::Y * 0.15);
            if far < best.0 && !self.free(pos + Vec3::Y * 0.15, at, 0.3) {
                far += 40.0;
            }
            if far < best.0 {
                best = (far, i);
            }
        }
        best.1
    }

    /// Steers the rover on its rounds.
    fn patrol(&self, b: &mut Brain, rover: usize) -> (i8, i8) {
        let r = &self.game.rovers[rover];
        let pos = r.pos;
        // to what is going on, else on round
        let fresh = |i: usize| b.hot_at[i] != 0 && self.now < b.hot_at[i] + 6 * TICK_HZ;
        let hot = (0..TERMINALS)
            .filter(|i| fresh(*i))
            .max_by_key(|i| b.hot_at[*i]);
        let mut spot = usize::from(b.patrol) % ROUNDS.len();
        // one thing at a time: stay with it while it is hot
        if let Some(i) = hot
            && !(spot < TERMINALS && fresh(spot))
        {
            spot = i;
            b.patrol = i as u8;
            b.patrol_until = self.now + 8 * TICK_HZ;
        } else if self.now >= b.patrol_until {
            spot = (mix(self.seed ^ self.now ^ 0x51ab) as usize) % ROUNDS.len();
            b.patrol = spot as u8;
            b.patrol_until = self.now + 25 * TICK_HZ;
        }
        if usize::from(b.stop) >= nav::STOPS.len() {
            b.stop = self.nearest_stop(pos) as u8;
        }
        let mut at = usize::from(b.stop);
        if flat(pos - nav::stop(at, 0.0)).length() < 0.8 {
            if at == ROUNDS[spot] {
                b.stuck_since = 0;
                (b.anchor, b.anchor_at) = (pos, self.now);
                return (0, 0);
            }
            at = nav::drive_on(at, ROUNDS[spot]);
            b.stop = at as u8;
        }
        let to = flat(nav::stop(at, 0.0) - pos);
        let near = to.length();
        let dir = to.normalize_or_zero();
        let ahead = flat(r.rot * Vec3::NEG_Z).normalize_or_zero();
        let angle = Vec2::new(dir.dot(ahead), dir.dot(ahead.cross(Vec3::Y))).to_angle();
        let mut x = (angle * 2.5).clamp(-1.0, 1.0);
        // turn first, and slow near the point, or it only circles it
        let mut y = if angle.abs() > if near < 2.0 { 0.4 } else { 0.9 } {
            0.0
        } else {
            (0.08 + near * 0.13).min(0.65)
        };
        // turning on the spot takes a moment and is no standstill
        if y == 0.0 {
            b.anchor_at = self.now;
        }
        self.progress(b, pos, true);
        if self.now < b.shaking {
            (x, y) = (if b.shaking % 80 < 40 { 0.8 } else { -0.8 }, -0.8);
            b.stop = NONE;
        }
        ((x * 127.0) as i8, (y * 127.0) as i8)
    }

    fn guard(&self, b: &mut Brain) -> Input {
        let game = self.game;
        let me = game.operators[self.seat];
        let node = usize::from(me.node).min(NODES - 1);
        let gun = game.guns[node];
        let eye = game.muzzle(node);
        let manner = self.manner;
        let mut input = Input {
            yaw: gun.yaw,
            pitch: gun.pitch,
            ..Input::default()
        };
        if game.phase == Phase::Results {
            b.stuck_since = 0;
            return input;
        }
        let playing = game.phase == Phase::Playing;
        let (react, error) = if self.guards() > 1 {
            let drones = self.game.roles.iter().filter(|r| **r == Role::Drone);
            manner.pair[usize::from(drones.count() > 3)]
        } else {
            (manner.react, manner.error)
        };
        self.listen(b, node);

        // the nearest drone that has been looked at long enough
        let mut target: Option<usize> = None;
        for s in 0..SEATS {
            if b.seen[s] >= react
                && b.last_at[s] == self.now
                && target.is_none_or(|t| eye.distance(b.last_pos[s]) < eye.distance(b.last_pos[t]))
            {
                target = Some(s);
            }
        }
        let glimpse = (0..SEATS).find(|s| b.seen[*s] > 0);

        // the aim error wanders
        let spell = self.now / 24;
        let wish = Vec2::new(self.chance(10, spell), self.chance(11, spell)) * 2.0 - Vec2::ONE;
        b.error = b.error.lerp(wish * error * 1.3, 0.08);

        // switching nodes
        let rover_guard = self.drives();
        if target.is_none() && glimpse.is_none() && self.now >= b.switch_at && playing {
            let list = self.interests(b);
            let next = if rover_guard {
                let free = (TURRETS..NODES).find(|n| game.guard_at(*n).is_none());
                if node < TURRETS {
                    free.unwrap_or(node)
                } else {
                    node
                }
            } else {
                self.best_turret(&list, node)
            };
            b.switch_at = self.now + TICK_HZ * 3 / 2;
            if next != node && game.guard_at(next).is_none() {
                b.switch_at = self.now + 3 * TICK_HZ;
                let gun = game.guns[next];
                return Input {
                    yaw: gun.yaw,
                    pitch: gun.pitch,
                    buttons: (next as u16 + 1) << button::NODE_SHIFT,
                    ..Input::default()
                };
            }
        }

        // where to look
        let mut fire_at = None;
        let want = if let Some(s) = target.or(glimpse) {
            let drone = &game.drones[s];
            let seen_now = b.last_at[s] == self.now;
            let mut at = b.last_pos[s];
            if seen_now {
                // the laser takes a fifth of a second
                at += drone.vel * 0.2 * manner.lead;
                if target == Some(s) {
                    fire_at = Some((s, at));
                }
            }
            at - eye
        } else {
            let list = self.interests(b);
            let best = list
                .iter()
                .filter(|i| i.weight > 0.3)
                .map(|i| {
                    let off = aim(gun.yaw, gun.pitch).dot((i.at - eye).normalize_or_zero());
                    let score = i.weight * self.covers_from(node, i.at) * (1.5 + off);
                    (score, i.at)
                })
                .filter(|(score, _)| *score > 0.0)
                .max_by(|a, b| a.0.total_cmp(&b.0));
            // and sweep to and fro around it
            let turn = ((self.now + 200 * self.seat as u32) % 360) as f32 / 360.0;
            let swing = ((turn * 2.0 - 1.0).abs() - 0.5) * 60.0 * DEG;
            let base = match best {
                Some((_, at)) => at - eye,
                None if node < TURRETS => aim(level::TURRETS[node].yaw, pitch_raw(-30.0 * DEG)),
                None => flat(game.rovers[node - TURRETS].rot * Vec3::NEG_Z),
            };
            let yaw = yaw_of(base).wrapping_add((swing / TAU * 65536.0) as i32 as u16);
            aim(yaw, pitch_raw(pitch_of(base)))
        };
        let want_yaw = yaw_of(want);
        let want_pitch = pitch_of(want) + if target.is_some() { b.error.y } else { 0.0 };
        let want_yaw = if target.is_some() {
            want_yaw.wrapping_add((b.error.x / TAU * 65536.0) as i32 as u16)
        } else {
            want_yaw
        };
        let step = manner.turn * netplay::DT;
        let step = if target.or(glimpse).is_some() {
            step
        } else {
            step * 0.5
        };
        let turn = if node < TURRETS {
            // never through the back of the gimbal
            let mount = level::TURRETS[node].yaw;
            let limit = 160.0 * DEG;
            let now = yaw_between(gun.yaw, mount);
            yaw_between(want_yaw, mount).clamp(-limit, limit) - now
        } else {
            yaw_between(want_yaw, gun.yaw)
        };
        let turn = turn.clamp(-step, step);
        input.yaw = gun.yaw.wrapping_add((turn / TAU * 65536.0) as i32 as u16);
        let now = f32::from(gun.pitch) / 32767.0 * FRAC_PI_2;
        input.pitch = pitch_raw(now + (want_pitch - now).clamp(-step, step));

        if let Some((s, at)) = fire_at
            && playing
        {
            let way = at - eye;
            let far = way.length().max(1.0);
            let aimed = aim(want_yaw, pitch_raw(want_pitch));
            let close = aim(input.yaw, input.pitch).dot(aimed);
            // within about the size of the drone
            let slack = 0.3 / far + 0.01;
            if close > 1.0 - slack * slack * 0.5 {
                input.buttons |= button::FIRE;
                let drone = &game.drones[s];
                let cluster = (0..SEATS)
                    .any(|o| o != s && b.seen[o] > 0 && drone.pos.distance(b.last_pos[o]) < 2.0);
                let good = drone.vel.length() < 2.0 || cluster;
                if gun.emp == 0
                    && good
                    && drone.stunned == 0
                    && self.chance(12, self.now / 60) < manner.emp
                {
                    input.buttons |= button::SPECIAL;
                }
            }
        }

        if node >= TURRETS && node - TURRETS < ROVERS {
            let (x, y) = if playing {
                self.patrol(b, node - TURRETS)
            } else {
                (0, 0)
            };
            // stop to shoot
            (input.x, input.y) = if target.is_some() { (0, 0) } else { (x, y) };
            if target.is_some() {
                b.stuck_since = 0;
            }
        }
        input
    }

    /// How well the present node could look at `at`.
    fn covers_from(&self, node: usize, at: Vec3) -> f32 {
        if node < TURRETS {
            self.covers(node, at)
        } else {
            let eye = self.game.muzzle(node);
            let near = eye.distance(at) < 18.0;
            f32::from(u8::from(near && self.game.clear(self.level, eye, at)))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{ROUND_TICKS, drone::Drone, level::Mount, rules::COUNTDOWN_TICKS};
    use netplay::{Game, MAX_SEATS, Turn};

    struct Play {
        level: Solids,
        game: Heist,
        bots: Bots,
        tick: u32,
    }

    impl Play {
        fn new(players: usize, options: u32, seed: u32) -> Self {
            let level = Heist::level();
            let mut game = Heist::new(seed, options);
            (0..players).for_each(|s| game.join(&level, s));
            Self {
                level,
                game,
                bots: Bots::default(),
                tick: 0,
            }
        }

        /// One tick; `who` says which seats play.
        fn step(&mut self, who: impl Fn(Role) -> bool) -> [Input; MAX_SEATS] {
            let mut inputs = [Input::default(); MAX_SEATS];
            for (seat, input) in inputs.iter_mut().enumerate().take(SEATS) {
                if who(self.game.roles[seat]) {
                    *input = self.bots.drive(&self.game, &self.level, seat, 1);
                }
            }
            self.tick += 1;
            self.game.step(&self.level, &Turn::new(self.tick, &inputs));
            inputs
        }
    }

    #[test]
    fn a_better_skill_is_never_worse_at_anything_a_guard_does() {
        let of = |m: &Manner| [(m.react, m.error), m.pair[0], m.pair[1]];
        for pair in MANNERS.windows(2) {
            for (easier, harder) in of(&pair[0]).into_iter().zip(of(&pair[1])) {
                assert!(easier.0 >= harder.0 && easier.1 >= harder.1);
            }
        }
    }

    #[test]
    fn a_drone_alone_decrypts_three_and_gets_out() {
        let mut play = Play::new(2, 1, 7);
        for _ in 0..COUNTDOWN_TICKS + 120 * TICK_HZ {
            play.step(|r| r == Role::Drone);
            if play.game.phase == Phase::Results {
                break;
            }
        }
        let seconds = (ROUND_TICKS - play.game.ticks_left) / TICK_HZ;
        assert_eq!(
            play.game.winner,
            Role::Drone,
            "{seconds} s, {} done, at {}",
            play.game.world.decrypted(),
            play.game.drones[1].pos
        );
    }

    #[test]
    fn a_guard_shoots_a_drone_that_hovers_in_view() {
        let mut play = Play::new(2, 1, 3);
        for _ in 0..=COUNTDOWN_TICKS {
            play.step(|_| false);
        }
        play.game.drones[1] = Drone::at(Mount {
            pos: Vec3::new(1.5, 4.0, 5.0),
            yaw: 0,
        });
        for _ in 0..5 * TICK_HZ {
            play.step(|r| r == Role::Security);
        }
        assert!(play.game.drones[1].health < 100);
    }

    #[test]
    fn guards_leave_each_others_nodes_alone() {
        let mut play = Play::new(6, 0, 11);
        let mut refused = 0;
        for _ in 0..40 * TICK_HZ {
            let before = play.game;
            let inputs = play.step(|_| true);
            for (seat, input) in inputs.iter().enumerate().take(SEATS) {
                let wanted = usize::from(input.buttons >> button::NODE_SHIFT);
                if before.roles[seat] == Role::Security && wanted > 0 {
                    let taken = before.guard_at(wanted - 1).is_some_and(|s| s != seat);
                    refused += u32::from(taken);
                }
            }
        }
        assert_eq!(refused, 0);
    }

    #[test]
    fn three_rounds_of_bots_finish() {
        for seed in 1..4 {
            let mut play = Play::new(5, 0, seed);
            let mut ticks = 0;
            while play.game.phase != Phase::Results {
                play.step(|_| true);
                ticks += 1;
                assert!(ticks <= COUNTDOWN_TICKS + ROUND_TICKS + 2);
            }
        }
    }
}
