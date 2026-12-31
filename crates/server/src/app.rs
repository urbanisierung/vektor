//! The HTTP router.

use std::path::Path;

use std::sync::Arc;

use axum::Router;
use axum::extract::{DefaultBodyLimit, Request, State};
use axum::http::{HeaderValue, StatusCode, header};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use tower_http::services::ServeDir;

use crate::voice;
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
/// With `static_dir`, every path no route handles is served from that directory, as `<file>.gz`
/// if that exists and the client takes gzip. A missing file is a 404.
///
/// With `origin_lock`, every request but `/healthz` (platform health checks) needs the header.
///
/// `GET /ws` is the connection of Deck 9, `/ws/tag` and `/ws/heist` those of the other games;
/// `/info` below each says where WebTransport is.
pub fn router(static_dir: Option<&Path>, origin_lock: Option<OriginLock>, net: Net) -> Router {
    let router = Router::new()
        .route("/healthz", get(healthz))
        .route("/ws", get(ws::upgrade).with_state(net.clone()))
        .route("/ws/tag", get(ws::upgrade).with_state(net.clone()))
        .route("/ws/heist", get(ws::upgrade).with_state(net.clone()))
        .route("/ws/info", get(ws::info).with_state(net.clone()))
        .route("/ws/tag/info", get(ws::info).with_state(net.clone()))
        .route("/ws/heist/info", get(ws::info).with_state(net.clone()))
        .merge(voice(net));
    let router = match static_dir {
        Some(dir) => {
            let files = ServeDir::new(dir).precompressed_gzip();
            let files = Router::new().fallback_service(files);
            router.merge(files.layer(middleware::from_fn(cache_headers)))
        }
        None => router,
    };
    let router = router.layer(middleware::from_fn(safety_headers));
    match origin_lock {
        Some(lock) => router.layer(middleware::from_fn_with_state(Arc::new(lock), origin_guard)),
        None => router,
    }
}

/// `POST /ws/.../voice/<step>`, see `voice.rs`.
fn voice(net: Net) -> Router {
    Router::new()
        .route("/ws/tag/voice/{step}", post(voice::step))
        .layer(DefaultBodyLimit::max(voice::MAX_SDP))
        .with_state(net)
}

/// Where Astro and Vite put files with a content hash in the name.
const HASHED: [&str; 4] = [
    "/_astro/",
    "/play/assets/",
    "/tag/play/assets/",
    "/heist/play/assets/",
];

/// Files with a hash in the name never change; everything else is asked for again each time.
async fn cache_headers(req: Request, next: Next) -> Response {
    let path = req.uri().path();
    let hashed = HASHED.iter().any(|dir| path.starts_with(dir));
    let mut response = next.run(req).await;
    let status = response.status();
    let found = status.is_success() || status == StatusCode::NOT_MODIFIED;
    let cache = if hashed && found {
        "public, max-age=31536000, immutable"
    } else {
        "no-cache"
    };
    let headers = response.headers_mut();
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static(cache));
    // Which file is sent depends on the encodings the browser takes.
    headers.insert(header::VARY, HeaderValue::from_static("accept-encoding"));
    response
}

