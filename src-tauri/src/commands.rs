use std::sync::Arc;
use tauri::State;
use crate::db::{DbManager, WindowLog, Session, SessionWindow, DbTask};
use crate::window_tracker::get_active_window_details;

#[tauri::command]
pub fn get_active_window() -> Option<serde_json::Value> {
    if let Some((title, process_name, path)) = get_active_window_details() {
        Some(serde_json::json!({
            "title": title,
            "process_name": process_name,
            "path": path,
        }))
    } else {
        None
    }
}

#[tauri::command]
pub fn save_workspace_session(
    name: String,
    windows: Vec<SessionWindow>,
    db: State<'_, Arc<DbManager>>
) -> Result<i64, String> {
    db.save_session(&name, &windows)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_workspace_sessions(
    db: State<'_, Arc<DbManager>>
) -> Result<Vec<Session>, String> {
    db.get_sessions()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_workspace_session(
    id: i64,
    db: State<'_, Arc<DbManager>>
) -> Result<(), String> {
    db.delete_session(id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_timeline_history(
    limit: i32,
    db: State<'_, Arc<DbManager>>
) -> Result<Vec<WindowLog>, String> {
    db.get_timeline(limit)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_tasks(
    db: State<'_, Arc<DbManager>>
) -> Result<Vec<DbTask>, String> {
    db.get_tasks()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn add_task(
    title: String,
    description: String,
    category: String,
    group_tag: String,
    db: State<'_, Arc<DbManager>>
) -> Result<i64, String> {
    let task = DbTask {
        id: None,
        title,
        description,
        category,
        status: String::from("pending"),
        created_at: None,
        group_tag,
    };
    db.add_task(&task)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_task_status(
    id: i64,
    status: String,
    db: State<'_, Arc<DbManager>>
) -> Result<(), String> {
    db.update_task_status(id, &status)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_task(
    id: i64,
    db: State<'_, Arc<DbManager>>
) -> Result<(), String> {
    db.delete_task(id)
        .map_err(|e| e.to_string())
}
