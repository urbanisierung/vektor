//! The wardens: the valley's old field machines, set to keep everybody away from the bells. Light drives them, shade
//! holds them in the pose they are in.
//!
//! What each kind is and does is a table in `kinds`, where they stand in `camps`, the six large ones in `bells`,
//! walking and senses in `body`.

pub mod bells;
mod body;
pub mod bot;
pub mod camps;
pub mod kinds;

use crate::{
    flags,
    hero::{self, Blow, Hero, Struck},
    light::{Glow, Hour, Lights},
    maths::{hash, sin_cos, sqrt},
    now::Now,
};
pub use bells::Arena;
use body::{ahead, angle, flat};
use core::f32::consts::PI;
use kinds::{MOVES, Shape};
use netplay::{DT, glam::Vec3};

pub const MAX_FOES: usize = 24;
pub const MAX_BOLTS: usize = 8;
/// Camps nearer to Tam than this are awake, and stay so until she is a little farther.
pub const WAKES: f32 = 150.0;
const SLEEPS: f32 = 175.0;
/// Nobody comes back while she is nearer than this.
const UNSEEN: f32 = 60.0;
/// Light and sight are looked up every so many ticks.
const LOOKS: u32 = 6;
/// So many attack at the same time; the others wait their turn.
const AT_ONCE: usize = 2;

/// `FoeKind` in packages/longshadow-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Kind {
    #[default]
    None,
    Mower,
    Picker,
    Roller,
    CrowScarer,
    Lampbearer,
    /// The large one at a bell; which one is `Foe::bell`.
    Bell,
}

/// `FoeAct` in packages/longshadow-wasm.
pub mod act {
    /// Stands at its work.
    pub const REST: u8 = 0;
    /// On its round.
    pub const WALK: u8 = 1;
    /// Stops and straightens up: it is sure now.
    pub const NOTICE: u8 = 2;
    pub const CHASE: u8 = 3;
    /// Has lost her and looks where she was.
    pub const SEARCH: u8 = 4;
    pub const STAGGER: u8 = 5;
    /// Toppled or jammed: its works lie open.
    pub const OPEN: u8 = 6;
    pub const BROKEN: u8 = 7;
    /// The Dipper takes in light.
    pub const DRINK: u8 = 8;
    /// A bell warden before anybody comes.
    pub const SLEEP: u8 = 9;
    /// `MOVE + i` is move `i` of `kinds::MOVES`.
    pub const MOVE: u8 = 16;
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Foe {
    pub kind: Kind,
    pub pos: Vec3,
    pub yaw: f32,
    /// See `act`.
    pub act: u8,
    /// Ticks in this act. Stands still while it is held.
    pub since: u16,
    /// 0..1.
    pub health: f32,
    /// In shade: a statue.
    pub held: bool,
    /// How sure it is that somebody is there, 0..1.
    pub alarm: f32,
    /// Metres it has gone, for the legs.
    pub walked: f32,
    /// Of a lampbearer: what its lamp still stands, 0..1. Of a bell warden: the hour of its bell.
    pub extra: f32,
    /// Where it strikes, or where it last knew her.
    pub aim: Vec3,
    vel: Vec3,
    home: Vec3,
    /// Index in `Valley::camps` and there; `ALONE` for one that was put.
    camp: u8,
    slot: u8,
    /// Which corner of its round is next.
    leg: u8,
    /// Ticks since it last sensed her.
    lost: u16,
    /// Ticks until it may attack again.
    waits: u8,
    /// Ticks in which it hardly moved, and how it goes round.
    stuck: u8,
    veer: i8,
    poise: f32,
    /// This attack has met her.
    met: bool,
    sees: bool,
    /// Moves since the last special one.
    count: u8,
}

const ALONE: u8 = 255;
/// `Foe::camp` of a bell warden is this plus its hour.
const BELL: u8 = 200;

/// A thrown clay ball. In shade it hangs in the air.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Bolt {
    pub pos: Vec3,
    pub vel: Vec3,
    /// Ticks of flight left, 0 for none.
    pub left: u8,
    pub held: bool,
    /// Knocked back by Tam: it breaks wardens now.
    pub ours: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Foes {
    pub list: [Foe; MAX_FOES],
    pub bolts: [Bolt; MAX_BOLTS],
    /// A bit per slot of each camp: broken.
    down: [u8; camps::MOST],
    /// Camps to be filled again once she is far enough.
    due: u64,
    /// Tam stands in the light.
    bright: bool,
}

impl Default for Foes {
    fn default() -> Self {
        Self {
            list: [Foe::default(); MAX_FOES],
            bolts: [Bolt::default(); MAX_BOLTS],
            down: [0; camps::MOST],
            due: 0,
            bright: true,
        }
    }
}

/// What the wardens want from the world.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Asks {
    /// To set: a bell warden is broken.
    pub flag: Option<u16>,
    /// The Escapement turns the light itself.
    pub turn: Option<Hour>,
}

