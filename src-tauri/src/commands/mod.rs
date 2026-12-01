mod accounts;
pub use accounts::*;
mod desktop;
mod environment;
mod external;
mod operations;
mod trash;
mod updates;
mod workspace;

pub use environment::*;
pub use external::*;
pub use operations::*;
pub use updates::*;
pub use workspace::*;

async fn blocking<T: Send + 'static>(
    action: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(action)
        .await
        .map_err(|error| format!("The Git task could not finish: {error}"))?
}
