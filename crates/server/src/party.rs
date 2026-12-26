//! Private rooms: people who came with the same code. They wait together, the host starts and
//! ends the match, and who loses the connection finds the own seat again.
//!
//! `GET /ws/...?room=<code>&key=<secret>`. A code is an address: the first who comes opens the room,
//! so a link works after a restart of the server, too. The key is the player's own, made in the
//! browser, and never shown to others.
//!
//! Two packets of their own, which the games' codecs refuse. They never reach a game's client.
//!
//! | type | name | body |
//! |------|------|------|
//! | 0x40 | Command | command u8, value u8: 1 start, 2 stop, 3 choose mode, 4 remove member, 5 leave, 6 microphone (0 off, 1 open, 2 muted) |
//! | 0x90 | State | JSON, see `Party::state`; `{"gone":"removed"}` for who was removed |

use std::fmt::Write;
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;

use bytes::Bytes;
use sim::MAX_CARS;
use tokio::sync::mpsc;
use tokio::time::Instant;

use crate::game::Kind;
use crate::hub::{Hub, SharedRoom, lock};
use crate::room::clean;

pub const COMMAND: u8 = 0x40;
const STATE: u8 = 0x90;
/// Without these, codes read aloud or typed get mixed up: 0 O 1 I L.
const LETTERS: &[u8] = b"23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/// How long a member who lost the connection keeps the place: long enough to send a link in another
/// app, which makes a phone drop the connection.
const AWAY_WAITING: Duration = Duration::from_secs(180);
/// The same while a match runs, where the others play against somebody who stands still.
const AWAY_PLAYING: Duration = Duration::from_secs(60);
/// After this somebody else can start the match.
const HOST_AWAY: Duration = Duration::from_secs(45);
/// State goes out at each change, and this often because packets can be lost.
const REPEAT: Duration = Duration::from_secs(1);
pub const PACE: Duration = Duration::from_millis(250);
/// Keys of removed members that are remembered.
const MAX_REMOVED: usize = 32;

/// Requests for voice that a member can make at once, and seconds until there is another one.
const VOICE_TURNS: f64 = 12.0;
const VOICE_REFILL: f64 = 3.0;

pub type Code = [u8; 6];

/// What a connection to a private room brings along.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Ticket {
    pub code: Code,
    pub key: String,
}

impl Ticket {
    /// `Ok(None)` without a `room` in the query, `Err` for one that cannot be.
    pub fn from_query(query: Option<&str>) -> Result<Option<Self>, ()> {
        let get = |name: &str| {
            query
                .into_iter()
                .flat_map(|q| q.split('&'))
                .find_map(|pair| pair.strip_prefix(name)?.strip_prefix('='))
        };
        let Some(code) = get("room") else {
            return Ok(None);
        };
        let code: Code = code.as_bytes().try_into().map_err(drop)?;
        let key = get("key").ok_or(())?;
        let good = code.iter().all(|c| LETTERS.contains(c))
            && (16..=64).contains(&key.len())
            && key.bytes().all(|b| b.is_ascii_alphanumeric());
        good.then(|| {
            Some(Self {
                code,
                key: key.to_owned(),
            })
        })
        .ok_or(())
    }
}

/// A member's microphone, a session at Cloudflare.
pub struct Mouth {
    session: String,
    mid: String,
    /// Another one for each connection: who hears number 3 has to ask again for number 4.
    number: u32,
    /// 0 not yet connected, 1 open, 2 muted.
    mic: u8,
}

impl Mouth {
    pub fn new(session: String, mid: String) -> Self {
        Self {
            session,
            mid,
            number: 0,
            mic: 0,
        }
    }
}

/// What a member hears with, another session.
pub struct Ears {
    pub session: String,
    /// The voices by number, with the `mid` of the track.
    pub heard: Vec<(u32, String)>,
}

pub struct Voice {
    pub place: usize,
    pub number: u32,
    pub session: String,
}

/// Tracks to end at Cloudflare: whoever left must not go on listening.
pub struct Hangup {
    pub session: String,
    pub mids: Vec<String>,
}

pub struct Member {
    key: String,
    name: [u8; 16],
    out: mpsc::Sender<Bytes>,
    /// Which connection is the member's; those before it have nothing to say any more.
    connection: u64,
    away: Option<Instant>,
    mouth: Option<Mouth>,
    pub ears: Option<Ears>,
    /// A request for voice runs.
    pub busy: bool,
    /// How many more there can be, and as of when.
    turns: (f64, Instant),
}