impl Foe {
    pub fn new(kind: Kind, pos: Vec3, yaw: f32) -> Self {
        Self {
            kind,
            pos,
            yaw,
            home: pos,
            aim: pos,
            health: 1.0,
            extra: 1.0,
            camp: ALONE,
            lost: u16::MAX,
            ..Self::default()
        }
    }

    pub fn spec(&self) -> &'static kinds::Spec {
        match self.kind {
            Kind::Bell => &kinds::BELLS[self.bell() as usize],
            kind => &kinds::SPECS[kind as usize],
        }
    }

    /// Of a bell warden: the hour of its bell; `Hour::Held` is the Escapement.
    pub fn bell(&self) -> Hour {
        Hour::from_u8(self.extra as u8).unwrap_or_default()
    }

    /// Its works, which have to be in the light: low in all of them, where the shade of a planted parasol reaches.
    pub fn heart(&self) -> Vec3 {
        self.pos + Vec3::Y * 1.1
    }

    pub fn broken(&self) -> bool {
        self.act == act::BROKEN
    }

    /// Middle and radius for a lock-on; None when there is nothing to fight.
    pub fn target(&self) -> Option<(Vec3, f32)> {
        (self.kind != Kind::None && !self.broken()).then(|| (self.heart(), self.spec().radius))
    }

    /// Where it carries a light that burns.
    pub fn lamp(&self) -> Option<Vec3> {
        let burns = match self.kind {
            Kind::Lampbearer => self.extra > 0.0 && !self.broken(),
            Kind::Bell => bells::shines(self),
            _ => false,
        };
        burns.then(|| self.pos + ahead(self.yaw) * 0.9 + Vec3::Y * self.spec().height * 0.8)
    }

    /// The move it is in, and whether that is still the sign before it (0), the blow (1) or the rest after it (2).
    pub fn moving(&self) -> Option<(usize, u8)> {
        let i = usize::from(self.act.checked_sub(act::MOVE)?);
        let m = MOVES.get(i)?;
        let stage = u8::from(self.since > m.wind) + u8::from(self.since > m.wind + m.hit);
        Some((i, stage))
    }

    fn become_(&mut self, act: u8) {
        self.act = act;
        self.since = 0;
        self.met = false;
    }

    /// A blow that reached it. Returns what it did to its health.
    fn take(&mut self, blow: &Blow) -> f32 {
        let spec = self.spec();
        let mut hard = blow.force / spec.hits;
        let from = -flat(blow.dir).normalize_or_zero();
        let front = ahead(self.yaw).dot(from) > 0.3;
        match self.kind {
            // Iron in front, works behind.
            Kind::Roller if front && self.act != act::OPEN => hard *= 0.12,
            Kind::Lampbearer if self.extra > 0.0 && front => {
                self.extra = (self.extra - 0.5 * blow.force).max(0.0);
                hard *= 0.5;
            }
            Kind::Bell => hard = bells::take(self, hard),
            _ => {}
        }
        if self.held && self.kind != Kind::Bell {
            hard *= 1.5;
        }
        let before = self.health;
        self.health = (before - hard).max(0.0);
        self.alarm = 1.0;
        self.lost = 0;
        if self.health < 0.001 {
            self.health = 0.0;
            // In shade it stands on until the light finds out.
            self.become_(act::BROKEN);
        } else if self.kind == Kind::Bell {
            bells::shut(self, before);
        } else if !self.held {
            self.poise += blow.force * if self.act == act::STAGGER { 0.5 } else { 1.0 };
            let armoured = self.kind == Kind::Roller && front;
            if (self.poise >= spec.poise || blow.force >= 2.0) && !armoured && self.act != act::OPEN
            {
                // The next time it takes twice as much.
                self.poise = -spec.poise;
                self.become_(act::STAGGER);
                self.vel = flat(blow.dir) * (1.5 + blow.force);
            } else if matches!(self.act, act::REST | act::WALK | act::SEARCH) {
                self.become_(act::NOTICE);
            }
        }
        before - self.health
    }
}

