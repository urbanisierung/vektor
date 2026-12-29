//! Every lesson of the school can be passed with the buttons that it names, says so when it was another one, and waits for whoever reads.

use football::World;
use football::pad::button::*;
use football::rules::Phase;
use football::school::{LESSONS, Lesson, Verdict};
use football::team::Setup;
use netplay::{Game, Input, MAX_SEATS, Turn};

struct Pupil {
    w: World,
    setup: Setup,
    tick: u32,
}
impl Pupil {
    fn new(seed: u32, lesson: Lesson) -> Self {
        let setup = World::level();
        // One pad, home; easy, as the page has it.
        let mut w = World::new(seed, 5 | 1 << 8 | 7 << 14);
        w.join(&setup, 0);
        w.command(18, lesson as u32, 0);
        let mut pupil = Self { w, setup, tick: 0 };
        pupil.hold(0, 0, 0, 2);
        pupil
    }
    fn hold(&mut self, x: i8, y: i8, buttons: u16, ticks: u32) {
        for _ in 0..ticks {
            self.tick += 1;
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = Input {
                x,
                y,
                buttons,
                ..Input::default()
            };
            self.w.step(&self.setup, &Turn::new(self.tick, &inputs));
        }
    }
    fn tries(&self) -> u16 {
        self.w.counts[0][football::count::SHOTS]
    }
    /// Hands off until the try has been judged, then until the next scene stands.
    fn wait(&mut self, before: u16, x: i8, y: i8) -> Verdict {
        for _ in 0..500 {
            if self.tries() > before {
                let verdict = self.w.school.verdict;
                self.hold(0, 0, 0, 100);
                return verdict;
            }
            self.hold(x, y, 0, 1);
        }
        Verdict::None
    }
    /// Arrow keys towards a place: eight directions, as on a keyboard.
    fn toward(&self, x: f32, z: f32) -> (i8, i8) {
        let p = self.w.players[usize::from(self.w.pads[0].leads)].pos;
        let (dx, dz) = (x - p.x, z - p.z);
        let far = dx.hypot(dz).max(0.01);
        let key = |v: f32| {
            if v.abs() / far > 0.38 {
                v.signum()
            } else {
                0.0
            }
        };
        let (x, y) = (key(dx), -key(dz));
        let size = x.hypot(y).max(1.0);
        ((x / size * 127.0) as i8, (y / size * 127.0) as i8)
    }
    /// One try the way the page explains it.
    fn try_it(&mut self) -> Verdict {
        let before = self.tries();
        let step = self.w.score[0];
        let up = |up: bool| if up { 127 } else { -127 };
        match self.w.school.lesson {
            Lesson::Run | Lesson::Sprint => {
                let sprint = if self.w.school.lesson == Lesson::Run {
                    0
                } else {
                    SPRINT
                };
                for _ in 0..1200 {
                    if self.tries() > before {
                        break;
                    }
                    let ring = self.w.school.ring;
                    let (x, y) = self.toward(ring.x, ring.z);
                    self.hold(x, y, sprint, 1);
                }
                self.wait(before, 0, 0)
            }
            Lesson::Pass | Lesson::Through => {
                let button = if self.w.school.lesson == Lesson::Pass {
                    PASS
                } else {
                    THROUGH
                };
                let ring = self.w.players[10].pos;
                let (x, y) = self.toward(ring.x, ring.z);
                self.hold(x, y, button, 9);
                self.wait(before, x, y)
            }
            Lesson::LongPass => {
                self.hold(127, 0, PASS, 45);
                self.wait(before, 0, 0)
            }
            Lesson::Lob => {
                self.hold(127, 0, LOFT, 25);
                self.wait(before, 0, 0)
            }
            Lesson::Shoot | Lesson::Placed => {
                let more = if self.w.school.lesson == Lesson::Shoot {
                    0
                } else {
                    FINESSE
                };
                // The open side: away from the keeper.
                let y = if self.w.players[11].pos.z > 0.0 {
                    90
                } else {
                    -90
                };
                self.hold(90, y, SHOOT | more, 24);
                self.wait(before, 0, 0)
            }
            Lesson::Tricks => {
                let (x, y) = [(0, 0), (0, 127), (-127, 0)][usize::from(step)];
                self.hold(x, y, TRICK, 6);
                self.wait(before, x, y)
            }
            Lesson::SendAhead => {
                self.hold(0, 0, CALL, 8);
                self.hold(0, 0, 0, 40);
                self.hold(90, 90, THROUGH, 10);
                self.wait(before, 0, 0)
            }
            Lesson::Switch => {
                let (x, y) = [(0, 0), (0, 127), (0, -127)][usize::from(step)];
                self.hold(x, y, SWITCH, 4);
                self.wait(before, 0, 0)
            }
            Lesson::Jockey => {
                for _ in 0..900 {
                    if self.tries() > before {
                        break;
                    }
                    let ball = self.w.ball.pos;
                    let me = self.w.players[usize::from(self.w.pads[0].leads)].pos;
                    let far = (ball - me).length();
                    let (x, y) = self.toward(ball.x, ball.z);
                    match far {
                        f if f > 4.0 => self.hold(x, y, 0, 1),
                        _ => self.hold(0, 0, FINESSE, 1),
                    }
                }
                self.wait(before, 0, 0)
            }
            Lesson::Tackle | Lesson::Slide => {
                let slide = self.w.school.lesson == Lesson::Slide;
                for t in 0..900 {
                    if self.tries() > before {
                        break;
                    }
                    let ball = self.w.ball.pos;
                    let me = self.w.players[3].pos;
                    let far = (ball - me).length();
                    let (x, y) = self.toward(ball.x, ball.z);
                    if slide {
                        let press = if far < 2.6 && t % 20 < 4 { LOFT } else { 0 };
                        self.hold(x, y, SPRINT | press, 1);
                    } else {
                        let press = if far < 1.8 && t % 20 < 4 { SHOOT } else { 0 };
                        self.hold(0, 0, PASS | press, 1);
                    }
                }
                self.wait(before, 0, 0)
            }
            Lesson::Help => {
                let button = if step == 0 { CALL } else { KEEPER };
                for _ in 0..900 {
                    if self.tries() > before {
                        break;
                    }
                    self.hold(0, 0, button, 1);
                }
                self.wait(before, 0, 0)
            }
            Lesson::FreeKick => {
                // Aim beside the keeper, then bend it round the wall, then hold.
                let left = up(self.w.spot.z > 0.0);
                self.hold(0, left, 0, 30);
                if step > 0 {
                    self.hold(0, left, SPRINT, 25);
                }
                self.hold(0, 0, SHOOT, 26);
                self.wait(before, 0, 0)
            }
            Lesson::Penalty => {
                self.hold(0, up(self.tick.is_multiple_of(2)), 0, 35);
                self.hold(0, 0, SHOOT, 22);
                self.wait(before, 0, 0)
            }
        }
    }
}

