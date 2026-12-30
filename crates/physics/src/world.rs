//! Rapier behind numbered slots: slot `i` is row `i` of `matrices`, which the engine draws from as it is.
use rapier3d::control::{CharacterLength, KinematicCharacterController};
use rapier3d::parry::query::ShapeCastOptions;
use rapier3d::prelude::*;
use std::sync::{Mutex, PoisonError};

/// Most hits kept between two looks. Those that come later are left out.
pub const MAX_HITS: usize = 64;
/// slot, slot, strength, xyz
pub const HIT_FLOATS: usize = 6;
/// Steepest ground a walker climbs, radians.
const STEEPEST: f32 = 0.87;
/// What counts as the same height for a walker.
const LEVEL: f32 = 0.02;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    /// Falls, is pushed, sleeps when it has come to rest.
    Loose,
    /// Never moves.
    Fixed,
    /// Goes where it is told and pushes what is in its way.
    Moved,
}

#[derive(Clone, Copy, Debug)]
pub struct Stuff {
    pub density: f32,
    pub friction: f32,
    pub bounce: f32,
    /// How fast it loses speed by itself, 1/s: linear, turning.
    pub drag: [f32; 2],
    /// Looks ahead, so that it never flies through something thin.
    pub fast: bool,
}
impl Default for Stuff {
    fn default() -> Self {
        Self {
            density: 1.0,
            friction: 0.6,
            bounce: 0.0,
            drag: [0.0, 0.05],
            fast: false,
        }
    }
}

