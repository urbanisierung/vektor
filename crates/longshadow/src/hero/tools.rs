//! Lamp, parasol, striker, and the one key for everything else.

use super::*;
use crate::{
    light::{CANOPY, Glow, Lights},
    now::Near,
    places::Use,
};

// Lamp. A long press sets it down.
const LONG: u8 = 16;
const REACH: f32 = 2.2;
const THROW: f32 = 11.0;
const THROW_UP: f32 = 4.0;
/// Farther away than this, or in water, it finds its way back to her belt.
const LOST: f32 = 60.0;

// Guard.
pub(super) const GUARD_WALK: f32 = 0.5;
/// A lamp still burns in water no deeper than this.
const FORD: f32 = 0.45;
/// Seconds of breath for a blow of force 1.
const GUARD_COST: f32 = 2.5;
/// Cosine of how far to the side the canopy still covers her.
const COVERS: f32 = 0.2;

// Dodge, ticks and speeds.
const DODGE_TICKS: u16 = 22;
const DODGE_SAFE: u16 = 14;
const DODGE: f32 = 8.6;
const DODGE_BACK: f32 = 6.0;
const COST_DODGE: f32 = 1.3;

// Striker. Ticks: of the blow, when it hits, when the next may follow.
const LIGHT: (u16, u16, u16) = (34, 11, 20);
const HEAVY: (u16, u16, u16) = (52, 18, 44);
/// Held this long the blow becomes a heavy one, and is as heavy as it gets.
const CHARGES: u8 = 14;
const CHARGED: u8 = 62;
const COST_LIGHT: f32 = 0.5;
const COST_HEAVY: f32 = 2.0;

const HURT_TICKS: u16 = 22;
/// After a hit nothing can hurt her for so long.
const MERCY: u8 = 55;
const REACH_TICKS: u16 = 24;
const REST_TICKS: u16 = 70;
const LOCK: f32 = 18.0;
const LOCK_LOST: f32 = 26.0;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum LampIs {
    #[default]
    OnBelt,
    Set,
    Flies,
}

/// The striker comes down: exists for one tick. Whoever is within `reach` of `at` is hit.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Blow {
    pub at: Vec3,
    pub dir: Vec3,
    pub reach: f32,
    /// A light blow is 1, a fully charged one 3: from 2 on it rings and stuns bronze.
    pub force: f32,
}

/// What came of a blow at her.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Struck {
    Hit,
    /// On the parasol.
    Guarded,
    Missed,
}

/// What she did in this tick that changes the world.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Deed {
    pub flag: Option<u16>,
    pub clears: Option<u16>,
    /// A mirror and which way, -1..1.
    pub turn: Option<(u16, f32)>,
}

/// What the use key would do now.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Offer {
    TakeLamp,
    TakeParasol,
    Spot(Use),
}

