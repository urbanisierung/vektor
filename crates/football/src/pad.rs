//! What a person at a pad means: which player they lead, and buttons turned into a `Want`. Owner: `match`.

use crate::World;
use crate::body::{Act, Make, Player, Stance, Trick, Want};
use crate::maths::along;
use crate::pitch::{GOAL_HALF, HALF_LENGTH, HALF_WIDTH};
use crate::rules::Phase;
use netplay::Input;
use netplay::glam::Vec3;

/// Bits of `Input::buttons`, `Button` in packages/football-wasm. Without the ball PASS presses a rival, SHOOT tackles, LOFT slides.
pub mod button {
    pub const PASS: u16 = 1;
    /// Into the way of a runner.
    pub const THROUGH: u16 = 2;
    pub const LOFT: u16 = 4;
    pub const SHOOT: u16 = 8;
    pub const SPRINT: u16 = 16;
    /// To the next player.
    pub const SWITCH: u16 = 32;
    /// Placed instead of hard with the ball, side steps without it.
    pub const FINESSE: u16 = 64;
    pub const TRICK: u16 = 128;
    /// The keeper comes out.
    pub const KEEPER: u16 = 256;
    /// With the ball a mate runs ahead; without it a second one presses.
    pub const CALL: u16 = 512;
}
/// Ticks without any control after which the computer leads the player too.
const IDLE: u16 = 150;
/// Ticks of holding a button for full power, and after which it goes off by itself.
const FULL: f32 = 42.0;
const LONGEST: u16 = 66;
/// Ticks for which a kick waits for the ball.
const WAITS: u8 = 75;
/// The buttons for which a longer press means more.
const KICKS: u16 = button::PASS | button::THROUGH | button::LOFT | button::SHOOT;
pub const NOBODY: u8 = 255;

/// How much a pad helps to find the mate and the corner. `Help` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Help {
    #[default]
    Full = 0,
    Some = 1,
    /// The ball goes where stick and power say.
    Bare = 2,
}
impl Help {
    pub const fn of(n: u32) -> Self {
        match n {
            0 => Self::Full,
            1 => Self::Some,
            _ => Self::Bare,
        }
    }
}

/// One person. `World::pads` has two, for two at one screen.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Pad {
    pub on: bool,
    pub team: u8,
    /// Index of their player, 0..22.
    pub leads: u8,
    pub input: Input,
    pub old: u16,
    /// Ticks since the last control.
    pub idle: u16,
    /// Ticks for which `charge` is held.
    pub held: u16,
    /// The button that is held for power, one bit of `button`, or 0.
    pub charge: u16,
    /// Where the ball would go now, and to whom (0..22, or 255).
    pub aim: Vec3,
    pub target: u8,
    /// -1..1 to the left, for free kicks and corners.
    pub curl: f32,
    pub help: Help,
    /// A kick that waits for the ball, and for how many ticks still.
    waiting: Make,
    waits: u8,
    /// A mate who was sent ahead, for so many ticks.
    runner: u8,
    runs: u8,
    /// The trick stick was out already. The aim of this restart has been set.
    flicked: bool,
    placed: bool,
}
impl Pad {
    pub fn read(&mut self, input: Input) {
        self.old = self.input.buttons;
        self.input = input;
        let still = input.x == 0 && input.y == 0 && input.buttons == 0 && input.pitch < 8000;
        self.idle = if still {
            self.idle.saturating_add(1)
        } else {
            0
        };
    }
    pub fn asleep(&self) -> bool {
        self.idle >= IDLE
    }
    /// x of the stick is x of the pitch, forward is -z: the page turns the stick by its camera.
    fn stick(&self) -> Vec3 {
        let v = Vec3::new(f32::from(self.input.x), 0.0, -f32::from(self.input.y)) / 127.0;
        v.clamp_length_max(1.0)
    }
    pub fn power(&self) -> f32 {
        (f32::from(self.held) / FULL).min(1.0)
    }
    fn down(&self, button: u16) -> bool {
        self.input.pressed(button)
    }
    fn pressed(&self, button: u16) -> bool {
        self.input.buttons & !self.old & button != 0
    }
    /// Counts how long a kick's button is held. The button, in the tick in which it is let go.
    fn charges(&mut self) -> Option<u16> {
        if self.charge == 0 {
            let new = self.input.buttons & !self.old & KICKS;
            // The lowest one, if two come at once.
            self.charge = new & new.wrapping_neg();
            self.held = u16::from(self.charge != 0);
            return None;
        }
        if self.down(self.charge) && self.held < LONGEST {
            self.held += 1;
            return None;
        }
        Some(self.charge)
    }
    fn calm(&mut self) {
        (self.charge, self.held, self.waits, self.target) = (0, 0, 0, NOBODY);
    }
}

