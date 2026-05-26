use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use crate::db::{DbManager, WindowLog};

#[cfg(target_os = "windows")]
use windows::Win32::Foundation::{HWND, HANDLE, CloseHandle};
#[cfg(target_os = "windows")]
use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId};
#[cfg(target_os = "windows")]
use windows::Win32::System::Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW, PROCESS_NAME_WIN32};

#[cfg(target_os = "windows")]
pub fn get_active_window_details() -> Option<(String, String, String)> {
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.0 == 0 {
            return None;
        }

        // Get window title
        let mut title_buf = vec![0u16; 512];
        let len = GetWindowTextW(hwnd, &mut title_buf);
        let title = if len > 0 {
            String::from_utf16_lossy(&title_buf[..len as usize])
        } else {
            String::from("Unknown Window")
        };

        // Get process ID
        let mut process_id = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut process_id));
        if process_id == 0 {
            return None;
        }

        // Get process handle
        let process_handle = match OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process_id) {
            Ok(handle) => handle,
            Err(_) => return None,
        };

        // Get process executable path
        let mut path_buf = vec![0u16; 1024];
        let mut size = path_buf.len() as u32;
        let mut process_path = String::new();
        let mut process_name = String::new();

        // Pass the mutable slice as target pointer
        if QueryFullProcessImageNameW(process_handle, PROCESS_NAME_WIN32, path_buf.as_mut_slice() as *mut _ as *mut u16, &mut size).is_ok() {
            let full_path = String::from_utf16_lossy(&path_buf[..size as usize]);
            process_path = full_path.clone();
            
            if let Some(filename) = std::path::Path::new(&full_path).file_name() {
                process_name = filename.to_string_lossy().to_string();
            }
        }

        let _ = CloseHandle(process_handle);

        if process_name.is_empty() {
            process_name = String::from("unknown");
        }

        Some((title, process_name, process_path))
    }
}

#[cfg(not(target_os = "windows"))]
pub fn get_active_window_details() -> Option<(String, String, String)> {
    // Fallback for development on macOS/Linux
    Some((
        String::from("GhostOS Mock Window"),
        String::from("GhostOSDev.exe"),
        String::from("/usr/bin/ghostos-dev")
    ))
}

pub fn start_window_tracking(app_handle: AppHandle, db: Arc<DbManager>) {
    thread::spawn(move || {
        let mut last_title = String::new();
        let mut last_process = String::new();
        let mut last_path = String::new();
        let mut last_switch_time = Instant::now();

        loop {
            thread::sleep(Duration::from_secs(2));

            if let Some((title, process_name, path)) = get_active_window_details() {
                if title != last_title || process_name != last_process {
                    let elapsed = last_switch_time.elapsed().as_secs() as i32;
                    
                    if !last_title.is_empty() && elapsed > 0 {
                        let _ = db.log_window_visit(&WindowLog {
                            id: None,
                            title: last_title.clone(),
                            process_name: last_process.clone(),
                            path: last_path.clone(),
                            timestamp: None,
                            duration_seconds: elapsed,
                        });
                    }

                    // Emit event to frontend
                    let event_payload = serde_json::json!({
                        "title": title.clone(),
                        "process_name": process_name.clone(),
                        "path": path.clone(),
                        "timestamp": chrono::Utc::now().to_rfc3339(),
                    });
                    let _ = app_handle.emit("active-window-changed", event_payload);

                    // Update tracking variables
                    last_title = title;
                    last_process = process_name;
                    last_path = path;
                    last_switch_time = Instant::now();
                }
            }
        }
    });
}
