//! The TCP side: HTTP/1 with a header timeout, a cap on open connections and a bounded shutdown.

use std::future::Future;
use std::io::{self, IoSlice};
use std::pin::Pin;
use std::sync::Arc;
use std::task::{Context, Poll, ready};
use std::time::Duration;

use axum::Router;
use hyper::Request;
use hyper::body::Incoming;
use hyper::server::conn::http1;
use hyper::service::{Service, service_fn};
use hyper_util::rt::{TokioIo, TokioTimer};
use hyper_util::service::TowerToHyperService;
use tokio::io::{AsyncRead, AsyncWrite, ReadBuf};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{OwnedSemaphorePermit, Semaphore, watch};
use tokio::task::JoinSet;
use tokio::time::{Instant, Sleep, sleep, timeout};

use crate::peers::Peer;

/// Connections allowed beyond the WebSocket cap, for plain HTTP requests.
pub const HTTP_SPARE: usize = 256;
/// How long to wait after a failed accept (e.g. no file descriptors left) before the next one.
const ACCEPT_PAUSE: Duration = Duration::from_millis(100);

#[derive(Clone, Copy)]
pub struct Limits {
    /// Open TCP connections, upgraded ones included.
    pub connections: usize,
    /// For a whole request head, from the accept or from the previous response.
    pub header: Duration,
    /// Without a byte accepted while data waits, before the client counts as gone.
    pub write: Duration,
    /// For requests in flight at shutdown.
    pub drain: Duration,
}

impl Limits {
    pub fn new(connections: usize) -> Self {
        Self {
            connections,
            header: Duration::from_secs(10),
            write: Duration::from_secs(30),
            drain: Duration::from_secs(5),
        }
    }
}

/// Serves until `stop` resolves. Upgraded connections are not waited for.
pub async fn serve(
    listener: TcpListener,
    router: Router,
    limits: Limits,
    stop: impl Future<Output = ()>,
) {
    let mut http = http1::Builder::new();
    http.timer(TokioTimer::new())
        .header_read_timeout(limits.header);
    let open = Arc::new(Semaphore::new(limits.connections));
    // Dropping the sender tells every connection to finish.
    let (closing, closed) = watch::channel(());
    let mut tasks = JoinSet::new();
    tokio::pin!(stop);
    loop {
        let accepted = tokio::select! {
            () = &mut stop => break,
            Some(_) = tasks.join_next() => continue,
            accepted = listener.accept() => accepted,
        };
        let (stream, peer) = match accepted {
            Ok((stream, address)) => (stream, Peer(address.ip())),
            Err(error) => {
                tracing::warn!(%error, "accept failed");
                sleep(ACCEPT_PAUSE).await;
                continue;
            }
        };
        // At the cap the socket is dropped, which closes it.
        let Ok(permit) = Arc::clone(&open).try_acquire_owned() else {
            continue;
        };
        // Small packets at 30 Hz: waiting to fill a segment would only add latency.
        let _ = stream.set_nodelay(true);
        let io = TokioIo::new(Counted {
            stream,
            write: limits.write,
            timer: None,
            waiting: false,
            _permit: permit,
        });
        let app = TowerToHyperService::new(router.clone());
        let service = service_fn(move |mut request: Request<Incoming>| {
            request.extensions_mut().insert(peer);
            app.call(request)
        });
        let connection = http.serve_connection(io, service).with_upgrades();
        let mut closed = closed.clone();
        tasks.spawn(async move {
            tokio::pin!(connection);
            tokio::select! {
                _ = connection.as_mut() => return,
                _ = closed.changed() => connection.as_mut().graceful_shutdown(),
            }
            let _ = connection.await;
        });
    }
    drop(listener);
    drop(closing);
    // Whatever is left after this is aborted when `tasks` drops.
    let _ = timeout(limits.drain, async {
        while tasks.join_next().await.is_some() {}
    })
    .await;
}

/// A stream that holds its place under the cap until it is closed, also after an upgrade. Writes
/// fail when the peer takes nothing for `write`.
struct Counted {
    stream: TcpStream,
    write: Duration,
    /// Made for the first write that has to wait, then used again.
    timer: Option<Pin<Box<Sleep>>>,
    /// `timer` runs: data waits and nothing was accepted since it started.
    waiting: bool,
    _permit: OwnedSemaphorePermit,
}

