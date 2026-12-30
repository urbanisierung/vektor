//! Floodlight: a football match, eleven against eleven. One or two people at one screen, everybody else is the computer.
//! Plan and rules: docs/plan/football/README.md.

pub mod ball;
pub mod body;
pub mod brain;
pub mod command;
pub mod draw;
pub mod drill;
pub mod flight;
pub mod keeper;
pub mod maths;
pub mod pad;
pub mod pitch;
pub mod referee;
pub mod rules;
pub mod school;
pub mod setpiece;
pub mod shootout;
pub mod subs;
pub mod team;
pub mod touch;

use ball::{Ball, Grass, Hit};
use body::{Act, Meet, Player, Stance, Want};
use netplay::glam::Vec3;
use netplay::{Cue, Cues, Game, Input, Reader, Turn, Who, Writer};
use pad::Pad;
use referee::Referee;
use rules::{Ends, Phase};
use team::{Setup, skill};
use touch::{Clash, Dice, Foe, Touch};

pub const PLAYERS: usize = 22;
/// Ticks after a kick in which rivals have not yet seen where it goes.
const REACTION: u16 = 12;
/// The referee and two assistants, drawn after the players.
pub const OFFICIALS: usize = 3;
pub const PEOPLE: usize = PLAYERS + OFFICIALS;

/// Kinds of `Cue`: `CueKind` in packages/football-wasm, where `seat` and `strength` are explained.
pub mod cue {
    pub const KICK: u32 = 1;
    pub const BOUNCE: u32 = 2;
    pub const FRAME: u32 = 3;
    pub const NET: u32 = 4;
    pub const TOUCH: u32 = 5;
    pub const SAVE: u32 = 6;
    pub const TACKLE: u32 = 7;
    pub const PHASE: u32 = 8;
    pub const WHISTLE: u32 = 9;
    pub const FOUL: u32 = 10;
    pub const CARD: u32 = 11;
    pub const OFFSIDE: u32 = 12;
    pub const ADVANTAGE: u32 = 13;
    pub const SUBSTITUTE: u32 = 14;
    pub const BLOCK: u32 = 15;
    pub const BUMP: u32 = 16;
    pub const TRICK: u32 = 17;
    pub const SLIDE: u32 = 18;
}
/// Cues of the last tick; more at once are dropped.
pub const HEARD: usize = 8;

#[derive(Clone, Debug, PartialEq)]
pub struct World {
    pub tick: u32,
    pub dice: Dice,
    pub ball: Ball,
    /// 0..11 the home team, its keeper first; then the away team.
    pub players: [Player; PLAYERS],
    /// The referee, then the assistants on the touch lines at -z and +z.
    pub officials: [Player; OFFICIALS],
    pub referee: Referee,
    pub pads: [Pad; 2],
    /// What the two keepers have in mind.
    pub keepers: [keeper::Watch; 2],
    /// Has the ball, and who touched it last.
    pub owner: Option<u8>,
    pub last: u8,
    pub phase: Phase,
    /// Ticks since the phase began.
    pub since: u16,
    /// Team that takes the restart, and where.
    pub taking: u8,
    pub spot: Vec3,
    /// 0 and 1; 2 and 3 in extra time.
    pub half: u8,
    /// Ticks played in this half, and how many it has.
    pub clock: u32,
    pub half_ticks: u32,
    pub score: [u8; 2],
    pub scorer: u8,
    /// What happens when the scores are level at the end.
    pub ends: Ends,
    pub drill: u8,
    /// Where the lessons are, in drill `SCHOOL`.
    pub school: school::School,
    /// How well the computer plays, per team: 0 easy, 1 normal, 2 hard. See `wits`.
    pub levels: [u8; 2],
    pub minds: brain::Minds,
    pub flight: flight::Flight,
    /// Counters per team for the display, see `Count`.
    pub counts: [[u16; count::ALL]; 2],
    pub heard: [Cue; HEARD],
    pub hears: u8,
    pub grass: Grass,
    /// Ticks since the ball was last kicked, poked or blocked.
    pub kicked: u16,
    /// The hardest meeting of two bodies in this tick.
    pub clash: Option<Clash>,
    /// Both teams' `Plan`, which may change during the match.
    pub plans: [[f32; 8]; 2],
    pub set: setpiece::Set,
    pub subs: subs::Subs,
    /// Command 4: whatever is waited for, not any more.
    pub go_on: bool,
}
/// Offsets into `World::counts`.
pub mod count {
    /// Ticks with the ball.
    pub const POSSESSION: usize = 0;
    pub const SHOTS: usize = 1;
    pub const ON_TARGET: usize = 2;
    pub const PASSES: usize = 3;
    pub const COMPLETED: usize = 4;
    pub const TACKLES: usize = 5;
    pub const CORNERS: usize = 6;
    pub const FOULS: usize = 7;
    pub const OFFSIDES: usize = 8;
    pub const YELLOWS: usize = 9;
    pub const REDS: usize = 10;
    pub const SAVES: usize = 11;
    pub const ALL: usize = 12;
}