impl Offer {
    /// `UseKind` in packages/longshadow-wasm.
    pub fn number(self) -> u8 {
        match self {
            Self::TakeLamp => 1,
            Self::TakeParasol => 2,
            Self::Spot(Use::Flag(_) | Use::Either(..)) => 7,
            Self::Spot(Use::Rest) => 5,
            Self::Spot(Use::Turn(_)) => 6,
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Tools {
    pub lamp: LampIs,
    /// Of a lamp that is not on her belt.
    pub lamp_at: Vec3,
    lamp_vel: Vec3,
    /// The held things that lamp and parasol stand on.
    lamp_on: Option<u16>,
    parasol_on: Option<u16>,
    /// Foot of the planted parasol.
    pub parasol: Option<Vec3>,
    pub guards: bool,
    /// Ticks that the striker is drawn back.
    charge: u8,
    /// How far the running blow was, 0..1.
    drawn: f32,
    /// Ticks that the lamp key is down.
    lamp_key: u8,
    /// Which blow of a row, for the picture.
    pub swing: u8,
    /// Sits at a lamp.
    rests: bool,
    /// The flying lamp has struck somebody.
    struck: bool,
    /// Just loaded: what do lamp and parasol stand on?
    pub(super) fresh: bool,
    mercy: u8,
    /// Index of the foe she keeps her eyes on.
    pub lock: Option<u8>,
    pub blow: Option<Blow>,
    /// Counts blows that hit stone or wood.
    pub clangs: u8,
    pub offer: Option<(Offer, Vec3)>,
}

impl Tools {
    /// 0..1 while a blow is drawn back.
    pub fn charge(&self) -> f32 {
        f32::from(self.charge.saturating_sub(CHARGES)) / f32::from(CHARGED - CHARGES)
    }
}

impl Hero {
    /// Where her light is, when it burns.
    pub fn lamp(&self) -> Option<Vec3> {
        self.lamp_on.then_some(match self.tools.lamp {
            LampIs::OnBelt => self.pos + Vec3::Y,
            _ => self.tools.lamp_at + Vec3::Y * 0.25,
        })
    }

    pub fn light_up(&self, lights: &mut Lights) {
        if let Some(lamp) = self.lamp() {
            lights.add(Glow::lamp(lamp));
        }
        lights.canopy = self.tools.parasol;
    }

    /// Out of embers, until she wakes.
    pub fn gone(&self) -> bool {
        self.act == Act::Down
    }

    /// Nothing can hurt her.
    pub fn safe(&self) -> bool {
        self.act == Act::Down
            || self.act == Act::Dodge && self.since <= DODGE_SAFE
            || self.act == Act::Mantle
            || self.act == Act::Reach && self.tools.rests
            || self.tools.mercy > 0
    }

    fn ahead(&self) -> Vec3 {
        let (sin, cos) = sin_cos(self.yaw);
        Vec3::new(-sin, 0.0, -cos)
    }

    /// A blow or bolt from `from` that takes `embers`. `force` 1 is a mower's swing, how far it
    /// throws her. `breaks`: the parasol is no help.
    pub fn strike_at(&mut self, from: Vec3, embers: u8, force: f32, breaks: bool) -> Struck {
        if self.safe() {
            return Struck::Missed;
        }
        let away = flat(self.pos - from).normalize_or(-self.ahead());
        if self.tools.guards && !breaks && self.ahead().dot(-away) > COVERS {
            self.breath = (self.breath - GUARD_COST * force).max(0.0);
            self.vel = away * 3.0 * force;
            if self.breath > 0.0 {
                return Struck::Guarded;
            }
            // Through her guard: it only pushes her off her feet.
            self.spent = true;
            self.stagger(away, force);
            return Struck::Guarded;
        }
        self.stagger(away, force);
        self.hurt(embers);
        Struck::Hit
    }

    fn stagger(&mut self, away: Vec3, force: f32) {
        self.tools.guards = false;
        self.tools.charge = 0;
        self.on = None;
        self.vel = (away * 5.0 + Vec3::Y * 2.0) * force.clamp(0.5, 2.0);
        self.yaw = facing(-away);
        self.become_(Act::Hurt);
        self.since = 0;
    }

    /// Before she moves: lamp, parasol, striker, guard, lock and use. True when a tool took over her body.
    pub(super) fn handle(&mut self, now: &Now<'_>, want: &mut Want, deed: &mut Deed) {
        self.tools.blow = None;
        self.tools.mercy = self.tools.mercy.saturating_sub(1);
        if core::mem::take(&mut self.tools.fresh) {
            self.settle(now);
        }
        self.thaw(now);
        self.look_for_foes(now, want);
        self.carry_lamp(now, want);
        self.carry_parasol(now, want);
        let stands = self.act == Act::Ground;
        self.tools.guards = stands
            && want.holds(button::GUARD)
            && self.has(now, 1)
            && self.tools.parasol.is_none()
            && !self.spent;
        self.tools.offer = self.offer(now);
        if !stands {
            self.tools.charge = 0;
            return;
        }
        if want.presses(button::DODGE) && !self.spent {
            let back = -self.ahead() * DODGE_BACK;
            self.vel = if want.dir.length() > 0.3 {
                want.dir.normalize() * DODGE
            } else {
                back
            };
            self.breath = (self.breath - COST_DODGE).max(0.01);
            self.become_(Act::Dodge);
        } else if want.holds(button::USE) {
            self.use_it(now, want, deed);
            if deed.turn.is_some() {
                // The stick turns the mirror, not her feet.
                want.dir = Vec3::ZERO;
            }
        } else if self.has(now, 2) && !self.spent {
            self.draw_back(want);
        }
        if self.act != Act::Ground {
            self.tools.charge = 0;
            self.tools.guards = false;
        }
    }

    fn has(&self, now: &Now<'_>, tool: u16) -> bool {
        now.flags.get(flags::TOOLS + tool)
    }

    // ---- Striker

    fn draw_back(&mut self, want: &Want) {
        let charge = self.tools.charge;
        if want.holds(button::STRIKE) {
            // Pressed during the last blow it counts too.
            self.tools.charge = (charge + 1).min(CHARGED);
        } else if charge > 0 {
            let heavy = charge > CHARGES;
            self.tools.swing = if heavy { 0 } else { (self.tools.swing + 1) % 3 };
            let cost = if heavy { COST_HEAVY } else { COST_LIGHT };
            self.breath = (self.breath - cost).max(0.01);
            self.become_(if heavy { Act::Heavy } else { Act::Strike });
            self.tools.drawn = self.tools.charge();
            self.since = 0;
        }
    }

    pub(super) fn blow(&mut self, now: &Now<'_>, want: &Want) {
        let heavy = self.act == Act::Heavy;
        let (ticks, hits, next) = if heavy { HEAVY } else { LIGHT };
        // She turns into the blow and steps after it.
        if self.since < hits {
            let aim = self.towards_foe(now).unwrap_or(want.dir);
            self.look_along(aim, TURN);
        }
        let push = if self.since > 3 && self.since <= hits {
            3.4
        } else {
            0.0
        };
        self.vel = toward(flat(self.vel), self.ahead() * push, 40.0 * DT);
        if self.since == hits {
            let force = if heavy { 2.0 + self.tools.drawn } else { 1.0 };
            let reach = if heavy { 1.35 } else { 1.05 };
            let chest = self.pos + Vec3::Y * 1.0;
            let ahead = self.ahead();
            self.tools.blow = Some(Blow {
                at: chest + ahead * 1.15,
                dir: ahead,
                reach,
                force,
            });
            if now.feel(chest, ahead, 1.4).is_some() {
                self.tools.clangs = self.tools.clangs.wrapping_add(1);
            }
        }
        self.travel(now, true);
        self.stand(now, STEP);
        if !matches!(self.act, Act::Strike | Act::Heavy) {
            return;
        }
        if self.since > hits && want.presses(button::DODGE) && !self.spent {
            self.become_(Act::Ground);
        } else if self.since >= next && want.holds(button::STRIKE) {
            self.tools.charge = 1;
            self.become_(Act::Ground);
        } else if self.since >= ticks {
            self.tools.swing = 0;
            self.become_(Act::Ground);
        }
    }

    pub(super) fn dodge(&mut self, now: &Now<'_>) {
        if self.since > DODGE_SAFE {
            self.vel = toward(
                self.vel,
                flat(self.vel).normalize_or_zero() * 2.0,
                36.0 * DT,
            );
        }
        if self.vel.dot(self.ahead()) > 0.0 {
            self.look_along(flat(self.vel), TURN);
        }
        self.travel(now, true);
        self.stand(now, STEP);
        if self.act == Act::Dodge && self.since >= DODGE_TICKS {
            self.become_(Act::Ground);
        }
    }

    pub(super) fn stagger_on(&mut self, now: &Now<'_>) {
        self.vel = toward(flat(self.vel), Vec3::ZERO, 11.0 * DT).with_y(self.vel.y - GRAVITY * DT);
        // Falling on this way she lands as ever.
        let since = self.since;
        self.fall_on(now);
        if self.act == Act::Ground && since < HURT_TICKS {
            (self.act, self.since) = (Act::Hurt, since);
        } else if self.act == Act::Hurt && self.since >= HURT_TICKS {
            self.become_(Act::Air);
        }
    }

    // ---- Lock

    fn look_for_foes(&mut self, now: &Now<'_>, want: &Want) {
        let chest = self.pos + Vec3::Y;
        let look = Vec3::Y.cross(want.right);
        let there = |i: usize| now.foes.list[i].target().map(|(middle, _)| middle - chest);
        if self
            .tools
            .lock
            .is_some_and(|i| there(i.into()).is_none_or(|to| to.length() > LOCK_LOST))
        {
            self.tools.lock = None;
        }
        if !want.presses(button::LOCK) {
            return;
        }
        if self.tools.lock.take().is_some() {
            return;
        }
        // The one nearest to where the camera looks.
        let mut best = (0.0, None);
        for i in 0..now.foes.list.len() {
            let Some(to) = there(i) else { continue };
            let d = to.length();
            let score = to.dot(look) / d.max(0.1) - 0.5 * d / LOCK;
            let seen = d < LOCK
                && now
                    .shapes()
                    .ray(chest, to / d.max(0.1), d, |_| false)
                    .is_none();
            if seen && (best.1.is_none() && score > -0.2 || score > best.0) {
                best = (score, Some(i as u8));
            }
        }
        self.tools.lock = best.1;
    }

    /// Along the ground.
    pub(super) fn towards_foe(&self, now: &Now<'_>) -> Option<Vec3> {
        let foe = &now.foes.list[usize::from(self.tools.lock?)];
        Some(flat(foe.pos - self.pos).normalize_or_zero())
    }

    // ---- Lamp

    fn carry_lamp(&mut self, now: &Now<'_>, want: &Want) {
        if !self.has(now, 0) {
            return;
        }
        let was = self.tools.lamp_key;
        self.tools.lamp_key = if want.holds(button::LAMP) {
            was.saturating_add(1)
        } else {
            0
        };
        let short = !want.holds(button::LAMP) && was > 0 && was < LONG;
        let long = self.tools.lamp_key == LONG;
        let stands = self.act == Act::Ground;
        match self.tools.lamp {
            LampIs::OnBelt => {
                if short && want.holds(button::GUARD) && stands {
                    self.throw_lamp(now);
                } else if short {
                    self.lamp_on = !self.lamp_on;
                } else if long && stands {
                    self.set_lamp(now);
                }
            }
            LampIs::Set => {
                if let Some(on) = self.tools.lamp_on {
                    self.tools.lamp_at = now.ride(on, self.tools.lamp_at).0;
                }
                let gone = self.tools.lamp_at.distance(self.pos);
                if short {
                    self.lamp_on = !self.lamp_on;
                } else if gone > LOST {
                    self.tools.lamp = LampIs::OnBelt;
                }
            }
            LampIs::Flies => self.lamp_flies(now),
        }
    }

    /// What stood on held water goes down with it when it runs: into a ford, or lost and back on her belt.
    fn thaw(&mut self, now: &Now<'_>) {
        let sinks = |p: Vec3| {
            let bed = now.height(p.x, p.z);
            let wet = now.water(p.x, p.z).is_some_and(|w| p.y < w + 0.1);
            (wet && p.y > bed + 0.05).then_some((p.with_y(bed), p.y - bed))
        };
        let tools = &mut self.tools;
        if tools.lamp == LampIs::Set
            && tools.lamp_on.is_none()
            && let Some((at, deep)) = sinks(tools.lamp_at)
        {
            tools.lamp_at = at;
            if deep > FORD {
                tools.lamp = LampIs::OnBelt;
            }
        }
        if tools.parasol_on.is_none()
            && let Some((at, deep)) = tools.parasol.and_then(sinks)
        {
            tools.parasol = (deep <= FORD).then_some(at);
        }
    }

    /// Finds what lamp and parasol stand on after a load.
    fn settle(&mut self, now: &Now<'_>) {
        let below = |p: Vec3| {
            let near = Near::new(now.valley, now.held, p, 2.0, None);
            let now = Now {
                near: &near,
                ..*now
            };
            now.feel(p + Vec3::Y * 0.4, Vec3::NEG_Y, 1.0)
        };
        if self.tools.lamp == LampIs::Set
            && let Some(ground) = below(self.tools.lamp_at)
        {
            (self.tools.lamp_at, self.tools.lamp_on) = (ground.point, ground.held);
        }
        if let Some(ground) = self.tools.parasol.and_then(below) {
            (self.tools.parasol, self.tools.parasol_on) = (Some(ground.point), ground.held);
        }
    }

    fn set_lamp(&mut self, now: &Now<'_>) {
        let ahead = self.ahead();
        let free = now
            .feel(self.pos + Vec3::Y * 0.6, ahead, 0.75)
            .map_or(0.6, |t| (t.t - 0.15).max(0.0));
        let over = self.pos + ahead * free + Vec3::Y * 0.7;
        let Some(ground) = now.feel(over, Vec3::NEG_Y, 1.5) else {
            return;
        };
        self.tools.lamp = LampIs::Set;
        self.tools.lamp_at = ground.point;
        self.tools.lamp_on = ground.held;
        self.lamp_on = true;
        self.vel = Vec3::ZERO;
        self.become_(Act::Reach);
    }

    fn throw_lamp(&mut self, now: &Now<'_>) {
        let aim = self.towards_foe(now).unwrap_or(self.ahead());
        self.tools.lamp = LampIs::Flies;
        self.tools.struck = false;
        self.tools.lamp_at = self.pos + Vec3::Y * 1.3;
        self.tools.lamp_vel = aim * THROW + Vec3::Y * THROW_UP;
        self.lamp_on = true;
        self.yaw = facing(aim);
        self.become_(Act::Throw);
    }

    fn lamp_flies(&mut self, now: &Now<'_>) {
        // The held things there, not those round Tam.
        let near = Near::new(now.valley, now.held, self.tools.lamp_at, 2.0, None);
        let now = &Now {
            near: &near,
            ..*now
        };
        let tools = &mut self.tools;
        tools.lamp_vel.y -= 14.0 * DT;
        let at = tools.lamp_at;
        let mut foes = now.foes.list.iter();
        if !tools.struck && foes.any(|f| f.target().is_some() && f.touched(at, 0.35)) {
            // It strikes like a light blow and drops there.
            tools.struck = true;
            tools.blow = Some(Blow {
                at,
                dir: tools.lamp_vel.normalize_or_zero(),
                reach: 0.6,
                force: 1.0,
            });
            tools.lamp_vel *= -0.15;
            tools.lamp_at += tools.lamp_vel * 0.1;
        }
        let step = tools.lamp_vel * DT;
        let length = step.length().max(1e-4);
        if let Some(hit) = now.feel(tools.lamp_at, step / length, length + 0.1) {
            tools.lamp_at += step * ((hit.t - 0.08).max(0.0) / length);
            // Off a wall it bounces a little, on the ground it stays.
            if hit.normal.y > WALKABLE {
                tools.lamp = LampIs::Set;
                tools.lamp_at = hit.point;
                tools.lamp_on = hit.held;
            } else {
                let into = hit.normal * tools.lamp_vel.dot(hit.normal);
                tools.lamp_vel = (tools.lamp_vel - into * 1.3) * 0.5;
                tools.lamp_at += hit.normal * 0.02;
            }
        } else {
            tools.lamp_at += step;
        }
        let at = tools.lamp_at;
        let wet = now.water(at.x, at.z).is_some_and(|w| at.y < w);
        if wet || at.distance(self.pos) > LOST {
            tools.lamp = LampIs::OnBelt;
        }
    }

    // ---- Parasol

    fn carry_parasol(&mut self, now: &Now<'_>, want: &mut Want) {
        let Some(foot) = self.tools.parasol else {
            if self.act == Act::Ground && want.presses(button::PARASOL) && self.has(now, 1) {
                let over = self.pos + self.ahead() * 1.1 + Vec3::Y * 0.9;
                let ground = now.feel(over, Vec3::NEG_Y, 1.9);
                if let Some(ground) = ground.filter(|g| g.normal.y > 0.5) {
                    self.tools.parasol = Some(ground.point);
                    self.tools.parasol_on = ground.held;
                    self.vel = Vec3::ZERO;
                    self.become_(Act::Reach);
                }
            }
            return;
        };
        let foot = self
            .tools
            .parasol_on
            .map_or(foot, |on| now.ride(on, foot).0);
        let far = foot.distance(self.pos);
        let takes = want.presses(button::PARASOL) && far < REACH + CANOPY;
        self.tools.parasol = (!takes && far < LOST).then_some(foot);
        if takes {
            // Not opened again by the same press.
            want.pressed &= !button::PARASOL;
            if self.act == Act::Ground {
                self.become_(Act::Reach);
            }
        }
    }

    // ---- Use

    fn offer(&self, now: &Now<'_>) -> Option<(Offer, Vec3)> {
        if !matches!(self.act, Act::Ground | Act::Reach) {
            return None;
        }
        let mut best: Option<(f32, Offer, Vec3)> = None;
        let mut take = |offer, at: Vec3, reach: f32| {
            let to = at - self.pos;
            // What lies before her comes first.
            let d = to.length() - 0.5 * flat(to).normalize_or_zero().dot(self.ahead());
            if to.length() < reach && best.is_none_or(|b| d < b.0) {
                best = Some((d, offer, at));
            }
        };
        if self.tools.lamp == LampIs::Set {
            take(Offer::TakeLamp, self.tools.lamp_at, REACH);
        }
        if let Some(foot) = self.tools.parasol {
            take(Offer::TakeParasol, foot, REACH);
        }
        for spot in &now.valley.spots {
            let set = |f: u16| now.flags.get(f);
            let done = matches!(spot.what, Use::Flag(f) if set(f));
            if spot.needs.is_none_or(set) && !done {
                take(Offer::Spot(spot.what), spot.at, spot.reach);
            }
        }
        best.map(|(_, offer, at)| (offer, at))
    }

    fn use_it(&mut self, now: &Now<'_>, want: &Want, deed: &mut Deed) {
        let Some((offer, at)) = self.tools.offer else {
            return;
        };
        let to = flat(at - self.pos);
        if let Offer::Spot(Use::Turn(thing)) = offer {
            deed.turn = Some((thing, if want.x.abs() > 0.2 { -want.x } else { 1.0 }));
            self.vel = Vec3::ZERO;
            self.look_along(to, TURN);
            return;
        }
        if !want.presses(button::USE) {
            return;
        }
        self.tools.rests = offer == Offer::Spot(Use::Rest);
        match offer {
            Offer::TakeLamp => self.tools.lamp = LampIs::OnBelt,
            Offer::TakeParasol => self.tools.parasol = None,
            Offer::Spot(Use::Flag(flag)) => deed.flag = Some(flag),
            Offer::Spot(Use::Either(one, other)) => {
                let (sets, clears) = if now.flags.get(one) {
                    (other, one)
                } else {
                    (one, other)
                };
                (deed.flag, deed.clears) = (Some(sets), Some(clears));
            }
            Offer::Spot(_) => {
                self.rest = self.pos;
                self.embers = u8::MAX;
                self.breath = f32::MAX;
                self.tools.lamp = LampIs::OnBelt;
                self.tools.parasol = None;
            }
        }
        self.vel = Vec3::ZERO;
        self.look_along(to, 60.0 * PI);
        self.become_(Act::Reach);
    }

    pub(super) fn reach(&mut self, now: &Now<'_>) {
        self.breathe(-BACK);
        self.vel = Vec3::ZERO;
        self.stand(now, STEP);
        let ticks = if self.tools.rests {
            REST_TICKS
        } else {
            REACH_TICKS
        };
        if self.act == Act::Reach && self.since >= ticks {
            self.tools.rests = false;
            self.become_(Act::Ground);
        }
    }

    pub(super) fn throws(&mut self, now: &Now<'_>) {
        self.vel = toward(flat(self.vel), Vec3::ZERO, STOP * DT);
        self.travel(now, true);
        self.stand(now, STEP);
        if self.act == Act::Throw && self.since >= REACH_TICKS {
            self.become_(Act::Ground);
        }
    }

    /// After she was hit.
    pub(super) fn spare(&mut self) {
        self.tools.mercy = MERCY;
    }
}
