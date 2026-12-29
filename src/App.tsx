import React, { useState } from 'react';
import { useWorkspace, isTauri } from './context/WorkspaceContext';
import { useOllama } from './hooks/useOllama';
import { AntiGravityCanvas } from './components/workspace/AntiGravityCanvas';
import { Timeline } from './components/timeline/Timeline';
import { 
  Command, 
  History, 
  Layers, 
  Save, 
  Trash2, 
  Cpu, 
  Info, 
  PlusCircle, 
  Sparkles, 
  RefreshCw,
  Terminal,
  Activity
} from 'lucide-react';

type Tab = 'workspace' | 'timeline' | 'sessions';

export default function App() {
  const { 
    activeWindow, 
    sessions, 
    saveSession, 
    deleteSession,
    tasks,
    addTask,
    simulateWindowSwitch,
    timeline
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<Tab>('workspace');
  const [commandInput, setCommandInput] = useState('');
  const [aiResponse, setAiResponse] = useState<string>('');
  const [aiActive, setAiActive] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');
  const [showSaveModal, setShowSaveModal] = useState(false);

  // Task inputs
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskCat, setTaskCat] = useState('general');
  const [taskTag, setTaskTag] = useState('');
  const [showTaskModal, setShowTaskModal] = useState(false);

  // Ollama integration
  const { queryOllama, loading: aiLoading, error: aiError } = useOllama('llama3');

  // Helper for quick command submission
  const handleCommandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim()) return;

    const cmd = commandInput.trim();
    setCommandInput('');
    setAiActive(true);

    // Command parser
    if (cmd.startsWith('/task ')) {
      const taskText = cmd.slice(6);
      const parts = taskText.split('|');
      const title = parts[0]?.trim() || 'Quick Task';
      const desc = parts[1]?.trim() || 'Created via Command Center';
      const cat = parts[2]?.trim() || 'general';
      const tag = parts[3]?.trim() || 'command';
      await addTask(title, desc, cat, tag);
      setAiResponse(`Task created successfully: "${title}" [Category: ${cat}]`);
      return;
    }

    if (cmd.startsWith('/session ')) {
      const name = cmd.slice(9).trim() || `Session ${new Date().toLocaleDateString()}`;
      await saveSession(name);
      setAiResponse(`Workspace session "${name}" captured and saved.`);
      return;
    }

    if (cmd === '/help') {
      setAiResponse(
        `Available Commands:\n` +
        `- /task <title> | <desc> | <cat> | <tag> : Add a new floating task.\n` +
        `- /session <name> : Capture and save current workspace window.\n` +
        `- /clear : Clear command center log.\n` +
        `- Or type normal questions to query Local AI Ollama.`
      );
      return;
    }

    if (cmd === '/clear') {
      setAiResponse('');
      setAiActive(false);
      return;
    }

    // Default: query local LLM
    setAiResponse('Querying local LLM at localhost:11434...');
    
    // Construct rich context from active environment
    const contextPrompt = 
      `User Command: "${cmd}"\n\n` +
      `Current Environment Context:\n` +
      `- Active Window: ${activeWindow ? `${activeWindow.title} (${activeWindow.process_name})` : 'None'}\n` +
      `- Recent Timeline (Last 3 apps): ${timeline.slice(0, 3).map(t => `${t.process_name} (${t.title})`).join(' -> ')}\n` +
      `- Pending Tasks: ${tasks.filter(t => t.status !== 'completed').map(t => t.title).join(', ')}\n\n` +
      `Generate a helpful response or advise the user. Keep it brief (under 3 sentences) and action-oriented.`;

    const systemPrompt = "You are GhostOS, a futuristic desktop intelligence assistant. Be concise, cinematic, and engineering-focused.";
    
    const reply = await queryOllama(contextPrompt, systemPrompt);
    if (reply) {
      setAiResponse(reply);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedTitle = taskTitle.trim();
    if (!normalizedTitle) return;

    await addTask(
      normalizedTitle,
      taskDesc.trim(),
      taskCat,
      taskTag.trim() || 'general',
    );
    setTaskTitle('');
    setTaskDesc('');
    setTaskCat('general');
    setTaskTag('');
    setShowTaskModal(false);
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSessionName) return;
    await saveSession(newSessionName);
    setNewSessionName('');
    setShowSaveModal(false);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden text-slate-100 font-sans relative">
      {/* Cinematic Background Glows */}
      <div className="bg-glow-orb w-[500px] h-[500px] bg-purple-900/10 top-[-10%] left-[-10%]" />
      <div className="bg-glow-orb w-[600px] h-[600px] bg-cyan-950/15 bottom-[-10%] right-[-10%]" />

      {/* 1. Left Sidebar Navigation */}
      <aside className="w-64 glass-panel border-r border-white/5 flex flex-col justify-between p-4 z-10 shrink-0">
        <div className="space-y-6">
          {/* Logo / Brand Header */}
          <div className="flex items-center space-x-3 px-2 py-1">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-accent-neon to-accent-purple flex items-center justify-center shadow-[0_0_15px_rgba(0,242,254,0.4)]">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-wider text-white uppercase">GhostOS</span>
              <span className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest">Workspace Core</span>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="space-y-1">
            <button
              onClick={() => setActiveTab('workspace')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                activeTab === 'workspace'
                  ? 'bg-white/5 text-accent-neon border border-accent-neon/20 shadow-[0_0_10px_rgba(0,242,254,0.1)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/3 border border-transparent'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Workspace Sandbox</span>
            </button>
            <button
              onClick={() => setActiveTab('timeline')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                activeTab === 'timeline'
                  ? 'bg-white/5 text-accent-neon border border-accent-neon/20 shadow-[0_0_10px_rgba(0,242,254,0.1)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/3 border border-transparent'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Productivity Timeline</span>
            </button>
            <button
              onClick={() => setActiveTab('sessions')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                activeTab === 'sessions'
                  ? 'bg-white/5 text-accent-neon border border-accent-neon/20 shadow-[0_0_10px_rgba(0,242,254,0.1)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/3 border border-transparent'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>Saved Environments</span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer: Environmental Status & Active Window Display */}
        <div className="space-y-3 border-t border-white/5 pt-4">
          {/* Active window indicator */}
          <div className="p-3 rounded-lg bg-white/2 border border-white/5">
            <span className="text-[9px] uppercase font-bold tracking-wider text-slate-500 block mb-1">Active Window</span>
            {activeWindow ? (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-white block truncate leading-none">
                  {activeWindow.process_name}
                </span>
                <span className="text-[9px] text-slate-400 block truncate leading-tight">
                  {activeWindow.title}
                </span>
              </div>
            ) : (
              <span className="text-[10px] text-slate-500 italic">No app focused</span>
            )}
          </div>

          {/* Environmental Mode Badge */}
          <div className="flex items-center justify-between text-[9px] text-slate-500 px-1">
            <span className="flex items-center">
              <Activity className="w-2.5 h-2.5 text-accent-neon mr-1" />
              Status:
            </span>
            <span className={`font-semibold px-2 py-0.5 rounded-full ${
              isTauri 
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
            }`}>
              {isTauri ? 'Native Shell' : 'Web Mock Mode'}
            </span>
          </div>
        </div>
      </aside>

      {/* 2. Main Content Panels */}
      <main className="flex-1 flex flex-col min-w-0 bg-transparent z-10 relative">
        {/* Top Header: AI Assistant Bar / Commands Entry */}
        <header className="h-16 border-b border-white/5 px-6 flex items-center justify-between shrink-0 glass-panel">
          <form onSubmit={handleCommandSubmit} className="flex-1 max-w-xl relative">
            <input
              type="text"
              placeholder="Ask GhostOS AI / execute command (type /help for suggestions)..."
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs glass-input focus:border-accent-neon/30"
            />
            <Command className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          </form>

          {/* Quick Create Buttons */}
          <div className="flex items-center space-x-3 ml-4">
            <button
              onClick={() => setShowTaskModal(true)}
              className="px-3.5 py-1.5 bg-gradient-to-r from-accent-neon to-accent-purple text-black text-xs font-bold rounded-lg shadow-lg hover:shadow-[0_0_15px_rgba(0,242,254,0.3)] transition-all duration-200 flex items-center space-x-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Create Task</span>
            </button>
            <button
              onClick={() => setShowSaveModal(true)}
              className="px-3.5 py-1.5 bg-white/5 hover:bg-white/8 border border-white/10 text-white text-xs font-bold rounded-lg transition-colors flex items-center space-x-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Session</span>
            </button>
          </div>
        </header>

        {/* Dynamic Panels */}
        <div className="flex-1 min-h-0 relative">
          {/* AI Command Center Overlay */}
          {aiActive && (
            <div className="absolute top-0 inset-x-0 bg-black/80 backdrop-blur-md border-b border-white/5 p-4 z-40 animate-in fade-in slide-in-from-top duration-300">
              <div className="max-w-3xl mx-auto flex items-start space-x-4">
                <div className="w-8 h-8 rounded-full bg-accent-purple/20 border border-accent-purple/35 flex items-center justify-center shrink-0">
                  <Cpu className="w-4.5 h-4.5 text-accent-purple" />
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">Local AI Terminal</span>
                    <button
                      onClick={() => setAiActive(false)}
                      className="text-[10px] text-slate-500 hover:text-white"
                    >
                      Close [Esc]
                    </button>
                  </div>
                  {aiLoading ? (
                    <div className="flex items-center space-x-2 text-xs text-slate-400">
                      <RefreshCw className="w-3 h-3 animate-spin text-accent-neon" />
                      <span>Computing response...</span>
                    </div>
                  ) : aiError ? (
                    <p className="text-xs text-rose-400 bg-rose-500/10 p-3 rounded-lg border border-rose-500/20 leading-relaxed font-semibold">
                      {aiError}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-200 font-mono whitespace-pre-wrap bg-white/3 p-3 rounded-lg border border-white/5 leading-relaxed">
                      {aiResponse}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab Renderers */}
          <div className="h-full w-full">
            {activeTab === 'workspace' && <AntiGravityCanvas />}
            {activeTab === 'timeline' && <Timeline />}
            {activeTab === 'sessions' && (
              <div className="p-6 h-full overflow-y-auto no-scrollbar space-y-6">
                <div className="flex items-center space-x-2">
                  <Save className="w-5 h-5 text-accent-neon" />
                  <h3 className="text-base font-bold text-white">Saved Workspace Sessions</h3>
                </div>
                
                {sessions.length === 0 ? (
                  <p className="text-xs text-slate-500">No sessions saved. Click "Save Session" at the top to save your currently focused layout.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    {sessions.map((sess) => (
                      <div key={sess.id} className="rounded-xl glass-card border border-white/5 p-4 flex flex-col justify-between hover:border-accent-neon/20 transition-all duration-300">
                        <div>
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-white">{sess.name}</h4>
                            <button
                              onClick={() => deleteSession(sess.id)}
                              className="text-slate-500 hover:text-accent-pink transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-[9px] text-slate-500 mt-1 block">
                            Saved on {new Date(sess.created_at).toLocaleString()}
                          </span>

                          <div className="mt-4 space-y-1.5">
                            <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider block">Window Snapshot:</span>
                            {sess.windows.map((w, index) => (
                              <div key={index} className="flex items-center space-x-2 text-[10px] text-slate-300 bg-white/2 px-2 py-1 rounded border border-white/5">
                                <Terminal className="w-3 h-3 text-cyan-400" />
                                <span className="font-semibold">{w.process_name}:</span>
                                <span className="truncate max-w-[200px] text-slate-400">{w.title}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="mt-6 pt-3 border-t border-white/5 flex justify-end">
                          <button
                            onClick={() => {
                              alert(`Tauri native restore triggered for "${sess.name}". Target processes: ${sess.windows.map(w => w.process_name).join(', ')}`);
                            }}
                            className="px-3 py-1 bg-white/5 hover:bg-white/8 border border-white/10 text-white text-[10px] font-bold rounded"
                          >
                            Restore Session
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 3. Simulated Workspace Controller (Visible in browser mode only) */}
        {!isTauri && (
          <div className="h-12 border-t border-white/5 bg-black/40 backdrop-blur-md px-6 flex items-center justify-between shrink-0 text-slate-400 text-[10px] z-10">
            <span className="flex items-center text-slate-500 font-bold uppercase tracking-wider">
              <Info className="w-3.5 h-3.5 text-amber-400 mr-2" />
              Dev Sandbox Simulation Controller
            </span>
            <div className="flex items-center space-x-2">
              <span className="mr-1">Trigger active window switch:</span>
              <button
                onClick={() => simulateWindowSwitch('WorkspaceContext.tsx - GhostOS - VS Code', 'Code.exe')}
                className="px-2.5 py-1 bg-white/5 border border-white/10 rounded hover:text-white hover:bg-white/8 hover:border-white/15"
              >
                VS Code
              </button>
              <button
                onClick={() => simulateWindowSwitch('Tauri Documentation - Google Chrome', 'chrome.exe')}
                className="px-2.5 py-1 bg-white/5 border border-white/10 rounded hover:text-white hover:bg-white/8 hover:border-white/15"
              >
                Chrome
              </button>
              <button
                onClick={() => simulateWindowSwitch('Designing Sci-Fi UI - Figma', 'Figma.exe')}
                className="px-2.5 py-1 bg-white/5 border border-white/10 rounded hover:text-white hover:bg-white/8 hover:border-white/15"
              >
                Figma
              </button>
              <button
                onClick={() => simulateWindowSwitch('Spotify Premium', 'Spotify.exe')}
                className="px-2.5 py-1 bg-white/5 border border-white/10 rounded hover:text-white hover:bg-white/8 hover:border-white/15"
              >
                Spotify
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Task Creation Modal */}
      {showTaskModal && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <form onSubmit={handleCreateTask} className="w-[400px] glass-panel border border-white/10 p-5 rounded-2xl space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center">
                <PlusCircle className="w-4 h-4 text-accent-neon mr-1.5" />
                Create Physics Task Card
              </h3>
              <button
                type="button"
                onClick={() => setShowTaskModal(false)}
                className="text-xs text-slate-500 hover:text-white"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex flex-col space-y-1">
                <label className="text-slate-400 font-semibold">Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Design Glassmorphism Panels"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="glass-input p-2"
                />
              </div>

              <div className="flex flex-col space-y-1">
                <label className="text-slate-400 font-semibold">Description</label>
                <textarea
                  placeholder="Brief summary of requirements..."
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="glass-input p-2 h-16 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col space-y-1">
                  <label className="text-slate-400 font-semibold">Category</label>
                  <select
                    value={taskCat}
                    onChange={(e) => setTaskCat(e.target.value)}
                    className="glass-input p-2 focus:bg-slate-900"
                  >
                    <option value="general">General</option>
                    <option value="architecture">Architecture</option>
                    <option value="ui">UI/UX Design</option>
                    <option value="ai">AI Features</option>
                  </select>
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-slate-400 font-semibold">Group Tag</label>
                  <input
                    type="text"
                    placeholder="e.g. development"
                    value={taskTag}
                    onChange={(e) => setTaskTag(e.target.value)}
                    className="glass-input p-2"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-gradient-to-r from-accent-neon to-accent-purple text-black font-bold rounded-lg hover:shadow-[0_0_15px_rgba(0,242,254,0.3)] transition-all"
              >
                Spawn Card
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Save Session Modal */}
      {showSaveModal && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <form onSubmit={handleCreateSession} className="w-[360px] glass-panel border border-white/10 p-5 rounded-2xl space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center">
                <Save className="w-4 h-4 text-accent-neon mr-1.5" />
                Save Active Workspace
              </h3>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="text-xs text-slate-500 hover:text-white"
              >
                Cancel
              </button>
            </div>

            <div className="flex flex-col space-y-1 text-xs">
              <label className="text-slate-400 font-semibold">Session Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Morning Coding Routines"
                value={newSessionName}
                onChange={(e) => setNewSessionName(e.target.value)}
                className="glass-input p-2"
              />
            </div>

            <div className="text-[10px] text-slate-500 leading-snug">
              This will capture a snapshot of the current active process and windows to restore them automatically in the future.
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-gradient-to-r from-accent-neon to-accent-purple text-black font-bold rounded-lg hover:shadow-[0_0_15px_rgba(0,242,254,0.3)] transition-all text-xs"
              >
                Capture Session
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
