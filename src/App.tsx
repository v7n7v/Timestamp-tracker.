/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Download, Mail, Plus, Clock as ClockIcon, Settings, Radar, MapPin, LayoutGrid, Map as MapIcon, Zap, Bookmark, Workflow, Sun, Moon } from 'lucide-react';
import { useTimeTracker } from './hooks/useTimeTracker';
import { useCurrentTime } from './hooks/useCurrentTime';
import { TIMEZONES, useTimeZone, formatTimestampParts } from './lib/timeUtils';
import SessionCard from './components/SessionCard';
import GlobalLocationEngine from './components/GlobalLocationEngine';
import RouteMap from './components/RouteMap';
import LibraryTab from './components/LibraryTab';
import AutomationTab from './components/AutomationTab';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const { sessions, activeSessionId, addSession, automations, updateAutomations, favorites, removeFavorite } = useTimeTracker();
  const { timezoneId, setTimezoneId, currentTzObj } = useTimeZone();
  const currentTime = useCurrentTime();
  const timeParts = formatTimestampParts(currentTime, currentTzObj.tz);

  const [toast, setToast] = useState<{ message: string, id: number } | null>(null);
  const [activeTab, setActiveTab] = useState<'sessions' | 'map' | 'automation' | 'library' | 'settings'>('sessions');

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      if (saved === 'light' || saved === 'dark') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const showToast = (message: string) => {
    const id = Date.now();
    setToast({ message, id });
    setTimeout(() => {
      setToast(current => current?.id === id ? null : current);
    }, 3000);
  };

  const generateExportText = () => {
    let text = 'TIMESTAMP TRACKER EXPORT\n------------------------\n\n';
    sessions.forEach((s, idx) => {
      text += `SESSION ${idx + 1}: ${s.name || 'Untitled'}\n------------------------\n`;
      if (s.autoRecords.length > 0) {
        text += `AUTOMATIC TIMESTAMPS:\n`;
        s.autoRecords.forEach((r, rIdx) => {
          const start = formatTimestampParts(r.start, currentTzObj.tz).flat;
          const end = r.end ? formatTimestampParts(r.end, currentTzObj.tz).flat : '';
          const prefix = s.loopConfig?.mode === 'tunnel' ? 'Tunnel' : `L${rIdx + 1}`;
          text += `${prefix} ${start}${end ? ' ' + end : ''}\n`;
        });
      }
      if (s.manualRecords.length > 0) {
        text += `MANUAL TIMESTAMPS:\n`;
        s.manualRecords.forEach((m) => {
          const start = formatTimestampParts(m.time, currentTzObj.tz).flat;
          text += `${start} - ${m.comment || 'No comment'}\n`;
        });
      }
      text += '\n';
    });
    return text.trim() + '\n';
  };

  const handleDownload = () => {
    const text = generateExportText();
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timestamp-tracker-export-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded export');
  };

  const handleEmail = () => {
    const text = generateExportText();
    window.location.href = `mailto:?subject=Timestamp Tracker Export&body=${encodeURIComponent(text)}`;
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 pb-28 pt-8 px-4 relative font-sans selection:bg-zinc-200 dark:selection:bg-zinc-800 transition-colors duration-300">
      
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="fixed top-8 left-1/2 -translate-x-1/2 z-50 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-full px-6 py-2.5 text-sm font-medium shadow-lg flex items-center gap-2 transition-colors duration-300"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-green-400 dark:bg-green-500" />
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Container */}
      <div className="max-w-xl mx-auto relative z-10 space-y-6">
        
        {/* Header / Clock */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-6"
        >
          <div className="flex items-center justify-between gap-2.5 mb-6 bg-white dark:bg-zinc-900 border border-zinc-200/65 dark:border-zinc-800/80 p-3.5 px-4.5 rounded-[2rem] shadow-sm transition-all duration-300">
            <div className="flex items-center gap-3">
              <div className="p-2 sm:p-2.5 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl border border-purple-100 dark:border-purple-900/30">
                <ClockIcon size={20} strokeWidth={2.5} />
              </div>
              <div className="text-left">
                <h1 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 tracking-tight leading-tight">
                  Timestamp Tracker
                </h1>
                <p className="text-[9px] text-zinc-400 font-extrabold uppercase tracking-widest mt-0.5">Version 2.0 Pro</p>
              </div>
            </div>

            {/* Premium Theme Switcher */}
            <button
              onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}
              className="p-2.5 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200/80 dark:border-zinc-850/60 text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-all cursor-pointer relative overflow-hidden shadow-sm"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={theme}
                  initial={{ rotate: -90, scale: 0.8, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 90, scale: 0.8, opacity: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  {theme === 'dark' ? (
                    <Sun size={15} className="text-amber-500 fill-amber-500/10" strokeWidth={2.5} />
                  ) : (
                    <Moon size={15} className="text-purple-600 fill-purple-600/10" strokeWidth={2.5} />
                  )}
                </motion.div>
              </AnimatePresence>
            </button>
          </div>
          
          {/* Subtle Premium Clock */}
          <div className="bg-white dark:bg-zinc-900 rounded-[2rem] shadow-md border border-zinc-200/60 dark:border-zinc-800/80 p-5 sm:p-6 pb-6 sm:pb-8 mb-5 flex flex-col items-center justify-center relative overflow-hidden group transition-all duration-500 hover:shadow-xl hover:shadow-purple-500/5 hover:border-purple-500/20">
            
            {/* Ambient Backing Aura */}
            <div className="absolute inset-0 bg-gradient-to-tr from-purple-500/5 via-transparent to-blue-500/5 pointer-events-none group-hover:scale-105 transition-transform duration-700" />
            <div className="absolute -right-20 -top-20 w-44 h-44 rounded-full bg-purple-500/10 blur-3xl group-hover:bg-purple-500/15 transition-all duration-700" />
            <div className="absolute -left-20 -bottom-20 w-44 h-44 rounded-full bg-blue-500/10 blur-3xl group-hover:bg-blue-500/15 transition-all duration-700" />
            
            <div className="relative text-[3.25rem] sm:text-[4.5rem] md:text-[5.5rem] font-['Digital-7_Mono',_monospace] tracking-widest sm:tracking-wider text-zinc-800 dark:text-zinc-200 flex items-baseline leading-none mt-2 transition-colors duration-300">
              {/* Ghost Layer */}
              <div className="absolute inset-0 flex items-center justify-center text-zinc-100 dark:text-zinc-800/60 select-none pointer-events-none drop-shadow-none transition-colors duration-300">
                <span>88</span>
                <span className="mx-0.5 sm:mx-1 opacity-0 -translate-y-1 sm:-translate-y-2">:</span>
                <span>88</span>
                <span className="mx-0.5 sm:mx-1 opacity-0 -translate-y-1 sm:-translate-y-2">:</span>
                <span>88</span>
              </div>
              
              {/* Active Layer */}
              <div className="relative z-10 flex items-center justify-center text-zinc-800 dark:text-zinc-200 transition-colors duration-300">
                <span>{timeParts.h.toString().padStart(2, '0')}</span>
                <span className="mx-0.5 sm:mx-1 opacity-80 -translate-y-1 sm:-translate-y-2">:</span>
                <span>{timeParts.m}</span>
                <span className="mx-0.5 sm:mx-1 opacity-80 -translate-y-1 sm:-translate-y-2">:</span>
                <span>{timeParts.s}</span>
              </div>
            </div>

            {/* Live Synchronized Badging */}
            <div className="mt-3 text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 flex items-center gap-1.5 z-10 shrink-0">
               <div className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-ping" />
               <span>Synchronized Engine Time ({currentTzObj.label.split(' ')[0]})</span>
            </div>
          </div>

        </motion.div>

        <GlobalLocationEngine showToast={showToast} />

        {/* --- Main Content Area --- */}
        <div className="pb-24">
           <AnimatePresence mode="wait">
             {activeTab === 'sessions' && (
               <motion.div 
                 key="sessions"
                 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                 className="space-y-4"
               >
                 <AnimatePresence mode="popLayout">
                   {sessions.map(session => (
                     <motion.div
                       key={session.id}
                       layout
                       initial={{ opacity: 0, scale: 0.98, y: 15 }}
                       animate={{ opacity: 1, scale: 1, y: 0 }}
                       exit={{ opacity: 0, scale: 0.95, y: -15, transition: { duration: 0.2 } }}
                       transition={{ type: "spring", stiffness: 400, damping: 30 }}
                     >
                       <SessionCard 
                         session={session} 
                         activeSessionId={activeSessionId}
                         currentTzObj={currentTzObj}
                         showToast={showToast}
                       />
                     </motion.div>
                   ))}
                 </AnimatePresence>
                 
                 <motion.button
                   whileHover={{ scale: 1.01 }}
                   whileTap={{ scale: 0.99 }}
                   onClick={() => addSession()}
                   className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-medium hover:text-zinc-900 dark:hover:text-zinc-100 transition-all shadow-sm group"
                 >
                   <div className="p-1 bg-zinc-100 dark:bg-zinc-800 rounded-md group-hover:bg-zinc-200 dark:group-hover:bg-zinc-700 transition-colors">
                     <Plus size={16} strokeWidth={2.5} />
                   </div>
                   New Tracking Session
                 </motion.button>
               </motion.div>
             )}

             {activeTab === 'map' && (
               <motion.div
                 key="map"
                 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                 className="h-[60vh] w-full"
               >
                 <RouteMap sessions={sessions} />
               </motion.div>
             )}

             {activeTab === 'automation' && (
					<motion.div
						key="automation"
						initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
						className="space-y-4"
					>
						<AutomationTab showToast={showToast} />
					</motion.div>
				)}

				{activeTab === 'library' && (
					<motion.div
						key="library"
						initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
						className="space-y-4"
					>
						<LibraryTab showToast={showToast} />
					</motion.div>
				)}

				{activeTab === 'settings' && (
               <motion.div
                 key="settings"
                 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                 className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-[2rem] p-6 shadow-sm space-y-6"
               >
                 <div className="flex items-center gap-2.5 pb-2 border-b border-zinc-100 dark:border-zinc-800">
                   <div className="p-2 bg-zinc-100 dark:bg-zinc-850 text-zinc-650 dark:text-zinc-250 rounded-xl">
                     <Settings size={18} className="text-zinc-500 dark:text-zinc-400" />
                   </div>
                   <div>
                     <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">App Settings</h2>
                     <p className="text-[11px] text-zinc-500">Global configurations & data tools</p>
                   </div>
                 </div>

                 {/* Timezone Preference */}
                 <div className="space-y-1.5">
                   <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">Display Timezone</label>
                   <select
                     value={timezoneId}
                     onChange={(e) => setTimezoneId(e.target.value)}
                     className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 font-semibold text-zinc-800 dark:text-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 px-4 py-3 cursor-pointer transition-colors text-sm"
                   >
                     {TIMEZONES.map(tz => (
                       <option key={tz.id} value={tz.id}>{tz.label}</option>
                     ))}
                   </select>
                   <p className="text-[10px] text-zinc-400">Changes the display timezone for your timestamp records.</p>
                 </div>

                 {/* Tracking Engine Moved from Library */}
                 <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-4">
                   <div className="flex items-center gap-2 mb-1">
                     <Zap size={14} className="text-yellow-500 fill-yellow-500/10" />
                     <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Autonomous Tracking Engine</h3>
                   </div>

                   {/* Tunnel Watcher */}
                   <div className="flex items-start justify-between p-4 bg-zinc-50 dark:bg-zinc-900/40 rounded-2xl border border-zinc-150 dark:border-zinc-800 hover:border-zinc-200 dark:hover:border-zinc-700 transition-colors">
                     <div className="flex-1 pr-4">
                       <p className="font-semibold text-xs text-zinc-800 dark:text-zinc-200">Global Tunnel Watcher</p>
                       <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">Runs in the background to automatically identify when you enter and exit any key US tunnel, logging your transit times flawlessly.</p>
                     </div>
                     <button 
                        onClick={() => {
                          updateAutomations({ tunnelTrackingEnabled: !automations.tunnelTrackingEnabled });
                          showToast(automations.tunnelTrackingEnabled ? "Background tunnel watcher paused" : "Background tunnel watcher active!");
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${automations.tunnelTrackingEnabled ? 'bg-emerald-500' : 'bg-zinc-250 dark:bg-zinc-800'}`}
                        id="btn-global-tunnel"
                     >
                        <span className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-md transition-transform ${automations.tunnelTrackingEnabled ? 'translate-x-[22px]' : 'translate-x-1'}`} />
                     </button>
                   </div>

                   {/* Email Alerts */}
                   <div className="flex flex-col gap-3 p-4 bg-zinc-50 dark:bg-zinc-900/40 rounded-2xl border border-zinc-150 dark:border-zinc-800 hover:border-zinc-200 dark:hover:border-zinc-700 transition-colors">
                     <div className="flex items-start justify-between">
                       <div className="flex-1 pr-4">
                         <p className="font-semibold text-xs text-zinc-800 dark:text-zinc-200">Standard Arrival Email Alerts</p>
                         <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">Sends automatic transit alert notifications when navigating through Jersey City or Best Buy Parking.</p>
                       </div>
                       <button 
                          onClick={() => {
                            updateAutomations({ emailAlertsEnabled: !automations.emailAlertsEnabled });
                            showToast(automations.emailAlertsEnabled ? "Email alert notifications disabled" : "Email alert notifications configured!");
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${automations.emailAlertsEnabled ? 'bg-emerald-500' : 'bg-zinc-250 dark:bg-zinc-800'}`}
                          id="btn-global-email"
                       >
                          <span className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-md transition-transform ${automations.emailAlertsEnabled ? 'translate-x-[22px]' : 'translate-x-1'}`} />
                       </button>
                     </div>

                     {automations.emailAlertsEnabled && (
                       <div className="mt-1 pt-3 border-t border-zinc-200/50 dark:border-zinc-800 space-y-1.5">
                         <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Alert Recipient Email</label>
                         <input
                           type="email"
                           value={automations.alertEmail || 'superlexus@icloud.com'}
                           onChange={(e) => updateAutomations({ alertEmail: e.target.value })}
                           placeholder="e.g. yourname@domain.com"
                           className="w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-xl px-3 py-2 text-xs font-mono text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
                           id="settings-alerts-email-input"
                         />
                       </div>
                     )}
                   </div>
                 </div>

                 {/* Data Actions */}
                 <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800">
                     <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">Data Export</h3>
                     <div className="flex gap-3">
                       <button
                         onClick={handleDownload}
                         className="flex-1 flex items-center justify-center gap-2 py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-xl font-medium transition-all text-xs"
                       >
                         <Download size={14} /> Export TXT
                       </button>
                       <button
                         onClick={handleEmail}
                         className="flex-1 flex items-center justify-center gap-2 py-3 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 rounded-xl font-medium transition-all text-xs"
                       >
                         <Mail size={14} /> Email Details
                       </button>
                     </div>
                 </div>
               </motion.div>
             )}
           </AnimatePresence>
        </div>

      </div>

      {/* Modern Bottom Action Bar */}
      <div className="fixed bottom-4 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border border-zinc-200/70 dark:border-zinc-800/80 p-1.5 rounded-[2rem] shadow-2xl z-50 transition-all duration-300">
         <div className="flex items-center justify-around">
            {[
					{ id: 'sessions', icon: LayoutGrid, label: 'Sessions' },
					{ id: 'map', icon: MapIcon, label: 'Map' },
					{ id: 'automation', icon: Workflow, label: 'Automation' },
					{ id: 'library', icon: Bookmark, label: 'Library' },
					{ id: 'settings', icon: Settings, label: 'Settings' }
				].map(({ id, icon: Icon, label }) => {
                const isActive = activeTab === id;
                return (
                   <button
                     key={id}
                     onClick={() => setActiveTab(id as any)}
                     className={`relative flex flex-col items-center justify-center py-2.5 px-3 sm:px-4 rounded-2xl transition-all duration-300 ${isActive ? 'text-purple-600 dark:text-purple-400 font-extrabold' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'}`}
                   >
                       {isActive && (
                          <motion.div
                            layoutId="nav-indicator"
                            className="absolute inset-0 bg-purple-100 dark:bg-purple-500/10 rounded-2xl"
                            transition={{ type: "spring", stiffness: 450, damping: 30 }}
                          />
                       )}
                       <span className="relative z-10 flex flex-col items-center">
                           <Icon size={20} className={`mb-1 transition-transform duration-350 ${isActive ? 'scale-110 rotate-3' : 'scale-100'}`} strokeWidth={isActive ? 2.5 : 2} />
                           <span className="text-[9px] sm:text-[10px] font-bold tracking-wide">
                               {label}
                           </span>
                       </span>
                   </button>
                )
            })}
         </div>
      </div>
    </div>
  );
}

