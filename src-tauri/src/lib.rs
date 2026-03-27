pub mod discovery;
pub mod state;
pub mod transfer;

pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