impl World {
    /// The end in x that a team attacks now, -1 or 1. Teams change ends at half time.
    pub fn attacks(&self, team: usize) -> f32 {
        if (team as u8 ^ self.half) & 1 == 0 {
            1.0
        } else {
            -1.0
        }
    }
    /// The player of a team on the pitch who is nearest to a place, without the keeper.
    pub fn nearest(&self, team: usize, at: Vec3) -> usize {
        let far = |i: &usize| (self.players[*i].pos - at).with_y(0.0).length_squared();
        (team * 11 + 1..team * 11 + 11)
            .filter(|i| !self.players[*i].gone)
            .min_by(|a, b| far(a).total_cmp(&far(b)))
            .unwrap_or(team * 11 + 1)
    }
    /// Who keeps the goal: somebody else once the first one was sent off.
    pub fn keeper(&self, team: usize) -> usize {
        let first = team * 11;
        (first..first + 11)
            .find(|i| !self.players[*i].gone && self.referee.off & 1 << i == 0)
            .unwrap_or(first)
    }
    /// Once the match is over; none after a draw.
    pub fn winner(&self) -> Option<usize> {
        let goals = |t: usize| {
            let kicks = self.referee.scored[t].count_ones();
            (u32::from(self.score[t]), kicks)
        };
        let (home, away) = (goals(0), goals(1));
        (self.phase == Phase::FullTime && home != away).then_some(usize::from(away > home))
    }
    /// Everybody of the team of `me` who is on the pitch.
    pub fn mates(&self, me: usize) -> impl Iterator<Item = (usize, &Player)> {
        let first = me / 11 * 11;
        let all = self.players.iter().enumerate();
        all.skip(first).take(11).filter(|(_, p)| !p.gone)
    }
    pub fn hear(&mut self, kind: u32, seat: usize, pos: Vec3, dir: Vec3, strength: f32) {
        if let Some(slot) = self.heard.get_mut(usize::from(self.hears)) {
            let seat = seat as u32;
            *slot = Cue {
                kind,
                seat,
                pos,
                dir,
                strength,
            };
            self.hears += 1;
        }
    }

    fn tick(&mut self, setup: &Setup) {
        self.hears = 0;
        self.clash = None;
        self.ball.grass = self.grass;
        self.flight.look(&self.ball);
        if self.drill == school::SCHOOL {
            school::listen(self);
        }
        pad::choose(self);
        if self.phase == Phase::Play && self.drill == 0 {
            brain::think(self, setup);
        }
        let mut wants = [Want::default(); PLAYERS];
        for (i, want) in wants.iter_mut().enumerate() {
            let p = &self.players[i];
            if p.leaves {
                *want = setpiece::want(self, i);
            } else if !p.gone && self.drill != 0 && self.phase == Phase::Play {
                *want = drill::want(self, i);
            } else if !p.gone {
                *want = brain::want(self, setup, i);
            }
        }
        if self.phase != Phase::Play {
            self.pads.iter_mut().for_each(Pad::stop);
        }
        if self.phase == Phase::Play {
            for i in 0..2 {
                let leads = usize::from(self.pads[i].leads);
                if let Some(want) = pad::want(self, i) {
                    wants[leads] = want;
                }
            }
            pad::others(self, &mut wants);
            for team in 0..2 {
                if !school::keeper_rests(self, team) {
                    keeper::save(self, setup, self.keeper(team));
                }
            }
        }
        self.play_wants(setup, &wants);
        let before = self.phase;
        self.rules(setup);
        if self.phase != before {
            self.hear(
                cue::PHASE,
                usize::from(self.taking),
                self.ball.pos,
                Vec3::ZERO,
                self.phase as u8 as f32,
            );
        }
    }

