//! The TCP side: HTTP/1 with a header timeout, a cap on open connections and a bounded shutdown.

use std::future::Future;
use std::io::{self, IoSlice};
use std::pin::Pin;
use std::sync::Arc;
use std::task::{Context, Poll};
use std::time::Duration;

use axum::Router;
use hyper::server::conn::http1;
use hyper_util::rt::{TokioIo, TokioTimer};
use hyper_util::service::TowerToHyperService;
use tokio::io::{AsyncRead, AsyncWrite, ReadBuf};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{OwnedSemaphorePermit, Semaphore, watch};
use tokio::task::JoinSet;
use tokio::time::{sleep, timeout};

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
    /// For requests in flight at shutdown.
    pub drain: Duration,
}

impl Limits {
    pub fn new(connections: usize) -> Self {
        Self {
            connections,
            header: Duration::from_secs(10),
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
        let stream = match accepted {
            Ok((stream, _)) => stream,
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
            _permit: permit,
        });
        let connection = http
            .serve_connection(io, TowerToHyperService::new(router.clone()))
            .with_upgrades();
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

/// A stream that holds its place under the cap until it is closed, also after an upgrade.
struct Counted {
    stream: TcpStream,
    _permit: OwnedSemaphorePermit,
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
        Pin::new(&mut self.stream).poll_write(cx, buf)
    }

    fn poll_write_vectored(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        bufs: &[IoSlice<'_>],
    ) -> Poll<io::Result<usize>> {
        Pin::new(&mut self.stream).poll_write_vectored(cx, bufs)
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

    use futures_util::{SinkExt, StreamExt};
    use sim::protocol::{MAX_PACKET, Packet, VERSION, decode, encode};
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::{TcpListener, TcpStream};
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

    async fn start(limits: Limits) -> (SocketAddr, oneshot::Sender<()>, JoinHandle<()>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let router = crate::app::router(None, None, Net::new(1, None));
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
