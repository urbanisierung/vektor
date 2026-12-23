//! Six players in one room over a slow and lossy line.

use heist::{Heist, Phase};
use netplay::{Client, Game, Input, room::Room, wire::*};

/// Packets with the tick they arrive.
type Queue = Vec<(u32, Vec<u8>)>;

fn due(queue: &mut Queue, now: u32) -> Queue {
    let (due, wait) = std::mem::take(queue).into_iter().partition(|p| p.0 <= now);
    *queue = wait;
    due
}

struct Line {
    client: Box<Client<Heist>>,
    seat: Option<usize>,
    up: Queue,
    down: Queue,
    time: f32,
}

/// 100 ms from one end to the other.
const DELAY: u32 = 6;

#[test]
fn prediction_hardly_needs_corrections() {
    let mut room = Box::new(Room::<Heist>::new(4));
    let mut lines: Vec<Line> = (0..6)
        .map(|_| Line {
            client: Box::new(Client::new()),
            seat: None,
            up: vec![],
            down: vec![],
            time: 0.0,
        })
        .collect();
    // Plays for the players as well.
    let mut heads = <Heist as Game>::Bots::default();
    let mut lost = 7u32;
    let mut arrives = move || {
        lost = lost.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        lost >> 8 > (1 << 24) / 50
    };
    let (mut quiet, mut judged, mut corrected, mut worst) = (0, 0u32, 0u32, 0.0f32);
    let mut buf = [0; MAX_PACKET];
    for now in 0..6000 {
        for line in &mut lines {
            for (_, bytes) in due(&mut line.up, now) {
                let tick = room.tick;
                let answer = match decode(&bytes).unwrap() {
                    Packet::Hello { version, .. } => {
                        let seat = *line.seat.get_or_insert_with(|| room.join().unwrap()) as u8;
                        Packet::Welcome {
                            version,
                            seat,
                            tick,
                        }
                    }
                    Packet::Ping { stamp } => Packet::Pong { stamp, tick },
                    Packet::Inputs {
                        tick,
                        ack,
                        behind,
                        len,
                        inputs,
                    } => {
                        let inputs = &inputs[..usize::from(len)];
                        room.inputs(line.seat.unwrap(), tick, ack, behind, inputs);
                        continue;
                    }
                    other => panic!("{other:?}"),
                };
                let n = encode(&answer, &mut buf);
                line.down.push((now + DELAY, buf[..n].to_vec()));
            }
        }
        let old = room.game;
        room.step();
        let new = &room.game;
        // What only the server can know: phases, stuns, the alarm.
        let stunned = |g: &Heist| g.drones.iter().filter(|d| d.stunned > 0).count();
        if old.phase != new.phase
            || stunned(&old) != stunned(new)
            || old.world.alert != new.world.alert
        {
            quiet = 0;
        }
        quiet += 1;
        for line in &mut lines {
            if let Some(seat) = line.seat.filter(|_| room.snapshot_due()) {
                let n = room.snapshot(seat, &mut buf);
                assert!(n > 0);
                if arrives() {
                    line.down.push((now + DELAY, buf[..n].to_vec()));
                }
            }
            for (_, bytes) in due(&mut line.down, now) {
                line.client.receive(&bytes);
                if quiet > 60 && now > 700 && new.phase == Phase::Playing {
                    judged += 1;
                    let off = line.client.correction().length();
                    corrected += u32::from(off > 0.01);
                    worst = worst.max(off);
                }
            }
            line.time += line.client.time_scale();
            while line.time >= 1.0 {
                line.time -= 1.0;
                let c = &mut line.client;
                let input = if c.online {
                    c.game.drive(&c.level, &mut heads, c.seat, 1)
                } else {
                    Input::default()
                };
                c.step(input);
            }
            loop {
                let n = line.client.transmit(&mut buf);
                if n == 0 {
                    break;
                }
                if arrives() {
                    line.up.push((now + DELAY, buf[..n].to_vec()));
                }
            }
        }
    }
    assert!(lines.iter().all(|l| l.client.online));
    assert_eq!(room.players(), 6);
    assert!(judged > 1000, "{judged}");
    // Doors and glass that somebody else opened are the exceptions.
    println!("{corrected} of {judged} snapshots corrected, at most {worst} m");
    assert!(corrected * 50 < judged, "{corrected} of {judged}");
}