    /// Moves everybody as they want, and the ball.
    pub fn play_wants(&mut self, setup: &Setup, wants: &[Want; PLAYERS]) {
        let held = self.players.iter().any(Player::holds);
        for (i, want) in wants.iter().enumerate() {
            let skills = &setup.teams[i / 11].squad[usize::from(self.players[i].shirt)];
            let has = self.owner == Some(i as u8);
            let Self {
                players,
                ball,
                dice,
                ..
            } = self;
            let p = &mut players[i];
            // Nobody kicks the ball away from a mate.
            let mate = !has && self.owner.is_some_and(|o| usize::from(o) / 11 == i / 11);
            if self.phase == Phase::Play && (!held || p.holds()) && !mate {
                touch::begin(p, want.make, ball, skills, dice);
            }
            let mut want = *want;
            let to = (ball.pos + ball.vel * 0.2 - p.pos).with_y(0.0);
            if has && p.meets_in().is_none() && to.length() > 0.8 {
                // It got away: after it first.
                want.go = (want.go * 0.4 + to.normalize()).clamp_length_max(1.0);
            }
            p.step(&want, skills, has, self.grass);
        }
        self.crowded(setup);
        let live = matches!(self.phase, Phase::Play | Phase::Goal | Phase::Shootout);
        // A ball that has just gone dead runs on for a moment.
        if live || self.since < setpiece::LOOSE {
            if live {
                self.touches(setup, wants);
            }
            match self.ball.step() {
                Some(Hit::Ground(v)) if v > 1.0 => {
                    self.hear(cue::BOUNCE, 0, self.ball.pos, Vec3::Y, v);
                }
                Some(Hit::Frame(v)) => self.hear(cue::FRAME, 0, self.ball.pos, self.ball.vel, v),
                Some(Hit::Net(v)) => self.hear(cue::NET, 0, self.ball.pos, self.ball.vel, v),
                _ => {}
            }
        }
    }

    fn touches(&mut self, setup: &Setup, wants: &[Want; PLAYERS]) {
        self.kicked = self.kicked.saturating_add(1);
        let held = self.players.iter().any(Player::holds);
        if held {
            // Nobody waits for a ball in somebody's hands.
            self.surprise(PLAYERS, false);
        }
        let skills = |p: &Player, i: usize| &setup.teams[i / 11].squad[usize::from(p.shirt)];
        // Nobody is always first.
        for k in 0..PLAYERS {
            let i = (k + self.tick as usize * 7) % PLAYERS;
            if self.players[i].gone {
                continue;
            }
            self.trick(setup, i);
            let mine = skills(&self.players[i], i);
            let foe = self
                .owner
                .map(usize::from)
                .filter(|o| o / 11 != i / 11)
                .map(|o| {
                    let q = &self.players[o];
                    let theirs = skills(q, o);
                    Foe {
                        pos: q.pos,
                        yaw: q.yaw,
                        shields: q.stance == Stance::Shield,
                        dribbling: theirs[skill::DRIBBLING],
                        strength: theirs[skill::STRENGTH],
                    }
                });
            let Self {
                players,
                ball,
                dice,
                ..
            } = self;
            let p = &mut players[i];
            let found = touch::meet(p, &wants[i], ball, mine, dice, foe.as_ref());
            let own = self.owner == Some(i as u8);
            let Some(touch) = found.or_else(|| {
                let sudden = self.kicked < REACTION && i / 11 != usize::from(self.last) / 11;
                let blocked = if own || self.last == i as u8 && self.kicked < REACTION {
                    None
                } else {
                    let high = if p.act == Act::Head {
                        1.4
                    } else {
                        mine[skill::HEIGHT]
                    };
                    touch::block(p, high, ball, dice)
                };
                let mate = !own && self.owner.is_some_and(|o| usize::from(o) / 11 == i / 11);
                // Nobody takes the ball off a mate.
                if blocked.is_none() && !held && !mate {
                    touch::plan(p, &wants[i], ball, mine, foe.as_ref(), own, sudden);
                }
                blocked.map(Touch::Blocked)
            }) else {
                continue;
            };
            let act = self.players[i].act;

            let (kind, strength) = match touch {
                Touch::Missed => continue,
                Touch::Carried => (cue::TOUCH, 1.0),
                Touch::Kicked(v) if matches!(act, Act::Dive | Act::Catch | Act::Punch) => {
                    (cue::SAVE, v)
                }
                Touch::Kicked(v) => (cue::KICK, v),
                Touch::Caught => (cue::SAVE, 0.0),
                Touch::Won | Touch::Poked => (cue::TACKLE, 1.0),
                Touch::Blocked(v) => (cue::BLOCK, v),
            };
            self.hear(kind, i, self.ball.pos, self.ball.vel, strength);
            self.surprise(i, matches!(touch, Touch::Won | Touch::Poked));
            self.last = i as u8;
            self.owner = match touch {
                Touch::Kicked(_) | Touch::Poked | Touch::Blocked(_) => {
                    self.kicked = 0;
                    None
                }
                _ => Some(i as u8),
            };
            referee::touched(self, i, touch);
        }
        if let Some(owner) = self.owner.map(usize::from) {
            // In tenths of a second, so that the longest match fits.
            let tenth = u16::from(self.tick.is_multiple_of(6));
            self.counts[owner / 11][count::POSSESSION] += tenth;
            let far = (self.players[owner].pos - self.ball.pos)
                .with_y(0.0)
                .length();
            if far > 3.2 {
                self.owner = None;
            }
        }
    }