impl Foes {
    /// Puts one there by hand, for tests and stills. It belongs to no camp and is gone when Tam is far away.
    pub fn put(&mut self, foe: Foe) -> Option<usize> {
        let i = self.list.iter().position(|f| f.kind == Kind::None)?;
        self.list[i] = foe;
        Some(i)
    }

    /// See `Command::Put`.
    pub fn stage(&mut self, bits: u32, at: Vec3, behind: f32) {
        use Kind::{Bell, CrowScarer, Lampbearer, Mower, Picker, Roller};
        let kinds = [Mower, Picker, Roller, CrowScarer, Lampbearer, Bell];
        let Some(kind) = kinds.get((bits as usize & 15).wrapping_sub(1)) else {
            return;
        };
        let mut foe = Foe::new(*kind, at, angle(0.0, behind + PI));
        foe.act = (bits >> 8) as u8;
        foe.since = (bits >> 16) as u16;
        foe.aim = at + ahead(foe.yaw) * 4.0;
        if *kind == Bell {
            foe.extra = (bits >> 4 & 15).min(5) as f32;
        }
        self.put(foe);
    }

    /// Lamps that wardens carry: they wake what is held as Tam's own does.
    pub fn light_up(&self, lights: &mut Lights) {
        for lamp in self.list.iter().filter_map(Foe::lamp) {
            lights.add(Glow::lamp(lamp));
        }
    }

    /// Whether something as heavy as a rolling warden goes through this point right now.
    pub fn rams(&self, at: Vec3, reach: f32) -> bool {
        self.list.iter().any(|f| {
            let rolls = f.moving().is_some_and(|(i, stage)| {
                stage == 1 && !f.held && matches!(MOVES[i].shape, Shape::Body)
            });
            rolls && f.heart().distance(at) < reach + f.spec().radius
        })
    }

    /// She rested or lost her last ember: the camps are filled again behind her back.
    pub fn refill(&mut self) {
        self.due = u64::MAX;
    }

    pub fn step(&mut self, now: &Now<'_>, hero: &mut Hero) -> Asks {
        let mut asks = Asks::default();
        if now.light.left == crate::light::TURN - 1
            || (hero.act == hero::Act::Down && hero.since == 1)
        {
            self.refill();
        }
        if now.tick.is_multiple_of(16) {
            self.wake(now, hero.pos);
        }
        if now.tick.is_multiple_of(LOOKS) {
            self.bright = hero.lamp_on || now.lit(hero.pos + Vec3::Y);
        }
        let blow = hero.tools.blow;
        let mut busy = self
            .list
            .iter()
            .filter(|f| f.moving().is_some() && !f.held)
            .count();
        let mut cry = None;
        for i in 0..MAX_FOES {
            if self.list[i].kind == Kind::None {
                continue;
            }
            let mut foe = self.list[i];
            let looks = (now.tick + i as u32).is_multiple_of(LOOKS);
            if looks && (foe.act != act::BROKEN || foe.since < 400) {
                let was = foe.held;
                foe.held = foe.shaded(now);
                if was && !foe.held && foe.kind == Kind::Bell {
                    bells::woke(&mut foe);
                }
            }
            if let Some(blow) = blow.filter(|b| foe.reached(b)) {
                let phase = bells::phase(&foe);
                let stood = !foe.broken();
                foe.take(&blow);
                if stood && foe.broken() {
                    // Now: awake it is a tick old before this loop looks at it again.
                    self.fell(&foe, &mut asks);
                }
                if foe.kind == Kind::Bell && bells::phase(&foe) > phase && !foe.broken() {
                    // What drove it warms her.
                    hero.embers += 1;
                }
            }
            if !foe.held {
                foe.since = foe.since.saturating_add(1);
                foe.waits = foe.waits.saturating_sub(1);
                let back = 0.6 * DT;
                foe.poise -= foe.poise.clamp(-back, back);
                if looks {
                    foe.sees = foe.looks_for(now, hero, self.bright);
                }
                let before = foe.act;
                let idle = foe.moving().is_none();
                if foe.kind == Kind::Bell {
                    bells::live(&mut foe, now, hero, self.bright, &mut asks);
                } else {
                    foe.live(now, hero, busy < AT_ONCE, i as i32);
                }
                busy += usize::from(idle && foe.moving().is_some());
                if foe.act == act::NOTICE && before != act::NOTICE {
                    cry = Some((foe.camp, foe.pos));
                }
                self.strike(&mut foe, hero);
            }
            if foe.broken() && foe.since == 0 {
                self.fell(&foe, &mut asks);
            }
            foe.stand_off(hero);
            self.list[i] = foe;
        }
        if let Some((camp, from)) = cry {
            for foe in &mut self.list {
                let near = foe.camp == camp && foe.pos.distance(from) < 25.0;
                if near && foe.kind != Kind::Bell {
                    foe.alarm = foe.alarm.max(0.95);
                    foe.aim = hero.pos;
                }
            }
        }
        self.keep_apart();
        self.fly(now, hero);
        asks
    }

