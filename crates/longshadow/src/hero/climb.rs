//! Climbing: her chest `GAP` in front of a wall, found again in every tick by feeling for it. The same for land,
//! walls, boulders and held things.

use super::*;
use crate::now::Touch;

const CLIMB: f32 = 1.75;
/// Of that speed and its breath, on the flattest slope that has to be climbed.
const SCRAMBLE: f32 = 1.8;
const SCRAMBLE_COST: f32 = 0.6;
const LEAP: f32 = 5.2;
const LEAP_TICKS: u16 = 20;
/// From the wall to the middle of her body, and from her feet to her chest.
const GAP: f32 = 0.36;
const CHEST: f32 = 1.1;
/// From her chest to her hands.
const HANDS: f32 = 0.5;
/// Room she needs round her chest.
const ROOM: f32 = 0.2;
/// She holds on to nothing that leans out further than this.
const LEANS: f32 = -0.3;
/// A lip that sticks out no further than this can be passed.
const LIP: f32 = 0.8;

impl Hero {
    fn chest(&self) -> Vec3 {
        self.pos + up_along(self.normal) * CHEST
    }

    /// Holds on at `point`. The picture follows smoothly.
    fn hold(&mut self, touch: &Touch) {
        self.normal = touch.normal;
        self.on = touch.held;
        self.put(touch.point + touch.normal * GAP - up_along(touch.normal) * CHEST);
    }

    /// Moves her at once; the picture follows.
    fn put(&mut self, pos: Vec3) {
        self.lag = (self.shown() - pos).clamp_length_max(1.4);
        self.pos = pos;
    }

    /// Whether she is on a wall or over an edge now, because she pushes against one. `after` ticks of pushing.
    pub(super) fn push_on(&mut self, now: &Now<'_>, want: &Want, after: u8) -> bool {
        let dir = want.dir.normalize_or_zero();
        let wall = (want.dir.length() > 0.3 && self.loose == 0 && !self.spent)
            .then(|| self.wall_ahead(now, dir))
            .flatten();
        let Some(wall) = wall else {
            self.push = 0;
            return false;
        };
        self.push = self.push.saturating_add(1);
        if self.push <= after {
            return false;
        }
        self.push = 0;
        if self.over(now, self.pos, wall.point, wall.normal, 0.45..1.35) {
            return true;
        }
        // A low thing without room on top is no wall.
        if now
            .feel(self.pos + Vec3::Y * CHEST, dir, RADIUS + 0.5)
            .is_none()
            && wall.normal.y < 0.5
        {
            return false;
        }
        self.vel = Vec3::ZERO;
        self.hold(&wall);
        self.become_(Act::Climb);
        true
    }

    fn wall_ahead(&self, now: &Now<'_>, dir: Vec3) -> Option<Touch> {
        // Steep ground begins at her feet, or right before them.
        let land = &now.valley.land;
        for reach in [0.0, RADIUS + 0.15] {
            let foot = self.pos + dir * reach;
            let foot = foot.with_y(land.height(foot.x, foot.z));
            let slope = now.slope(foot.x, foot.z);
            let uphill = -flat(slope).normalize_or_zero();
            if slope.y < WALKABLE && self.pos.y < foot.y + 0.3 && dir.dot(uphill) > 0.4 {
                let chest = foot + slope * GAP + up_along(slope) * CHEST;
                return now
                    .feel(chest + slope * 0.6, -slope, 1.6)
                    .filter(|t| t.normal.y < WALKABLE);
            }
        }
        let grips = |t: &Touch| {
            (LEANS..WALKABLE).contains(&t.normal.y)
                && flat(t.normal).normalize_or_zero().dot(dir) < -0.6
        };
        let reach = RADIUS + 0.22;
        let chest = now.feel(self.pos + Vec3::Y * CHEST, dir, reach);
        chest.filter(grips).or_else(|| {
            // Anything between her knees and her chest, however thin.
            let front = Capsule {
                pos: self.pos + Vec3::Y * 0.85,
                half: 0.4,
                radius: 0.08,
            };
            let hit = now.shapes().sweep(&front, dir * reach, |_| false);
            let low = hit.map(|hit| Touch {
                t: hit.t * reach,
                point: hit.point,
                normal: hit.normal,
                held: now.held_at(hit.solid),
            });
            let rock = || now.feel(self.pos + Vec3::Y * 0.6, dir, reach);
            low.filter(grips).or_else(rock).filter(grips)
        })
    }

