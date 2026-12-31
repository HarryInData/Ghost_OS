import React, { createContext, useContext, useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

export interface WindowInfo {
  title: string;
  process_name: string;
  path: string;
  timestamp: string;
  duration_seconds?: number;
}

export interface WorkspaceSession {
  id: number;
  name: string;
  created_at: string;
  windows: Array<{
    title: string;
    process_name: string;
    path: string;
  }>;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  category: string;
  status: 'pending' | 'in_progress' | 'completed';
  created_at?: string;
  group_tag: string;
}

interface WorkspaceContextType {
  isTauri: boolean;
  activeWindow: WindowInfo | null;
  timeline: WindowInfo[];
  sessions: WorkspaceSession[];
  tasks: Task[];
  saveSession: (name: string) => Promise<void>;
  deleteSession: (id: number) => Promise<void>;
  addTask: (title: string, description: string, category: string, group_tag: string) => Promise<void>;
  updateTaskStatus: (id: number, status: Task['status']) => Promise<void>;
  deleteTask: (id: number) => Promise<void>;
  simulateWindowSwitch: (title: string, process_name: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export const isTauri = typeof window !== 'undefined' && (window as any).__TAURI__ !== undefined;

// Validate persisted records before they enter typed React state. JSON.parse only guarantees syntax, not shape.
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTaskRecord = (value: unknown): value is Task =>
  isRecord(value) &&
  typeof value.id === 'number' &&
  Number.isFinite(value.id) &&
  typeof value.title === 'string' &&
  typeof value.description === 'string' &&
  typeof value.category === 'string' &&
  ['pending', 'in_progress', 'completed'].includes(String(value.status)) &&
  typeof value.group_tag === 'string';

const isSessionRecord = (value: unknown): value is WorkspaceSession =>
  isRecord(value) &&
  typeof value.id === 'number' &&
  Number.isFinite(value.id) &&
  typeof value.name === 'string' &&
  typeof value.created_at === 'string' &&
  Array.isArray(value.windows) &&
  value.windows.every((win) =>
    isRecord(win) &&
    typeof win.title === 'string' &&
    typeof win.process_name === 'string' &&
    typeof win.path === 'string'
  );

const isWindowInfoRecord = (value: unknown): value is WindowInfo =>
  isRecord(value) &&
  typeof value.title === 'string' &&
  typeof value.process_name === 'string' &&
  typeof value.path === 'string' &&
  typeof value.timestamp === 'string' &&
  (value.duration_seconds === undefined ||
    (typeof value.duration_seconds === 'number' && Number.isFinite(value.duration_seconds)));

// Parse browser storage defensively: malformed or structurally invalid records should not crash startup.

const parseStoredArray = <T,>(value: string | null, isItem: (item: unknown) => item is T): T[] | null => {
  if (value === null) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every(isItem) ? parsed : null;
  } catch {
    return null;
  }
};

// Mock active windows for browser simulations
const MOCK_WINDOWS: Omit<WindowInfo, 'timestamp'>[] = [
  { title: 'WorkspaceContext.tsx - GhostOS - VS Code', process_name: 'Code.exe', path: 'C:/Users/HP/OneDrive/Desktop/aahhhh/src/context/WorkspaceContext.tsx' },
  { title: 'Tauri Documentation - Google Chrome', process_name: 'chrome.exe', path: 'C:/Program Files/Google/Chrome/Application/chrome.exe' },
  { title: 'Designing Sci-Fi UI - Figma', process_name: 'Figma.exe', path: 'C:/Users/HP/AppData/Local/Figma/Figma.exe' },
  { title: 'Spotify Premium', process_name: 'Spotify.exe', path: 'C:/Users/HP/AppData/Roaming/Spotify/Spotify.exe' },
  { title: 'PowerShell - npm run dev', process_name: 'powershell.exe', path: 'C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe' },
];

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeWindow, setActiveWindow] = useState<WindowInfo | null>(null);
  const [timeline, setTimeline] = useState<WindowInfo[]>([]);
  const [sessions, setSessions] = useState<WorkspaceSession[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  // 1. Initial Data Fetching
  useEffect(() => {
    if (isTauri) {
      // Fetch initial tasks
      invoke<Task[]>('get_tasks')
        .then(setTasks)
        .catch((e) => console.error('Failed to fetch tasks from Tauri:', e));

      // Fetch initial sessions
      invoke<WorkspaceSession[]>('get_workspace_sessions')
        .then(setSessions)
        .catch((e) => console.error('Failed to fetch sessions from Tauri:', e));

      // Fetch active window manually
      invoke<WindowInfo | null>('get_active_window')
        .then((win) => {
          if (win) {
            setActiveWindow({ ...win, timestamp: new Date().toISOString() });
          }
        })
        .catch((e) => console.error('Failed to fetch current active window:', e));

      // Fetch timeline history
      invoke<any[]>('get_timeline_history', { limit: 50 })
        .then((logs) => {
          const formatted: WindowInfo[] = logs.map((l) => ({
            title: l.title,
            process_name: l.process_name,
            path: l.path,
            timestamp: l.timestamp || new Date().toISOString(),
            duration_seconds: l.duration_seconds,
          }));
          setTimeline(formatted);
        })
        .catch((e) => console.error('Failed to fetch timeline history:', e));
    } else {
      // BROWSER FALLBACK: Load from LocalStorage
      const savedTasks = parseStoredArray<Task>(localStorage.getItem('ghostos_tasks'), isTaskRecord);
      if (savedTasks !== null) {
        setTasks(savedTasks);
      } else {
        const defaultTasks: Task[] = [
          { id: 1, title: 'Refactor Workspace Memory Backend', description: 'Clean up Tauri event bindings for native stability', category: 'architecture', status: 'in_progress', group_tag: 'development' },
          { id: 2, title: 'Create Futuristic AntiGravity Cards', description: 'Implement Matter.js physics sandbox with magnetic drag controls', category: 'ui', status: 'pending', group_tag: 'design' },
          { id: 3, title: 'Hook up Local Ollama Agent', description: 'Query Llama 3 model at localhost:11434 for command extraction', category: 'ai', status: 'pending', group_tag: 'ai-features' },
        ];
        setTasks(defaultTasks);
        localStorage.setItem('ghostos_tasks', JSON.stringify(defaultTasks));
      }

      const savedSessions = parseStoredArray<WorkspaceSession>(localStorage.getItem('ghostos_sessions'), isSessionRecord);
      if (savedSessions !== null) {
        setSessions(savedSessions);
      } else {
        const defaultSessions: WorkspaceSession[] = [
          {
            id: 1,
            name: 'GhostOS Coding Setup',
            created_at: new Date(Date.now() - 3600000).toISOString(),
            windows: [
              { title: 'WorkspaceContext.tsx - GhostOS - VS Code', process_name: 'Code.exe', path: 'C:/Users/HP/OneDrive/Desktop/aahhhh/src/context/WorkspaceContext.tsx' },
              { title: 'Tauri Documentation - Google Chrome', process_name: 'chrome.exe', path: 'C:/Program Files/Google/Chrome/Application/chrome.exe' }
            ]
          }
        ];
        setSessions(defaultSessions);
        localStorage.setItem('ghostos_sessions', JSON.stringify(defaultSessions));
      }

      const savedTimeline = parseStoredArray<WindowInfo>(localStorage.getItem('ghostos_timeline'), isWindowInfoRecord);
      if (savedTimeline !== null) {
        setTimeline(savedTimeline);
      }

      // Initial active window for browser
      const initialWin = { ...MOCK_WINDOWS[0], timestamp: new Date().toISOString() };
      setActiveWindow(initialWin);
      addToTimeline(initialWin);
    }
  }, []);

  // 2. Tauri Event Listener (Active Window updates)
  useEffect(() => {
    if (!isTauri) return;

    const unlistenPromise = listen<any>('active-window-changed', (event) => {
      const { title, process_name, path, timestamp } = event.payload;
      const newWin: WindowInfo = { title, process_name, path, timestamp };
      
      setActiveWindow(newWin);
      
      // Update timeline state reactively
      setTimeline((prev) => {
        // If previous window exists, update its duration (approx 2s since we poll every 2s)
        const updated = [...prev];
        if (updated.length > 0) {
          updated[0] = {
            ...updated[0],
            duration_seconds: (updated[0].duration_seconds || 0) + 2,
          };
        }
        return [newWin, ...updated].slice(0, 50); // limit to 50 items
      });
    });

    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  // 3. Browser Active Window Simulation Loop
  useEffect(() => {
    if (isTauri) return;

    const interval = setInterval(() => {
      // 15% chance to switch windows every 10 seconds
      if (Math.random() < 0.15) {
        const randomIndex = Math.floor(Math.random() * MOCK_WINDOWS.length);
        const win = MOCK_WINDOWS[randomIndex];
        simulateWindowSwitch(win.title, win.process_name);
      } else {
        // Just increase duration of active window
        setActiveWindow((curr) => {
          if (!curr) return null;
          return { ...curr, duration_seconds: (curr.duration_seconds || 0) + 10 };
        });
        setTimeline((prev) => {
          if (prev.length === 0) return [];
          const updated = [...prev];
          updated[0] = { ...updated[0], duration_seconds: (updated[0].duration_seconds || 0) + 10 };
          localStorage.setItem('ghostos_timeline', JSON.stringify(updated));
          return updated;
        });
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [activeWindow]);

  // Helper: add window to timeline state and localstorage (browser only)
  const addToTimeline = (win: WindowInfo) => {
    setTimeline((prev) => {
      const updated = [win, ...prev].slice(0, 50);
      if (!isTauri) {
        localStorage.setItem('ghostos_timeline', JSON.stringify(updated));
      }
      return updated;
    });
  };

  // Helper to trigger window switch from UI (Browser simulation tool)
  const simulateWindowSwitch = (title: string, process_name: string) => {
    const matched = MOCK_WINDOWS.find((w) => w.process_name === process_name) || MOCK_WINDOWS[0];
    const newWin: WindowInfo = {
      title,
      process_name: matched.process_name,
      path: matched.path,
      timestamp: new Date().toISOString(),
      duration_seconds: 0,
    };
    setActiveWindow(newWin);
    addToTimeline(newWin);
  };

  // 4. Session Capture API
  const saveSession = async (name: string) => {
    if (isTauri) {
      // Fetch active window state or query layout to save
      // For MVP, we save the currently active window and a snapshot of running tasks
      const currentWin = activeWindow ? [{
        title: activeWindow.title,
        process_name: activeWindow.process_name,
        path: activeWindow.path,
      }] : [];

      try {
        await invoke('save_workspace_session', { name, windows: currentWin });
        const refreshed = await invoke<WorkspaceSession[]>('get_workspace_sessions');
        setSessions(refreshed);
      } catch (err) {
        console.error('Failed to save session via Tauri:', err);
      }
    } else {
      // Browser Mock
      const newSession: WorkspaceSession = {
        id: Date.now(),
        name,
        created_at: new Date().toISOString(),
        windows: activeWindow ? [{
          title: activeWindow.title,
          process_name: activeWindow.process_name,
          path: activeWindow.path
        }] : [
          { title: 'WorkspaceContext.tsx - GhostOS - VS Code', process_name: 'Code.exe', path: 'C:/' }
        ]
      };
      const updated = [newSession, ...sessions];
      setSessions(updated);
      localStorage.setItem('ghostos_sessions', JSON.stringify(updated));
    }
  };

  const deleteSession = async (id: number) => {
    if (isTauri) {
      try {
        await invoke('delete_workspace_session', { id });
        const refreshed = await invoke<WorkspaceSession[]>('get_workspace_sessions');
        setSessions(refreshed);
      } catch (err) {
        console.error('Failed to delete session via Tauri:', err);
      }
    } else {
      const updated = sessions.filter((s) => s.id !== id);
      setSessions(updated);
      localStorage.setItem('ghostos_sessions', JSON.stringify(updated));
    }
  };

  // 5. Smart Tasks API
  const addTask = async (title: string, description: string, category: string, group_tag: string) => {
    if (isTauri) {
      try {
        await invoke('add_task', { title, description, category, group_tag });
        const refreshed = await invoke<Task[]>('get_tasks');
        setTasks(refreshed);
      } catch (err) {
        console.error('Failed to add task via Tauri:', err);
      }
    } else {
      const newTask: Task = {
        id: Date.now(),
        title,
        description,
        category,
        status: 'pending',
        created_at: new Date().toISOString(),
        group_tag
      };
      const updated = [newTask, ...tasks];
      setTasks(updated);
      localStorage.setItem('ghostos_tasks', JSON.stringify(updated));
    }
  };

  const updateTaskStatus = async (id: number, status: Task['status']) => {
    if (isTauri) {
      try {
        await invoke('update_task_status', { id, status });
        const refreshed = await invoke<Task[]>('get_tasks');
        setTasks(refreshed);
      } catch (err) {
        console.error('Failed to update task status via Tauri:', err);
      }
    } else {
      const updated = tasks.map((t) => (t.id === id ? { ...t, status } : t));
      setTasks(updated);
      localStorage.setItem('ghostos_tasks', JSON.stringify(updated));
    }
  };

  const deleteTask = async (id: number) => {
    if (isTauri) {
      try {
        await invoke('delete_task', { id });
        const refreshed = await invoke<Task[]>('get_tasks');
        setTasks(refreshed);
      } catch (err) {
        console.error('Failed to delete task via Tauri:', err);
      }
    } else {
      const updated = tasks.filter((t) => t.id !== id);
      setTasks(updated);
      localStorage.setItem('ghostos_tasks', JSON.stringify(updated));
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        isTauri,
        activeWindow,
        timeline,
        sessions,
        tasks,
        saveSession,
        deleteSession,
        addTask,
        updateTaskStatus,
        deleteTask,
        simulateWindowSwitch,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (context === undefined) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};
