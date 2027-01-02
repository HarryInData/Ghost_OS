# GhostOS

GhostOS is a desktop-oriented workspace assistant built with React, TypeScript, Vite, and Tauri 2. It combines task and workspace-session management with an activity timeline and a local Ollama chat integration.

## Features

- **Workspace activity:** Displays the active-window context and a recent activity timeline. The native Tauri backend tracks desktop windows; browser mode uses simulated window activity.
- **Tasks:** Create, update, and delete workspace tasks with status, category, and group metadata.
- **Workspace sessions:** Save and remove snapshots of the current workspace.
- **Local AI:** Sends chat requests to an Ollama server running on the local machine. When Ollama is unavailable, the UI falls back to clearly labelled simulated responses.
- **Browser persistence:** Browser-mode tasks, sessions, and timeline data use local storage.

## Requirements

- Node.js and npm
- Rust toolchain for native Tauri development
- Tauri 2 system prerequisites for your operating system
- [Ollama](https://ollama.com/) and a locally pulled model for live local-AI responses (optional)

## Frontend development

Install dependencies and start the Vite development server:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (the Tauri configuration uses `http://localhost:5173`).

Run the production frontend build and lint checks:

```bash
npm run build
npm run lint
```

## Native desktop backend

The Tauri 2 application and Rust backend live in `src-tauri/`. The backend initializes a SQLite database in the application data directory and exposes commands for tasks, workspace sessions, active-window information, and timeline history.

Install the Tauri 2 CLI and follow the official platform prerequisites before launching the native shell:

```bash
cargo install tauri-cli --version "^2"
cargo tauri dev
```

The native active-window tracker currently uses Windows APIs, so the desktop tracking functionality is Windows-specific. Browser mode remains available for frontend development on other platforms.

## Local Ollama

GhostOS sends non-streaming chat requests to:

`http://localhost:11434/api/chat`

Start Ollama and pull the model configured by the UI (the hook defaults to `llama3`):

```bash
ollama serve
ollama pull llama3
```

If the local endpoint is unreachable or returns an error, the chat hook supplies a simulated fallback response. This fallback is not a real model response.

## Project layout

- `src/` — React application, components, workspace context, and hooks
- `src/context/WorkspaceContext.tsx` — workspace state and browser/native data flows
- `src/hooks/useOllama.ts` — local Ollama request and offline fallback
- `src-tauri/src/` — Rust commands, SQLite persistence, and native window tracking
- `src-tauri/tauri.conf.json` — Tauri application and frontend build configuration

## Notes

- Browser mode uses mock window data; it cannot inspect operating-system windows.
- Live Ollama responses require Ollama to be running locally and the selected model to be available.
- Do not place credentials or private data in the frontend source or commit them to this repository.

## Command Center shortcuts

The command bar accepts the following built-in commands before forwarding other text to the local Ollama integration:

| Command | Behaviour |
| --- | --- |
| `/help` | Show the available command syntax. |
| `/clear` | Clear the current command response and close the command overlay. |
| `/session <name>` | Save the current workspace snapshot using the supplied name. |
| `/task <title> | <description> | <category> | <tag>` | Create a task. The description, category, and tag are optional; omitted values use the app defaults. |

Task categories exposed by the task form are `general`, `architecture`, `ui`, and `ai`. For example:

```text
/task Review the activity timeline | Check duration aggregation | architecture | quality
/session Morning development
```

Commands are entered in the top command bar and submitted with Enter. Text that does not match a built-in command is sent to the local AI integration.
