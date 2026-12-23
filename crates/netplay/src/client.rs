//! One player's side of a match. Offline it runs the whole game, bots included. Online it runs its
//! own seat ahead of the server, so that inputs arrive in time: each snapshot replaces the state
//! and the inputs since then are played again. What that changes is drawn as an offset that fades.

use crate::{
    Cue, Cues, Game, Input, MAX_SEATS, SNAPSHOT_EVERY, Turn, Who, diff,
    host::View,
    wire::{MAX_INPUTS, Name, Packet, Reader, Reject, decode, encode},
};
use glam::Vec3;
use solid::glam;

const RING: usize = 128;
/// Snapshots kept, for drawing the others and as bases for the next ones. The server never uses a
/// base older than HISTORY ticks.
const SHOTS: usize = 32;
/// Ticks for which a snapshot can serve as a base.
pub const HISTORY: u32 = SHOTS as u32 * SNAPSHOT_EVERY;
/// Ticks between the newest snapshot and what is drawn of the others, so that there usually is a
/// later one to blend towards.
const BLEND: f32 = SNAPSHOT_EVERY as f32 + 1.0;
/// Past the second state `View::of` goes on at most this far.
pub const MAX_ALPHA: f32 = 2.0;
/// Ticks that an input should arrive before the server needs it.
const MARGIN: i32 = 2;
const MARGIN_MAX: i32 = 8;
/// Larger corrections (m) are not smoothed.
const SNAP: f32 = 2.0;
/// What is left of a visual offset after one tick.
const DECAY: f32 = 0.8;
const MAX_LEAD: i32 = 100;
/// Larger clock errors (ticks) are jumped over instead of stretching time.
const MAX_ERR: f64 = 20.0;
// In steps.
const HELLO: u32 = 30;
const PING: u32 = 30;
const PING_FAST: u32 = 6;
const FAST_PONGS: u32 = 5;
const MAX_RTT: u32 = 600;
const TIMEOUT: u32 = 180;
const RAISE_EVERY: u32 = 30;
const LOWER_AFTER: u32 = 1200;
/// A lead (ticks) this much below the usual one means that we were paused.
const PAUSED: f32 = 3.0;

/// Everything that belongs to one connection. `*_at` and `next_*` are values of `Client::now`.
#[derive(Clone, Debug)]
struct Session {
    /// Our seat, once the server accepted us.
    welcomed: Option<usize>,
    /// The name the server has welcomed.
    named: Name,
    /// The name in the last Hello.
    sent: Name,
    /// Tick of the newest snapshot. Valid while online.
    newest: u32,
    /// Tick of the last snapshot whose cues were given out.
    cued: u32,
    /// Usual number of ticks from a new snapshot to our tick.
    lead: f32,
    /// Our tick after the last hard jump. The server never saw most inputs up to it.
    jumped_to: u32,
    /// The tick we should be at minus `tick`. Valid with `pongs > 0`.
    err: f64,
    pongs: u32,
    /// Pongs for older pings say nothing: we were paused since.
    pings_from: u32,
    margin: i32,
    raised_at: u32,
    starved_at: u32,
    heard_at: u32,
    next_hello: u32,
    next_ping: u32,
}

impl Session {
    fn new(now: u32) -> Self {
        Self {
            welcomed: None,
            named: [0; 16],
            sent: [0; 16],
            newest: 0,
            cued: 0,
            lead: 6.0,
            jumped_to: 0,
            err: 0.0,
            pongs: 0,
            pings_from: now,
            margin: MARGIN,
            raised_at: now,
            starved_at: now,
            heard_at: now,
            next_hello: now,
            next_ping: now,
        }
    }
}