/// Chooses whom each pad leads: the one with the ball or to whom it goes, the one who is meant, or the nearest.
pub fn choose(world: &mut World) {
    for i in 0..2 {
        let pad = world.pads[i];
        if !pad.on {
            continue;
        }
        let team = usize::from(pad.team);
        let me = usize::from(pad.leads);
        let other = world.pads[1 - i];
        let taken = |p: usize| other.on && other.team == pad.team && usize::from(other.leads) == p;
        let lost = me / 11 != team || world.players[me].gone || i == 1 && taken(me);
        let next = match world.owner.map(usize::from) {
            Some(p) if p / 11 == team && !taken(p) => Some(p),
            _ => {
                // Their own pass has left: on to the one who gets it.
                let passed = world.kicked == 0 && usize::from(world.last) == me && pad.target < 22;
                if passed && !taken(usize::from(pad.target)) {
                    Some(usize::from(pad.target))
                } else {
                    let asked = pad.pressed(button::SWITCH);
                    let stick = pad.stick();
                    let from = world.players[me].pos;
                    let cost = |p: usize| {
                        let at = world.ball.pos + world.ball.vel * 0.5;
                        let far = (world.players[p].pos - at).with_y(0.0).length();
                        if !asked || stick.length_squared() < 0.1 {
                            return far;
                        }
                        // The one the stick points at.
                        let to = (world.players[p].pos - from).with_y(0.0);
                        let off = 1.0 - to.normalize_or_zero().dot(stick.normalize());
                        off * 40.0 + to.length() * 0.6 + far * 0.3
                    };
                    let best = (team * 11 + 1..team * 11 + 11)
                        .filter(|&p| !world.players[p].gone && !taken(p))
                        .filter(|&p| !asked || p != me)
                        .min_by(|a, b| cost(*a).total_cmp(&cost(*b)));
                    // Not without being asked, unless another one is much nearer to a loose ball.
                    best.filter(|&p| asked || lost || cost(p) + 6.0 < cost(me))
                }
            }
        };
        if let Some(p) = next.filter(|p| *p != me) {
            let pad = &mut world.pads[i];
            pad.leads = p as u8;
            pad.calm();
        }
    }
}

/// The wish of a pad for its player. None: let the computer do it.
pub fn want(world: &mut World, i: usize) -> Option<Want> {
    let mut pad = world.pads[i];
    pad.placed = false;
    pad.curl = 0.0;
    pad.runs = pad.runs.saturating_sub(1);
    let me = usize::from(pad.leads);
    let p = world.players[me];
    // Nobody may hold it in the hands for ever.
    if !pad.on || pad.asleep() || p.act == Act::Hold && p.since > 420 {
        pad.calm();
        world.pads[i] = pad;
        return None;
    }
    let go = pad.stick();
    let mut want = Want {
        go,
        sprint: pad.down(button::SPRINT),
        ..Want::default()
    };
    if defends(world, me) {
        pad.calm();
        pad.runs = 0;
        without_ball(world, me, &pad, &mut want);
    } else {
        with_ball(world, me, &mut pad, &mut want);
    }
    world.pads[i] = pad;
    Some(want)
}

/// A rival has the ball, or will have it.
fn defends(world: &World, me: usize) -> bool {
    match world.owner {
        Some(o) => usize::from(o) / 11 != me / 11,
        None => {
            let at = world.ball.pos + world.ball.vel * 0.3;
            let far = |p: usize| (world.players[p].pos - at).with_y(0.0).length();
            usize::from(world.last) / 11 != me / 11 && far(world.nearest(1 - me / 11, at)) < far(me)
        }
    }
}

