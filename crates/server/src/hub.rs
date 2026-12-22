//! The open rooms: quick join, and one clock task per room.

use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use bytes::Bytes;
use sim::{MAX_CARS, TICK_HZ};
use tokio::sync::mpsc;
use tokio::time::{Instant, sleep_until};

use crate::room::Room;

/// A clock further behind than this starts again instead of catching up.
const REBASE_AFTER: Duration = Duration::from_millis(250);

pub type SharedRoom = Arc<Mutex<Room>>;

/// A player's place: the room and the car slot in it.
pub struct Seat {
    pub room_id: u64,
    pub slot: usize,
    pub room: SharedRoom,
}

/// Lock order: `rooms` before any room.
pub struct Hub {
    rooms: Mutex<Vec<(u64, SharedRoom)>>,
    next_id: Mutex<u64>,
    max_rooms: usize,
}

/// A panic elsewhere must not take every later player down with it.
pub fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Hub {
    pub fn new(max_rooms: usize) -> Arc<Self> {
        Arc::new(Self {
            rooms: Mutex::default(),
            next_id: Mutex::default(),
            max_rooms,
        })
    }

    /// Seats a player in the fullest room with space, else in a new room. `None`: server full.
    /// Must run inside a tokio runtime.
    pub fn join(self: &Arc<Self>, out: mpsc::Sender<Bytes>) -> Option<Seat> {
        let mut rooms = lock(&self.rooms);
        let open = rooms
            .iter()
            .map(|(id, room)| {
                let mut seats = lock(room);
                seats.purge();
                (seats.len(), *id, room)
            })
            .filter(|(len, ..)| *len < MAX_CARS)
            .max_by_key(|(len, ..)| *len)
            .map(|(_, id, room)| (id, Arc::clone(room)));
        let (room_id, room, is_new) = match open {
            Some((id, room)) => (id, room, false),
            None if rooms.len() < self.max_rooms => {
                let mut next = lock(&self.next_id);
                *next += 1;
                (*next, Arc::new(Mutex::new(Room::new())), true)
            }
            None => return None,
        };
        let slot = lock(&room).join(out)?;
        if is_new {
            rooms.push((room_id, Arc::clone(&room)));
            tokio::spawn(clock(Arc::clone(self), room_id, Arc::clone(&room)));
        }
        Some(Seat {
            room_id,
            slot,
            room,
        })
    }

    #[cfg(test)]
    pub fn room_count(&self) -> usize {
        lock(&self.rooms).len()
    }

    /// Joins hold the `rooms` lock, so a room found empty here cannot gain a player.
    fn close_if_empty(&self, room_id: u64) -> bool {
        let mut rooms = lock(&self.rooms);
        let before = rooms.len();
        rooms.retain(|(id, room)| *id != room_id || !lock(room).is_empty());
        rooms.len() < before
    }
}

/// Ticks a room until it is empty. Deadline n is computed from the start, so nothing drifts.
async fn clock(hub: Arc<Hub>, room_id: u64, room: SharedRoom) {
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
            let mut room = lock(&room);
            room.tick();
            room.is_empty()
        };
        if empty && hub.close_if_empty(room_id) {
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

    use super::{Hub, Seat, lock};

    fn join(hub: &Arc<Hub>) -> Option<(Seat, mpsc::Receiver<bytes::Bytes>)> {
        let (tx, rx) = mpsc::channel(8);
        Some((hub.join(tx)?, rx))
    }

    #[tokio::test(start_paused = true)]
    async fn quick_join_fills_the_fullest_open_room() {
        let hub = Hub::new(3);
        let mut seats: Vec<_> = (0..10).map(|_| join(&hub).unwrap()).collect();
        assert_eq!(hub.room_count(), 2);
        let (first, second) = (seats[0].0.room_id, seats[9].0.room_id);
        assert_ne!(first, second);
        seats.remove(0);
        assert_eq!(join(&hub).unwrap().0.room_id, first);
    }

    #[tokio::test(start_paused = true)]
    async fn a_full_server_refuses_until_a_receiver_closes() {
        let hub = Hub::new(1);
        let mut seats: Vec<_> = (0..8).map(|_| join(&hub).unwrap()).collect();
        assert!(join(&hub).is_none());
        seats.pop();
        assert!(join(&hub).is_some());
    }

    #[tokio::test(start_paused = true)]
    async fn an_empty_room_ends_and_its_clock_does_not_drift() {
        let hub = Hub::new(1);
        let seat = join(&hub).unwrap();
        sleep(Duration::from_millis(10_005)).await;
        assert_eq!(lock(&seat.0.room).world.tick, 600);
        drop(seat);
        sleep(Duration::from_millis(100)).await;
        assert_eq!(hub.room_count(), 0);
    }
}