    /// Fills camps that she comes near to, and empties those she leaves.
    fn wake(&mut self, now: &Now<'_>, tam: Vec3) {
        for foe in &mut self.list {
            if foe.kind != Kind::None
                && foe.pos.distance(tam) > SLEEPS
                && foe.home.distance(tam) > SLEEPS
            {
                *foe = Foe::default();
            }
        }
        for (c, camp) in now.valley.camps.iter().enumerate().take(camps::MOST) {
            let at = Vec3::new(camp.x, tam.y, camp.z);
            let d = at.distance(tam);
            if self.due >> c & 1 != 0 && d > UNSEEN {
                self.due &= !(1 << c);
                self.down[c] = 0;
                for foe in self
                    .list
                    .iter_mut()
                    .filter(|f| f.camp == c as u8 && f.broken())
                {
                    *foe = Foe::default();
                }
            }
            if d > WAKES {
                continue;
            }
            for (slot, kind) in camp.kinds.iter().enumerate() {
                let there =
                    |f: &Foe| f.kind != Kind::None && f.camp == c as u8 && f.slot == slot as u8;
                if self.down[c] >> slot & 1 == 0 && !self.list.iter().any(there) {
                    self.put(camps::foe(now.valley, c, slot, *kind));
                }
            }
        }
        for (hour, arena) in now.valley.arenas.iter().enumerate() {
            let camp = BELL + hour as u8;
            let there = self
                .list
                .iter()
                .any(|f| f.kind != Kind::None && f.camp == camp);
            let Some(arena) = arena else { continue };
            if arena.at.distance(tam) > WAKES || there {
                continue;
            }
            let broken = now.flags.get(flags::BELL_WARDENS + hour as u16);
            self.put(Foe {
                camp,
                extra: hour as f32,
                act: if broken { act::BROKEN } else { act::SLEEP },
                since: if broken { u16::MAX } else { 0 },
                health: if broken { 0.0 } else { 1.0 },
                ..Foe::new(Kind::Bell, arena.at, arena.yaw)
            });
        }
    }

    fn fell(&mut self, foe: &Foe, asks: &mut Asks) {
        if foe.kind == Kind::Bell {
            asks.flag = Some(flags::BELL_WARDENS + foe.bell() as u16);
        } else if let Some(down) = self.down.get_mut(usize::from(foe.camp)) {
            *down |= 1 << foe.slot;
        }
    }

    /// What a move does while it strikes.
    fn strike(&mut self, foe: &mut Foe, hero: &mut Hero) {
        let Some((i, 1)) = foe.moving() else { return };
        let m = &MOVES[i];
        if matches!(m.shape, Shape::Bolt) {
            if !foe.met {
                foe.met = true;
                self.throw(foe, hero.pos);
            }
            return;
        }
        if foe.met || !foe.meets(m, hero) {
            return;
        }
        foe.met = true;
        if hero.strike_at(foe.pos, m.embers, m.force, m.breaks) == Struck::Guarded {
            // The blow comes back up its arm.
            foe.waits = foe.waits.max(40);
        }
    }

