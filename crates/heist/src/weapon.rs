//! Turrets and the domes of the rovers: gimbals, lasers, EMPs, and what guards see.

use crate::{Bolt, Heist, Phase, Role, SEATS, Solids, TURRETS, drone, level, world::Act};
use netplay::{Input, Turn, glam::Vec3};

/// Ticks from the trigger to the shot, and to the next one.
pub const CHARGE: u8 = 12;
pub const COOLDOWN: u8 = 30;
pub const EMP_COOLDOWN: u8 = 180;
const RANGE: f32 = 60.0;
const DAMAGE: u8 = 34;
/// The ray may miss the drone's ball by this much.
const GENEROUS: f32 = 0.07;
/// Metres per tick.
const EMP_SPEED: f32 = 40.0 * netplay::DT;
const EMP_TRIGGER: f32 = 0.8;
const EMP_REACH: f32 = 1.5;
/// Long enough for a snapshot or two.
const BURST: u8 = 4;
const STUN: u8 = 90;
/// Of a guard's camera: metres and the cosine of half its angle.
const SIGHT: f32 = 22.0;
const SIGHT_COS: f32 = 0.8;

const fn degrees(d: i32) -> i32 {
    d * 65536 / 360
}
const fn pitch(d: i32) -> i16 {
    (d * 32767 / 90) as i16
}
const TURN: i32 = degrees(160);
const TURRET_PITCH: [i16; 2] = [pitch(-80), pitch(10)];
const DOME_PITCH: [i16; 2] = [pitch(-20), pitch(70)];
const SWEEP_PITCH: i16 = pitch(-35);
/// Raw angle per tick of a turret without a guard: 25 degrees a second.
const SWEEP: i32 = degrees(25) / 60;
/// Ticks of one sweep to and fro, over 140 degrees.
const SWEEP_TICKS: u32 = 672;

/// The direction of a raw yaw and pitch.
pub fn aim(yaw: u16, pitch: i16) -> Vec3 {
    let input = Input {
        yaw,
        pitch,
        ..Input::default()
    };
    let (sin_yaw, cos_yaw) = sin_cos(input.yaw_f());
    let (sin, cos) = sin_cos(input.pitch_f());
    Vec3::new(-sin_yaw * cos, sin, -cos_yaw * cos)
}

/// `f32::sin_cos` needs std; glam brings libm.
fn sin_cos(angle: f32) -> (f32, f32) {
    let v = netplay::glam::Vec2::from_angle(angle);
    (v.y, v.x)
}

/// Where on the ray a ball starts, if it is hit within `max`.
fn ball(from: Vec3, dir: Vec3, center: Vec3, radius: f32, max: f32) -> Option<f32> {
    let along = (center - from).dot(dir);
    let miss = (from + dir * along).distance_squared(center);
    (along > 0.0 && along < max + radius && miss < radius * radius).then_some(along.min(max))
}

/// A laser that left a muzzle this tick.
#[derive(Clone, Copy, Debug)]
pub struct Shot {
    pub node: usize,
    pub from: Vec3,
    pub dir: Vec3,
    /// To the wall or glass that stopped it.
    pub len: f32,
}

impl Heist {
    /// Where the camera and the weapon of a node are.
    pub fn muzzle(&self, node: usize) -> Vec3 {
        if node < TURRETS {
            level::TURRETS[node].pos
        } else {
            self.rovers[node - TURRETS].dome()
        }
    }

    /// Turns the weapon and pulls its triggers. Foreseeable, so it runs in `predict` too: the shot
    /// flies to the wall and breaks glass; whether a drone was in between is for `hit`.
    pub(crate) fn operate(&mut self, level: &Solids, seat: usize, input: Input, act: &mut Act) {
        let node = usize::from(self.operators[seat].node);
        let from = self.muzzle(node);
        let armed = matches!(self.phase, Phase::Playing | Phase::Lobby);
        let (gun, emp) = (&mut self.guns[node], &mut self.operators[seat].emp);
        if let Some(mount) = level::TURRETS.get(node) {
            let turn = i32::from(input.yaw.wrapping_sub(mount.yaw) as i16);
            gun.yaw = mount.yaw.wrapping_add(turn.clamp(-TURN, TURN) as u16);
            gun.pitch = input.pitch.clamp(TURRET_PITCH[0], TURRET_PITCH[1]);
        } else {
            gun.yaw = input.yaw;
            gun.pitch = input.pitch.clamp(DOME_PITCH[0], DOME_PITCH[1]);
        }
        let dir = aim(gun.yaw, gun.pitch);
        if armed && *emp == 0 && input.pressed(crate::button::SPECIAL) {
            *emp = EMP_COOLDOWN;
            gun.emp = EMP_COOLDOWN;
            act.emp = Some(node);
        }
        // Once charging it fires, so a click is enough.
        let go = gun.charge > 0 || input.pressed(crate::button::FIRE);
        if !armed || gun.cooldown > 0 || !go {
            gun.charge = 0;
            return;
        }
        gun.charge += 1;
        if gun.charge < CHARGE {
            return;
        }
        gun.charge = 0;
        gun.cooldown = COOLDOWN;
        gun.shots = gun.shots.wrapping_add(1);
        let hit = level.ray(from, dir, RANGE, |i| self.world.open(i));
        let len = hit.map_or(RANGE, |h| h.t);
        self.guns[node].set_end(from + dir * len);
        if let Some(hit) = hit {
            self.world.shatter(hit.solid);
        }
        act.shot = Some(Shot {
            node,
            from,
            dir,
            len,
        });
    }