impl Member {
    /// False when the last request still runs or there were too many.
    pub fn take_turn(&mut self) -> bool {
        let now = Instant::now();
        let more = now.duration_since(self.turns.1).as_secs_f64() / VOICE_REFILL;
        self.turns = ((self.turns.0 + more).min(VOICE_TURNS), now);
        let free = !self.busy && self.turns.0 >= 1.0;
        if free {
            self.turns.0 -= 1.0;
            self.busy = true;
        }
        free
    }
}

struct Playing {
    room_id: u64,
    room: SharedRoom,
}

pub struct Party {
    code: Code,
    kind: Kind,
    /// The place here is the seat in the match.
    members: [Option<Member>; MAX_CARS],
    host: usize,
    /// The key of whoever made the room: the host again when back from the messenger with the link.
    maker: String,
    mode: u8,
    /// Counts the matches started: a client whose match has another number starts over.
    round: u32,
    playing: Option<Playing>,
    removed: Vec<String>,
    connections: u64,
    told_at: Instant,
    renamed: bool,
    /// Whether this server and this game have voice.
    voice: bool,
    voices: u32,
    hangups: Vec<Hangup>,
}

/// Why somebody does not get in.
#[derive(Debug, PartialEq, Eq)]
pub enum Refused {
    Full,
    Removed,
}

pub type SharedParty = Arc<Mutex<Party>>;

/// A connection's place in a private room.
pub struct Pass {
    pub party: SharedParty,
    pub place: usize,
    connection: u64,
}