    fn throw(&mut self, foe: &Foe, at: Vec3) {
        const SPEED: f32 = 19.0;
        let from = foe.pos + ahead(foe.yaw) * 0.7 + Vec3::Y * foe.spec().height * 0.85;
        let to = at + Vec3::Y * 0.9 - from;
        let time = (to.length() / SPEED).max(0.2);
        let bolt = Bolt {
            pos: from,
            vel: to / time + Vec3::Y * 0.5 * PULL * time,
            left: 200,
            ..Bolt::default()
        };
        if let Some(free) = self.bolts.iter_mut().find(|b| b.left == 0) {
            *free = bolt;
        }
    }

    fn fly(&mut self, now: &Now<'_>, hero: &mut Hero) {
        let blow = hero.tools.blow;
        for i in 0..MAX_BOLTS {
            let mut bolt = self.bolts[i];
            if bolt.left == 0 {
                continue;
            }
            if (now.tick + i as u32).is_multiple_of(3) {
                bolt.held = !now.lit(bolt.pos);
            }
            if let Some(b) = blow.filter(|b| b.at.distance(bolt.pos) < b.reach + 0.5) {
                bolt.ours = true;
                bolt.vel = b.dir * 24.0 + Vec3::Y * 2.0;
            }
            if !bolt.held {
                bolt.left -= 1;
                bolt.vel.y -= PULL * DT;
                let way = bolt.vel * DT;
                let far = way.length();
                if now.feel(bolt.pos, way / far.max(1e-4), far).is_some() {
                    bolt.left = 0;
                }
                bolt.pos += way;
                let middle = hero.pos + Vec3::Y * 0.9;
                let off = bolt.pos - middle;
                if bolt.ours {
                    let hit = Blow {
                        at: bolt.pos,
                        dir: bolt.vel.normalize_or_zero(),
                        reach: 0.3,
                        force: 2.0,
                    };
                    if let Some(foe) = self
                        .list
                        .iter_mut()
                        .find(|f| f.kind != Kind::None && f.reached(&hit))
                    {
                        foe.take(&hit);
                        if foe.broken() && foe.since == 0 {
                            let foe = *foe;
                            // A bell warden cannot be broken this way: `bells::take` lets nothing through.
                            self.fell(&foe, &mut Asks::default());
                        }
                        bolt.left = 0;
                    }
                } else if off.y.abs() < 1.0 && flat(off).length() < 0.5 {
                    let from = bolt.pos - bolt.vel;
                    if hero.strike_at(from, 1, 0.8, false) != Struck::Missed {
                        bolt.left = 0;
                    }
                }
            }
            self.bolts[i] = bolt;
        }
    }

    fn keep_apart(&mut self) {
        for i in 0..MAX_FOES {
            for j in 0..MAX_FOES {
                let (a, b) = (self.list[i], self.list[j]);
                let still = a.held || a.broken() || a.kind == Kind::Bell || a.spec().run == 0.0;
                if i == j || a.kind == Kind::None || b.kind == Kind::None || still || b.broken() {
                    continue;
                }
                let away = flat(a.pos - b.pos);
                let room = a.spec().radius + b.spec().radius + 0.3;
                let d = away.length();
                if d < room && d > 1e-3 && (a.pos.y - b.pos.y).abs() < 3.0 {
                    self.list[i].pos += away * ((room - d) * 0.3 / d);
                }
            }
        }
    }
}

/// On a thrown ball, m/s².
const PULL: f32 = 7.0;

impl Foe {
    /// Shade holds it when its works lie in it; that of a planted parasol also when it falls on a part of them,
    /// because Tam cannot plant it inside the machine.
    fn shaded(&self, now: &Now<'_>) -> bool {
        let heart = self.heart();
        let near = |foot: Vec3| flat(foot - self.pos).length() < self.spec().radius + 1.6;
        let wide = self.spec().radius * 0.6;
        !now.lit(heart)
            || now.lights.canopy.is_some_and(near)
                && [Vec3::X, Vec3::NEG_X, Vec3::Z, Vec3::NEG_Z]
                    .iter()
                    .any(|side| !now.lit(heart + *side * wide))
    }

    /// Whether a ball of this radius touches its body.
    pub fn touched(&self, at: Vec3, radius: f32) -> bool {
        let spec = self.spec();
        let up = (at.y - self.pos.y).clamp(0.0, spec.height);
        (self.pos + Vec3::Y * up).distance(at) < radius + spec.radius
    }