pub struct Client<G: Game> {
    pub level: G::Level,
    /// The match at `tick`. Online only our own seat is ahead of the newest snapshot.
    pub game: G,
    pub tick: u32,
    pub seat: usize,
    pub online: bool,
    /// Why the server did not let us in. Stays set until a server does.
    pub rejected: Option<Reject>,
    /// UTF-8, zero padded. Sent when a connection starts and when it changes.
    pub name: Name,
    /// Everyone's name by seat, zero for none.
    pub names: [Name; MAX_SEATS],
    /// Rises when `names` changes.
    pub names_revision: u32,
    /// Bots in the offline match.
    pub bots: usize,
    skill: u32,
    memory: G::Bots,
    prev: G,
    /// Drawn position minus simulated position of our seat, now and one tick ago.
    off: [Vec3; 2],
    shots: [Option<(u32, G)>; SHOTS],
    /// Own inputs by tick.
    ring: [Input; RING],
    cues: Cues,
    /// Counts steps and never jumps, unlike `tick`.
    now: u32,
    inputs_due: bool,
    session: Session,
}

impl<G: Game> Client<G> {
    /// Starts offline and alone.
    pub fn new() -> Self {
        let game = G::new(0, 0);
        let mut client = Self {
            level: G::level(),
            prev: game.clone(),
            game,
            tick: 0,
            seat: 0,
            online: false,
            rejected: None,
            name: [0; 16],
            names: [[0; 16]; MAX_SEATS],
            names_revision: 0,
            bots: 0,
            skill: 1,
            memory: G::Bots::default(),
            off: [Vec3::ZERO; 2],
            shots: [const { None }; SHOTS],
            ring: [Input::default(); RING],
            cues: Cues::default(),
            now: 0,
            inputs_due: false,
            session: Session::new(0),
        };
        client.solo(0, 1, 0, 0);
        client
    }

    /// Starts a new offline match with `bots` computer players. Ignored while online.
    pub fn solo(&mut self, bots: usize, skill: u32, seed: u32, options: u32) {
        if self.online {
            return;
        }
        self.bots = bots.min(G::SEATS - 1);
        self.skill = skill.min(2);
        self.memory = G::Bots::default();
        self.game = G::new(seed, options);
        self.tick = 0;
        self.seat = 0;
        let mut names = [[0; 16]; MAX_SEATS];
        for (seat, name) in names.iter_mut().enumerate().take(self.bots + 1) {
            self.game.join(&self.level, seat);
            if seat > 0 {
                *name = pad(G::bot_name(seat));
            }
        }
        self.set_names(names);
        self.ring = [Input::default(); RING];
        self.off = [Vec3::ZERO; 2];
        self.prev = self.game.clone();
        self.cues.clear();
    }

    /// One tick.
    pub fn step(&mut self, input: Input) {
        self.now = self.now.wrapping_add(1);
        if self.online {
            if self.now.wrapping_sub(self.session.heard_at) >= TIMEOUT {
                self.disconnect();
            } else {
                self.adjust_clock();
            }
        }
        self.off = [self.off[1], self.off[1] * DECAY];
        self.ring[self.tick.wrapping_add(1) as usize % RING] = input;
        self.inputs_due = true;
        if self.online {
            self.predict();
            G::cues(&self.prev, &self.game, Who::Own(self.seat), &mut self.cues);
            self.cue_others();
            return;
        }
        self.tick = self.tick.wrapping_add(1);
        self.prev = self.game.clone();
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[self.seat] = input;
        for seat in (0..G::SEATS).filter(|s| *s != self.seat) {
            if self.game.seated(seat) {
                inputs[seat] = self
                    .game
                    .drive(&self.level, &mut self.memory, seat, self.skill);
            }
        }
        self.game.step(&self.level, &Turn::new(self.tick, &inputs));
        G::cues(&self.prev, &self.game, Who::All, &mut self.cues);
    }

    fn predict(&mut self) {
        self.tick = self.tick.wrapping_add(1);
        self.prev = self.game.clone();
        let input = self.ring[self.tick as usize % RING];
        self.game.predict(&self.level, self.seat, input, self.tick);
    }

    fn adjust_clock(&mut self) {
        let stretch = f64::from(self.time_scale()) - 1.0;
        let s = &mut self.session;
        s.err -= stretch;
        if s.margin > MARGIN && self.now.wrapping_sub(s.starved_at) >= LOWER_AFTER {
            s.margin -= 1;
            s.err -= 1.0;
            s.starved_at = self.now;
        }
    }

    /// How many ticks before ours the others are drawn.
    fn behind(&self) -> f32 {
        self.session.lead + BLEND
    }