impl Counted {
    /// Passes on the result of a write of `bufs`, or ends a wait that was too long.
    fn or_too_long(
        &mut self,
        cx: &mut Context<'_>,
        result: Poll<io::Result<usize>>,
        bufs: &[IoSlice<'_>],
    ) -> Poll<io::Result<usize>> {
        if result.is_ready() {
            self.waiting = false;
            return result;
        }
        let write = self.write;
        let timer = self.timer.get_or_insert_with(|| Box::pin(sleep(write)));
        if !self.waiting {
            timer.as_mut().reset(Instant::now() + write);
            self.waiting = true;
        }
        ready!(timer.as_mut().poll(cx));
        self.waiting = false;
        Poll::Ready(match write_now(&self.stream, bufs) {
            Err(e) if e.kind() == io::ErrorKind::WouldBlock => Err(io::ErrorKind::TimedOut.into()),
            result => result,
        })
    }
}

/// Writes without asking tokio, which waits until the kernel reports the socket as writable: on
/// Linux when a third of a buffer of up to megabytes is free, too long for a slow download.
#[cfg(unix)]
fn write_now(stream: &TcpStream, bufs: &[IoSlice<'_>]) -> io::Result<usize> {
    use std::io::Write;
    use std::os::fd::AsFd;

    // A second descriptor of the same non-blocking socket, closed again right away.
    let socket = stream.as_fd().try_clone_to_owned()?;
    std::net::TcpStream::from(socket).write_vectored(bufs)
}

#[cfg(not(unix))]
fn write_now(_: &TcpStream, _: &[IoSlice<'_>]) -> io::Result<usize> {
    Err(io::ErrorKind::WouldBlock.into())
}

impl AsyncRead for Counted {
    fn poll_read(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &mut ReadBuf<'_>,
    ) -> Poll<io::Result<()>> {
        Pin::new(&mut self.stream).poll_read(cx, buf)
    }
}

impl AsyncWrite for Counted {
    fn poll_write(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &[u8],
    ) -> Poll<io::Result<usize>> {
        let result = Pin::new(&mut self.stream).poll_write(cx, buf);
        self.or_too_long(cx, result, &[IoSlice::new(buf)])
    }

    fn poll_write_vectored(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        bufs: &[IoSlice<'_>],
    ) -> Poll<io::Result<usize>> {
        let result = Pin::new(&mut self.stream).poll_write_vectored(cx, bufs);
        self.or_too_long(cx, result, bufs)
    }

    fn is_write_vectored(&self) -> bool {
        self.stream.is_write_vectored()
    }

    fn poll_flush(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<io::Result<()>> {
        Pin::new(&mut self.stream).poll_flush(cx)
    }

    fn poll_shutdown(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<io::Result<()>> {
        Pin::new(&mut self.stream).poll_shutdown(cx)
    }
}

#[cfg(test)]
mod tests {
    use std::net::SocketAddr;
    use std::time::Duration;

    use axum::routing::get;
    use futures_util::{SinkExt, StreamExt};
    use sim::protocol::{MAX_PACKET, Packet, VERSION, decode, encode};
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::{TcpListener, TcpSocket, TcpStream};
    use tokio::sync::oneshot;
    use tokio::task::JoinHandle;
    use tokio::time::{sleep, timeout};
    use tokio_tungstenite::connect_async;
    use tokio_tungstenite::tungstenite::Message;

    use super::{Limits, serve};
    use crate::ws::Net;

    const SHORT: Duration = Duration::from_millis(200);
    const LONG: Duration = Duration::from_secs(60);
    const WAIT: Duration = Duration::from_secs(5);
    const HEALTHZ: &[u8] = b"GET /healthz HTTP/1.1\r\nhost: a\r\n\r\n";

    /// More than the socket buffers of both sides hold.
    const BIG: usize = 16 << 20;
    const GET_BIG: &[u8] = b"GET /big HTTP/1.1\r\nhost: a\r\nconnection: close\r\n\r\n";

    async fn start(limits: Limits) -> (SocketAddr, oneshot::Sender<()>, JoinHandle<()>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let router = crate::app::router(None, None, Net::new(1, None, None))
            .route("/big", get(|| async { vec![0u8; BIG] }));
        let (stop, stopped) = oneshot::channel::<()>();
        let task = tokio::spawn(serve(listener, router, limits, async {
            let _ = stopped.await;
        }));
        (addr, stop, task)
    }

    fn limits(connections: usize, header: Duration) -> Limits {
        Limits {
            connections,
            header,
            write: LONG,
            drain: SHORT,
        }
    }

    async fn open(addr: SocketAddr, bytes: &[u8]) -> TcpStream {
        let mut stream = TcpStream::connect(addr).await.unwrap();
        stream.write_all(bytes).await.unwrap();
        stream
    }

    /// Everything the server sends before it closes the connection; a reset counts as closed.
    async fn until_closed(mut stream: TcpStream) -> String {
        let mut got = Vec::new();
        let _ = timeout(WAIT, stream.read_to_end(&mut got))
            .await
            .expect("still open");
        String::from_utf8_lossy(&got).into_owned()
    }

    async fn status_line(stream: &mut TcpStream) -> String {
        let mut got = [0; 15];
        let read = stream.read_exact(&mut got);
        timeout(WAIT, read).await.unwrap().unwrap();
        String::from_utf8_lossy(&got).into_owned()
    }

    #[tokio::test]
    async fn a_silent_socket_and_half_a_header_are_closed() {
        let (addr, _stop, _task) = start(limits(8, SHORT)).await;
        until_closed(open(addr, b"").await).await;
        until_closed(open(addr, b"GET /healthz HTTP/1.1\r\nhos").await).await;
    }

    #[tokio::test]
    async fn an_idle_keep_alive_connection_is_closed() {
        let (addr, _stop, _task) = start(limits(8, SHORT)).await;
        let response = until_closed(open(addr, HEALTHZ).await).await;
        assert!(response.starts_with("HTTP/1.1 200 OK"), "{response}");
    }

    #[tokio::test]
    async fn at_the_cap_new_sockets_are_dropped_until_one_closes() {
        let (addr, _stop, _task) = start(limits(1, LONG)).await;
        let mut first = open(addr, HEALTHZ).await;
        assert_eq!(status_line(&mut first).await, "HTTP/1.1 200 OK");
        assert_eq!(until_closed(open(addr, b"").await).await, "");
        drop(first);
        timeout(WAIT, async {
            loop {
                let mut next = open(addr, b"").await;
                let _ = next.write_all(HEALTHZ).await;
                let mut byte = [0];
                if matches!(next.read(&mut byte).await, Ok(1)) {
                    break;
                }
                sleep(Duration::from_millis(10)).await;
            }
        })
        .await
        .unwrap();
    }

    #[tokio::test]
    async fn a_web_socket_outlives_the_header_timeout_and_keeps_its_place() {
        let (addr, _stop, _task) = start(limits(1, SHORT)).await;
        let (mut client, _) = connect_async(format!("ws://{addr}/ws")).await.unwrap();
        sleep(SHORT * 3).await;
        assert_eq!(until_closed(open(addr, b"").await).await, "");
        let hello = Packet::Hello {
            version: VERSION,
            name: [0; 16],
        };
        let mut buf = [0; MAX_PACKET];
        let n = encode(&hello, &mut buf);
        let message = Message::binary(buf[..n].to_vec());
        client.send(message).await.unwrap();
        let reply = timeout(WAIT, client.next()).await.unwrap().unwrap();
        let welcome = decode(&reply.unwrap().into_data());
        assert!(matches!(welcome, Some(Packet::Welcome { .. })));
    }

    fn write_limit(write: Duration) -> Limits {
        Limits {
            write,
            ..limits(1, LONG)
        }
    }

    #[tokio::test]
    async fn a_client_that_stops_reading_loses_its_place() {
        let (addr, _stop, _task) = start(write_limit(SHORT)).await;
        let _stuck = open(addr, GET_BIG).await;
        timeout(WAIT, async {
            loop {
                let mut next = open(addr, b"").await;
                let _ = next.write_all(HEALTHZ).await;
                if matches!(next.read(&mut [0]).await, Ok(1)) {
                    break;
                }
                sleep(Duration::from_millis(10)).await;
            }
        })
        .await
        .expect("the place is still taken");
    }

    /// Slower than the kernel reports a full socket as writable again, but never still.
    #[tokio::test]
    async fn a_slow_download_that_moves_is_finished() {
        let (addr, _stop, _task) = start(write_limit(Duration::from_millis(300))).await;
        let socket = TcpSocket::new_v4().unwrap();
        socket.set_recv_buffer_size(64 * 1024).unwrap();
        let mut stream = socket.connect(addr).await.unwrap();
        stream.write_all(GET_BIG).await.unwrap();
        let (mut got, mut buf) = (0, vec![0; 64 * 1024]);
        loop {
            let n = timeout(WAIT, stream.read(&mut buf)).await.unwrap().unwrap();
            if n == 0 {
                break;
            }
            got += n;
            // The first part slowly, the rest at once.
            if got < 4 << 20 {
                sleep(Duration::from_millis(20)).await;
            }
        }
        assert!(got > BIG, "cut after {got} bytes");
    }

    #[tokio::test]
    async fn shutdown_does_not_wait_for_a_stuck_socket() {
        let (addr, stop, task) = start(limits(8, LONG)).await;
        let stuck = open(addr, b"GET /healthz HTTP/1.1\r\nhos").await;
        let mut idle = open(addr, HEALTHZ).await;
        assert_eq!(status_line(&mut idle).await, "HTTP/1.1 200 OK");
        stop.send(()).unwrap();
        timeout(WAIT, task).await.unwrap().unwrap();
        until_closed(stuck).await;
        until_closed(idle).await;
        assert!(TcpStream::connect(addr).await.is_err());
    }
}