    fn reached(&self, blow: &Blow) -> bool {
        !self.broken() && self.touched(blow.at, blow.reach)
    }

    /// Whether the move it strikes with touches Tam now.
    fn meets(&self, m: &kinds::Move, hero: &Hero) -> bool {
        let to = hero.pos - self.pos;
        let (d, up) = (flat(to).length(), to.y);
        let tall = up > -1.6 && up < self.spec().height + 0.4;
        let off = angle(self.yaw, hero::facing(flat(to))).abs();
        match m.shape {
            Shape::Arc { reach, half, low } => {
                let over = low && up > 0.75;
                tall && !over
                    && d < reach + hero::RADIUS
                    && (off < half || d < self.spec().radius + 0.4)
            }
            Shape::Spot { radius } => {
                hero.pos.distance(self.aim) < radius + hero::RADIUS
                    && (hero.pos.y - self.aim.y).abs() < 1.5
            }
            Shape::Body => tall && d < self.spec().radius + hero::RADIUS + 0.25,
            Shape::Ring { reach } => {
                let done = f32::from(self.since - m.wind) / f32::from(m.hit);
                up.abs() < 0.5 && (d - reach * done).abs() < 0.7
            }
            Shape::Bolt => false,
        }
    }

    /// Nobody walks through them, held or not.
    fn stand_off(&self, hero: &mut Hero) {
        let up = hero.pos.y - self.pos.y;
        if !self.broken() && up > -1.6 && up < self.spec().height {
            hero.keep_off(self.pos, self.spec().radius * 0.8 + hero::RADIUS);
        }
    }

    fn begin(&mut self, i: u8) {
        self.become_(act::MOVE + i);
        self.count = self.count.wrapping_add(1);
    }

    /// One tick in the light.
    fn live(&mut self, now: &Now<'_>, hero: &mut Hero, may: bool, me: i32) {
        let spec = self.spec();
        self.notice(now, hero);
        match self.act {
            act::REST => {
                self.go(now, Vec3::ZERO);
                if self.curious(now) {
                    self.become_(act::NOTICE);
                } else if self.since > 150 && spec.walk > 0.0 {
                    self.become_(act::WALK);
                }
            }
            act::WALK => {
                let to = camps::corner(now.valley, self);
                if self.curious(now) {
                    self.become_(act::NOTICE);
                } else if self.steer(now, to, spec.walk) < 1.5 || self.since > 3000 {
                    self.leg = self.leg.wrapping_add(1);
                    self.become_(act::REST);
                }
            }
            act::NOTICE => {
                self.face(self.aim, spec.turn * 1.5);
                self.go(now, Vec3::ZERO);
                if self.since > 38 {
                    self.waits = 10;
                    self.become_(act::CHASE);
                }
            }
            act::CHASE => self.chase(now, hero, may, me),
            act::SEARCH => {
                let (sin, cos) = sin_cos(f32::from(self.since) * 0.02);
                let round = self.aim + Vec3::new(sin, 0.0, cos) * 3.0;
                self.steer(now, round, spec.walk);
                if self.alarm >= 1.0 {
                    self.become_(act::CHASE);
                } else if self.since > 300 {
                    self.alarm = 0.0;
                    self.become_(act::WALK);
                }
            }
            act::STAGGER => {
                self.go(now, Vec3::ZERO);
                if self.since > 48 {
                    self.waits = 0;
                    self.become_(act::CHASE);
                }
            }
            act::OPEN => {
                self.go(now, Vec3::ZERO);
                if self.since > 200 {
                    self.waits = 30;
                    self.become_(act::CHASE);
                }
            }
            act::BROKEN => {}
            _ => self.carry_on(now, hero),
        }
    }

    /// Turns its head at a noise; true once it is sure.
    fn curious(&mut self, _: &Now<'_>) -> bool {
        if self.alarm > 0.35 {
            self.face(self.aim, self.spec().turn * 0.7);
        }
        self.alarm >= 1.0
    }