fn without_ball(world: &World, me: usize, pad: &Pad, want: &mut Want) {
    let p = &world.players[me];
    let to = (world.ball.pos - p.pos).with_y(0.0);
    let far = to.length();
    if pad.pressed(button::LOFT) && far < 6.0 {
        want.make = Make::Slide;
    } else if pad.pressed(button::SHOOT) && far < 5.0 {
        // From further off and at full speed only a slide gets there.
        let slides = far > 1.9 && p.vel.length() > 5.5;
        want.make = if slides { Make::Slide } else { Make::Tackle };
    }
    if pad.down(button::PASS) {
        // Between the ball and the goal, and there one waits for the moment.
        let goal = Vec3::new(-HALF_LENGTH * world.attacks(me / 11), 0.0, 0.0);
        let cover = (goal - world.ball.pos).with_y(0.0).normalize_or_zero();
        let at = world.ball.pos + world.ball.vel * 0.3 + cover * 1.3;
        want.go = ((at - p.pos).with_y(0.0) * 0.9).clamp_length_max(1.0);
        if far < 2.6 {
            (want.stance, want.face) = (Stance::Jockey, to);
        }
    }
    if pad.down(button::FINESSE) {
        (want.stance, want.face) = (Stance::Jockey, to);
    }
}

fn with_ball(world: &World, me: usize, pad: &mut Pad, want: &mut Want) {
    let p = &world.players[me];
    let has = world.owner == Some(me as u8);
    if world.owner.is_none() && pad.help != Help::Bare {
        receive(world, p, want);
    }
    if has
        && p.pressed > 0.15
        && (pad.down(button::FINESSE) || want.go == Vec3::ZERO)
        && p.act != Act::Hold
    {
        want.stance = Stance::Shield;
        want.sprint = false;
    }
    // Shot begun, pass pressed: that was a feint.
    if matches!(pad.charge, button::SHOOT | button::LOFT) && pad.pressed(button::PASS) && has {
        pad.calm();
        (pad.waiting, pad.waits) = (
            Make::Trick {
                which: Trick::Feint,
                to: want.go,
            },
            10,
        );
    } else if let Some(which) = has.then(|| trick(p, pad)).flatten() {
        (pad.waiting, pad.waits) = (which, 14);
    } else if let Some(released) = pad.charges() {
        (pad.waiting, pad.target) = kick(world, me, pad, released);
        pad.waits = WAITS;
        if released == button::PASS && pad.down(button::CALL) {
            // One-two: off after the pass.
            (pad.runner, pad.runs) = (me as u8, 170);
        }
        (pad.charge, pad.held) = (0, 0);
    } else if pad.charge != 0 {
        // Shows where it would go, and the body turns that way.
        let (make, target) = kick(world, me, pad, pad.charge);
        pad.target = target;
        pad.aim = aim(make).unwrap_or(p.pos);
        if want.go.length_squared() < 0.04 {
            want.face = pad.aim - p.pos;
        }
    }
    if pad.pressed(button::CALL) && pad.charge == 0 {
        let (_, mate) = best_mate(world, me, pad.stick(), 14.0, 0.0);
        (pad.runner, pad.runs) = (mate, 200);
    }
    if pad.waits > 0 {
        let begun = !p.free() && p.act != Act::Trap && p.since <= p.meet.tick;
        if begun {
            pad.waits = 0;
        } else {
            pad.waits -= 1;
            want.make = pad.waiting;
        }
    }
}

/// Where a kick goes, for the marker on the grass.
fn aim(make: Make) -> Option<Vec3> {
    match make {
        Make::Pass { to, .. } | Make::Drive { to, .. } | Make::Cross { to, .. } => Some(to),
        Make::Shoot { at, .. } | Make::Chip { at } => Some(at),
        _ => None,
    }
}

/// Helps somebody to a ball that comes: the stick says more about the first touch than about the way there.
fn receive(world: &World, p: &Player, want: &mut Want) {
    let ball = &world.ball;
    let mut b = *ball;
    if (b.pos - p.pos).length() > 45.0 {
        return;
    }
    // The first place where they get there as early as the ball.
    for n in 1..=12 {
        b = b.ahead(8);
        let time = n as f32 * 8.0 / 60.0;
        let to = (b.pos - p.pos).with_y(0.0);
        if b.pos.y < 1.4 && to.length() < 6.2 * time + 0.3 {
            let need = to.length() / time;
            let way = to.normalize_or_zero() * (need / 5.6).min(1.0);
            let share = if want.go.length_squared() < 0.04 {
                1.0
            } else {
                0.55
            };
            // Near the ball the stick is for the touch.
            want.go = want.go.lerp(way, share);
            want.sprint |= need > 5.6;
            return;
        }
    }
}

