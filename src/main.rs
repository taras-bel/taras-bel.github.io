use std::path::PathBuf;

#[tokio::main]
async fn main() {
    let addr = std::env::var("STACK_SITE_ADDR").unwrap_or_else(|_| "127.0.0.1:8787".into());
    let dist = std::env::var("STACK_SITE_DIST")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("frontend/dist"));
    let notify = std::env::var("STACK_SITE_NOTIFY_STORE")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("data/notifications.jsonl"));

    let listener = match tokio::net::TcpListener::bind(&addr).await {
        Ok(l) => l,
        Err(e) => {
            eprintln!("Не удалось открыть порт {addr}: {e}");
            std::process::exit(1);
        }
    };
    println!("Stack site (Rust axum) listening on http://{addr}");
    println!("Serving SPA from {}", dist.display());
    println!("Notify store: {}", notify.display());

    axum::serve(listener, stack_site::build_router(dist, notify))
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
        .expect("server error");
}