#[test]
fn every_lesson_is_passed_with_the_buttons_it_names() {
    let mut hard = Vec::new();
    for lesson in LESSONS {
        let (mut won, mut tries, mut seen) = (0, 0, Vec::new());
        for seed in 1..=6 {
            let mut p = Pupil::new(seed, lesson);
            for _ in 0..12 {
                if p.w.score[0] >= lesson.need() {
                    break;
                }
                let verdict = p.try_it();
                tries += 1;
                won += u32::from(verdict == Verdict::Right);
                if verdict != Verdict::Right {
                    seen.push(verdict);
                }
            }
            if p.w.score[0] < lesson.need() {
                hard.push((lesson, seed));
            }
        }
        println!("{lesson:?}: {won} of {tries} {seen:?}");
        // Whoever does it right has to see that it was right.
        if won * 10 < tries * 6 {
            hard.push((lesson, 0));
        }
    }
    assert!(hard.is_empty(), "{hard:?}");
}

#[test]
fn a_lesson_waits_for_whoever_reads() {
    for lesson in LESSONS {
        let mut p = Pupil::new(1, lesson);
        let (phase, ball) = (p.w.phase, p.w.ball.pos);
        p.hold(0, 0, 0, 3600);
        assert_eq!((p.tries(), p.w.phase), (0, phase), "{lesson:?}");
        assert!((p.w.ball.pos - ball).length() < 1.5, "{lesson:?}");
    }
}

#[test]
fn another_button_is_told_from_the_right_one() {
    let verdict = |lesson, x: i8, buttons: u16, ticks| {
        let mut p = Pupil::new(2, lesson);
        p.hold(x, 0, buttons, ticks);
        p.wait(0, 0, 0)
    };
    assert_eq!(verdict(Lesson::Pass, 127, LOFT, 8), Verdict::OtherButton);
    assert_eq!(verdict(Lesson::LongPass, 127, PASS, 4), Verdict::Short);
    assert_eq!(verdict(Lesson::Tricks, -127, TRICK, 4), Verdict::OtherTrick);
    assert_eq!(verdict(Lesson::SendAhead, 90, PASS, 8), Verdict::NoCall);
    assert_eq!(verdict(Lesson::Shoot, -127, PASS, 8), Verdict::Missed);
    assert_eq!(verdict(Lesson::Placed, 0, SHOOT, 22), Verdict::NoFinesse);
    let mut p = Pupil::new(2, Lesson::Sprint);
    p.hold(127, 0, 0, 400);
    assert_eq!(p.w.school.verdict, Verdict::NoSprint);
}

#[test]
fn a_lesson_can_be_changed_at_any_time() {
    let mut p = Pupil::new(3, Lesson::Penalty);
    p.hold(0, 0, SHOOT, 20);
    for lesson in LESSONS {
        p.w.command(18, lesson as u32, 0);
        p.hold(127, 0, PASS, 7);
        assert_eq!((p.w.school.lesson, p.w.score[0]), (lesson, 0));
        let set = matches!(lesson, Lesson::FreeKick | Lesson::Penalty);
        assert_eq!(p.w.phase == Phase::Play, !set, "{lesson:?}");
    }
}
