mod app;
mod config;
mod game;
mod hub;
mod netroom;
#[cfg(test)]
mod netsim;
mod party;
mod peers;
mod room;
mod serve;
mod session;
mod sfu;
mod voice;
mod ws;
mod wt;

use std::process::ExitCode;
use std::sync::Arc;

use tokio::net::TcpListener;
use tokio::sync::oneshot;
use tracing_subscriber::filter::{LevelFilter, Targets};
use tracing_subscriber::prelude::*;

use crate::config::Config;

#[tokio::main]
async fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match run(&args).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            // Logging may not be initialised yet (bad config), so this goes to stderr directly.
            eprintln!("error: {message}");
            ExitCode::FAILURE
        }
    }
}

/// `<bin>` or `<bin> serve` runs the server; `<bin> migrate` applies migrations and exits. Run
/// `migrate` as the pre-deploy step of every platform.
async fn run(args: &[String]) -> Result<(), String> {
    let config = Config::from_env()?;
    let json = tracing_subscriber::fmt::layer()
        .json()
        .with_current_span(false);
    tracing_subscriber::registry()
        .with(json)
        .with(log_filter(config.log_level))
        .init();
    match args.first().map(String::as_str) {
        None | Some("serve") => serve(&config).await,
        Some("migrate") => migrate(&config).await,
        Some(other) => Err(format!(
            "unknown command {other:?}; expected serve or migrate"
        )),
    }
}

/// Client addresses stay out of the log: the QUIC crates write them, `quinn_udp` even in warnings.
fn log_filter(level: LevelFilter) -> Targets {
    Targets::new()
        .with_default(level)
        .with_target("quinn_udp", LevelFilter::OFF)
        .with_target("quinn_proto", level.min(LevelFilter::INFO))
        .with_target("quinn", level.min(LevelFilter::INFO))
        .with_target("wtransport", level.min(LevelFilter::INFO))
}

async fn serve(config: &Config) -> Result<(), String> {
    let listener = TcpListener::bind(config.bind_addr())
        .await
        .map_err(|e| format!("cannot bind {}: {e}", config.bind_addr()))?;
    tracing::info!(addr = %config.bind_addr(), "listening");
    let voice = config.voice.as_ref().map(sfu::Sfu::new).transpose()?;
    let mut net = ws::Net::new(config.max_rooms, config.allowed_origins.clone(), voice);
    let (max, header) = (config.max_per_address, config.client_ip_header.clone());
    net.peers = Arc::new(peers::Peers::new(max, header));
    let limits = serve::Limits::new(net.limit.available_permits() + serve::HTTP_SPARE);
    let mut web_transport = None;
    let mut stop_web_transport = None;
    if let Some(wt_config) = &config.web_transport {
        let endpoint = wt::bind(wt_config).await?;
        net.advertise(endpoint.port(), endpoint.hash());
        tracing::info!(port = endpoint.port(), "listening for WebTransport");
        let (stop, stopped) = oneshot::channel::<()>();
        let stopped = async {
            // Dropping the sender stops it too.
            let _ = stopped.await;
        };
        web_transport = Some(tokio::spawn(endpoint.serve(net.clone(), stopped)));
        stop_web_transport = Some(stop);
    }
    let router = app::router(
        config.static_dir.as_deref(),
        config.origin_lock.clone(),
        net,
    );
    // Both transports stop on the same signal.
    let stop = async {
        shutdown().await;
        drop(stop_web_transport);
    };
    serve::serve(listener, router, limits, stop).await;
    if let Some(task) = web_transport {
        let _ = task.await;
    }
    tracing::info!("stopped");
    Ok(())
}

/// Hook for schema setup: runs before a new version takes traffic.
#[allow(clippy::unused_async)] // async like the postgres version, so `main` does not change
async fn migrate(_config: &Config) -> Result<(), String> {
    tracing::info!("no migrations: add the postgres piece or edit this function");
    Ok(())
}

/// Resolves on SIGTERM (every platform's stop signal) or SIGINT (Ctrl-C), so in-flight requests finish.
#[cfg(unix)]
async fn shutdown() {
    use tokio::signal::unix::{SignalKind, signal};

    let term = signal(SignalKind::terminate());
    let int = signal(SignalKind::interrupt());
    match (term, int) {
        (Ok(mut term), Ok(mut int)) => {
            tokio::select! {
                _ = term.recv() => {}
                _ = int.recv() => {}
            }
        }
        // No signal handlers: serve until the process is killed.
        _ => std::future::pending::<()>().await,
    }
}

/// Resolves on Ctrl-C (no SIGTERM off unix).
#[cfg(not(unix))]
async fn shutdown() {
    if tokio::signal::ctrl_c().await.is_err() {
        std::future::pending::<()>().await;
    }
}

#[cfg(test)]
mod tests {
    use tracing_subscriber::filter::LevelFilter;

    use tracing::Level;

    use super::log_filter;

    #[test]
    fn crates_that_log_client_addresses_are_kept_quiet() {
        let filter = log_filter(LevelFilter::TRACE);
        assert!(filter.would_enable("server::session", &Level::TRACE));
        assert!(!filter.would_enable("quinn_udp", &Level::ERROR));
        for target in ["quinn_proto::endpoint", "quinn::endpoint", "wtransport"] {
            assert!(filter.would_enable(target, &Level::WARN), "{target}");
            assert!(!filter.would_enable(target, &Level::DEBUG), "{target}");
        }
        let filter = log_filter(LevelFilter::ERROR);
        assert!(!filter.would_enable("quinn_proto", &Level::WARN));
    }
}