    /// The snapshot that follows `tick`.
    fn after(&self, tick: u32) -> Option<&(u32, G)> {
        let later = self.shots.iter().flatten();
        later
            .filter(|(t, _)| diff(*t, tick) > 0)
            .min_by_key(|(t, _)| diff(*t, tick))
    }

    fn at(&self, tick: u32) -> Option<&G> {
        let slot = &self.shots[(tick / SNAPSHOT_EVERY) as usize % SHOTS];
        slot.as_ref().filter(|(t, _)| *t == tick).map(|(_, g)| g)
    }

    /// Cues of everything that has just come on screen.
    fn cue_others(&mut self) {
        let shown = self.tick.wrapping_sub(self.behind() as u32);
        let mut cues = core::mem::take(&mut self.cues);
        while let Some((tick, next)) = self.after(self.session.cued) {
            if diff(*tick, shown) > 0 {
                break;
            }
            if let Some(old) = self.at(self.session.cued) {
                G::cues(old, next, Who::Others(self.seat), &mut cues);
            }
            self.session.cued = *tick;
        }
        self.cues = cues;
    }

    /// Cues since the last call to `clear_cues`.
    pub fn cues(&self) -> &[Cue] {
        self.cues.as_slice()
    }
    pub fn clear_cues(&mut self) {
        self.cues.clear();
    }

    /// Multiply the frame time with this: it keeps the inputs arriving just in time.
    pub fn time_scale(&self) -> f32 {
        let err = self.session.err;
        if !self.online || err.abs() < 0.5 {
            return 1.0;
        }
        1.0 + (err * 0.02).clamp(-0.05, 0.05) as f32
    }

    /// Goes offline and starts over alone. Call it when the connection is lost; a new session
    /// starts with the next `transmit`.
    pub fn disconnect(&mut self) {
        self.session = Session::new(self.now);
        if self.online {
            self.online = false;
            self.shots = [const { None }; SHOTS];
            self.solo(0, 1, 0, 0);
        }
    }

    fn set_names(&mut self, names: [Name; MAX_SEATS]) {
        if self.names != names {
            self.names = names;
            self.names_revision = self.names_revision.wrapping_add(1);
        }
    }