fn trick(p: &Player, pad: &mut Pad) -> Option<Make> {
    let out = pad.input.pitch > 14_000;
    let flick = out && !pad.flicked;
    pad.flicked = out;
    let way = if flick {
        along(pad.input.yaw_f())
    } else if pad.pressed(button::TRICK) {
        pad.stick()
    } else {
        return None;
    };
    let f = along(p.yaw);
    let ahead = way.normalize_or_zero().dot(f);
    let quick = pad.down(button::SPRINT);
    let special = pad.down(button::FINESSE);
    let which = if way.length_squared() < 0.04 {
        Trick::StepOver
    } else if ahead > 0.7 {
        match (special, quick) {
            (true, _) => Trick::Flick,
            (_, true) => Trick::Heel,
            _ => Trick::StepOver,
        }
    } else if ahead < -0.5 {
        if quick || special {
            Trick::Turn
        } else {
            Trick::DragBack
        }
    } else if special {
        Trick::Roulette
    } else {
        Trick::Roll
    };
    Some(Make::Trick { which, to: way })
}

/// The mate who lies best in a direction, at about a distance: where the ball has to go to, and who. `lead`: metres into the run.
fn best_mate(world: &World, me: usize, stick: Vec3, wish: f32, lead: f32) -> (Vec3, u8) {
    let p = &world.players[me];
    let ahead = if stick.length_squared() > 0.04 {
        stick.normalize()
    } else {
        along(p.yaw)
    };
    let side = Vec3::X * world.attacks(me / 11);
    let mut best = (f32::MAX, p.pos + ahead * wish, NOBODY);
    for (q, mate) in world.mates(me) {
        if q == me {
            continue;
        }
        let run = mate.vel.normalize_or_zero() * 0.6 + side * 0.7;
        let there = |far: f32| {
            let time = 0.25 + far / 14.0;
            let at = mate.pos + mate.vel * (time * 0.85) + run.normalize_or_zero() * lead;
            let (x, z) = (HALF_LENGTH - 1.0, HALF_WIDTH - 1.0);
            Vec3::new(at.x.clamp(-x, x), 0.0, at.z.clamp(-z, z))
        };
        let now = (mate.pos - p.pos).with_y(0.0).length();
        let at = there(now);
        let to = (at - p.pos).with_y(0.0);
        let far = to.length().max(0.1);
        let off = 1.0 - to.dot(ahead) / far;
        if off > 0.4 || far < 2.5 {
            continue;
        }
        // Rivals in the way.
        let first = (1 - me / 11) * 11;
        let shut = world.players[first..first + 11].iter().filter(|r| {
            let r = (r.pos - p.pos).with_y(0.0);
            let along = r.dot(to) / far;
            along > 1.0 && along < far && (r - to * (along / far)).length() < 0.8 + along * 0.05
        });
        let cost = off * 75.0
            + (far - wish).abs() * 0.4
            + shut.count() as f32 * 3.0
            + if q.is_multiple_of(11) { 12.0 } else { 0.0 };
        if cost < best.0 {
            best = (cost, at, q as u8);
        }
    }
    (best.1, best.2)
}

/// What letting go of `released` means now, and to whom it goes.
fn kick(world: &World, me: usize, pad: &Pad, released: u16) -> (Make, u8) {
    let p = &world.players[me];
    let go = pad.stick();
    let ahead = if go.length_squared() > 0.04 {
        go.normalize()
    } else {
        along(p.yaw)
    };
    let power = pad.power();
    let special = pad.down(button::FINESSE);
    if released == button::SHOOT {
        return (shot(world, me, pad, ahead), NOBODY);
    }
    let lofted = released == button::LOFT;
    let through = released == button::THROUGH;
    let wish = if lofted {
        14.0 + 36.0 * power
    } else {
        5.0 + 32.0 * power
    };
    let lead = if through { 4.0 + 7.0 * power } else { 0.0 };
    let straight = p.pos + ahead * wish;
    let (to, target) = match pad.help {
        Help::Bare => (straight, NOBODY),
        help => {
            let (at, who) = best_mate(world, me, go, wish, lead);
            if help == Help::Some && who != NOBODY {
                (at.lerp(straight, 0.4), who)
            } else {
                (at, who)
            }
        }
    };
    let make = if special {
        Make::Drive { to, high: lofted }
    } else {
        Make::Pass { to, lofted }
    };
    (make, target)
}