    /// The ball goes another way now: whoever waited for it has to look again.
    fn surprise(&mut self, by: usize, tackled: bool) {
        for (i, p) in self.players.iter_mut().enumerate() {
            if i == by {
                continue;
            }
            match p.act {
                Act::Move | Act::React => p.meet = Meet::default(),
                Act::Trap if p.meets_in().is_some() => p.begin(Act::Move, Meet::default()),
                // The leg follows.
                Act::Tackle
                | Act::Slide
                | Act::Pass
                | Act::Shoot
                | Act::Loft
                | Act::Volley
                | Act::Head
                | Act::Trick
                    if p.meets_in().is_some() =>
                {
                    p.meet.at = self.ball.ahead(u32::from(p.meet.tick + 1 - p.since)).pos;
                }
                _ => {}
            }
            if tackled && self.owner == Some(i as u8) {
                p.fooled = 14;
            }
        }
    }

    /// In the middle of a trick the rivals next to it believe it, or do not.
    fn trick(&mut self, setup: &Setup, i: usize) {
        let p = self.players[i];
        if p.act != Act::Trick || p.since != 8 {
            return;
        }
        let skills = |p: &Player, i: usize| &setup.teams[i / 11].squad[usize::from(p.shirt)];
        self.hear(cue::TRICK, i, p.pos, p.vel, f32::from(p.variant));
        let first = (1 - i / 11) * 11;
        for q in first..first + 11 {
            let rival = self.players[q];
            let (mine, theirs) = (skills(&p, i), skills(&rival, q));
            if touch::fools(&p, mine, &rival, theirs, &mut self.dice) {
                self.players[q].fooled = 22;
            }
        }
    }

    /// Bodies do not stand in each other, and a rival who is near disturbs.
    fn crowded(&mut self, setup: &Setup) {
        for p in &mut self.players {
            (p.pressed, p.rival) = (0.0, Vec3::ZERO);
        }
        for a in 0..PLAYERS {
            for b in a + 1..PLAYERS {
                let (first, rest) = self.players.split_at_mut(b);
                let (p, q) = (&mut first[a], &mut rest[0]);
                let far = (p.pos - q.pos).with_y(0.0).length_squared();
                if p.gone || q.gone || far > 9.0 {
                    continue;
                }
                let rivals = a / 11 != b / 11;
                if rivals {
                    let near = 1.0 - (maths::sqrt(far) - body::BODY).max(0.0) / 2.4;
                    let to = (q.pos - p.pos).with_y(0.0);
                    if near > p.pressed {
                        (p.pressed, p.rival) = (near, to);
                    }
                    if near > q.pressed {
                        (q.pressed, q.rival) = (near, -to);
                    }
                }
                let strong = |p: &Player, i: usize| {
                    setup.teams[i / 11].squad[usize::from(p.shirt)][skill::STRENGTH]
                };
                let both = (strong(p, a), strong(q, b));
                let Some((speed, by_b)) = body::bump(p, q, both) else {
                    continue;
                };
                if !rivals || speed < 1.5 {
                    continue;
                }
                let (by, on, i, k) = if by_b { (*q, *p, b, a) } else { (*p, *q, a, b) };
                let to = (on.pos - by.pos).with_y(0.0).normalize_or_zero();
                let at = (by.pos + on.pos) * 0.5 + Vec3::Y * 1.2;
                if speed > self.clash.map_or(0.0, |c| c.speed) {
                    self.clash = Some(Clash {
                        by: i as u8,
                        on: k as u8,
                        act: by.act,
                        ball_first: self.last == i as u8 && by.since > by.meet.tick,
                        speed,
                        behind: to.dot(maths::along(on.yaw)),
                        fell: on.act == Act::Stumble,
                        at,
                    });
                }
            }
        }
        if let Some(c) = self.clash.filter(|c| c.speed > 2.5) {
            self.hear(cue::BUMP, usize::from(c.by), c.at, Vec3::ZERO, c.speed);
        }
    }
}