/// What browsers may do with an answer. Which scripts may run is for whoever hosts the page: `packages/hosting`.
const SAFETY: [(header::HeaderName, &str); 4] = [
    (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
    (header::REFERRER_POLICY, "strict-origin-when-cross-origin"),
    // The site shows its games in a frame of its own; nobody else may.
    (
        header::CONTENT_SECURITY_POLICY,
        "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
    ),
    (
        header::HeaderName::from_static("cross-origin-opener-policy"),
        "same-origin",
    ),
];

async fn safety_headers(req: Request, next: Next) -> Response {
    let mut response = next.run(req).await;
    let headers = response.headers_mut();
    for (name, value) in SAFETY {
        headers.insert(name, HeaderValue::from_static(value));
    }
    response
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
    use axum::http::{HeaderMap, Request, StatusCode};
    use tower::ServiceExt;

    use super::{OriginLock, constant_time_eq};
    use crate::ws::Net;

    fn router(dir: Option<&std::path::Path>, lock: Option<OriginLock>) -> axum::Router {
        super::router(dir, lock, Net::new(1, None, None))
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
            // The page can live on another host.
            assert_eq!(response.headers()["access-control-allow-origin"], "*");
            assert_eq!(response.headers()["content-type"], "application/json");
            let body = to_bytes(response.into_body(), 1024).await.unwrap();
            String::from_utf8(body.to_vec()).unwrap()
        };
        assert_eq!(
            info(Net::new(1, None, None)).await,
            r#"{"webTransport":null}"#
        );
        let mut net = Net::new(1, None, None);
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
    async fn every_socket_has_its_info() {
        for path in ["/ws/info", "/ws/tag/info", "/ws/heist/info"] {
            let (status, body) = get(router(None, None), path).await;
            assert_eq!(status, StatusCode::OK, "{path}");
            assert_eq!(body, br#"{"webTransport":null}"#);
        }
    }

    #[tokio::test]
    async fn unknown_paths_are_404_without_a_static_dir() {
        let (status, _) = get(router(None, None), "/nope").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    /// A directory of its own for each test, gone at the end.
    struct Site(std::path::PathBuf);

    impl Site {
        fn new(name: &str, files: &[&str]) -> Self {
            let dir = std::env::temp_dir().join(format!("static-{name}-{}", std::process::id()));
            for file in files {
                let path = dir.join(file);
                std::fs::create_dir_all(path.parent().unwrap()).unwrap();
                std::fs::write(path, file).unwrap();
            }
            Self(dir)
        }

        async fn get(&self, path: &str, header: (&str, &str)) -> (StatusCode, HeaderMap, String) {
            let request = Request::get(path).header(header.0, header.1);
            let request = request.body(Body::empty()).unwrap();
            let app = router(Some(&self.0), None);
            let (parts, body) = app.oneshot(request).await.unwrap().into_parts();
            let body = to_bytes(body, 1 << 20).await.unwrap().to_vec();
            (
                parts.status,
                parts.headers,
                String::from_utf8(body).unwrap(),
            )
        }
    }

    impl Drop for Site {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    const PLAIN: (&str, &str) = ("accept", "*/*");
    const GZIP: (&str, &str) = ("accept-encoding", "br, gzip");
    const HASHED: &str = "public, max-age=31536000, immutable";

    #[tokio::test]
    async fn static_files_are_served_and_missing_ones_are_404() {
        let site = Site::new("404", &["index.html", "play/index.html"]);
        for (path, body) in [
            ("/", "index.html"),
            ("/play/", "play/index.html"),
            ("/healthz", "ok"),
        ] {
            let got = site.get(path, PLAIN).await;
            assert_eq!((got.0, got.2.as_str()), (StatusCode::OK, body));
        }
        for path in ["/nope", "/some/route", "/_astro/x.js", "/play/assets/x.js"] {
            let (status, headers, body) = site.get(path, PLAIN).await;
            assert_eq!((status, body.as_str()), (StatusCode::NOT_FOUND, ""));
            assert_eq!(headers["cache-control"], "no-cache", "{path}");
        }
    }

    #[tokio::test]
    async fn only_files_with_a_hash_in_the_name_are_cached_for_ever() {
        let (page, icon) = ("index.html", "icon.svg");
        let (style, script) = ("_astro/a.B1.css", "play/assets/a-B1.js");
        let site = Site::new("cache", &[page, icon, style, script, "play/index.html"]);
        for (path, expected) in [
            ("/", "no-cache"),
            ("/index.html", "no-cache"),
            ("/icon.svg", "no-cache"),
            ("/play/", "no-cache"),
            ("/play", "no-cache"),
            ("/_astro/a.B1.css", HASHED),
            ("/play/assets/a-B1.js", HASHED),
        ] {
            let (_, headers, _) = site.get(path, PLAIN).await;
            assert_eq!(headers["cache-control"], expected, "{path}");
        }
        let etag = site.get("/_astro/a.B1.css", PLAIN).await.1["etag"].clone();
        let known = ("if-none-match", etag.to_str().unwrap());
        let (status, headers, _) = site.get("/_astro/a.B1.css", known).await;
        assert_eq!(status, StatusCode::NOT_MODIFIED);
        assert_eq!(headers["cache-control"], HASHED);
    }

    #[tokio::test]
    async fn a_gzip_file_beside_the_original_is_preferred() {
        let wasm = "play/assets/sim-B1.wasm";
        let gz = format!("{wasm}.gz");
        let site = Site::new("gzip", &["index.html", "index.html.gz", wasm, &gz]);
        for (path, file, mime) in [
            ("/", "index.html", "text/html"),
            ("/play/assets/sim-B1.wasm", wasm, "application/wasm"),
        ] {
            let (_, headers, body) = site.get(path, GZIP).await;
            assert_eq!(body, format!("{file}.gz"));
            assert_eq!(headers["content-encoding"], "gzip");
            assert_eq!(headers["content-type"], mime);
            assert_eq!(headers["vary"], "accept-encoding");
            let (_, headers, body) = site.get(path, PLAIN).await;
            assert_eq!(body, file);
            assert!(!headers.contains_key("content-encoding"));
            assert_eq!(headers["content-type"], mime);
            assert_eq!(headers["vary"], "accept-encoding");
        }
    }

    #[tokio::test]
    async fn every_answer_says_what_browsers_may_do_with_it() {
        let site = Site::new("safety", &["index.html"]);
        for path in ["/", "/nope", "/healthz", "/ws/info"] {
            let (_, headers, _) = site.get(path, PLAIN).await;
            assert_eq!(headers["x-content-type-options"], "nosniff", "{path}");
            assert_eq!(headers["cross-origin-opener-policy"], "same-origin");
            let policy = headers["content-security-policy"].to_str().unwrap();
            assert!(policy.contains("frame-ancestors 'self'"), "{path}");
        }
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