    /// From `by`, pulls herself over the edge above `point` when there is a place to stand, this high above her feet.
    fn over(
        &mut self,
        now: &Now<'_>,
        by: Vec3,
        point: Vec3,
        normal: Vec3,
        rise: core::ops::Range<f32>,
    ) -> bool {
        let into = -flat(normal).normalize_or_zero();
        let top = |far: f32| {
            let from = (point + into * far).with_y(self.pos.y + rise.end + 0.05);
            now.feel(from, Vec3::NEG_Y, rise.end - rise.start + 0.05)
        };
        // A thin wall ends before the place where she would like to stand.
        let (near, far) = (top(0.08), top(RADIUS + 0.06));
        let thin = near.is_some_and(|n| far.is_none_or(|f| f.point.y < n.point.y - 0.1));
        let Some(top) = (if thin { near } else { far }) else {
            return false;
        };
        // Starting inside a wall is no edge.
        if top.t < 0.02 || top.normal.y < WALKABLE || !fits(now, top.point + Vec3::Y * 0.01) {
            return false;
        }
        // Up beside the wall and in over its top, whatever it is made of.
        let ball = |feet: Vec3| Capsule {
            radius: 0.18,
            half: 0.4,
            pos: feet + Vec3::Y * 0.75,
        };
        let shapes = now.shapes();
        let over = by.with_y(top.point.y + 0.05);
        let up = Vec3::Y * (over.y - by.y).max(0.0);
        if shapes.sweep(&ball(by), up, |_| false).is_some()
            || shapes
                .sweep(&ball(over), top.point - by.with_y(top.point.y), |_| false)
                .is_some()
        {
            return false;
        }
        self.aim = top.point;
        self.span = 14 + (7.0 * (top.point.y - self.pos.y).max(0.0)) as u16;
        self.vel = Vec3::ZERO;
        self.on = top.held;
        self.become_(Act::Mantle);
        true
    }

    /// First up, then in.
    pub(super) fn mantle(&mut self) {
        let at = |tick: u16, from: f32, to: f32| {
            crate::maths::ramp(from, to, f32::from(tick) / f32::from(self.span))
        };
        let part = |from, to| {
            let (was, is) = (at(self.since - 1, from, to), at(self.since, from, to));
            if was >= 1.0 {
                1.0
            } else {
                (is - was) / (1.0 - was)
            }
        };
        let way = self.aim - self.pos;
        let ahead = flat(way);
        self.pos += (ahead * part(0.35, 1.0)).with_y(way.y * part(0.0, 0.75));
        self.look_along(ahead, TURN);
        if self.since >= self.span {
            self.pos = self.aim;
            self.vel = ahead.normalize_or_zero() * 1.0;
            self.normal = Vec3::Y;
            self.become_(Act::Ground);
        }
    }

    fn let_go(&mut self, now: &Now<'_>, vel: Vec3, ticks: u8) {
        self.vel = vel + self.carried(now);
        self.on = None;
        self.loose = ticks;
        let land = now.valley.land.height(self.pos.x, self.pos.z);
        self.pos.y = self.pos.y.max(land);
        self.become_(Act::Air);
    }

