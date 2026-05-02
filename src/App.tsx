/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Download, Mail, Plus, Clock as ClockIcon, Settings, Radar, MapPin } from 'lucide-react';
import { useTimeTracker } from './hooks/useTimeTracker';
import { useCurrentTime } from './hooks/useCurrentTime';
import { TIMEZONES, useTimeZone, formatTimestampParts } from './lib/timeUtils';
import SessionCard from './components/SessionCard';
import GlobalLocationEngine from './components/GlobalLocationEngine';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const { sessions, activeSessionId, addSession, automations, updateAutomations } = useTimeTracker();
  const { timezoneId, setTimezoneId, currentTzObj } = useTimeZone();
  const currentTime = useCurrentTime();
  const timeParts = formatTimestampParts(currentTime, currentTzObj.tz);

  const [toast, setToast] = useState<{ message: string, id: number } | null>(null);
  const [showSettings, setShowSettings] = useState(false);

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
          text += `L${rIdx + 1} ${start}${end ? ' ' + end : ''}\n`;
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
          <div className="flex items-center justify-center gap-2.5 mb-6">
            <div className="p-2 bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200/60 dark:border-zinc-800 transition-colors duration-300">
              <ClockIcon className="text-zinc-800 dark:text-zinc-100 transition-colors duration-300" size={20} strokeWidth={2.5} />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight transition-colors duration-300">
              Timestamp Tracker
            </h1>
          </div>
          
          {/* Subtle Premium Clock */}
          <div className="bg-white dark:bg-zinc-900 rounded-[2rem] shadow-sm border border-zinc-200/60 dark:border-zinc-800/80 p-5 sm:p-6 pb-6 sm:pb-8 mb-5 flex justify-center relative overflow-hidden group transition-colors duration-300">
            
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
          </div>

          {/* Timezone Selector & Settings */}
          <div className="flex items-center justify-center gap-3">
            <div className="flex items-center gap-3 bg-white dark:bg-zinc-900 p-1 pl-4 pr-1 rounded-full shadow-sm border border-zinc-200/60 dark:border-zinc-800 inline-flex transition-all duration-300">
              <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 transition-colors duration-300">Timezone</span>
              <select
                value={timezoneId}
                onChange={(e) => setTimezoneId(e.target.value)}
                className="bg-zinc-50 dark:bg-zinc-800/50 font-semibold text-zinc-800 dark:text-zinc-200 rounded-full focus:outline-none focus:ring-0 cursor-pointer px-3 sm:px-4 py-1.5 sm:py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-sm sm:text-base duration-300"
              >
                {TIMEZONES.map(tz => (
                  <option key={tz.id} value={tz.id}>{tz.label}</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2.5 rounded-full border shadow-sm transition-colors ${showSettings ? 'bg-zinc-800 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white' : 'bg-white text-zinc-600 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800'}`}
            >
              <Settings size={20} />
            </button>
          </div>
        </motion.div>

        <GlobalLocationEngine showToast={showToast} />

        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ opacity: 0, height: 0, y: -10 }}
              animate={{ opacity: 1, height: 'auto', y: 0 }}
              exit={{ opacity: 0, height: 0, y: -10 }}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm overflow-hidden"
            >
              <h2 className="text-lg font-bold flex items-center gap-2 mb-4">
                <Radar size={18} className="text-purple-500" /> Global Automations
              </h2>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-100 dark:border-zinc-800">
                  <div className="flex-1">
                    <p className="font-medium text-sm">Background Tunnel Tracking</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Automatically tracks transit times for all known US Tunnels when you drive near them. Always active.</p>
                  </div>
                  <button 
                     onClick={() => updateAutomations({ tunnelTrackingEnabled: !automations.tunnelTrackingEnabled })}
                     className={`relative ml-4 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${automations.tunnelTrackingEnabled ? 'bg-purple-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                  >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${automations.tunnelTrackingEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-100 dark:border-zinc-800">
                  <div className="flex-1">
                    <p className="font-medium text-sm">Send Arrival Email ALerts</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Always send an email to superlexus@icloud.com when arriving at Best Buy Parking or Jersey City Area.</p>
                  </div>
                  <button 
                     onClick={() => updateAutomations({ emailAlertsEnabled: !automations.emailAlertsEnabled })}
                     className={`relative ml-4 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${automations.emailAlertsEnabled ? 'bg-blue-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                  >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${automations.emailAlertsEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sessions List */}
        <div className="space-y-4">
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
        </div>

        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={() => addSession()}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800/80 text-zinc-600 dark:text-zinc-400 font-medium hover:border-zinc-300 dark:hover:border-zinc-700 hover:text-zinc-900 dark:hover:text-zinc-100 transition-all shadow-sm group"
        >
          <div className="p-1 bg-zinc-200/50 dark:bg-zinc-800 rounded-md group-hover:bg-zinc-200 dark:group-hover:bg-zinc-700 transition-colors">
            <Plus size={16} strokeWidth={2.5} />
          </div>
          New Tracking Session
        </motion.button>

      </div>

      {/* Bottom Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md border-t border-zinc-200/60 dark:border-zinc-800/60 p-4 pb-6 z-40 transition-colors duration-300">
        <div className="max-w-xl mx-auto flex gap-3 sm:gap-4">
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleDownload}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-xl font-medium shadow-sm transition-all"
          >
            <Download size={16} className="sm:w-[18px] sm:h-[18px]" />
            <span className="text-sm sm:text-base">Export TXT</span>
          </motion.button>
          
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleEmail}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 rounded-xl font-medium shadow-sm shadow-zinc-900/10 dark:shadow-none transition-all"
          >
            <Mail size={16} className="sm:w-[18px] sm:h-[18px]" />
            <span className="text-sm sm:text-base">Email Export</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

