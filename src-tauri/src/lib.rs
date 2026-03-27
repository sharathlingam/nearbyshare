pub mod discovery;
pub mod state;
pub mod transfer;

use state::{AppState, Peer, SharedState};
use std::process::Command;
use std::sync::{Arc, Mutex};

#[cfg(mobile)]
use tauri::mobile_entry_point;

/// Returns the current machine's hostname, or "unknown-device" if unavailable
fn hostname() -> String {
    Command::new("hostname")
        .output()
        .ok()
        .and_then(|output| {
            if output.status.success() {
                String::from_utf8(output.stdout).ok()
            } else {
                None
            }
        })
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "unknown-device".to_string())
}

/// Tauri command to get all discovered peers
#[tauri::command]
fn get_peers(state: tauri::State<SharedState>) -> Result<Vec<Peer>, String> {
    match state.lock() {
        Ok(app_state) => Ok(app_state.get_peers().into_iter().cloned().collect()),
        Err(e) => Err(format!("Failed to lock state: {}", e)),
    }
}

/// Tauri command to send a file to a peer
#[tauri::command]
async fn send_file_to_peer(
    peer_ip: String,
    peer_port: u16,
    file_path: String,
    state: tauri::State<'_, SharedState>,
) -> Result<(), String> {
    transfer::send_file(peer_ip, peer_port, file_path, state.inner().clone()).await
}

#[cfg_attr(mobile, mobile_entry_point)]
pub fn run() {
    // Initialize shared application state
    let app_state = Arc::new(Mutex::new(AppState::new()));

    // Get our hostname
    let our_name = hostname();

    // Clone state for background tasks
    let discovery_state = app_state.clone();
    let receiver_state = app_state.clone();

    #[allow(unused_mut)]
    let mut builder = tauri::Builder::default();

    // Global shortcut plugin is desktop-only
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_global_shortcut::Builder::new().build());
    }

    builder
        .setup(|_app| {
            // Spawn discovery task
            tauri::async_runtime::spawn(async move {
                discovery::start_discovery(discovery_state, our_name).await;
            });

            // Spawn receiver task
            tauri::async_runtime::spawn(async move {
                transfer::start_receiver(receiver_state).await;
            });

            Ok(())
        })
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![get_peers, send_file_to_peer])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
