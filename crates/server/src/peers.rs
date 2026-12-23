//! At most a few game sessions per client address, over both transports.

use std::collections::HashMap;
use std::net::{IpAddr, Ipv6Addr, SocketAddr};
use std::sync::{Arc, Mutex};

use axum::http::{HeaderMap, HeaderName};

use crate::hub::lock;

/// The address at the other end of a TCP connection; `serve.rs` puts it into every request.
#[derive(Clone, Copy)]
pub struct Peer(pub IpAddr);

pub struct Peers {
    /// 0: no limit.
    max: usize,
    /// The request header that carries the client address, set by the proxy in front.
    header: Option<HeaderName>,
    exempt_loopback: bool,
    open: Mutex<HashMap<IpAddr, usize>>,
}

/// One session's place in the count, given back on drop.
pub struct Place(Option<(Arc<Peers>, IpAddr)>);

impl Peers {
    pub fn new(max: usize, header: Option<HeaderName>) -> Self {
        Self {
            max,
            header,
            exempt_loopback: true,
            open: Mutex::default(),
        }
    }

    /// Tests only ever connect from loopback.
    #[cfg(test)]
    pub fn counting_loopback(max: usize) -> Self {
        Self {
            exempt_loopback: false,
            ..Self::new(max, None)
        }
    }

    /// Who sent a request. In a list the last entry counts: the nearest proxy added it, the ones
    /// before it are the client's own claim. Without a readable header it is the TCP peer.
    pub fn client(&self, headers: &HeaderMap, peer: IpAddr) -> IpAddr {
        let name = self.header.as_ref();
        name.and_then(|name| headers.get_all(name).iter().next_back())
            .and_then(|value| address(value.to_str().ok()?.rsplit(',').next()?.trim()))
            .unwrap_or(peer)
    }

    /// `None`: this address has all the sessions it may have.
    pub fn enter(self: &Arc<Self>, address: IpAddr) -> Option<Place> {
        let address = subscriber(address);
        if self.max == 0 || (self.exempt_loopback && address.is_loopback()) {
            return Some(Place(None));
        }
        let mut open = lock(&self.open);
        let count = open.entry(address).or_default();
        if *count >= self.max {
            return None;
        }
        *count += 1;
        Some(Place(Some((Arc::clone(self), address))))
    }
}

impl Drop for Place {
    fn drop(&mut self) {
        let Some((peers, address)) = &self.0 else {
            return;
        };
        let mut open = lock(&peers.open);
        if let Some(count) = open.get_mut(address) {
            *count -= 1;
            if *count == 0 {
                open.remove(address);
            }
        }
    }
}

/// An address as proxies write it, with or without the port.
fn address(text: &str) -> Option<IpAddr> {
    let with_port = || text.parse::<SocketAddr>().map(|peer| peer.ip());
    text.parse().or_else(|_| with_port()).ok()
}

/// What one subscriber holds: an IPv4 address (also when mapped into IPv6), or an IPv6 /64.
fn subscriber(address: IpAddr) -> IpAddr {
    match address.to_canonical() {
        IpAddr::V6(v6) if !v6.is_loopback() => {
            Ipv6Addr::from_bits(v6.to_bits() & (!0 << 64)).into()
        }
        other => other,
    }
}

#[cfg(test)]
mod tests {
    use std::net::IpAddr;
    use std::sync::Arc;

    use axum::http::{HeaderMap, HeaderName};

    use super::{Peers, lock};

    fn ip(text: &str) -> IpAddr {
        text.parse().unwrap()
    }

    #[test]
    fn an_address_gets_its_places_back() {
        let peers = Arc::new(Peers::new(2, None));
        let first = peers.enter(ip("192.0.2.1"));
        let second = peers.enter(ip("::ffff:192.0.2.1"));
        assert!(first.is_some() && second.is_some());
        assert!(peers.enter(ip("192.0.2.1")).is_none());
        assert!(peers.enter(ip("192.0.2.2")).is_some());
        drop(first);
        assert!(peers.enter(ip("192.0.2.1")).is_some());
        drop(second);
        assert!(lock(&peers.open).is_empty(), "no entry outlives its places");
    }

    #[test]
    fn a_header_address_may_carry_a_port() {
        let peers = Peers::new(1, Some(HeaderName::from_static("x-client")));
        for (value, address) in [
            ("192.0.2.1:5678", "192.0.2.1"),
            ("[2001:db8::1]:5678", "2001:db8::1"),
            ("2001:db8::1", "2001:db8::1"),
        ] {
            let mut headers = HeaderMap::new();
            headers.insert("x-client", value.parse().unwrap());
            assert_eq!(peers.client(&headers, ip("127.0.0.1")), ip(address));
        }
    }

    #[test]
    fn ipv6_counts_per_64() {
        let peers = Arc::new(Peers::new(1, None));
        let _place = peers.enter(ip("2001:db8:0:1::1")).unwrap();
        assert!(peers.enter(ip("2001:db8:0:1:ffff::2")).is_none());
        assert!(peers.enter(ip("2001:db8:0:2::1")).is_some());
    }

    #[test]
    fn loopback_and_a_limit_of_zero_are_not_counted() {
        let peers = Arc::new(Peers::new(1, None));
        for address in ["127.0.0.1", "127.0.0.2", "::1", "::ffff:127.0.0.1"] {
            let places = [peers.enter(ip(address)), peers.enter(ip(address))];
            assert!(places.iter().all(Option::is_some), "{address}");
        }
        let off = Arc::new(Peers::new(0, None));
        let places = [off.enter(ip("192.0.2.1")), off.enter(ip("192.0.2.1"))];
        assert!(places.iter().all(Option::is_some));
    }

    #[test]
    fn the_header_counts_only_when_configured() {
        let name = HeaderName::from_static("x-client");
        let (peer, on) = (ip("10.0.0.1"), Peers::new(1, Some(name.clone())));
        let mut headers = HeaderMap::new();
        assert_eq!(on.client(&headers, peer), peer);
        headers.append(&name, "192.0.2.7".parse().unwrap());
        assert_eq!(Peers::new(1, None).client(&headers, peer), peer);
        assert_eq!(on.client(&headers, peer), ip("192.0.2.7"));
        // What the client sent itself comes first.
        headers.append(&name, "192.0.2.8, 2001:db8::1".parse().unwrap());
        assert_eq!(on.client(&headers, peer), ip("2001:db8::1"));
        headers.append(&name, "unknown".parse().unwrap());
        assert_eq!(on.client(&headers, peer), peer);
    }
}