    pub(super) fn climb(&mut self, now: &Now<'_>, want: &Want) {
        let normal = self.normal;
        let up = up_along(normal);
        let away = flat(normal).normalize_or_zero();
        let mut right = (-normal).cross(up);
        // Seen from the other side, right is left.
        if right.dot(want.right) < -0.3 {
            right = -right;
        }
        let wish = (up * want.y + right * want.x).clamp_length_max(1.0);
        let leaps = self.act == Act::Leap;
        let eases = (normal.y / WALKABLE).clamp(0.0, 1.0);
        self.breathe(if leaps {
            0.0
        } else if wish.length_squared() > 0.01 {
            COST_CLIMB * mix(1.0, SCRAMBLE_COST, eases)
        } else if self.rests {
            -BACK_LEDGE
        } else {
            COST_HOLD
        });
        if self.spent && !self.rests {
            self.let_go(now, away * 1.2, 45);
            return;
        }
        if !leaps && !self.rests && !self.slipped && self.breath_left() < SLIPS {
            (self.slip, self.slipped) = (SLIP_TICKS, true);
        }
        self.slip = self.slip.saturating_sub(1);
        if leaps {
            self.vel *= 0.955;
            if self.since > LEAP_TICKS {
                self.become_(Act::Climb);
            }
        } else if want.presses(button::JUMP) {
            self.jump = EARLY;
            if wish.length() > 0.3 && wish.dot(up) > -0.5 {
                self.breath = (self.breath - COST_LEAP).max(0.01);
                self.vel = wish.normalize() * LEAP;
                self.become_(Act::Leap);
            } else {
                self.let_go(now, away * 4.6 + Vec3::Y * 4.2, 24);
                self.yaw = facing(away);
                return;
            }
        } else if want.presses(button::DODGE) {
            self.let_go(now, away * 0.6, 30);
            return;
        } else if self.slip > 0 {
            self.vel = up * -SLIP;
        } else {
            self.vel = toward(
                self.vel,
                wish * CLIMB * mix(1.0, SCRAMBLE, eases),
                16.0 * DT,
            );
        }
        // Along the wall, however it has turned.
        self.vel -= normal * self.vel.dot(normal);
        self.crawl(now, up, away);
        if matches!(self.act, Act::Climb | Act::Leap) {
            self.look_along(-flat(self.normal), TURN);
            let toes = self.pos + Vec3::Y * 0.3 - flat(self.normal) * (GAP - 0.08);
            let ledge = now.feel(toes, Vec3::NEG_Y, 0.5);
            self.rests = ledge.is_some_and(|l| l.t > 0.0 && l.normal.y > WALKABLE);
        }
    }

    /// One tick along the wall: into corners, round them, over edges.
    fn crawl(&mut self, now: &Now<'_>, up: Vec3, away: Vec3) {
        let normal = self.normal;
        let chest = self.chest();
        let mut step = self.vel * DT;
        let rises = self.vel.dot(up);

        if rises < -0.1 {
            let floor = now.feel(self.pos + normal * 0.05 + Vec3::Y * 0.4, Vec3::NEG_Y, 0.45);
            if let Some(floor) = floor.filter(|f| f.t > 0.0 && f.normal.y > WALKABLE) {
                self.put(floor.point);
                self.vel = Vec3::ZERO;
                self.become_(Act::Ground);
                return;
            }
        }
        if rises > 0.1 {
            // Her hands reach over the edge before her chest does.
            let hands = chest + up * HANDS;
            let free = now
                .feel(hands + normal * 0.05, -normal, GAP + 0.35)
                .is_none();
            let edge = chest - normal * GAP;
            if free
                && self.over(
                    now,
                    self.pos,
                    edge,
                    normal,
                    CHEST - 0.2..CHEST + HANDS + 0.5,
                )
            {
                return;
            }
            let roof = now.shapes().ray(chest, up, 0.68, |_| false);
            if roof.is_some_and(|r| r.normal.dot(up) < -0.3) {
                if self.pass_lip(now, chest, away) {
                    return;
                }
                step -= up * step.dot(up);
                self.vel -= up * rises;
            }
        }

        let ball = Capsule {
            pos: chest,
            half: 0.0,
            radius: ROOM,
        };
        if let Some(hit) = now.shapes().sweep(&ball, step, |_| false)
            && hit.normal.dot(normal) < 0.9
        {
            if hit.normal.y < -0.1 && rises > 0.1 && self.pass_lip(now, chest, away) {
                return;
            }
            // An inner corner, or something in the way.
            if (LEANS..WALKABLE).contains(&hit.normal.y) {
                self.hold(&Touch {
                    t: 0.0,
                    point: hit.point,
                    normal: hit.normal,
                    held: now.held_at(hit.solid),
                });
            }
            self.vel = Vec3::ZERO;
            return;
        }

        let to = chest + step;
        // A bank beside the wall: no way through the ground.
        if to.y < now.valley.land.height(to.x, to.z) + 0.05 {
            self.vel = Vec3::ZERO;
            return;
        }
        if let Some(wall) = now.feel(to + normal * 0.3, -normal, GAP + 0.85) {
            if wall.normal.y > WALKABLE {
                // The wall has become a slope.
                let land = now.valley.land.height(to.x, to.z);
                self.put(wall.point.with_y(wall.point.y.max(land)));
                self.vel = flat(self.vel);
                self.normal = wall.normal;
                self.become_(Act::Ground);
            } else if wall.normal.y > LEANS {
                let turns = (normal + (wall.normal - normal) * 0.3).normalize();
                self.normal = turns;
                self.on = wall.held;
                self.pos = wall.point + turns * GAP - up_along(turns) * CHEST;
            } else {
                self.vel = Vec3::ZERO;
            }
            return;
        }
        if now
            .feel(chest + normal * 0.3, -normal, GAP + 0.85)
            .is_none()
        {
            // It is gone: water that runs again.
            self.let_go(now, Vec3::ZERO, 20);
            return;
        }
        // Past an outer edge.
        if !self.round(now, to, up) {
            self.vel = Vec3::ZERO;
        }
    }