pub fn removed_packet() -> Bytes {
    packet(r#"{"gone":"removed"}"#)
}

fn packet(json: &str) -> Bytes {
    let mut bytes = Vec::with_capacity(1 + json.len());
    bytes.push(STATE);
    bytes.extend_from_slice(json.as_bytes());
    bytes.into()
}

impl Party {
    pub fn new(code: Code, kind: Kind, voice: bool) -> Self {
        Self {
            code,
            kind,
            members: Default::default(),
            host: 0,
            maker: String::new(),
            mode: kind.mode(),
            round: 0,
            playing: None,
            removed: Vec::new(),
            connections: 0,
            told_at: Instant::now(),
            renamed: false,
            voice,
            voices: 0,
            hangups: Vec::new(),
        }
    }

    pub fn member(&mut self, key: &str) -> Option<&mut Member> {
        self.members.iter_mut().flatten().find(|m| m.key == key)
    }

    /// False when the member has left; the session then ends.
    pub fn set_mouth(&mut self, key: &str, mut mouth: Mouth) -> bool {
        self.voices += 1;
        mouth.number = self.voices;
        let old = match self.member(key) {
            Some(member) => member.mouth.replace(mouth),
            None => {
                self.hang_up(Some(mouth), None);
                return false;
            }
        };
        self.hang_up(old, None);
        true
    }

    /// The session this member hears with and the voices missing there. `None`: no such member.
    pub fn unheard(&mut self, key: &str, fresh: bool) -> Option<(Option<String>, Vec<Voice>)> {
        let member = self.member(key)?;
        let old = if fresh { member.ears.take() } else { None };
        let ears = member.ears.as_ref();
        let session = ears.map(|e| e.session.clone());
        let heard: Vec<u32> = ears
            .iter()
            .flat_map(|e| e.heard.iter().map(|(number, _)| *number))
            .collect();
        self.hang_up(None, old);
        let voices = self.members.iter().enumerate().filter_map(|(place, m)| {
            let m = m.as_ref().filter(|m| m.key != key)?;
            let mouth = m.mouth.as_ref().filter(|v| v.mic != 0)?;
            (!heard.contains(&mouth.number)).then(|| Voice {
                place,
                number: mouth.number,
                session: mouth.session.clone(),
            })
        });
        Some((session, voices.collect()))
    }

    /// What `unheard` gave can now be heard. False when the member has left; the tracks then end.
    pub fn add_ears(&mut self, key: &str, new: Ears) -> bool {
        match self.member(key) {
            Some(member) => match &mut member.ears {
                Some(ears) if ears.session == new.session => ears.heard.extend(new.heard),
                ears => *ears = Some(new),
            },
            None => {
                self.hang_up(None, Some(new));
                return false;
            }
        }
        true
    }

    fn hang_up(&mut self, mouth: Option<Mouth>, ears: Option<Ears>) {
        self.hangups.extend(mouth.map(|m| Hangup {
            session: m.session,
            mids: vec![m.mid],
        }));
        let ears = ears.filter(|e| !e.heard.is_empty());
        self.hangups.extend(ears.map(|e| Hangup {
            session: e.session,
            mids: e.heard.into_iter().map(|(_, mid)| mid).collect(),
        }));
    }

    pub fn take_hangups(&mut self) -> Vec<Hangup> {
        std::mem::take(&mut self.hangups)
    }

    pub fn is(&self, code: Code, kind: Kind) -> bool {
        self.code == code && self.kind.same_game(kind)
    }

    pub fn is_empty(&self) -> bool {
        self.members.iter().all(Option::is_none)
    }

    fn here(&self) -> impl Iterator<Item = usize> {
        self.members
            .iter()
            .enumerate()
            .filter(|(_, m)| m.as_ref().is_some_and(|m| m.away.is_none()))
            .map(|(i, _)| i)
    }

    /// Takes a place, or the one that this key still has. Returns it and the connection's number.
    pub fn enter(
        &mut self,
        ticket: &Ticket,
        out: mpsc::Sender<Bytes>,
    ) -> Result<(usize, u64), Refused> {
        if self.removed.contains(&ticket.key) {
            return Err(Refused::Removed);
        }
        self.connections += 1;
        let connection = self.connections;
        let known = |m: &Option<Member>| m.as_ref().is_some_and(|m| m.key == ticket.key);
        let place = if let Some(place) = self.members.iter().position(known) {
            if let Some(member) = &mut self.members[place] {
                member.out = out.clone();
                member.connection = connection;
                member.away = None;
            }
            place
        } else {
            let first = self.is_empty();
            let seats = &self.members[..self.kind.seats()];
            let place = seats
                .iter()
                .position(Option::is_none)
                .ok_or(Refused::Full)?;
            self.members[place] = Some(Member {
                key: ticket.key.clone(),
                name: [0; 16],
                out: out.clone(),
                connection,
                away: None,
                mouth: None,
                ears: None,
                busy: false,
                turns: (VOICE_TURNS, Instant::now()),
            });
            if first {
                self.maker.clone_from(&ticket.key);
            }
            place
        };
        if ticket.key == self.maker {
            self.host = place;
        }
        if let Some(playing) = &self.playing {
            lock(&playing.room).sit(place, out);
        }
        self.tell();
        Ok((place, connection))
    }

    /// What everybody sees of the room.
    fn state(&self, you: usize) -> String {
        let mut s = String::with_capacity(512);
        // Codes are ASCII.
        let code = str::from_utf8(&self.code).unwrap_or_default();
        let _ = write!(
            s,
            r#"{{"code":"{code}","you":{you},"host":{},"round":{},"playing":{},"mode":{},"least":{},"seats":{},"voice":{},"members":["#,
            self.host,
            self.round,
            self.playing.is_some(),
            self.mode,
            self.kind.least(),
            self.kind.seats(),
            self.voice,
        );
        for (i, member) in self.members.iter().enumerate() {
            let Some(member) = member else { continue };
            if !s.ends_with('[') {
                s.push(',');
            }
            let _ = write!(
                s,
                r#"{{"place":{i},"here":{},"name":""#,
                member.away.is_none()
            );
            let end = member.name.iter().position(|b| *b == 0).unwrap_or(16);
            // `clean` left valid text without control characters.
            for c in str::from_utf8(&member.name[..end])
                .unwrap_or_default()
                .chars()
            {
                if matches!(c, '"' | '\\') {
                    s.push('\\');
                }
                s.push(c);
            }
            s.push('"');
            if let Some(mouth) = member.mouth.as_ref().filter(|m| m.mic != 0) {
                let _ = write!(s, r#","voice":{},"mic":{}"#, mouth.number, mouth.mic);
            }
            s.push('}');
        }
        s.push_str("]}");
        s
    }

    fn tell(&mut self) {
        (self.told_at, self.renamed) = (Instant::now(), false);
        for (i, member) in self.members.iter().enumerate() {
            if let Some(member) = member.as_ref().filter(|m| m.away.is_none()) {
                let _ = member.out.try_send(packet(&self.state(i)));
            }
        }
    }

    /// Frees a place.
    fn drop_member(&mut self, place: usize) {
        if let Some(member) = self.members[place].take() {
            self.hang_up(member.mouth, member.ears);
        }
        if let Some(playing) = &self.playing {
            lock(&playing.room).leave(place);
        }
        if place == self.host {
            self.pass_host_on();
        }
    }

    /// To the first who is here, else to anybody.
    fn pass_host_on(&mut self) {
        let next = self.here().next();
        let next = next.or_else(|| self.members.iter().position(Option::is_some));
        self.host = next.unwrap_or(0);
    }

    fn stop(&mut self) {
        if let Some(playing) = self.playing.take() {
            let mut room = lock(&playing.room);
            for place in 0..MAX_CARS {
                room.leave(place);
            }
        }
    }

    fn start(&mut self, hub: &Arc<Hub>) {
        if self.playing.is_some() || self.here().count() < self.kind.least() {
            return;
        }
        let (room_id, room) = hub.open_private(self.kind, self.mode, |room| {
            for (place, member) in self.members.iter().enumerate() {
                if let Some(member) = member {
                    room.sit(place, member.out.clone());
                    room.hold(place, member.away.is_some());
                }
            }
        });
        self.round += 1;
        self.playing = Some(Playing { room_id, room });
    }

    /// False when these bytes are no packet that a client may send.
    fn receive(&mut self, hub: &Arc<Hub>, place: usize, bytes: &[u8]) -> bool {
        if let [COMMAND, command, value] = *bytes {
            let host = place == self.host;
            match command {
                1 if host => self.start(hub),
                2 if host => self.stop(),
                3 if host && value < self.kind.modes() => self.mode = value,
                4 if host && usize::from(value) != place => self.remove(usize::from(value)),
                5 => self.drop_member(place),
                6 if value <= 2 => self.set_mic(place, value),
                1..=4 => return true,
                _ => return false,
            }
            self.tell();
            return true;
        }
        if let Some((version, name)) = self.kind.hello(bytes) {
            if version != self.kind.version() {
                return false;
            }
            let name = clean(&name);
            if let Some(member) = &mut self.members[place]
                && member.name != name
            {
                // The state goes out with the next beat: a client must not flood the room.
                member.name = name;
                self.renamed = true;
            }
        }
        match &self.playing {
            Some(playing) => lock(&playing.room).receive(place, bytes),
            // Nobody answers before the match, so the client keeps asking.
            None => self.kind.may_send(bytes),
        }
    }

    fn set_mic(&mut self, place: usize, mic: u8) {
        let Some(member) = &mut self.members[place] else {
            return;
        };
        if mic == 0 {
            let old = member.mouth.take();
            self.hang_up(old, None);
        } else if let Some(mouth) = &mut member.mouth {
            mouth.mic = mic;
        }
    }

    fn remove(&mut self, place: usize) {
        let Some(Some(member)) = self.members.get(place) else {
            return;
        };
        let _ = member.out.try_send(removed_packet());
        if self.removed.len() == MAX_REMOVED {
            self.removed.remove(0);
        }
        self.removed.push(member.key.clone());
        self.drop_member(place);
    }

    /// Every `PACE`. False when the room is over.
    pub fn beat(&mut self, hub: &Hub) -> bool {
        let now = Instant::now();
        let mut news = self.renamed || now.duration_since(self.told_at) >= REPEAT;
        // A match that broke: back to waiting.
        if self.playing.as_ref().is_some_and(|p| !hub.has(p.room_id)) {
            self.playing = None;
            news = true;
        }
        let patience = if self.playing.is_some() {
            AWAY_PLAYING
        } else {
            AWAY_WAITING
        };
        for place in 0..MAX_CARS {
            let away = self.members[place].as_ref().and_then(|m| m.away);
            if away.is_some_and(|since| now.duration_since(since) >= patience) {
                self.drop_member(place);
                news = true;
            }
        }
        let host = self.members[self.host].as_ref();
        let lost = host.is_none_or(|h| h.away.is_some_and(|a| now.duration_since(a) >= HOST_AWAY));
        if lost && self.here().next().is_some() {
            self.pass_host_on();
            news = true;
        }
        if news {
            self.tell();
        }
        !self.is_empty()
    }
}

impl Pass {
    pub fn new(party: SharedParty, (place, connection): (usize, u64)) -> Self {
        Self {
            party,
            place,
            connection,
        }
    }

    /// The party, if this connection is still the member's.
    fn mine(&self) -> Option<MutexGuard<'_, Party>> {
        let party = lock(&self.party);
        let mine = party.members[self.place].as_ref();
        mine.is_some_and(|m| m.connection == self.connection)
            .then_some(party)
    }

    pub fn receive(&self, hub: &Arc<Hub>, bytes: &[u8]) -> bool {
        self.mine()
            .is_some_and(|mut party| party.receive(hub, self.place, bytes))
    }

    /// The connection is over: the place stays for a while.
    pub fn leave(&self) {
        if let Some(mut party) = self.mine() {
            if let Some(member) = &mut party.members[self.place] {
                member.away = Some(Instant::now());
            }
            if let Some(playing) = &party.playing {
                lock(&playing.room).hold(self.place, true);
            }
            party.tell();
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use bytes::Bytes;
    use sim::mode::Mode;
    use sim::protocol::{MAX_PACKET, Packet, VERSION, decode, encode};
    use tokio::sync::mpsc;
    use tokio::time::sleep;

    use super::{COMMAND, Pass, Refused, STATE, Ticket};
    use crate::game::Kind;
    use crate::hub::Hub;

    const DECK9: Kind = Kind::Deck9(Mode::Infected);

    fn ticket(who: char) -> Ticket {
        let key = String::from(who).repeat(16);
        Ticket::from_query(Some(&format!("room=ABC234&key={key}")))
            .unwrap()
            .unwrap()
    }

    struct Guest {
        pass: Pass,
        queue: mpsc::Receiver<Bytes>,
        hub: Arc<Hub>,
    }

    fn enter(hub: &Arc<Hub>, kind: Kind, who: char) -> Result<Guest, Refused> {
        let (out, queue) = mpsc::channel(8);
        let pass = hub.enter(kind, &ticket(who), out)?;
        let guest = Guest {
            pass,
            queue,
            hub: Arc::clone(hub),
        };
        guest.hello(who);
        Ok(guest)
    }

    impl Guest {
        fn hello(&self, name: char) -> bool {
            let mut hello = [0; 16];
            hello[0] = name as u8;
            let mut buf = [0; MAX_PACKET];
            let packet = Packet::Hello {
                version: VERSION,
                name: hello,
            };
            let n = encode(&packet, &mut buf);
            self.pass.receive(&self.hub, &buf[..n])
        }
        fn command(&self, command: u8, value: u8) -> bool {
            self.pass.receive(&self.hub, &[COMMAND, command, value])
        }
        /// The newest state, and whether a Welcome came.
        fn read(&mut self) -> (String, bool) {
            let (mut state, mut welcome) = (String::new(), false);
            while let Ok(bytes) = self.queue.try_recv() {
                if bytes[0] == STATE {
                    state = String::from_utf8(bytes[1..].to_vec()).unwrap();
                } else if matches!(decode(&bytes), Some(Packet::Welcome { .. })) {
                    welcome = true;
                }
            }
            (state, welcome)
        }
    }

    #[test]
    fn a_ticket_needs_a_good_code_and_a_key() {
        let read = |q: &str| Ticket::from_query(Some(q));
        assert_eq!(Ticket::from_query(None), Ok(None));
        assert_eq!(read("mode=king"), Ok(None));
        for bad in [
            "room=ABC234",
            "room=ABC23&key=0123456789abcdef",
            "room=ABC230&key=0123456789abcdef",
            "room=abc234&key=0123456789abcdef",
            "room=ABC234&key=short",
            "room=ABC234&key=0123456789abcde%22",
        ] {
            assert_eq!(read(bad), Err(()), "{bad}");
        }
        assert!(read("mode=king&key=0123456789abcdef&room=ABC234").is_ok_and(|t| t.is_some()));
    }

    #[tokio::test(start_paused = true)]
    async fn they_wait_until_the_host_starts_and_get_their_places_as_seats() {
        let hub = Hub::new(2, None);
        let mut a = enter(&hub, DECK9, 'a').unwrap();
        a.command(1, 0);
        sleep(Duration::from_secs(1)).await;
        let (state, welcome) = a.read();
        assert!(!welcome && state.contains(r#""playing":false"#), "{state}");
        let mut b = enter(&hub, DECK9, 'b').unwrap();
        b.command(1, 0);
        b.command(3, 1);
        assert!(!b.read().0.contains(r#""playing":true"#), "only the host");
        a.command(3, 1);
        a.command(1, 0);
        assert!(a.hello('a') && b.hello('b'));
        let (state, welcome) = b.read();
        assert!(welcome);
        for part in [
            r#""you":1,"host":0,"round":1,"playing":true,"mode":1,"#,
            r#"{"place":0,"here":true,"name":"a"},{"place":1,"here":true,"name":"b"}"#,
        ] {
            assert!(state.contains(part), "{state}");
        }
        // Quick play never leads into it.
        let quick = hub.join(DECK9, mpsc::channel(8).0).unwrap();
        assert_eq!(quick.slot, 0);
    }

    #[tokio::test(start_paused = true)]
    async fn who_comes_back_finds_the_own_seat_and_who_does_not_loses_it() {
        let hub = Hub::new(2, None);
        let a = enter(&hub, DECK9, 'a').unwrap();
        let b = enter(&hub, DECK9, 'b').unwrap();
        a.command(1, 0);
        a.pass.leave();
        drop(a);
        sleep(Duration::from_secs(30)).await;
        let c = enter(&hub, DECK9, 'c').unwrap();
        assert_eq!(c.pass.place, 2, "the place of a is kept");
        let mut a = enter(&hub, DECK9, 'a').unwrap();
        assert_eq!(a.pass.place, 0);
        let (state, welcome) = a.read();
        assert!(welcome && state.contains(r#""you":0,"host":0"#), "{state}");
        a.pass.leave();
        drop(a);
        sleep(Duration::from_secs(61)).await;
        let mut d = enter(&hub, DECK9, 'd').unwrap();
        assert_eq!(d.pass.place, 0);
        assert!(d.read().0.contains(r#""host":1"#), "b leads now");
        // Whoever made the room was only away to send the link.
        let mut a = enter(&hub, DECK9, 'a').unwrap();
        assert_eq!(a.pass.place, 3);
        assert!(a.read().0.contains(r#""host":3"#), "a leads again");
        drop(b);
    }

    #[tokio::test(start_paused = true)]
    async fn an_old_connection_has_no_say_after_the_new_one() {
        let hub = Hub::new(1, None);
        let mut old = enter(&hub, DECK9, 'a').unwrap();
        let new = enter(&hub, DECK9, 'a').unwrap();
        while old.queue.try_recv().is_ok() {}
        assert!(old.queue.is_closed(), "its session ends");
        old.pass.leave();
        assert!(!old.hello('a') && new.hello('a'));
        assert!(new.pass.party.lock().unwrap().here().count() == 1);
    }

    #[tokio::test(start_paused = true)]
    async fn the_removed_stay_out_and_the_match_can_end_and_start_again() {
        let hub = Hub::new(1, None);
        let mut a = enter(&hub, DECK9, 'a').unwrap();
        let mut b = enter(&hub, DECK9, 'b').unwrap();
        let _c = enter(&hub, DECK9, 'c').unwrap();
        a.command(1, 0);
        a.command(4, 1);
        assert!(b.read().0.contains("removed"));
        assert!(b.queue.is_closed());
        assert_eq!(enter(&hub, DECK9, 'b').err(), Some(Refused::Removed));
        a.command(2, 0);
        a.command(1, 0);
        let state = a.read().0;
        a.hello('a');
        assert!(a.read().1 && state.contains(r#""round":2"#), "{state}");
    }

    #[tokio::test(start_paused = true)]
    async fn rooms_waiting_count_and_end_when_everybody_left() {
        let hub = Hub::new(1, None);
        let a = enter(&hub, Kind::Tag, 'a').unwrap();
        assert!(hub.join(DECK9, mpsc::channel(8).0).is_none());
        // The same code in another game is another room, and there is no space for one.
        assert_eq!(enter(&hub, DECK9, 'b').err(), Some(Refused::Full));
        a.command(5, 0);
        sleep(Duration::from_secs(1)).await;
        assert!(hub.join(DECK9, mpsc::channel(8).0).is_some());
    }

    #[tokio::test(start_paused = true)]
    async fn a_party_has_as_many_places_as_the_game_has_seats() {
        let hub = Hub::new(1, None);
        let all: Vec<_> = "abcdefgh"
            .chars()
            .map(|who| enter(&hub, DECK9, who).unwrap())
            .collect();
        assert_eq!(enter(&hub, DECK9, 'i').err(), Some(Refused::Full));
        let longest = {
            let mut party = all[0].pass.party.lock().unwrap();
            for member in party.members.iter_mut().flatten() {
                member.name = *b"\"\\\"\\\"\\\"\\\"\\\"\\\"\\\"\\";
            }
            party.state(0).len()
        };
        assert!(longest < MAX_PACKET, "{longest}");
    }
}
