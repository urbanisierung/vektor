//! Who plays: what the page tells the sim about both teams before a match. Same order as `Skill` in packages/football-wasm.

pub const SQUAD: usize = 18;
pub const SKILLS: usize = 18;
/// Floats of one team: `Plan`, then the squad. The first eleven of the squad begin, the first of them in goal.
pub const TEAM: usize = 8 + SQUAD * SKILLS;

/// Offsets into one player's floats, 0..1 unless noted.
pub mod skill {
    pub const PACE: usize = 0;
    pub const ACCELERATION: usize = 1;
    pub const STRENGTH: usize = 2;
    pub const STAMINA: usize = 3;
    pub const CONTROL: usize = 4;
    pub const DRIBBLING: usize = 5;
    pub const PASSING: usize = 6;
    pub const CROSSING: usize = 7;
    pub const FINISHING: usize = 8;
    pub const POWER: usize = 9;
    pub const TACKLING: usize = 10;
    pub const HEADING: usize = 11;
    pub const JUMPING: usize = 12;
    pub const VISION: usize = 13;
    pub const POSITIONING: usize = 14;
    pub const KEEPING: usize = 15;
    /// Metres.
    pub const HEIGHT: usize = 16;
    /// 0 right-footed, 1 left-footed, between: both.
    pub const LEFT: usize = 17;
}
/// Offsets into a team's first floats.
pub mod plan {
    /// Index in `FORMATIONS`.
    pub const FORMATION: usize = 0;
    /// Shares: how high they press, how wide they stand, how directly they play, how high the back line is.
    pub const PRESSING: usize = 1;
    pub const WIDTH: usize = 2;
    pub const DIRECT: usize = 3;
    pub const LINE: usize = 4;
}

/// Places of the eleven when the ball is in the middle: share of the way from the own goal line to the other one, and from the
/// left (-1) to the right (1) touch line. The keeper first, then from the back to the front.
pub const FORMATIONS: [[(f32, f32); 11]; 4] = [
    // 4-3-3
    [
        (0.04, 0.0),
        (0.24, -0.68),
        (0.19, -0.24),
        (0.19, 0.24),
        (0.24, 0.68),
        (0.37, 0.0),
        (0.45, -0.34),
        (0.45, 0.34),
        (0.64, -0.7),
        (0.7, 0.0),
        (0.64, 0.7),
    ],
    // 4-4-2
    [
        (0.04, 0.0),
        (0.24, -0.68),
        (0.19, -0.24),
        (0.19, 0.24),
        (0.24, 0.68),
        (0.46, -0.72),
        (0.4, -0.22),
        (0.4, 0.22),
        (0.46, 0.72),
        (0.68, -0.18),
        (0.68, 0.18),
    ],
    // 4-2-3-1
    [
        (0.04, 0.0),
        (0.24, -0.68),
        (0.19, -0.24),
        (0.19, 0.24),
        (0.24, 0.68),
        (0.36, -0.2),
        (0.36, 0.2),
        (0.56, -0.68),
        (0.54, 0.0),
        (0.56, 0.68),
        (0.72, 0.0),
    ],
    // 3-5-2
    [
        (0.04, 0.0),
        (0.2, -0.42),
        (0.17, 0.0),
        (0.2, 0.42),
        (0.44, -0.84),
        (0.4, -0.3),
        (0.35, 0.0),
        (0.4, 0.3),
        (0.44, 0.84),
        (0.68, -0.18),
        (0.68, 0.18),
    ],
];

#[derive(Clone, Debug, PartialEq)]
pub struct Team {
    pub plan: [f32; 8],
    pub squad: [[f32; SKILLS]; SQUAD],
}
impl Default for Team {
    fn default() -> Self {
        let mut one = [0.6; SKILLS];
        one[skill::HEIGHT] = 1.82;
        one[skill::LEFT] = 0.0;
        Self {
            plan: [0.0, 0.5, 0.5, 0.5, 0.5, 0.0, 0.0, 0.0],
            squad: [one; SQUAD],
        }
    }
}

/// What never changes during a match, filled in by the page before `solo`.
#[derive(Clone, Debug)]
pub struct Setup {
    pub teams: [Team; 2],
    /// Where the page writes both teams before it calls `take_teams`.
    pub inbox: Vec<f32>,
}
impl Default for Setup {
    fn default() -> Self {
        Self {
            teams: Default::default(),
            inbox: vec![0.0; 2 * TEAM],
        }
    }
}
impl Setup {
    /// False: some number makes no sense, and the old teams stay.
    pub fn take_teams(&mut self) -> bool {
        if !self.inbox.iter().all(|v| (0.0..=18.0).contains(v)) {
            return false;
        }
        for (team, from) in self.teams.iter_mut().zip(self.inbox.as_chunks::<TEAM>().0) {
            team.plan.copy_from_slice(&from[..8]);
            for (player, from) in team.squad.iter_mut().zip(from[8..].as_chunks::<SKILLS>().0) {
                player.copy_from_slice(from);
                for v in &mut player[..skill::HEIGHT] {
                    *v = v.min(1.0);
                }
                player[skill::HEIGHT] = player[skill::HEIGHT].clamp(1.55, 2.05);
            }
        }
        true
    }
}