    fn round(&mut self, now: &Now<'_>, to: Vec3, up: Vec3) -> bool {
        if rises_most(self.vel, up) {
            return self.over(
                now,
                self.pos,
                to - self.normal * GAP,
                self.normal,
                0.3..CHEST + 0.9,
            );
        }
        let way = (self.vel - up * self.vel.dot(up)).normalize_or_zero();
        if way == Vec3::ZERO {
            return false;
        }
        let from = to + way * 0.15 - self.normal * (GAP + 0.2);
        let Some(side) = now.feel(from, -way, 0.6) else {
            return false;
        };
        let climbs = (LEANS..WALKABLE).contains(&side.normal.y) && side.t > 0.0;
        if !climbs || side.normal.dot(way) < 0.3 {
            return false;
        }
        let ball = Capsule {
            pos: side.point + side.normal * GAP,
            half: 0.0,
            radius: ROOM,
        };
        if now.shapes().overlap(&ball, |_| false).is_some() {
            return false;
        }
        self.hold(&side);
        self.vel = Vec3::ZERO;
        true
    }

    /// Eaves and overhanging slabs: out, up and in again, when they are no wider than `LIP`.
    fn pass_lip(&mut self, now: &Now<'_>, chest: Vec3, away: Vec3) -> bool {
        const RISE: f32 = 0.9;
        let ball = |pos| Capsule {
            pos,
            half: 0.0,
            radius: ROOM * 0.8,
        };
        let shapes = now.shapes();
        let out = away * (LIP - GAP + 0.3);
        if shapes.sweep(&ball(chest), out, |_| false).is_some()
            || shapes
                .sweep(&ball(chest + out), Vec3::Y * RISE, |_| false)
                .is_some()
        {
            return false;
        }
        let top = chest + out + Vec3::Y * RISE;
        match now.feel(top, -away, LIP + 0.6) {
            Some(wall) if (LEANS..WALKABLE).contains(&wall.normal.y) => {
                self.hold(&wall);
                self.breath = (self.breath - 0.8).max(0.01);
                true
            }
            Some(_) => false,
            None => self.over(
                now,
                self.pos + out,
                chest + out * 0.7,
                away,
                CHEST..CHEST + RISE + 0.8,
            ),
        }
    }
}

fn rises_most(vel: Vec3, up: Vec3) -> bool {
    let rises = vel.dot(up);
    rises > 0.0 && rises * rises > vel.length_squared() * 0.4
}