impl Game for World {
    const VERSION: u16 = 603;
    const SEATS: usize = 1;
    const FILL: usize = 0;
    type Level = Setup;
    type Bots = ();

    fn level() -> Setup {
        Setup::default()
    }
    /// `options`: see `options` in packages/football-wasm.
    fn new(seed: u32, options: u32) -> Self {
        let mut world = Self {
            tick: 0,
            dice: Dice(seed.wrapping_mul(0x9e37_79b9) | 1),
            ball: Ball::at(Vec3::Y * ball::RADIUS),
            players: core::array::from_fn(|i| Player {
                breath: 1.0,
                shirt: (i % 11) as u8,
                ..Player::default()
            }),
            officials: referee::officials(),
            referee: Referee::default(),
            pads: Default::default(),
            keepers: Default::default(),
            owner: None,
            last: 0,
            phase: Phase::KickOff,
            since: 0,
            taking: 0,
            spot: Vec3::ZERO,
            half: 0,
            clock: 0,
            // Minutes a half lasts, in real time.
            half_ticks: (options & 63).clamp(1, 45) * 3600,
            score: [0; 2],
            scorer: 0,
            ends: Ends::of(options >> 12 & 3),
            drill: (options >> 14 & 7) as u8,
            school: school::School::default(),
            levels: [(options >> 6 & 3) as u8; 2],
            minds: brain::Minds::default(),
            flight: flight::Flight::default(),
            counts: [[0; count::ALL]; 2],
            heard: [Cue::default(); HEARD],
            hears: 0,
            grass: Grass::Dry,
            kicked: 0,
            clash: None,
            plans: [[0.0; 8]; 2],
            set: setpiece::Set::default(),
            go_on: false,
            subs: subs::Subs::default(),
        };
        world.command(1, 0, options >> 8 & 3);
        world.command(1, 1, options >> 10 & 3);
        world.command(17, options >> 17 & 3, 0);
        for pad in 0..2 {
            world.command(16, pad, options >> 19 & 3);
        }
        world
    }
    fn join(&mut self, setup: &Setup, _: usize) {
        self.plans = [setup.teams[0].plan, setup.teams[1].plan];
        self.kick_off(setup, 0);
        if self.drill != 0 {
            drill::begin(self, setup);
        } else if self.ends == Ends::OnlyShootout {
            shootout::begin(self, setup);
        }
    }
    fn leave(&mut self, _: usize) {}
    fn seated(&self, seat: usize) -> bool {
        seat == 0
    }
    fn step(&mut self, setup: &Setup, turn: &Turn<'_, Self>) {
        self.tick = turn.tick;
        self.pads[0].read(turn.inputs[0]);
        self.tick(setup);
    }
    fn predict(&mut self, _: &Setup, _: usize, _: Input, _: u32) {}

    /// Only for the test that every machine computes the same bits: nobody plays online.
    fn write(&self, _: Option<&Self>, w: &mut Writer<'_>) {
        w.u32(self.tick);
        w.vec3(self.ball.pos);
        w.vec3(self.ball.vel);
        w.quat(self.ball.rot);
        for p in &self.players {
            w.vec3(p.pos);
            w.vec3(p.vel);
            w.f32(p.yaw);
            w.u8(p.act as u8);
        }
        w.u8(self.score[0]);
        w.u8(self.score[1]);
        w.u32(self.clock);
    }
    fn read(_: Option<&Self>, _: &mut Reader<'_>) -> Option<Self> {
        None
    }

    fn pos(&self, _: usize) -> Vec3 {
        self.ball.pos
    }
    fn drive(&self, _: &Setup, (): &mut (), _: usize, _: u32) -> Input {
        Input::default()
    }
    fn bot_name(_: usize) -> &'static str {
        ""
    }
    fn cues(_: &Self, new: &Self, _: Who, out: &mut Cues) {
        for cue in &new.heard[..usize::from(new.hears)] {
            out.push(*cue);
        }
    }
}
