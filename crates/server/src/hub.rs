//! The open rooms: quick join, and one clock task per room.

use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use bytes::Bytes;
use sim::TICK_HZ;
use tokio::sync::mpsc;
use tokio::time::{Instant, sleep_until};

use crate::game::{AnyRoom, Kind};
use crate::party::{Hangup, PACE, Party, Pass, Refused, SharedParty, Ticket};
use crate::sfu::Sfu;

/// A clock further behind than this starts again instead of catching up.
const REBASE_AFTER: Duration = Duration::from_millis(250);

pub type SharedRoom = Arc<Mutex<dyn AnyRoom>>;

/// A player's place: the room and the car slot in it.
pub struct Seat {
    pub room_id: u64,
    pub slot: usize,
    pub room: SharedRoom,
}

/// Lock order: `parties`, a party, `rooms`, a room.
pub struct Hub {
    /// Private rooms, waiting or playing. Each counts as one room.
    voice: Option<Sfu>,
    parties: Mutex<Vec<SharedParty>>,
    /// The kind of a private room's match is `None`: quick play passes it by.
    rooms: Mutex<Vec<(u64, Option<Kind>, SharedRoom)>>,
    next_id: Mutex<u64>,
    max_rooms: usize,
}

/// A panic elsewhere must not take every later player down with it.
pub fn lock<T: ?Sized>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Hub {
    pub fn new(max_rooms: usize, voice: Option<Sfu>) -> Arc<Self> {
        Arc::new(Self {
            voice,
            parties: Mutex::default(),
            rooms: Mutex::default(),
            next_id: Mutex::default(),
            max_rooms,
        })
    }

    /// Seats a player in the fullest room of `kind` with space, else in a new room. `None`: server full.
    /// Must run inside a tokio runtime.
    pub fn join(self: &Arc<Self>, kind: Kind, out: mpsc::Sender<Bytes>) -> Option<Seat> {
        let parties = lock(&self.parties).len();
        let mut rooms = lock(&self.rooms);
        let public = rooms.iter().filter(|(_, of, _)| of.is_some()).count();
        let open = rooms
            .iter()
            .filter(|(_, of, _)| *of == Some(kind))
            .map(|(id, _, room)| {
                let mut seats = lock(room);
                seats.purge();
                (seats.len(), *id, room)
            })
            .filter(|(len, ..)| *len < kind.seats())
            .max_by_key(|(len, ..)| *len)
            .map(|(_, id, room)| (id, Arc::clone(room)));
        let (room_id, room, is_new) = match open {
            Some((id, room)) => (id, room, false),
            None if public + parties < self.max_rooms => {
                (self.new_id(), kind.open(kind.mode()), true)
            }
            None => return None,
        };
        let slot = lock(&room).join(out)?;
        if is_new {
            rooms.push((room_id, Some(kind), Arc::clone(&room)));
            tokio::spawn(clock(Arc::clone(self), room_id, Arc::clone(&room)));
        }
        Some(Seat {
            room_id,
            slot,
            room,
        })
    }

    /// What passes voices on, for a game that has voice.
    pub fn voice(&self, kind: Kind) -> Option<&Sfu> {
        self.voice.as_ref().filter(|_| kind.has_voice())
    }

    /// The private room of this ticket, if it is open.
    pub fn party(&self, kind: Kind, ticket: &Ticket) -> Option<SharedParty> {
        let parties = lock(&self.parties);
        parties
            .iter()
            .find(|p| lock(p).is(ticket.code, kind))
            .cloned()
    }

    fn new_id(&self) -> u64 {
        let mut next = lock(&self.next_id);
        *next += 1;
        *next
    }

    /// Lets somebody into the private room with this code, and opens it for the first.
    /// Must run inside a tokio runtime.
    pub fn enter(
        self: &Arc<Self>,
        kind: Kind,
        ticket: &Ticket,
        out: mpsc::Sender<Bytes>,
    ) -> Result<Pass, Refused> {
        let mut parties = lock(&self.parties);
        if let Some(party) = parties.iter().find(|p| lock(p).is(ticket.code, kind)) {
            let place = lock(party).enter(ticket, out)?;
            return Ok(Pass::new(Arc::clone(party), place));
        }
        let rooms = lock(&self.rooms);
        let public = rooms.iter().filter(|(_, of, _)| of.is_some()).count();
        drop(rooms);
        if public + parties.len() >= self.max_rooms {
            return Err(Refused::Full);
        }
        let mut party = Party::new(ticket.code, kind, self.voice(kind).is_some());
        let place = party.enter(ticket, out)?;
        let party = Arc::new(Mutex::new(party));
        parties.push(Arc::clone(&party));
        tokio::spawn(keep(Arc::clone(self), Arc::clone(&party)));
        Ok(Pass::new(party, place))
    }

    /// The match of a private room, with the players that `seat` puts into it.
    pub fn open_private(
        self: &Arc<Self>,
        kind: Kind,
        mode: u8,
        seat: impl FnOnce(&mut dyn AnyRoom),
    ) -> (u64, SharedRoom) {
        let room = kind.open(mode);
        seat(&mut *lock(&room));
        let id = self.new_id();
        lock(&self.rooms).push((id, None, Arc::clone(&room)));
        tokio::spawn(clock(Arc::clone(self), id, Arc::clone(&room)));
        (id, room)
    }

    pub fn has(&self, room_id: u64) -> bool {
        lock(&self.rooms).iter().any(|(id, ..)| *id == room_id)
    }

    #[cfg(test)]
    pub fn room_count(&self) -> usize {
        lock(&self.rooms).len()
    }

    fn remove(&self, room_id: u64) {
        lock(&self.rooms).retain(|(id, ..)| *id != room_id);
    }

    /// Joins hold the `rooms` lock, so a room found empty here cannot gain a player.
    fn close_if_empty(&self, room_id: u64) -> bool {
        let mut rooms = lock(&self.rooms);
        let before = rooms.len();
        rooms.retain(|(id, _, room)| *id != room_id || !lock(room).is_empty());
        rooms.len() < before
    }
}

