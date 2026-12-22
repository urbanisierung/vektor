//! The HTTP router.

use std::path::Path;

use std::sync::Arc;

use axum::extract::{Request, State};
use axum::http::StatusCode;
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::{Router, routing::get};
use tower_http::services::{ServeDir, ServeFile};

use crate::ws::{self, Net};

/// A header every request must carry (set by the CDN in front, e.g. Cloudflare), so the app
/// refuses traffic that went around it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OriginLock {
    pub header: String,
    pub value: String,
}

/// Builds the router. Add routes here; keep `/healthz` cheap and dependency-free.
///
/// With `static_dir`, every path no route handles is served from that directory and unknown
/// paths fall back to its `index.html`, so a single-page app can use client-side routes.
///
/// With `origin_lock`, every request but `/healthz` (platform health checks) needs the header.
///
/// `GET /ws` is the game connection; `GET /ws/info` says where WebTransport is.
pub fn router(static_dir: Option<&Path>, origin_lock: Option<OriginLock>, net: Net) -> Router {
    let router = Router::new()
        .route("/healthz", get(healthz))
        .route("/ws", get(ws::upgrade).with_state(net.clone()))
        .route("/ws/info", get(ws::info).with_state(net));
    let router = match static_dir {
        Some(dir) => router
            .fallback_service(ServeDir::new(dir).fallback(ServeFile::new(dir.join("index.html")))),
        None => router,
    };
    match origin_lock {
        Some(lock) => router.layer(middleware::from_fn_with_state(Arc::new(lock), origin_guard)),
        None => router,
    }
}

async fn origin_guard(State(lock): State<Arc<OriginLock>>, req: Request, next: Next) -> Response {
    let open = req.uri().path() == "/healthz";
    let ok = req
        .headers()
        .get(&lock.header)
        .is_some_and(|v| constant_time_eq(v.as_bytes(), lock.value.as_bytes()));
    if open || ok {
        next.run(req).await
    } else {
        StatusCode::FORBIDDEN.into_response()
    }
}

/// Compares without stopping at the first difference (length is not secret).
fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

async fn healthz() -> &'static str {
    "ok"
}

#[cfg(test)]
mod tests {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode};
    use tower::ServiceExt;

    use super::{OriginLock, constant_time_eq};
    use crate::ws::Net;

    fn router(dir: Option<&std::path::Path>, lock: Option<OriginLock>) -> axum::Router {
        super::router(dir, lock, Net::new(1, None))
    }

    async fn get(app: axum::Router, path: &str) -> (StatusCode, Vec<u8>) {
        let response = app
            .oneshot(Request::get(path).body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let body = to_bytes(response.into_body(), 1 << 20).await.unwrap();
        (status, body.to_vec())
    }

    #[tokio::test]
    async fn healthz_returns_200_ok() {
        let (status, body) = get(router(None, None), "/healthz").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, b"ok");
    }

    #[tokio::test]
    async fn ws_info_says_whether_and_where_web_transport_is() {
        let info = |net| async {
            let request = Request::get("/ws/info").body(Body::empty()).unwrap();
            let app = super::router(None, None, net);
            let response = app.oneshot(request).await.unwrap();
            assert_eq!(response.status(), StatusCode::OK);
            assert_eq!(response.headers()["cache-control"], "no-store");
            assert_eq!(response.headers()["content-type"], "application/json");
            let body = to_bytes(response.into_body(), 1024).await.unwrap();
            String::from_utf8(body.to_vec()).unwrap()
        };
        assert_eq!(info(Net::new(1, None)).await, r#"{"webTransport":null}"#);
        let mut net = Net::new(1, None);
        net.advertise(4433, None);
        assert_eq!(
            info(net.clone()).await,
            r#"{"webTransport":{"port":4433,"hash":null}}"#
        );
        net.advertise(1, Some([0xfb; 32]));
        assert_eq!(
            info(net).await,
            r#"{"webTransport":{"port":1,"hash":"+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/s="}}"#
        );
    }

    #[tokio::test]
    async fn unknown_paths_are_404_without_a_static_dir() {
        let (status, _) = get(router(None, None), "/nope").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn static_files_are_served_and_unknown_paths_get_index_html() {
        let dir = std::env::temp_dir().join(format!("static-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("index.html"), "<p>spa</p>").unwrap();
        std::fs::write(dir.join("app.js"), "1").unwrap();

        let (status, body) = get(router(Some(&dir), None), "/app.js").await;
        assert_eq!((status, body.as_slice()), (StatusCode::OK, &b"1"[..]));
        let (_, body) = get(router(Some(&dir), None), "/some/client/route").await;
        assert_eq!(body, b"<p>spa</p>");
        let (status, body) = get(router(Some(&dir), None), "/healthz").await;
        assert_eq!((status, body.as_slice()), (StatusCode::OK, &b"ok"[..]));

        std::fs::remove_dir_all(&dir).unwrap();
    }

    fn locked() -> axum::Router {
        router(
            None,
            Some(OriginLock {
                header: "x-origin-verify".into(),
                value: "s3cret".into(),
            }),
        )
    }

    async fn get_with(app: axum::Router, path: &str, header: Option<&str>) -> StatusCode {
        let mut req = Request::get(path);
        if let Some(v) = header {
            req = req.header("X-Origin-Verify", v);
        }
        app.oneshot(req.body(Body::empty()).unwrap())
            .await
            .unwrap()
            .status()
    }

    #[tokio::test]
    async fn origin_lock_rejects_missing_or_wrong_header_but_keeps_healthz_open() {
        assert_eq!(
            get_with(locked(), "/nope", None).await,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            get_with(locked(), "/nope", Some("wrong")).await,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            get_with(locked(), "/nope", Some("s3cret")).await,
            StatusCode::NOT_FOUND
        );
        assert_eq!(get_with(locked(), "/healthz", None).await, StatusCode::OK);
    }

    #[test]
    fn constant_time_eq_compares_bytes() {
        assert!(constant_time_eq(b"abc", b"abc"));
        assert!(!constant_time_eq(b"abc", b"abd"));
        assert!(!constant_time_eq(b"abc", b"ab"));
    }
}