    /// The first drone in the way of a shot, where the guard saw it.
    pub(crate) fn hit(&mut self, turn: &Turn<'_, Self>, seat: usize, shot: &Shot) {
        let seen = turn.seen_by(seat).map_or(self.drones, |past| past.drones);
        let targets = (0..SEATS).filter(|s| self.flies(*s) && seen[*s].alive);
        let first = targets
            .filter_map(|s| {
                let radius = drone::RADIUS + GENEROUS;
                ball(shot.from, shot.dir, seen[s].pos, radius, shot.len).map(|t| (t, s))
            })
            .min_by(|a, b| a.0.total_cmp(&b.0));
        if let Some((t, target)) = first {
            self.guns[shot.node].set_end(shot.from + shot.dir * t);
            self.hurt(target, DAMAGE);
        }
    }

    pub(crate) fn launch(&mut self, node: usize) {
        let gun = self.guns[node];
        let from = self.muzzle(node);
        if let Some(bolt) = self.bolts.iter_mut().find(|b| b.from == 0) {
            *bolt = Bolt {
                from: node as u8 + 1,
                pos: from,
                yaw: gun.yaw,
                pitch: gun.pitch,
                burst: 0,
            };
        }
    }

    pub(crate) fn fly_bolts(&mut self, level: &Solids) {
        for i in 0..self.bolts.len() {
            let bolt = self.bolts[i];
            if bolt.from == 0 {
                continue;
            }
            if bolt.burst > 0 {
                self.bolts[i].burst -= 1;
                if self.bolts[i].burst == 0 {
                    self.bolts[i] = Bolt::default();
                }
                continue;
            }
            let dir = aim(bolt.yaw, bolt.pitch);
            let wall = level.ray(bolt.pos, dir, EMP_SPEED, |i| self.world.open(i));
            let len = wall.map_or(EMP_SPEED, |w| w.t);
            let flying = (0..SEATS).filter(|s| self.flies(*s));
            let near = flying
                .filter_map(|s| ball(bolt.pos, dir, self.drones[s].pos, EMP_TRIGGER, len))
                .min_by(f32::total_cmp);
            let Some(t) = near.or(wall.map(|w| w.t)) else {
                self.bolts[i].pos += dir * EMP_SPEED;
                continue;
            };
            // not from inside the wall
            let at = bolt.pos + dir * (t - 0.05).max(0.0);
            for s in 0..SEATS {
                let way = self.drones[s].pos - at;
                let far = way.length();
                if self.flies(s)
                    && far < EMP_REACH
                    && level
                        .ray(at, way.normalize_or_zero(), far, |i| self.world.open(i))
                        .is_none()
                {
                    self.drones[s].stunned = STUN;
                    self.drones[s].cloak = 0;
                }
            }
            if near.is_none()
                && let Some(wall) = wall
            {
                self.world.shatter(wall.solid);
            }
            self.bolts[i] = Bolt {
                pos: at,
                burst: BURST,
                ..bolt
            };
        }
    }

    /// Whether the camera of `node` shows the drone in `seat`. Glass does not hide it.
    pub fn sees(&self, level: &Solids, node: usize, seat: usize) -> bool {
        let drone = &self.drones[seat];
        if !self.flies(seat) || drone.cloak > 0 {
            return false;
        }
        let (gun, from) = (&self.guns[node], self.muzzle(node));
        let way = drone.pos - from;
        let far = way.length();
        far < SIGHT
            && way.dot(aim(gun.yaw, gun.pitch)) > SIGHT_COS * far
            && self.clear(level, from, drone.pos)
    }

    /// Nothing but glass between two points.
    pub fn clear(&self, level: &Solids, from: Vec3, to: Vec3) -> bool {
        let way = to - from;
        let far = way.length();
        let glass = |i| self.world.open(i) || level::is_glass(level.solids()[i].kind);
        level
            .ray(from, way.normalize_or_zero(), far, glass)
            .is_none()
    }

    /// Cools the weapons, and turns the turrets that nobody controls.
    pub(crate) fn tend_guns(&mut self, tick: u32) {
        for node in 0..self.guns.len() {
            let crewed = self.guard_at(node).is_some();
            let gun = &mut self.guns[node];
            gun.cooldown = gun.cooldown.saturating_sub(u8::from(!crewed));
            if crewed {
                continue;
            }
            gun.emp = 0;
            gun.charge = 0;
            let Some(mount) = level::TURRETS.get(node) else {
                continue;
            };
            let at = ((tick + node as u32 * 97) % SWEEP_TICKS) as i32;
            let half = SWEEP_TICKS as i32 / 2;
            let goal = (half / 2 - (at - half).abs()) * SWEEP;
            let goal = mount.yaw.wrapping_add(goal as u16);
            let turn = i32::from(goal.wrapping_sub(gun.yaw) as i16).clamp(-3 * SWEEP, 3 * SWEEP);
            gun.yaw = gun.yaw.wrapping_add(turn as u16);
            let nod = (i32::from(SWEEP_PITCH) - i32::from(gun.pitch)).clamp(-200, 200);
            gun.pitch += nod as i16;
        }
    }

    pub fn guard_at(&self, node: usize) -> Option<usize> {
        (0..SEATS).find(|s| {
            self.roles[*s] == Role::Security && usize::from(self.operators[*s].node) == node
        })
    }
}