    /// What to draw, `alpha` (0..=1) of the way from the previous tick to the current one.
    pub fn view(&self, alpha: f32) -> View<'_, G> {
        let own = [&self.prev, &self.game];
        let mut view = View {
            own,
            own_alpha: alpha,
            others: own,
            others_alpha: alpha,
            seat: self.seat,
            offset: self.off[0].lerp(self.off[1], alpha),
            online: self.online,
        };
        if self.online {
            // From the current tick to the moment that is drawn of the others.
            let back = self.behind() + 1.0 - alpha;
            let whole = back as u32;
            let shown = self.tick.wrapping_sub(whole).wrapping_sub(1);
            let part = 1.0 - (back - whole as f32);
            // The drawn moment is `shown + part`.
            let before = |tick: u32| {
                let shots = self.shots.iter().flatten();
                shots
                    .filter(move |(t, _)| diff(*t, tick) <= 0)
                    .max_by_key(|(t, _)| diff(*t, tick))
            };
            let from = before(shown);
            let pair = match (from, self.after(shown)) {
                (Some(from), Some(to)) => Some((from, to)),
                // A snapshot is late or lost: carry on as before for a moment.
                (Some(last), None) => before(last.0.wrapping_sub(1)).map(|from| (from, last)),
                _ => None,
            };
            if let Some(((a, from), (b, to))) = pair {
                view.others = [from, to];
                let alpha = (diff(shown, *a) as f32 + part) / diff(*b, *a) as f32;
                view.others_alpha = alpha.min(MAX_ALPHA);
            } else if let Some((_, only)) = from.or_else(|| self.after(shown)) {
                view.others = [only, only];
            }
        }
        view
    }

    pub fn receive(&mut self, packet: &[u8]) {
        match decode(packet) {
            Some(Packet::Welcome { version, seat, .. }) => {
                // Welcomes the name we sent, which may not be the current one any more.
                self.session.named = self.session.sent;
                if !self.online {
                    if version == G::VERSION {
                        self.session.welcomed = Some(usize::from(seat));
                        self.rejected = None;
                    } else {
                        self.rejected = Some(Reject::Version);
                    }
                }
            }
            Some(Packet::Reject(reason)) => {
                if !self.online {
                    self.rejected = Some(reason);
                }
            }
            Some(Packet::Pong { stamp, tick }) => self.pong(stamp, tick),
            Some(Packet::Snapshot {
                tick,
                input_tick,
                base,
                state,
            }) => self.snapshot(tick, input_tick, base, state),
            // Returns: it must not look like the first packet after a pause, see `snapshot`.
            Some(Packet::Names(names)) => return self.set_names(names),
            _ => return,
        }
        self.session.heard_at = self.now;
    }

    fn pong(&mut self, stamp: u32, tick: u32) {
        let s = &mut self.session;
        let rtt = self.now.wrapping_sub(stamp);
        if rtt > MAX_RTT || diff(stamp, s.pings_from) < 0 {
            return;
        }
        let should_be = tick.wrapping_add(rtt).wrapping_add(s.margin as u32);
        let sample = f64::from(diff(should_be, self.tick));
        s.err += match s.pongs {
            0 => sample - s.err,
            1..FAST_PONGS => 0.5 * (sample - s.err),
            _ => 0.2 * (sample - s.err),
        };
        s.pongs = s.pongs.saturating_add(1);
    }

    fn snapshot(&mut self, tick: u32, input_tick: u32, base: u8, state: &[u8]) {
        let Some(seat) = self.session.welcomed else {
            return;
        };
        if self.online && diff(tick, self.session.newest) <= 0 {
            return;
        }
        // Without a pong we do not know where to jump to.
        if !self.online && self.session.pongs == 0 {
            return;
        }
        let known = match base {
            0 => None,
            age => match self.at(tick.wrapping_sub(u32::from(age))) {
                Some(known) => Some(known),
                None => return,
            },
        };
        let mut r = Reader(state);
        let Some(shot) = G::read(known, &mut r).filter(|_| r.0.is_empty()) else {
            return;
        };
        if !shot.seated(seat) {
            return;
        }
        self.shots[(tick / SNAPSHOT_EVERY) as usize % SHOTS] = Some((tick, shot.clone()));
        let lead = diff(self.tick, tick);
        let s = &mut self.session;
        if !self.online {
            self.online = true;
            self.bots = 0;
            self.seat = seat;
            s.cued = tick;
            let lead = lead.saturating_add(round(s.err));
            self.jump(tick, shot, lead);
            self.session.lead = lead.clamp(1, MAX_LEAD) as f32;
            return;
        }
        // Packets that pile up during a pause or a slow frame arrive without a step in between.
        // Only the first says how far ahead we run; the host may still make up for the time.
        let fresh = s.heard_at != self.now;
        if lead <= 0 {
            self.jump(tick, shot, 1);
            self.forget_clock();
        } else if fresh && (lead as f32) < s.lead - PAUSED {
            let lead = round(s.lead.into());
            self.jump(tick, shot, lead);
            self.forget_clock();
        } else if s.err.abs() > MAX_ERR || lead > 120 {
            let lead = lead.saturating_add(round(s.err));
            self.jump(tick, shot, lead);
            self.session.lead = lead.clamp(1, MAX_LEAD) as f32;
        } else {
            if fresh {
                s.lead += 0.1 * (lead as f32 - s.lead);
            }
            if input_tick != tick && diff(tick, s.jumped_to) > 0 && s.err.abs() < 1.0 {
                s.starved_at = self.now;
                if s.margin < MARGIN_MAX && self.now.wrapping_sub(s.raised_at) >= RAISE_EVERY {
                    s.raised_at = self.now;
                    s.margin += 1;
                    s.err += 1.0;
                }
            }
            self.correct(tick, shot);
        }
    }

    /// After a pause the clock error is unknown until new pongs arrive.
    fn forget_clock(&mut self) {
        let s = &mut self.session;
        s.err = 0.0;
        s.pongs = 0;
        s.pings_from = self.now.wrapping_add(1);
        s.next_ping = s.pings_from;
    }

    /// Moves to `lead` ticks after the snapshot, as if the last input had been held.
    fn jump(&mut self, tick: u32, shot: G, lead: i32) {
        let old = self.tick;
        let held = self.ring[old as usize % RING];
        let to = tick.wrapping_add(lead.clamp(1, MAX_LEAD) as u32);
        self.ring = [held; RING];
        self.session.err += f64::from(diff(old, to));
        self.session.jumped_to = to;
        self.replay(tick, shot, to);
        self.off = [Vec3::ZERO; 2];
    }

    fn correct(&mut self, tick: u32, shot: G) {
        let old = [self.prev.pos(self.seat), self.game.pos(self.seat)];
        self.replay(tick, shot, self.tick);
        let new = [self.prev.pos(self.seat), self.game.pos(self.seat)];
        for i in 0..2 {
            self.off[i] += old[i] - new[i];
        }
        // Not small: false for NaN as well.
        let small = |v: Vec3| v.length() <= SNAP;
        if !small(self.off[0]) || !small(self.off[1]) {
            self.off = [Vec3::ZERO; 2];
        }
    }

    /// Takes the server's state and predicts our seat again up to tick `to`, which is after it.
    fn replay(&mut self, tick: u32, shot: G, to: u32) {
        self.session.newest = tick;
        self.game = shot;
        self.tick = tick;
        while self.tick != to {
            self.predict();
        }
    }

    /// How far our seat is drawn from its simulated position. For tests and debugging.
    pub fn correction(&self) -> Vec3 {
        self.off[1]
    }

    /// Writes the next packet to send into `buf` (at least MAX_PACKET bytes); 0 when there is
    /// none. Call until 0, and only while the connection is open: a Hello sent into nothing is not
    /// repeated for half a second.
    pub fn transmit(&mut self, buf: &mut [u8]) -> usize {
        let packet = self.next_packet();
        packet.map_or(0, |p| encode(&p, buf))
    }

    fn next_packet(&mut self) -> Option<Packet<'static>> {
        let now = self.now;
        let behind = self.behind();
        let s = &mut self.session;
        let may_join = !self.online && self.rejected != Some(Reject::Version);
        let renamed = self.online && self.name != s.named;
        if (may_join || renamed) && diff(now, s.next_hello) >= 0 {
            s.sent = self.name;
            s.next_hello = now.wrapping_add(HELLO);
            return Some(Packet::Hello {
                version: G::VERSION,
                name: self.name,
            });
        }
        // The server wants Hello first, and earlier packets may have gone nowhere.
        if s.welcomed.is_some() && diff(now, s.next_ping) >= 0 {
            let fast = s.pongs < FAST_PONGS;
            s.next_ping = now.wrapping_add(if fast { PING_FAST } else { PING });
            return Some(Packet::Ping { stamp: now });
        }
        if self.online && self.inputs_due {
            self.inputs_due = false;
            let tick = self.tick;
            // The server is past the snapshot, so older inputs are useless.
            let len = diff(tick, s.newest).clamp(1, MAX_INPUTS as i32) as u8;
            let mut inputs = [Input::default(); MAX_INPUTS];
            for (i, input) in (0..u32::from(len)).zip(&mut inputs) {
                *input = self.ring[tick.wrapping_sub(i) as usize % RING];
            }
            return Some(Packet::Inputs {
                tick,
                ack: s.newest,
                behind: behind.min(255.0) as u8,
                len,
                inputs,
            });
        }
        None
    }
}

impl<G: Game> Default for Client<G> {
    fn default() -> Self {
        Self::new()
    }
}

/// The start of `name` that fits.
pub fn pad(name: &str) -> Name {
    let mut out = [0; 16];
    let n = (0..=name.len().min(16))
        .rev()
        .find(|n| name.is_char_boundary(*n));
    let n = n.unwrap_or(0);
    out[..n].copy_from_slice(&name.as_bytes()[..n]);
    out
}

/// `f64::round` needs std.
fn round(v: f64) -> i32 {
    (v + if v < 0.0 { -0.5 } else { 0.5 }) as i32
}