/// Looks after a private room until everybody has left.
async fn keep(hub: Arc<Hub>, party: SharedParty) {
    loop {
        tokio::time::sleep(PACE).await;
        let going_on = lock(&party).beat(&hub);
        let hangups = lock(&party).take_hangups();
        if !hangups.is_empty() {
            let hub = Arc::clone(&hub);
            tokio::spawn(async move {
                for Hangup { session, mids } in hangups {
                    if let Some(sfu) = &hub.voice {
                        sfu.close(&session, &mids).await;
                    }
                }
            });
        }
        if !going_on {
            let mut parties = lock(&hub.parties);
            // Somebody may have come in between; nobody can while the list is locked.
            if lock(&party).is_empty() {
                parties.retain(|p| !Arc::ptr_eq(p, &party));
                return;
            }
        }
    }
}

/// Takes a room off the list however its clock ends, a panic included, and lets go of anyone
/// still seated: their sessions end, and they can join a room that runs.
struct Listed {
    hub: Arc<Hub>,
    room_id: u64,
    room: SharedRoom,
}

impl Drop for Listed {
    fn drop(&mut self) {
        self.hub.remove(self.room_id);
        lock(&self.room).dismiss();
    }
}

/// Ticks a room until it is empty. Deadline n is computed from the start, so nothing drifts.
async fn clock(hub: Arc<Hub>, room_id: u64, room: SharedRoom) {
    let listed = Listed { hub, room_id, room };
    let mut start = Instant::now();
    let mut n = 0u64;
    loop {
        n += 1;
        let mut due = start + Duration::from_nanos(n * 1_000_000_000 / u64::from(TICK_HZ));
        let now = Instant::now();
        if now > due + REBASE_AFTER {
            (start, n, due) = (now, 0, now);
        }
        sleep_until(due).await;
        let empty = {
            let mut room = lock(&listed.room);
            room.tick();
            room.is_empty()
        };
        if empty && listed.hub.close_if_empty(room_id) {
            tracing::info!(room = room_id, "room closed");
            return;
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use tokio::sync::mpsc;
    use tokio::time::sleep;

    use sim::mode::Mode;

    use super::{Hub, Seat, lock};
    use crate::game::Kind;

    type Joined = Option<(Seat, mpsc::Receiver<bytes::Bytes>)>;

    fn join(hub: &Arc<Hub>) -> Joined {
        join_mode(hub, Mode::Infected)
    }

    fn join_mode(hub: &Arc<Hub>, mode: Mode) -> Joined {
        let (tx, rx) = mpsc::channel(8);
        Some((hub.join(Kind::Deck9(mode), tx)?, rx))
    }

    #[tokio::test(start_paused = true)]
    async fn each_mode_has_its_own_rooms() {
        let hub = Hub::new(2, None);
        let (infected, _a) = join(&hub).unwrap();
        let (king, _b) = join_mode(&hub, Mode::King).unwrap();
        assert_ne!(infected.room_id, king.room_id);
        let (second, _c) = join_mode(&hub, Mode::King).unwrap();
        assert_eq!(second.room_id, king.room_id);
        assert!(join_mode(&hub, Mode::Escape).is_none(), "no room is left");
    }

    #[tokio::test(start_paused = true)]
    async fn quick_join_fills_the_fullest_open_room() {
        let hub = Hub::new(3, None);
        let mut seats: Vec<_> = (0..10).map(|_| join(&hub).unwrap()).collect();
        assert_eq!(hub.room_count(), 2);
        let (first, second) = (seats[0].0.room_id, seats[9].0.room_id);
        assert_ne!(first, second);
        seats.remove(0);
        assert_eq!(join(&hub).unwrap().0.room_id, first);
    }

    #[tokio::test(start_paused = true)]
    async fn games_never_share_a_room() {
        let hub = Hub::new(3, None);
        let mut ids: Vec<_> = [Kind::Deck9(Mode::King), Kind::Tag, Kind::Heist, Kind::Tag]
            .map(|kind| hub.join(kind, mpsc::channel(8).0).unwrap().room_id)
            .into();
        // The receivers are gone, so each room was empty again: only the first three differ.
        ids.truncate(3);
        ids.dedup();
        assert_eq!(ids.len(), 3);
    }

    #[tokio::test(start_paused = true)]
    async fn a_full_server_refuses_until_a_receiver_closes() {
        let hub = Hub::new(1, None);
        let mut seats: Vec<_> = (0..8).map(|_| join(&hub).unwrap()).collect();
        assert!(join(&hub).is_none());
        seats.pop();
        assert!(join(&hub).is_some());
    }

    #[tokio::test(start_paused = true)]
    async fn a_room_whose_clock_panics_leaves_the_list_and_lets_its_players_go() {
        let hub = Hub::new(1, None);
        let (seat, mut queue) = join(&hub).unwrap();
        lock(&seat.room).break_it();
        sleep(Duration::from_millis(100)).await;
        assert_eq!(hub.room_count(), 0);
        while queue.try_recv().is_ok() {}
        assert!(queue.is_closed(), "the session would wait for ever");
        let (next, _queue) = join(&hub).unwrap();
        assert_ne!(next.room_id, seat.room_id);
        sleep(Duration::from_millis(100)).await;
        assert!(lock(&next.room).now() > 0);
    }

    #[tokio::test(start_paused = true)]
    async fn an_empty_room_ends_and_its_clock_does_not_drift() {
        let hub = Hub::new(1, None);
        let seat = join(&hub).unwrap();
        sleep(Duration::from_millis(10_005)).await;
        assert_eq!(lock(&seat.0.room).now(), 600);
        drop(seat);
        sleep(Duration::from_millis(100)).await;
        assert_eq!(hub.room_count(), 0);
    }
}
