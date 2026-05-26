mod db;
mod window_tracker;
mod commands;

use std::sync::Arc;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // Resolve standard user app data directory
            let app_data_dir = app.path().app_data_dir().unwrap_or_else(|_| {
                std::env::current_dir().unwrap().join("ghostos_data")
            });

            // Initialize SQLite DB
            let db_manager = Arc::new(db::DbManager::new(app_data_dir));
            app.manage(db_manager.clone());

            // Start OS-level window tracking background thread
            let app_handle = app.handle().clone();
            window_tracker::start_window_tracking(app_handle, db_manager);

            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_active_window,
            commands::save_workspace_session,
            commands::get_workspace_sessions,
            commands::delete_workspace_session,
            commands::get_timeline_history,
            commands::get_tasks,
            commands::add_task,
            commands::update_task_status,
            commands::delete_task,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