    fn chase(&mut self, now: &Now<'_>, hero: &Hero, may: bool, me: i32) {
        let spec = self.spec();
        let to = flat(hero.pos - self.pos);
        let d = to.length();
        // Too far from its field, or she is long gone.
        let far = self.pos.distance(self.home) > 70.0 && spec.run > 0.0;
        if self.lost > 330 || far || hero.gone() {
            self.alarm = if far { 0.0 } else { 0.5 };
            self.become_(if far { act::WALK } else { act::SEARCH });
            return;
        }
        let level = (hero.pos.y - self.pos.y).abs() < spec.height + 0.5 || spec.run == 0.0;
        let faces = angle(self.yaw, hero::facing(to)).abs() < 0.45;
        if self.waits == 0 && may && self.sees && level && faces {
            let pick = hash(now.tick as i32, me, 71);
            let fit =
                |i: &&u8| (MOVES[usize::from(**i)].near..MOVES[usize::from(**i)].far).contains(&d);
            let fits = spec.moves.iter().filter(fit).count();
            if let Some(i) = spec
                .moves
                .iter()
                .filter(fit)
                .nth((pick * fits as f32) as usize)
            {
                self.begin(*i);
                return;
            }
        }
        let stand = spec.stand + if may { 0.0 } else { 2.0 };
        if d > stand || self.lost > 0 {
            self.steer(now, self.aim, spec.run);
        } else {
            self.face(hero.pos, spec.turn);
            // Gives ground when she is too close, and circles while it waits.
            let side = Vec3::new(-to.z, 0.0, to.x) * if me % 2 == 0 { 1.0 } else { -1.0 };
            let back = -to * ((stand - d) / stand);
            self.go(
                now,
                (side.normalize_or_zero() * 0.35 + back.normalize_or_zero() * 0.5) * spec.walk,
            );
        }
    }

    /// In the middle of a move.
    fn carry_on(&mut self, now: &Now<'_>, hero: &Hero) {
        let Some((i, stage)) = self.moving() else {
            self.become_(act::CHASE);
            return;
        };
        let (m, spec) = (&MOVES[i], self.spec());
        match stage {
            0 => {
                // Follows her until shortly before the blow, so that a step aside in time helps.
                if self.since + kinds::COMMITS < m.wind {
                    self.face(hero.pos, spec.turn);
                    self.aim = hero.pos;
                }
                self.go(now, Vec3::ZERO);
            }
            1 => {
                // Past her it lets go.
                let past = matches!(m.shape, Shape::Body)
                    && flat(hero.pos - self.pos).dot(ahead(self.yaw)) < -2.5;
                if past {
                    self.since = m.wind + m.hit;
                }
                let blocked = m.drive > 0.0 && self.go_hard(now, ahead(self.yaw) * m.drive);
                if blocked && matches!(m.shape, Shape::Body) {
                    self.become_(act::OPEN);
                }
            }
            _ => {
                self.go(now, Vec3::ZERO);
                if self.since > m.wind + m.hit + m.rest {
                    self.waits = 12 + (hash(now.tick as i32, i as i32, 72) * 40.0) as u8;
                    self.become_(act::CHASE);
                }
            }
        }
    }
}

/// For `World::cues`: (kind, seat, place, strength).
pub fn cues(old: &Foes, new: &Foes, push: &mut impl FnMut(u32, u32, Vec3, f32)) {
    use crate::cue;
    for (i, (a, b)) in old.list.iter().zip(&new.list).enumerate() {
        if a.kind != b.kind || b.kind == Kind::None {
            continue;
        }
        let mut say = |kind, strength| push(kind, i as u32 + 1, b.pos, strength);
        if a.held != b.held {
            say(cue::FOE_HELD, if b.held { 0.0 } else { 0.5 });
        }
        if b.health < a.health {
            say(cue::FOE_HIT, a.health - b.health);
        }
        let begins = b.act != a.act || b.since < a.since;
        if begins && b.act >= act::MOVE {
            say(cue::FOE_WIND, f32::from(b.act - act::MOVE));
        } else if begins {
            match b.act {
                act::NOTICE => say(cue::FOE_NOTICE, 0.0),
                act::OPEN => say(cue::FOE_OPEN, 0.0),
                act::BROKEN => say(cue::FOE_BREAK, 0.0),
                _ => {}
            }
        }
        if let (Some((i, 0)), Some((_, 1))) = (a.moving(), b.moving()) {
            say(cue::FOE_BLOW, i as f32);
        }
    }
    for (a, b) in old.bolts.iter().zip(&new.bolts) {
        if a.left > 0 && b.left == 0 {
            push(cue::BOLT, 255, b.pos, sqrt(b.vel.length()));
        }
    }
}
