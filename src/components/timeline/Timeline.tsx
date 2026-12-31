import React, { useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Clock, Code, Compass, Music, Terminal, Sliders, Laptop, Search, FileText } from 'lucide-react';

export const Timeline: React.FC = () => {
  const { timeline } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Helper: Map process names to lucide icons & custom colors
  const getAppIconAndColor = (process: string) => {
    const p = process.toLowerCase();
    if (p.includes('code') || p.includes('editor') || p.includes('visualstudio')) {
      return { 
        icon: <Code className="w-4.5 h-4.5" />, 
        color: 'text-indigo-400', 
        bg: 'bg-indigo-500/10 border-indigo-500/20' 
      };
    }
    if (p.includes('chrome') || p.includes('firefox') || p.includes('msedge') || p.includes('browser')) {
      return { 
        icon: <Compass className="w-4.5 h-4.5" />, 
        color: 'text-cyan-400', 
        bg: 'bg-cyan-500/10 border-cyan-500/20' 
      };
    }
    if (p.includes('terminal') || p.includes('powershell') || p.includes('cmd') || p.includes('bash')) {
      return { 
        icon: <Terminal className="w-4.5 h-4.5" />, 
        color: 'text-emerald-400', 
        bg: 'bg-emerald-500/10 border-emerald-500/20' 
      };
    }
    if (p.includes('spotify') || p.includes('music') || p.includes('itunes')) {
      return { 
        icon: <Music className="w-4.5 h-4.5" />, 
        color: 'text-rose-400', 
        bg: 'bg-rose-500/10 border-rose-500/20' 
      };
    }
    if (p.includes('figma') || p.includes('photoshop') || p.includes('illustrator') || p.includes('xd')) {
      return { 
        icon: <Sliders className="w-4.5 h-4.5" />, 
        color: 'text-purple-400', 
        bg: 'bg-purple-500/10 border-purple-500/20' 
      };
    }
    if (p.includes('explorer') || p.includes('finder') || p.includes('file')) {
      return { 
        icon: <FileText className="w-4.5 h-4.5" />, 
        color: 'text-amber-400', 
        bg: 'bg-amber-500/10 border-amber-500/20' 
      };
    }
    return { 
      icon: <Laptop className="w-4.5 h-4.5" />, 
      color: 'text-slate-400', 
      bg: 'bg-slate-500/10 border-slate-500/20' 
    };
  };

  // 2. Helper: Format durations
  const formatDuration = (seconds: number | undefined) => {
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
      return 'Just active';
    }

    const wholeSeconds = Math.floor(seconds);
    if (wholeSeconds < 60) return `${wholeSeconds}s`;

    const minutes = Math.floor(wholeSeconds / 60);
    const remainingSeconds = wholeSeconds % 60;
    if (minutes < 60) {
      return `${minutes}m ${remainingSeconds}s`;
    }

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  // 3. Helper: Format timestamps
  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    if (!Number.isFinite(date.getTime())) return 'Unknown';

    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  // 4. Calculate Analytics (Top Apps breakdown)
  const processStats = () => {
    const stats: Record<string, { duration: number; process: string }> = {};
    let totalSec = 0;

    timeline.forEach((log) => {
      const duration = log.duration_seconds;
      const sec =
        typeof duration === 'number' && Number.isFinite(duration) && duration > 0
          ? duration
          : 5; // Default 5s when native history has no usable duration.
      totalSec += sec;
      if (!stats[log.process_name]) {
        stats[log.process_name] = { duration: 0, process: log.process_name };
      }
      stats[log.process_name].duration += sec;
    });

    const sortedStats = Object.values(stats)
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 4); // Limit to top 4

    return { sortedStats, totalSec };
  };

  const { sortedStats, totalSec } = processStats();

  // 5. Filtered Timeline
  const filteredTimeline = timeline.filter((log) => {
    const query = searchQuery.toLowerCase();
    return (
      log.title.toLowerCase().includes(query) ||
      log.process_name.toLowerCase().includes(query)
    );
  });

  return (
    <div className="flex flex-col h-full w-full p-4 overflow-hidden">
      {/* 1. Header & Quick Analytics */}
      <div className="grid grid-cols-3 gap-4 mb-4">
        {/* Total Time card */}
        <div className="col-span-1 rounded-xl glass-card border border-white/5 p-4 flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center space-x-1">
            <Clock className="w-3 h-3 text-accent-neon mr-1" />
            Total Session Time
          </span>
          <span className="text-xl font-bold text-white mt-1 leading-none">
            {formatDuration(totalSec)}
          </span>
          <span className="text-[9px] text-slate-500 mt-2">
            Auto-tracking foreground windows
          </span>
        </div>

        {/* Top App breakdown */}
        <div className="col-span-2 rounded-xl glass-card border border-white/5 p-4">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-2">
            Application Time Allocation
          </span>
          {sortedStats.length === 0 ? (
            <span className="text-xs text-slate-500 block mt-2">No activity tracked yet</span>
          ) : (
            <div className="space-y-2">
              {/* Progress bars */}
              <div className="flex w-full h-1.5 rounded-full overflow-hidden bg-white/5">
                {sortedStats.map((stat, i) => {
                  const colors = ['bg-indigo-500', 'bg-cyan-500', 'bg-purple-500', 'bg-rose-500'];
                  const pct = totalSec > 0 ? (stat.duration / totalSec) * 100 : 0;
                  return (
                    <div 
                      key={stat.process} 
                      className={`${colors[i % colors.length]}`} 
                      style={{ width: `${pct}%` }} 
                    />
                  );
                })}
              </div>
              {/* Legends */}
              <div className="flex justify-between items-center text-[9px] text-slate-400 pt-1">
                {sortedStats.map((stat, i) => {
                  const borderColors = ['border-indigo-500', 'border-cyan-500', 'border-purple-500', 'border-rose-500'];
                  const pct = totalSec > 0 ? Math.round((stat.duration / totalSec) * 100) : 0;
                  return (
                    <div key={stat.process} className="flex items-center space-x-1">
                      <span className={`w-1.5 h-1.5 rounded-full border-2 ${borderColors[i % borderColors.length]} bg-transparent`} />
                      <span className="font-semibold text-white truncate max-w-[60px]">
                        {stat.process.split('.')[0]}
                      </span>
                      <span>({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Timeline List Controls */}
      <div className="flex items-center justify-between mb-3 bg-white/2 border border-white/5 rounded-lg px-3 py-1.5">
        <span className="text-xs font-semibold text-slate-300">Activity Logs ({filteredTimeline.length})</span>
        <div className="relative w-48">
          <input
            type="text"
            placeholder="Search active windows..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-7 pr-2.5 py-1 text-xs glass-input focus:border-accent-neon/30"
          />
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* 3. Chronological Replay logs */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-4 no-scrollbar">
        {filteredTimeline.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 py-10">
            <span className="text-sm">No matching logs found</span>
          </div>
        ) : (
          <div className="relative border-l border-white/5 ml-3.5 pl-6 space-y-5 py-2">
            {filteredTimeline.map((log, index) => {
              const meta = getAppIconAndColor(log.process_name);
              
              return (
                <div key={index} className="relative group">
                  {/* Timeline point icon wrapper */}
                  <div className={`absolute -left-[35px] top-0.5 w-6 h-6 rounded-full border flex items-center justify-center ${meta.bg} ${meta.color} shadow-lg transition-transform group-hover:scale-110`}>
                    {meta.icon}
                  </div>

                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-white tracking-wide group-hover:text-accent-neon transition-colors">
                        {log.process_name}
                      </span>
                      <div className="flex items-center space-x-2 text-[10px] text-slate-500 font-medium">
                        <span>{formatTime(log.timestamp || '')}</span>
                        <span>•</span>
                        <span className="text-slate-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/5 font-semibold">
                          {formatDuration(log.duration_seconds)}
                        </span>
                      </div>
                    </div>
                    
                    <span className="text-[11px] text-slate-400 line-clamp-1 leading-snug">
                      {log.title}
                    </span>

                    {log.path && (
                      <span className="text-[9px] text-slate-600 truncate font-mono">
                        {log.path}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