fn shot(world: &World, me: usize, pad: &Pad, ahead: Vec3) -> Make {
    let p = &world.players[me];
    let side = world.attacks(me / 11);
    let goal = Vec3::new(HALF_LENGTH * side, 0.0, 0.0);
    let to = (goal - p.pos).with_y(0.0);
    let go = pad.stick();
    let power = pad.power();
    let away = go.length_squared() > 0.04 && ahead.x * side < -0.2;
    if to.length() > 48.0 || away {
        // Away with it.
        return Make::Drive {
            to: p.pos + ahead * (24.0 + 24.0 * power),
            high: true,
        };
    }
    let special = pad.down(button::FINESSE);
    let keeper = &world.players[world.keeper(1 - me / 11)];
    let corner = GOAL_HALF - 0.55;
    let free = if keeper.pos.z > p.pos.z * 0.15 {
        -corner
    } else {
        corner
    };
    // Where the stick's line meets the goal line.
    let line =
        p.pos.z + ahead.z / (ahead.x * side).max(0.25) * (HALF_LENGTH - p.pos.x * side).max(1.0);
    let z = match pad.help {
        _ if go.length_squared() < 0.04 => free,
        Help::Full if go.z.abs() > 0.25 => go.z.signum() * corner,
        Help::Full => free * 0.75,
        Help::Some => line.clamp(-GOAL_HALF - 0.5, GOAL_HALF + 0.5),
        Help::Bare => line.clamp(-30.0, 30.0),
    };
    // Held too long it goes over the bar.
    let y = 0.25 + 1.75 * power * power + if pad.held >= LONGEST - 6 { 1.6 } else { 0.0 };
    let at = Vec3::new(goal.x, y, z);
    let out = (keeper.pos - goal).with_y(0.0).length();
    let before = (keeper.pos - p.pos).with_y(0.0).length();
    let over =
        pad.help == Help::Full && power < 0.3 && out > 5.0 && before > 5.0 && to.length() < 32.0;
    if pad.down(button::THROUGH) || over {
        return Make::Chip { at: at.with_y(1.0) };
    }
    Make::Shoot {
        at,
        power: if special { power * 0.65 } else { power },
        curl: if special { z.signum() * side } else { 0.0 },
    }
}

/// What the pads ask of others than their own player: a run, a second man, the keeper out of the goal.
pub fn others(world: &World, wants: &mut [Want]) {
    for i in 0..2 {
        let pad = &world.pads[i];
        if !pad.on || pad.asleep() {
            continue;
        }
        let team = usize::from(pad.team);
        let me = usize::from(pad.leads);
        let ball = world.ball.pos + world.ball.vel * 0.3;
        let led = |p: usize| {
            world
                .pads
                .iter()
                .any(|q| q.on && !q.asleep() && usize::from(q.leads) == p)
        };
        let chase = |p: usize| Want {
            go: (ball - world.players[p].pos)
                .with_y(0.0)
                .clamp_length_max(1.0),
            sprint: true,
            ..Want::default()
        };
        if defends(world, me) {
            let keeper = world.keeper(team);
            let own = (ball.x + HALF_LENGTH * world.attacks(team)).abs() < 40.0;
            if (pad.down(button::KEEPER) || pad.down(button::THROUGH)) && own && !led(keeper) {
                let make = wants[keeper].make;
                wants[keeper] = Want {
                    make,
                    ..chase(keeper)
                };
            }
            if pad.down(button::CALL) {
                let far = |p: &usize| (world.players[*p].pos - ball).with_y(0.0).length_squared();
                let second = (team * 11 + 1..team * 11 + 11)
                    .filter(|p| !world.players[*p].gone && !led(*p))
                    .min_by(|a, b| far(a).total_cmp(&far(b)));
                if let Some(p) = second {
                    let make = wants[p].make;
                    wants[p] = Want { make, ..chase(p) };
                }
            }
        } else if pad.runs > 0 && pad.runner < 22 {
            let p = usize::from(pad.runner);
            let q = &world.players[p];
            if !led(p) && !q.gone && world.owner != Some(pad.runner) && p / 11 == team {
                let side = world.attacks(team);
                // Ahead, and a little towards the middle once near the goal.
                let deep = q.pos.x * side;
                let go = Vec3::new(side, 0.0, if deep > 25.0 { -q.pos.z * 0.03 } else { 0.0 });
                if deep < HALF_LENGTH - 6.0 {
                    wants[p] = Want {
                        go: go.normalize(),
                        sprint: true,
                        ..Want::default()
                    };
                }
            }
        }
    }
}

