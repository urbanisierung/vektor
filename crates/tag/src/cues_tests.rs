use super::*;
use crate::{Mode, Phase, movement::Runner};
use netplay::{Cue, Game, glam::vec3};

/// Two games with a runner in seats 0 and 1.
fn game() -> Tag {
    let mut game = Tag::new(1, 0);
    let level = Tag::level();
    game.join(&level, 0);
    game.join(&level, 1);
    game
}

fn all(old: &Tag, new: &Tag, who: Who) -> Cues {
    let mut out = Cues::default();
    Tag::cues(old, new, who, &mut out);
    out
}

/// The only cue of seat 0 after `change`.
fn one(prepare: impl Fn(&mut Runner), change: impl Fn(&mut Runner)) -> Cue {
    let mut old = game();
    prepare(&mut old.runners[0]);
    let mut new = old;
    change(&mut new.runners[0]);
    let cues = all(&old, &new, Who::All);
    assert_eq!(cues.as_slice().len(), 1, "{:?}", cues.as_slice());
    cues.as_slice()[0]
}

fn fly(r: &mut Runner) {
    (r.state, r.vel) = (Move::Air, vec3(0.0, -6.0, -5.0));
}

fn wall(r: &mut Runner) {
    (r.state, r.vel) = (Move::WallLeft, vec3(0.0, 0.0, -8.0));
}

#[test]
fn what_a_runner_does_is_heard() {
    let jump = one(|_| {}, |r| (r.state, r.vel.y) = (Move::Air, 6.0));
    assert_eq!((jump.kind, jump.seat), (cue::JUMP, 0));
    let land = one(fly, |r| (r.state, r.vel.y) = (Move::Ground, 0.0));
    assert_eq!((land.kind, land.strength), (cue::LAND, 6.0));
    let slide = one(|_| {}, |r| r.state = Move::Slide);
    assert_eq!(slide.kind, cue::SLIDE);
    let mantle = one(|_| {}, |r| r.state = Move::Mantle);
    assert_eq!(mantle.kind, cue::MANTLE);
    let lunge = one(|_| {}, |r| (r.state, r.lunge) = (Move::Air, 240));
    assert_eq!(lunge.kind, cue::LUNGE);
}

#[test]
fn the_wall_is_told_by_its_normal() {
    // Running north with the wall on the left: the wall faces east.
    let run = one(|_| {}, wall);
    assert_eq!((run.kind, run.dir), (cue::WALL_RUN, vec3(1.0, 0.0, 0.0)));
    let run = one(
        |_| {},
        |r| (r.state, r.vel) = (Move::WallRight, vec3(0.0, 0.0, -8.0)),
    );
    assert_eq!(run.dir, vec3(-1.0, 0.0, 0.0));
    let kick = one(wall, |r| {
        (r.state, r.kicked, r.vel) = (Move::Air, true, vec3(6.0, 6.8, -8.0));
    });
    assert_eq!((kick.kind, kick.dir), (cue::KICK, vec3(1.0, 0.0, 0.0)));
}

#[test]
fn soft_landings_teleports_and_newcomers_are_silent() {
    let mut old = game();
    (old.runners[0].state, old.runners[0].vel.y) = (Move::Air, -1.5);
    let mut new = old;
    new.runners[0].state = Move::Ground;
    assert!(all(&old, &new, Who::All).as_slice().is_empty());
    new.runners[0].state = Move::Slide;
    new.runners[0].pos.x += 4.0;
    assert!(all(&old, &new, Who::All).as_slice().is_empty());
    let mut old = game();
    old.leave(0);
    let mut new = game();
    new.runners[0].state = Move::Slide;
    assert!(all(&old, &new, Who::All).as_slice().is_empty());
}

#[test]
fn everybody_is_asked_for_apart() {
    let old = game();
    let mut new = old;
    new.runners[0].state = Move::Slide;
    new.runners[1].state = Move::Mantle;
    let own = all(&old, &new, Who::Own(1));
    assert_eq!(own.as_slice().len(), 1);
    assert_eq!(own.as_slice()[0].seat, 1);
    let others = all(&old, &new, Who::Others(1));
    assert_eq!(others.as_slice()[0].seat, 0);
    assert_eq!(others.as_slice().len(), 1);
}

#[test]
fn tags_and_the_caught_are_told_once_by_the_world() {
    let mut old = game();
    (old.phase, old.hunters) = (Phase::Playing, 1);
    let mut new = old;
    (new.hunters, new.tagged_by[1]) = (2, 0);
    let cues = all(&old, &new, Who::All);
    let tag = cues.as_slice()[0];
    assert_eq!(
        (cues.as_slice().len(), tag.kind, tag.seat, tag.strength),
        (1, cue::TAG, 1, 0.0)
    );
    assert!(all(&old, &new, Who::Own(1)).as_slice().is_empty());

    old.mode = Mode::Lava;
    let mut new = old;
    new.hunters = 3;
    let cues = all(&old, &new, Who::All);
    let caught = cues.as_slice()[0];
    assert_eq!(
        (cues.as_slice().len(), caught.kind, caught.seat),
        (1, cue::CAUGHT, 1)
    );
    // The hunter left, the next one took over.
    new.hunters = 2;
    assert!(all(&old, &new, Who::All).as_slice().is_empty());
}

#[test]
fn the_countdown_is_counted() {
    let mut old = game();
    let mut new = old;
    (new.phase, new.ticks_left) = (Phase::Countdown, 300);
    let heard = |old: &Tag, new: &Tag| {
        let cues = all(old, new, Who::All);
        let list = cues.as_slice();
        assert!(
            list.iter()
                .all(|c| c.kind == cue::COUNTDOWN && c.seat == 255)
        );
        list.first().map(|c| c.strength)
    };
    assert_eq!(heard(&old, &new), Some(5.0));
    old = new;
    new.ticks_left = 296;
    assert_eq!(heard(&old, &new), None);
    old.ticks_left = 241;
    new.ticks_left = 239;
    assert_eq!(heard(&old, &new), Some(4.0));
    old.ticks_left = 2;
    (new.phase, new.ticks_left) = (Phase::Playing, 10_800);
    assert_eq!(heard(&old, &new), Some(0.0));
}
