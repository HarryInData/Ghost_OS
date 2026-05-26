use rusqlite::{params, Connection, Result};
use std::path::PathBuf;
use std::fs;
use serde::{Serialize, Deserialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct WindowLog {
    pub id: Option<i64>,
    pub title: String,
    pub process_name: String,
    pub path: String,
    pub timestamp: Option<String>,
    pub duration_seconds: i32,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Session {
    pub id: i64,
    pub name: String,
    pub created_at: String,
    pub windows: Vec<SessionWindow>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SessionWindow {
    pub title: String,
    pub process_name: String,
    pub path: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DbTask {
    pub id: Option<i64>,
    pub title: String,
    pub description: String,
    pub category: String,
    pub status: String, // "pending", "in_progress", "completed"
    pub created_at: Option<String>,
    pub group_tag: String,
}

pub struct DbManager {
    db_path: PathBuf,
}

impl DbManager {
    pub fn new(app_data_dir: PathBuf) -> Self {
        if !app_data_dir.exists() {
            fs::create_dir_all(&app_data_dir).expect("Failed to create app data directory");
        }
        let db_path = app_data_dir.join("ghostos.db");
        let manager = DbManager { db_path };
        manager.init_db().expect("Failed to initialize database");
        manager
    }

    fn get_connection(&self) -> Result<Connection> {
        Connection::open(&self.db_path)
    }

    fn init_db(&self) -> Result<()> {
        let conn = self.get_connection()?;
        
        // Window history for productivity timeline
        conn.execute(
            "CREATE TABLE IF NOT EXISTS window_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                process_name TEXT NOT NULL,
                path TEXT NOT NULL,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                duration_seconds INTEGER DEFAULT 0
            )",
            [],
        )?;

        // Saved workspace sessions
        conn.execute(
            "CREATE TABLE IF NOT EXISTS saved_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )",
            [],
        )?;

        // Windows associated with saved sessions
        conn.execute(
            "CREATE TABLE IF NOT EXISTS session_windows (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id INTEGER,
                title TEXT NOT NULL,
                process_name TEXT NOT NULL,
                path TEXT NOT NULL,
                FOREIGN KEY(session_id) REFERENCES saved_sessions(id) ON DELETE CASCADE
            )",
            [],
        )?;

        // Smart tasks storage
        conn.execute(
            "CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT DEFAULT '',
                category TEXT DEFAULT 'general',
                status TEXT DEFAULT 'pending',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                group_tag TEXT DEFAULT ''
            )",
            [],
        )?;

        Ok(())
    }

    pub fn log_window_visit(&self, log: &WindowLog) -> Result<()> {
        let conn = self.get_connection()?;
        
        // Get the last logged window
        let mut stmt = conn.prepare("SELECT id, timestamp FROM window_history ORDER BY id DESC LIMIT 1")?;
        let prev_record = stmt.query_row([], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
        });

        if let Ok((prev_id, _prev_time)) = prev_record {
            if log.duration_seconds > 0 {
                conn.execute(
                    "UPDATE window_history SET duration_seconds = duration_seconds + ?1 WHERE id = ?2",
                    params![log.duration_seconds, prev_id],
                )?;
            }
        }

        // Insert new window visit
        conn.execute(
            "INSERT INTO window_history (title, process_name, path, duration_seconds) VALUES (?1, ?2, ?3, 0)",
            params![log.title, log.process_name, log.path],
        )?;

        Ok(())
    }

    pub fn get_timeline(&self, limit: i32) -> Result<Vec<WindowLog>> {
        let conn = self.get_connection()?;
        let mut stmt = conn.prepare(
            "SELECT id, title, process_name, path, timestamp, duration_seconds 
             FROM window_history 
             ORDER BY id DESC 
             LIMIT ?1"
        )?;
        
        let logs_iter = stmt.query_map(params![limit], |row| {
            Ok(WindowLog {
                id: Some(row.get(0)?),
                title: row.get(1)?,
                process_name: row.get(2)?,
                path: row.get(3)?,
                timestamp: Some(row.get(4)?),
                duration_seconds: row.get(5)?,
            })
        })?;

        let mut logs = Vec::new();
        for log in logs_iter {
            logs.push(log?);
        }
        Ok(logs)
    }

    pub fn save_session(&self, name: &str, windows: &[SessionWindow]) -> Result<i64> {
        let mut conn = self.get_connection()?;
        let tx = conn.transaction()?;

        tx.execute(
            "INSERT INTO saved_sessions (name) VALUES (?1)",
            params![name],
        )?;
        let session_id = tx.last_insert_rowid();

        for win in windows {
            tx.execute(
                "INSERT INTO session_windows (session_id, title, process_name, path) VALUES (?1, ?2, ?3, ?4)",
                params![session_id, win.title, win.process_name, win.path],
            )?;
        }

        tx.commit()?;
        Ok(session_id)
    }

    pub fn get_sessions(&self) -> Result<Vec<Session>> {
        let conn = self.get_connection()?;
        let mut stmt = conn.prepare("SELECT id, name, created_at FROM saved_sessions ORDER BY id DESC")?;
        
        let session_iter = stmt.query_map([], |row| {
            let id: i64 = row.get(0)?;
            let name: String = row.get(1)?;
            let created_at: String = row.get(2)?;
            Ok((id, name, created_at))
        })?;

        let mut sessions = Vec::new();
        for sess in session_iter {
            let (id, name, created_at) = sess?;
            
            let mut win_stmt = conn.prepare(
                "SELECT title, process_name, path FROM session_windows WHERE session_id = ?1"
            )?;
            let win_iter = win_stmt.query_map(params![id], |row| {
                Ok(SessionWindow {
                    title: row.get(0)?,
                    process_name: row.get(1)?,
                    path: row.get(2)?,
                })
            })?;
            
            let mut windows = Vec::new();
            for win in win_iter {
                windows.push(win?);
            }

            sessions.push(Session {
                id,
                name,
                created_at,
                windows,
            });
        }

        Ok(sessions)
    }

    pub fn delete_session(&self, id: i64) -> Result<()> {
        let conn = self.get_connection()?;
        conn.execute("DELETE FROM saved_sessions WHERE id = ?1", params![id])?;
        conn.execute("DELETE FROM session_windows WHERE session_id = ?1", params![id])?;
        Ok(())
    }

    pub fn get_tasks(&self) -> Result<Vec<DbTask>> {
        let conn = self.get_connection()?;
        let mut stmt = conn.prepare("SELECT id, title, description, category, status, created_at, group_tag FROM tasks ORDER BY id DESC")?;
        let task_iter = stmt.query_map([], |row| {
            Ok(DbTask {
                id: Some(row.get(0)?),
                title: row.get(1)?,
                description: row.get(2)?,
                category: row.get(3)?,
                status: row.get(4)?,
                created_at: Some(row.get(5)?),
                group_tag: row.get(6)?,
            })
        })?;

        let mut tasks = Vec::new();
        for task in task_iter {
            tasks.push(task?);
        }
        Ok(tasks)
    }

    pub fn add_task(&self, task: &DbTask) -> Result<i64> {
        let conn = self.get_connection()?;
        conn.execute(
            "INSERT INTO tasks (title, description, category, status, group_tag) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![task.title, task.description, task.category, task.status, task.group_tag],
        )?;
        Ok(conn.last_insert_rowid())
    }

    pub fn update_task_status(&self, id: i64, status: &str) -> Result<()> {
        let conn = self.get_connection()?;
        conn.execute("UPDATE tasks SET status = ?1 WHERE id = ?2", params![status, id])?;
        Ok(())
    }

    pub fn delete_task(&self, id: i64) -> Result<()> {
        let conn = self.get_connection()?;
        conn.execute("DELETE FROM tasks WHERE id = ?1", params![id])?;
        Ok(())
    }
}