/// A restart in the hands of pad `i`: the stick moves the aim, with SPRINT or FINESSE it bends the ball, a button held and
/// let go plays it. Asked every tick until it gives a kick.
pub fn restart(world: &mut World, i: usize) -> Option<Make> {
    let mut pad = world.pads[i];
    let team = usize::from(pad.team);
    let side = world.attacks(team);
    let spot = world.spot;
    let goal = Vec3::new(HALF_LENGTH * side, 0.0, 0.0);
    let penalty = matches!(world.phase, Phase::Penalty | Phase::Shootout);
    let far = (goal - spot).length();
    let shoots = penalty || world.phase == Phase::FreeKick && far < 34.0;
    if !pad.placed {
        pad.calm();
        pad.placed = true;
        pad.curl = 0.0;
        pad.aim = match world.phase {
            Phase::Corner => goal - Vec3::X * (side * 8.0),
            _ if shoots => goal,
            Phase::GoalKick => spot + Vec3::X * (side * 40.0),
            Phase::ThrowIn => spot + Vec3::new(side * 4.0, 0.0, -spot.z.signum() * 9.0),
            _ => spot + Vec3::X * (side * 15.0),
        };
    }
    let stick = pad.stick();
    let bends = !penalty && (pad.down(button::SPRINT) || pad.down(button::FINESSE));
    if bends {
        // Seen from behind the ball: to the left it bends to the left.
        let way = (pad.aim - spot).with_y(0.0).normalize_or_zero();
        let left = Vec3::new(way.z, 0.0, -way.x);
        pad.curl = (pad.curl + stick.dot(left) * 0.03).clamp(-1.0, 1.0);
    } else {
        let quick = if shoots { 5.0 } else { 20.0 };
        pad.aim += stick * (quick / 60.0);
        if shoots {
            let wide = if penalty {
                GOAL_HALF + 0.5
            } else {
                GOAL_HALF + 2.0
            };
            pad.aim = Vec3::new(goal.x, 0.0, pad.aim.z.clamp(-wide, wide));
        } else {
            let most = if world.phase == Phase::ThrowIn {
                22.0
            } else {
                60.0
            };
            let at = spot + (pad.aim - spot).with_y(0.0).clamp_length_max(most);
            let (x, z) = (HALF_LENGTH - 0.5, HALF_WIDTH - 0.5);
            pad.aim = Vec3::new(at.x.clamp(-x, x), 0.0, at.z.clamp(-z, z));
        }
    }
    let released = pad.charges();
    let near = |world: &World| {
        let taker = world.taker();
        let mates = world.mates(team * 11).filter(|(q, _)| *q != taker);
        let off = |p: &Player| (p.pos - pad.aim).with_y(0.0).length();
        mates
            .map(|(q, p)| (off(p), q, p.pos))
            .min_by(|a, b| a.0.total_cmp(&b.0))
    };
    let mate = near(world).filter(|m| pad.help != Help::Bare && m.0 < 7.0);
    pad.target = mate.filter(|_| !shoots).map_or(NOBODY, |m| m.1 as u8);
    let make = released.map(|released| {
        let power = pad.power();
        let to = mate.map_or(pad.aim, |m| m.2);
        match released {
            button::SHOOT if shoots => {
                let y = 0.2 + 2.0 * power * power + if pad.held >= LONGEST - 6 { 1.4 } else { 0.0 };
                Make::Shoot {
                    at: pad.aim.with_y(y),
                    power: 0.35 + 0.6 * power,
                    curl: pad.curl,
                }
            }
            _ if penalty => Make::Shoot {
                at: pad.aim.with_y(0.3 + power),
                power: 0.4,
                curl: 0.0,
            },
            _ if world.phase == Phase::ThrowIn => Make::Pass { to, lofted: true },
            button::PASS | button::THROUGH => Make::Pass { to, lofted: false },
            _ => Make::Cross {
                to: pad.aim,
                curl: pad.curl,
            },
        }
    });
    if make.is_some() {
        (pad.charge, pad.held, pad.placed) = (0, 0, false);
    }
    world.pads[i] = pad;
    make
}

/// A restart taken by hand: what the pad wants done, once a button is let go. A first version, as with the ball.
pub fn restart(world: &mut World, i: usize) -> Option<Make> {
    let pad = world.pads[i];
    let actions = button::PASS | button::THROUGH | button::LOFT | button::SHOOT;
    let released = pad.old & actions & !pad.input.buttons;
    let make = (released != 0 && pad.held > 0).then(|| {
        let me = usize::from(pad.leads);
        with_ball(world, me, pad.stick(), released, &pad)
    });
    world.pads[i].held = if pad.input.buttons & actions != 0 {
        pad.held + 1
    } else {
        0
    };
    make
}