struct Hold {
    to: Pose,
    speed: f32,
}
struct Slot {
    body: RigidBodyHandle,
    /// Pose one step ago.
    was: Pose,
    hold: Option<Hold>,
    /// A walker on its way up a step.
    climbs: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Tie {
    /// As if glued.
    Weld,
    /// Turns every way, like a shoulder. `limit`: how far, radians.
    Ball,
    /// Turns about `axis`. `limit`: from, to, radians.
    Hinge,
    /// Slides along `axis`. `limit`: from, to.
    Slider,
    /// No further apart than `limit[1]`.
    Rope,
    /// Wants to be `limit[0]` long; stiffness, damping.
    Spring,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Seen {
    pub slot: usize,
    pub far: f32,
    pub normal: Vector,
}

/// `[slot, slot, strength, x, y, z]`, the strongest of each pair and step.
#[derive(Default)]
struct Listener(Mutex<Vec<[f32; HIT_FLOATS]>>);

impl EventHandler for Listener {
    fn handle_collision_event(
        &self,
        bodies: &RigidBodySet,
        colliders: &ColliderSet,
        event: CollisionEvent,
        pair: Option<&ContactPair>,
    ) {
        let (CollisionEvent::Started(a, b, _), Some(pair)) = (event, pair) else {
            return;
        };
        let Some(manifold) = pair.manifolds().iter().find(|m| !m.points.is_empty()) else {
            return;
        };
        let Some(first) = colliders.get(pair.collider1) else {
            return;
        };
        let at = first
            .position()
            .transform_point(manifold.points[0].local_p1);
        let speed = |c: ColliderHandle| {
            let body = colliders.get(c).and_then(Collider::parent);
            body.and_then(|b| bodies.get(b))
                .map_or(Vector::ZERO, |b| b.velocity_at_point(at))
        };
        let slot = |c: ColliderHandle| colliders.get(c).map_or(0, |c| c.user_data as usize) as f32;
        // The normal leads from the first to the second.
        let between = speed(pair.collider1) - speed(pair.collider2);
        let strength = between.dot(manifold.data.normal);
        if strength <= 0.0 {
            return;
        }
        let (a, b) = (slot(a), slot(b));
        let mut hits = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some(hit) = hits.iter_mut().find(|h| h[0] == a && h[1] == b) {
            if strength > hit[2] {
                *hit = [a, b, strength, at.x, at.y, at.z];
            }
        } else if hits.len() < MAX_HITS {
            hits.push([a, b, strength, at.x, at.y, at.z]);
        }
    }
    fn handle_contact_force_event(
        &self,
        _: f32,
        _: &RigidBodySet,
        _: &ColliderSet,
        _: &ContactPair,
        _: f32,
    ) {
    }
    fn handle_soft_body_tear_event(&self, _: &SoftBodySet, _: &SoftBodyTearEvent) {}
}

pub struct World {
    rapier: PhysicsWorld,
    slots: Vec<Option<Slot>>,
    /// Shapes for the next body.
    shapes: Vec<(Pose, SharedShape)>,
    ties: Vec<Option<ImpulseJointHandle>>,
    /// 16 floats a slot, column by column; zeros where nothing is.
    pub matrices: Vec<f32>,
    listener: Listener,
}

impl World {
    /// `unit`: how many units of this world make a metre.
    pub fn new(gravity: Vector, step: f32, unit: f32, capacity: usize) -> Self {
        let mut rapier = PhysicsWorld::new();
        rapier.gravity = gravity;
        rapier.integration_parameters.dt = step;
        rapier.integration_parameters.length_unit = unit;
        Self {
            rapier,
            slots: (0..capacity).map(|_| None).collect(),
            shapes: Vec::new(),
            ties: Vec::new(),
            matrices: vec![0.0; capacity * 16],
            listener: Listener::default(),
        }
    }

    pub fn shape(&mut self, at: Pose, shape: SharedShape) {
        self.shapes.push((at, shape));
    }

    /// Makes a body of the shapes given before. None: no shape, or no slot is free.
    pub fn add(&mut self, kind: Kind, at: Pose, stuff: Stuff) -> Option<usize> {
        let shapes = std::mem::take(&mut self.shapes);
        let slot = self.slots.iter().position(Option::is_none)?;
        if shapes.is_empty() || !at.is_finite() {
            return None;
        }
        let body = match kind {
            Kind::Loose => RigidBodyBuilder::dynamic(),
            Kind::Fixed => RigidBodyBuilder::fixed(),
            Kind::Moved => RigidBodyBuilder::kinematic_position_based(),
        }
        .pose(at)
        .linear_damping(stuff.drag[0])
        .angular_damping(stuff.drag[1])
        .ccd_enabled(stuff.fast);
        let body = self.rapier.insert_body(body);
        for (at, shape) in shapes {
            let collider = ColliderBuilder::new(shape)
                .position(at)
                .density(stuff.density)
                .friction(stuff.friction)
                .restitution(stuff.bounce)
                .active_events(ActiveEvents::COLLISION_EVENTS)
                .user_data(slot as u128);
            self.rapier.insert_collider(collider, Some(body));
        }
        self.slots[slot] = Some(Slot {
            body,
            was: at,
            hold: None,
            climbs: false,
        });
        self.draw(slot, &at);
        Some(slot)
    }
    pub fn remove(&mut self, slot: usize) {
        if let Some(s) = self.slots.get_mut(slot).and_then(Option::take) {
            self.rapier.remove_body(s.body);
            self.matrices[slot * 16..][..16].fill(0.0);
        }
    }

    fn body(&self, slot: usize) -> Option<&RigidBody> {
        let s = self.slots.get(slot)?.as_ref()?;
        self.rapier.bodies.get(s.body)
    }
    fn body_mut(&mut self, slot: usize) -> Option<&mut RigidBody> {
        let s = self.slots.get(slot)?.as_ref()?;
        self.rapier.bodies.get_mut(s.body)
    }

    pub fn pose(&self, slot: usize) -> Option<Pose> {
        self.body(slot).map(|b| *b.position())
    }
    /// Along, turning.
    pub fn velocity(&self, slot: usize) -> Option<[Vector; 2]> {
        self.body(slot).map(|b| [b.linvel(), b.angvel()])
    }
    pub fn asleep(&self, slot: usize) -> bool {
        self.body(slot)
            .is_none_or(|b| b.is_sleeping() || b.is_fixed())
    }
    /// There at once, at rest.
    pub fn place(&mut self, slot: usize, at: Pose) {
        let Some(body) = self.body_mut(slot).filter(|_| at.is_finite()) else {
            return;
        };
        let handles = [body.is_fixed(), body.is_kinematic()];
        body.set_position(at, true);
        if handles[1] {
            body.set_next_kinematic_position(at);
        }
        if !handles[0] {
            body.set_linvel(Vector::ZERO, true);
            body.set_angvel(Vector::ZERO, true);
        }
        if let Some(Some(s)) = self.slots.get_mut(slot) {
            s.was = at;
        }
        self.draw(slot, &at);
    }
    /// For a moved one: it is there after the next step, and pushes on its way.
    pub fn go(&mut self, slot: usize, at: Pose) {
        if let Some(body) = self.body_mut(slot)
            && body.is_kinematic()
            && at.is_finite()
        {
            body.set_next_kinematic_position(at);
        }
    }
    pub fn set_velocity(&mut self, slot: usize, along: Vector, turning: Vector) {
        if let Some(body) = self.body_mut(slot)
            && body.is_dynamic()
            && along.is_finite()
            && turning.is_finite()
        {
            body.set_linvel(along, true);
            body.set_angvel(turning, true);
        }
    }
    /// A knock at a point, mass times speed.
    pub fn push(&mut self, slot: usize, knock: Vector, at: Vector) {
        if let Some(body) = self.body_mut(slot)
            && knock.is_finite()
            && at.is_finite()
        {
            body.apply_impulse_at_point(knock, at, true);
        }
    }
    pub fn mass(&self, slot: usize) -> f32 {
        self.body(slot).map_or(0.0, RigidBody::mass)
    }

    /// Like a hand: draws a loose body towards a pose, no faster than `speed`. It still meets others.
    pub fn hold(&mut self, slot: usize, to: Pose, speed: f32) {
        let Some(body) = self
            .body_mut(slot)
            .filter(|b| b.is_dynamic() && to.is_finite())
        else {
            return;
        };
        body.set_gravity_scale(0.0, true);
        if let Some(Some(s)) = self.slots.get_mut(slot) {
            s.hold = Some(Hold { to, speed });
        }
    }
    /// Keeps its speed, so it can be thrown.
    pub fn release(&mut self, slot: usize) {
        if let Some(Some(s)) = self.slots.get_mut(slot)
            && s.hold.take().is_some()
            && let Some(body) = self.body_mut(slot)
        {
            body.set_gravity_scale(1.0, true);
        }
    }

    pub fn tie(
        &mut self,
        kind: Tie,
        [a, b]: [usize; 2],
        [at_a, at_b]: [Vector; 2],
        axis: Vector,
        limit: [f32; 2],
        spring: [f32; 2],
    ) -> Option<usize> {
        let handle = |slot: usize| Some(self.slots.get(slot)?.as_ref()?.body);
        let (first, second) = (handle(a)?, handle(b)?);
        let axis = axis.try_normalize().unwrap_or(Vector::Y);
        let limited = limit[0] < limit[1];
        let joint: GenericJoint = match kind {
            Tie::Weld => {
                // Stays turned as the two are now.
                let turn = self.pose(b)?.rotation.inverse() * self.pose(a)?.rotation;
                FixedJointBuilder::new()
                    .local_frame1(Pose::from_translation(at_a))
                    .local_frame2(Pose::from_parts(at_b, turn))
                    .build()
                    .into()
            }
            Tie::Ball => {
                let mut j = SphericalJointBuilder::new();
                if limited {
                    for axis in [JointAxis::AngX, JointAxis::AngY, JointAxis::AngZ] {
                        j = j.limits(axis, limit);
                    }
                }
                j.local_anchor1(at_a).local_anchor2(at_b).build().into()
            }
            Tie::Hinge => {
                let mut j = RevoluteJointBuilder::new(axis);
                if limited {
                    j = j.limits(limit);
                }
                j.local_anchor1(at_a).local_anchor2(at_b).build().into()
            }
            Tie::Slider => {
                let mut j = PrismaticJointBuilder::new(axis);
                if limited {
                    j = j.limits(limit);
                }
                j.local_anchor1(at_a).local_anchor2(at_b).build().into()
            }
            Tie::Rope => RopeJointBuilder::new(limit[1])
                .local_anchor1(at_a)
                .local_anchor2(at_b)
                .build()
                .into(),
            Tie::Spring => SpringJointBuilder::new(limit[0], spring[0], spring[1])
                .local_anchor1(at_a)
                .local_anchor2(at_b)
                .build()
                .into(),
        };
        let mut joint = joint;
        // Parts of one thing overlap at their joint.
        joint.set_contacts_enabled(matches!(kind, Tie::Rope | Tie::Spring));
        let handle = self
            .rapier
            .impulse_joints
            .insert(first, second, joint, true);
        let free = self.ties.iter().position(Option::is_none);
        let i = free.unwrap_or(self.ties.len());
        if free.is_none() {
            self.ties.push(None);
        }
        self.ties[i] = Some(handle);
        Some(i)
    }
    pub fn untie(&mut self, tie: usize) {
        if let Some(handle) = self.ties.get_mut(tie).and_then(Option::take) {
            // The body may be gone, and its joints with it.
            self.rapier.remove_impulse_joint(handle);
        }
    }

    fn all_but(&self, slot: Option<usize>) -> QueryFilter<'static> {
        let filter = QueryFilter::default();
        match slot.and_then(|s| self.slots.get(s)?.as_ref()) {
            Some(s) => filter.exclude_rigid_body(s.body),
            None => filter,
        }
    }
    fn slot_of(&self, collider: ColliderHandle) -> usize {
        self.rapier.colliders[collider].user_data as usize
    }

    /// The first thing a ray meets. `far` in units, whatever the length of `way`.
    pub fn ray(&self, from: Vector, way: Vector, far: f32, but: Option<usize>) -> Option<Seen> {
        let ray = Ray::new(from, way.try_normalize()?);
        let filter = self.all_but(but);
        let (collider, hit) = self
            .rapier
            .cast_ray_and_get_normal(&ray, far, true, filter)?;
        Some(Seen {
            slot: self.slot_of(collider),
            far: hit.time_of_impact,
            normal: hit.normal,
        })
    }
    /// The same with the whole of a body, as if it stood at `from`.
    pub fn sweep(&self, slot: usize, from: Pose, way: Vector, far: f32) -> Option<Seen> {
        let way = way.try_normalize()?;
        let body = self.body(slot)?;
        let filter = self.all_but(Some(slot));
        let mut near: Option<Seen> = None;
        for &c in body.colliders() {
            let collider = &self.rapier.colliders[c];
            let own = collider.position_wrt_parent().copied().unwrap_or_default();
            let options = ShapeCastOptions::with_max_time_of_impact(far);
            let hit = self
                .rapier
                .cast_shape(&(from * own), way, collider.shape(), options, filter);
            if let Some((other, hit)) = hit
                && near.is_none_or(|n| hit.time_of_impact < n.far)
            {
                near = Some(Seen {
                    slot: self.slot_of(other),
                    far: hit.time_of_impact,
                    normal: hit.normal1,
                });
            }
        }
        near
    }

    /// Walks a moved body by `by`, along walls and up steps as high as `step`. It is there after
    /// the next step of the world. True: it stands on something.
    pub fn walk(&mut self, slot: usize, by: Vector, step: f32) -> bool {
        let Some(body) = self
            .body(slot)
            .filter(|b| b.is_kinematic() && by.is_finite())
        else {
            return false;
        };
        let Some(&c) = body.colliders().first() else {
            return false;
        };
        let at = *body.position();
        let climbs = self.slots[slot].as_ref().is_some_and(|s| s.climbs);
        // Going up it may leave the ground, and needs no stairs.
        let step = if by.y > 0.0 { 0.0 } else { step };
        let ledge = self.ledge(slot, at, by, step);
        // Its round foot would slip off the edge that it is getting onto.
        let level = climbs && ledge.is_some_and(|h| h.abs() < LEVEL);
        let wanted = if level { by.with_y(0.0) } else { by };

        let collider = &self.rapier.colliders[c];
        let own = collider.position_wrt_parent().copied().unwrap_or_default();
        let controller = KinematicCharacterController {
            max_slope_climb_angle: STEEPEST,
            min_slope_slide_angle: STEEPEST,
            snap_to_ground: (step > 0.0 && !level).then_some(CharacterLength::Absolute(step)),
            ..Default::default()
        };
        let queries = self
            .rapier
            .query_pipeline_with_filter(self.all_but(Some(slot)));
        let dt = self.rapier.integration_parameters.dt;
        let done =
            controller.move_shape(dt, &queries, collider.shape(), &(at * own), wanted, |_| ());
        let mut to = done.translation;
        let flat = by.with_y(0.0);
        let blocked = to.dot(flat) < 0.5 * flat.length_squared();
        let up = ledge.filter(|&h| h >= LEVEL && blocked && done.grounded);
        if let Some(h) = up {
            to = flat.with_y(h);
        }
        self.go(slot, Pose::from_parts(at.translation + to, at.rotation));
        if let Some(Some(s)) = self.slots.get_mut(slot) {
            s.climbs = level || up.is_some();
        }
        done.grounded || level || up.is_some()
    }
    /// How much higher the floor is half its width ahead, if that is a step it can take.
    fn ledge(&self, slot: usize, at: Pose, by: Vector, step: f32) -> Option<f32> {
        let way = by.with_y(0.0).try_normalize().filter(|_| step > 0.0)?;
        let body = self.body(slot)?;
        let size = self.rapier.colliders[*body.colliders().first()?].compute_aabb();
        let far = size.half_extents().x.min(size.half_extents().z);
        let from = |v: Vector| Pose::from_parts(at.translation + v, at.rotation);
        let high = Vector::Y * step;
        if self.sweep(slot, at, Vector::Y, step).is_some()
            || self.sweep(slot, from(high), way, far).is_some()
        {
            return None;
        }
        let floor = self.sweep(slot, from(high + way * far), -Vector::Y, step + LEVEL)?;
        (floor.normal.y > STEEPEST.cos()).then_some(step - floor.far + LEVEL * 0.5)
    }

    /// One step of the fixed length.
    pub fn step(&mut self) {
        let dt = self.rapier.integration_parameters.dt;
        for slot in self.slots.iter_mut().flatten() {
            let Some(body) = self.rapier.bodies.get_mut(slot.body) else {
                continue;
            };
            slot.was = *body.position();
            let Some(Hold { to, speed }) = &slot.hold else {
                continue;
            };
            // Most of the way in a few steps, so that it does not shake.
            let rate = 0.3 / dt;
            let along = (to.translation - slot.was.translation) * rate;
            let turn = to.rotation * slot.was.rotation.inverse();
            let turn = if turn.w < 0.0 { -turn } else { turn };
            body.set_linvel(along.clamp_length_max(*speed), true);
            body.set_angvel(turn.to_scaled_axis() * rate, true);
        }
        self.rapier.step_with_events(&(), &self.listener);
    }

    /// Writes `matrices`: `part` of the way from the last step but one to the last.
    pub fn view(&mut self, part: f32) {
        for i in 0..self.slots.len() {
            let Some(slot) = &self.slots[i] else {
                continue;
            };
            let Some(now) = self.pose(i) else {
                continue;
            };
            let at = if part >= 1.0 || slot.was == now {
                now
            } else {
                slot.was.lerp(&now, part)
            };
            self.draw(i, &at);
        }
    }
    fn draw(&mut self, slot: usize, at: &Pose) {
        self.matrices[slot * 16..][..16].copy_from_slice(&at.to_mat4().to_cols_array());
    }

    /// Hands out what has hit since the last look, and forgets it. Returns how many.
    pub fn take_hits(&mut self, out: &mut [f32]) -> usize {
        let hits = self
            .listener
            .0
            .get_mut()
            .unwrap_or_else(PoisonError::into_inner);
        let n = hits.len();
        for (hit, out) in hits.drain(..).zip(out.as_chunks_mut::<HIT_FLOATS>().0) {
            out.copy_from_slice(&hit);
        }
        n
    }
}

pub fn pose(p: &[f32]) -> Pose {
    let turn = Rotation::from_xyzw(p[3], p[4], p[5], p[6]);
    let turn = if turn.length_squared() > 1e-6 {
        turn.normalize()
    } else {
        Rotation::IDENTITY
    };
    Pose::from_parts(Vector::new(p[0], p[1], p[2]), turn)
}
