//! Floodlight: a football match, eleven against eleven. One or two people at one screen, everybody else is the computer.
//! Plan and rules: docs/plan/football/README.md.

pub mod ball;
pub mod body;
pub mod brain;
pub mod command;
pub mod draw;
pub mod drill;
pub mod keeper;
pub mod maths;
pub mod pad;
pub mod pitch;
pub mod referee;
pub mod rules;
pub mod setpiece;
pub mod shootout;
pub mod subs;
pub mod team;
pub mod touch;

use ball::{Ball, Hit};
use body::{Act, Player, Want};
use netplay::glam::Vec3;
use netplay::{Cue, Cues, Game, Input, Reader, Turn, Who, Writer};
use pad::Pad;
use referee::Referee;
use rules::{Ends, Phase};
use team::Setup;
use touch::{Dice, Touch};

pub const PLAYERS: usize = 22;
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
    pub level: u32,
    /// Counters per team for the display, see `Count`.
    pub counts: [[u16; count::ALL]; 2],
    pub heard: [Cue; HEARD],
    pub hears: u8,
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
            .find(|i| !self.players[*i].gone)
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
        pad::choose(self);
        let mut wants = [Want::default(); PLAYERS];
        for (i, want) in wants.iter_mut().enumerate() {
            let p = &self.players[i];
            if p.leaves {
                *want = setpiece::want(self, i);
            } else if !p.gone && self.drill != 0 && self.phase == Phase::Play {
                *want = drill::want(self, i);
            } else if !p.gone {
                *want = brain::want(self, setup, i, self.level);
            }
        }
        if self.phase == Phase::Play {
            for i in 0..2 {
                let leads = usize::from(self.pads[i].leads);
                if let Some(want) = pad::want(self, i) {
                    wants[leads] = want;
                }
            }
            keeper::save(self, self.keeper(0));
            keeper::save(self, self.keeper(1));
        }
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
            if self.phase == Phase::Play {
                touch::begin(p, want.make, ball, skills, dice);
            }
            p.step(want, skills, has);
        }
        self.crowded();
        let live = matches!(self.phase, Phase::Play | Phase::Goal | Phase::Shootout);
        // A ball that has just gone dead runs on for a moment.
        if live || self.since < setpiece::LOOSE {
            if live {
                self.touches(setup, &wants);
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

    fn touches(&mut self, setup: &Setup, wants: &[Want; PLAYERS]) {
        // Nobody is always first.
        for k in 0..PLAYERS {
            let i = (k + self.tick as usize * 7) % PLAYERS;
            if self.players[i].gone {
                continue;
            }
            let skills = &setup.teams[i / 11].squad[usize::from(self.players[i].shirt)];
            let Self {
                players,
                ball,
                dice,
                ..
            } = self;
            let Some(touch) = touch::meet(&mut players[i], wants[i].go, ball, skills, dice) else {
                continue;
            };
            let act = self.players[i].act;

            let (kind, strength) = match touch {
                Touch::Carried => (cue::TOUCH, 1.0),
                Touch::Kicked(v) if act == Act::Dive || act == Act::Catch => (cue::SAVE, v),
                Touch::Kicked(v) => (cue::KICK, v),
                Touch::Caught => (cue::SAVE, 0.0),
                Touch::Won => (cue::TACKLE, 1.0),
            };
            self.hear(kind, i, self.ball.pos, self.ball.vel, strength);
            self.last = i as u8;
            self.owner = match touch {
                Touch::Kicked(_) => None,
                _ => Some(i as u8),
            };
            referee::touched(self, i, touch);
        }
        if let Some(owner) = self.owner.map(usize::from) {
            self.counts[owner / 11][count::POSSESSION] += 1;
            if (self.players[owner].pos - self.ball.pos)
                .with_y(0.0)
                .length()
                > 2.4
            {
                self.owner = None;
            }
        }
    }

    /// Bodies do not stand in each other.
    fn crowded(&mut self) {
        for a in 0..PLAYERS {
            for b in a + 1..PLAYERS {
                let away = (self.players[a].pos - self.players[b].pos).with_y(0.0);
                let far = away.length();
                if far < 0.62 && far > 1e-3 && !self.players[a].gone && !self.players[b].gone {
                    let push = away / far * ((0.62 - far) * 0.5);
                    self.players[a].pos += push;
                    self.players[b].pos -= push;
                }
            }
        }
    }
}

impl Game for World {
    const VERSION: u16 = 602;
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
            level: options >> 6 & 3,
            counts: [[0; count::ALL]; 2],
            heard: [Cue::default(); HEARD],
            hears: 0,
            plans: [[0.0; 8]; 2],
            set: setpiece::Set::default(),
            go_on: false,
            subs: subs::Subs::default(),
        };
        world.command(1, 0, options >> 8 & 3);
        world.command(1, 1, options >> 10 & 3);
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
