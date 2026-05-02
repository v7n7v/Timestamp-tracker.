import React, { useState } from 'react';
import { Clock, Plus, Trash2, Watch } from 'lucide-react';
import { Session } from '../types';
import { useTimeTracker } from '../hooks/useTimeTracker';
import { formatTimestampParts, formatDuration, parseInputTimeInTz } from '../lib/timeUtils';
import { cn } from '../lib/utils';
import { useCurrentTime } from '../hooks/useCurrentTime';
import { motion, AnimatePresence } from 'motion/react';
import LocationTracker from './LocationTracker';

interface SessionCardProps {
  session: Session;
  activeSessionId: string | null;
  currentTzObj: any;
  showToast: (msg: string) => void;
}

export default function SessionCard({ session, activeSessionId, currentTzObj, showToast }: SessionCardProps) {
  const {
    removeSession,
    updateSessionName,
    startRecording,
    stopRecording,
    addManualTimestamp,
    updateManualComment,
    removeAutoRecord,
    removeManualRecord,
    addCustomTime,
    editAutoRecord
  } = useTimeTracker();

  const currentTime = useCurrentTime();
  const isActive = activeSessionId === session.id;

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'auto' | 'manual' | 'session', index?: number } | null>(null);

  const handleRecordToggle = () => {
    if (isActive) {
      stopRecording(session.id, Date.now());
      showToast('Recording stopped');
    } else {
      if (activeSessionId) {
        showToast('Another session is active');
        return;
      }
      startRecording(session.id, Date.now());
      showToast('Recording started');
    }
  };

  const openCustomModal = () => {
    setModalMode('add');
    setEditingIndex(null);
    setStartInput('');
    setEndInput('');
    setShowModal(true);
  };

  const openEditModal = (idx: number) => {
    const record = session.autoRecords[idx];
    setModalMode('edit');
    setEditingIndex(idx);
    
    const startStr = formatTimestampParts(record.start, currentTzObj.tz).flat;
    const endStr = record.end ? formatTimestampParts(record.end, currentTzObj.tz).flat : '';
    setStartInput(startStr);
    setEndInput(endStr);
    setShowModal(true);
  };

  const handleCustomTimeSubmit = () => {
    const rawStart = startInput.replace(/\D/g, '');
    const rawEnd = endInput.replace(/\D/g, '');

    if (rawStart.length !== 6) {
      showToast('Start time must be 6 digits (HHMMSS)');
      return;
    }

    const h = parseInt(rawStart.slice(0, 2), 10);
    const m = parseInt(rawStart.slice(2, 4), 10);
    const s = parseInt(rawStart.slice(4, 6), 10);

    if (h > 23 || m > 59 || s > 59) {
      showToast('Invalid start time format');
      return;
    }

    const startTimestamp = parseInputTimeInTz(h, m, s, currentTzObj.tz);

    let endTimestamp: number | null = null;

    if (rawEnd.length > 0) {
      if (rawEnd.length !== 6) {
        showToast('End time must be 6 digits (HHMMSS) or left blank');
        return;
      }
      const endH = parseInt(rawEnd.slice(0, 2), 10);
      const endM = parseInt(rawEnd.slice(2, 4), 10);
      const endS = parseInt(rawEnd.slice(4, 6), 10);

      if (endH > 23 || endM > 59 || endS > 59) {
        showToast('Invalid end time format');
        return;
      }

      endTimestamp = parseInputTimeInTz(endH, endM, endS, currentTzObj.tz);
    } else if (modalMode === 'add') {
      endTimestamp = startTimestamp; // Match old single time behavior for add
    }

    if (modalMode === 'add') {
      addCustomTime(session.id, startTimestamp, endTimestamp!);
      showToast(rawEnd.length > 0 ? 'Custom time added' : 'Single time added');
    } else if (modalMode === 'edit' && editingIndex !== null) {
      editAutoRecord(session.id, editingIndex, startTimestamp, endTimestamp);
      showToast('Time record updated');
    }

    setShowModal(false);
  };

  const handleManualTimestamp = () => {
    addManualTimestamp(session.id, Date.now());
    showToast('Timestamp recorded');
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'session') {
      removeSession(session.id);
      showToast('Session deleted');
    } else if (deleteTarget.type === 'auto' && deleteTarget.index !== undefined) {
      removeAutoRecord(session.id, deleteTarget.index);
      showToast('Time record deleted');
    } else if (deleteTarget.type === 'manual' && deleteTarget.index !== undefined) {
      removeManualRecord(session.id, deleteTarget.index);
      showToast('Timestamp deleted');
    }
    setDeleteTarget(null);
  };

  return (
    <div className={cn(
      "bg-white dark:bg-zinc-900 rounded-[2rem] p-5 pt-6 mb-4 relative transition-all duration-300",
      isActive 
        ? "border border-zinc-900 dark:border-zinc-50 shadow-md shadow-zinc-900/5 dark:shadow-none ring-1 ring-zinc-900 dark:ring-zinc-50" 
        : "border border-zinc-200/80 dark:border-zinc-800 shadow-sm"
    )}>
      
      {/* Active Recording Badge */}
      {isActive && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 fill-current text-[11px] uppercase tracking-wider font-bold px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm transition-colors duration-300">
          <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
          Recording
        </div>
      )}

      <AnimatePresence>
        {deleteTarget && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="absolute inset-0 bg-zinc-900/20 dark:bg-black/40 backdrop-blur-sm transition-colors duration-300" onClick={() => setDeleteTarget(null)} />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-zinc-900 rounded-3xl shadow-xl w-full max-w-sm overflow-hidden z-10 p-6 border border-zinc-200/50 dark:border-zinc-800 transition-colors duration-300"
            >
              <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">
                Delete {deleteTarget.type === 'session' ? 'Session' : 'Record'}?
              </h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">
                Are you sure you want to delete this {deleteTarget.type === 'session' ? 'session and all of its records' : 'time record'}? This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-700/50 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmDelete}
                  className="flex-1 py-3 px-4 font-semibold text-white bg-red-500 rounded-2xl hover:bg-red-600 shadow-sm transition-all"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {showModal && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="absolute inset-0 bg-zinc-900/20 dark:bg-black/40 backdrop-blur-sm transition-colors duration-300" onClick={() => setShowModal(false)} />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-zinc-900 rounded-[2rem] shadow-xl border border-zinc-200/50 dark:border-zinc-800 w-full max-w-sm overflow-hidden z-10 transition-colors duration-300"
            >
              <div className="p-6">
                <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 mb-2 tracking-tight">
                  {modalMode === 'add' ? 'Add Custom Time' : 'Edit Time'}
                </h3>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">Enter time in 6-digit HHMMSS format.</p>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400 mb-2 pl-1">Start Time *</label>
                    <input
                      type="text"
                      value={startInput}
                      onChange={(e) => setStartInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="e.g. 154111"
                      className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-3 focus:outline-none focus:ring-1 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20 focus:border-zinc-900 dark:focus:border-zinc-100 focus:bg-white dark:focus:bg-zinc-900 font-mono tracking-[0.25em] text-lg text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 transition-all"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider font-medium text-zinc-500 dark:text-zinc-400 mb-2 pl-1">End Time <span className="text-zinc-400 dark:text-zinc-600 font-normal lowercase tracking-normal">(Optional)</span></label>
                    <input
                      type="text"
                      value={endInput}
                      onChange={(e) => setEndInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="e.g. 161240"
                      className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-3 focus:outline-none focus:ring-1 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20 focus:border-zinc-900 dark:focus:border-zinc-100 focus:bg-white dark:focus:bg-zinc-900 font-mono tracking-[0.25em] text-lg text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 transition-all"
                    />
                  </div>
                </div>
              </div>
              <div className="border-t border-zinc-100 dark:border-zinc-800 p-4 bg-zinc-50/50 dark:bg-zinc-800/20 flex gap-3 transition-colors duration-300">
                <button 
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-700 rounded-2xl hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleCustomTimeSubmit}
                  className="flex-1 py-3 px-4 font-semibold text-white dark:text-zinc-900 bg-zinc-900 dark:bg-zinc-100 rounded-2xl hover:bg-zinc-800 dark:hover:bg-zinc-200 shadow-sm transition-all"
                >
                  {modalMode === 'add' ? 'Save Time' : 'Update Time'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-lg text-zinc-800 dark:text-zinc-100 flex-1 transition-colors duration-300">Session {session.id.slice(-4)}</h3>
        <button onClick={() => setDeleteTarget({ type: 'session' })} className="text-zinc-400 dark:text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-800 dark:hover:text-zinc-200 p-2 rounded-xl transition-colors">
          <Trash2 size={16} />
        </button>
      </div>

      <input
        type="text"
        value={session.name}
        onChange={(e) => updateSessionName(session.id, e.target.value)}
        placeholder="What are you tracking?"
        className="w-full bg-transparent hover:bg-zinc-50 dark:hover:bg-zinc-800/40 border border-dashed border-zinc-200 dark:border-zinc-700/80 rounded-xl px-4 py-2.5 mb-5 focus:outline-none focus:ring-1 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20 focus:border-zinc-900 dark:focus:border-zinc-100 focus:bg-white dark:focus:bg-zinc-900/50 font-medium transition-all text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600"
      />

      <div className="flex gap-3 mb-6">
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={handleRecordToggle}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold transition-all cursor-pointer shadow-sm",
            isActive 
              ? "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700" 
              : "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border border-transparent hover:bg-zinc-800 dark:hover:bg-zinc-200"
          )}
        >
          {isActive ? (
             <><div className="w-2 h-2 bg-red-500 rounded-full animate-pulse mr-1" /> Stop Recording</>
          ) : (
             <><Clock size={16} /> Record Time</>
          )}
        </motion.button>
        <motion.button 
          whileTap={{ scale: 0.98 }}
          onClick={openCustomModal}
          className="flex flex-col items-center justify-center px-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 rounded-xl font-medium hover:border-zinc-300 dark:hover:border-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all cursor-pointer shadow-sm"
        >
          <div className="flex items-center gap-1.5 text-sm">
             <Plus size={16} /> Add
          </div>
        </motion.button>
      </div>

      {session.autoRecords.length > 0 && (
        <div className="space-y-1.5 mb-6">
          <AnimatePresence>
            {session.autoRecords.map((record, idx) => {
              const startParts = formatTimestampParts(record.start, currentTzObj.tz);
              const endParts = record.end ? formatTimestampParts(record.end, currentTzObj.tz) : null;
              const duration = formatDuration(record.end ? record.end - record.start : currentTime - record.start);
              
              return (
                <motion.div 
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
                  key={`${record.start}-${idx}`} 
                  className="group relative bg-zinc-50/50 dark:bg-zinc-800/30 rounded-xl border border-zinc-100 dark:border-zinc-800/50 hover:border-zinc-200 dark:hover:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 transition-all overflow-hidden"
                >
                  <div className="flex overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] w-full items-stretch relative z-10">
                    {/* Main Content (Horizontal Scroll Start) */}
                    <div className="w-full shrink-0 snap-center flex items-center px-3 sm:px-4 py-2.5 sm:py-3 transition-colors duration-300">
                      <span className="text-zinc-500 dark:text-zinc-400 shrink-0 font-medium mr-2 sm:mr-4 text-xs tracking-wider">L{idx + 1}</span>
                      <span className="flex-1 text-zinc-700 dark:text-zinc-300 font-mono text-[13px] sm:text-[15px] tracking-tight sm:tracking-wide whitespace-nowrap overflow-hidden text-ellipsis transition-colors duration-300">
                        {startParts.flat} {endParts ? <span className="text-zinc-400 dark:text-zinc-500 font-normal">- {endParts.flat}</span> : <span className="text-red-500 animate-pulse ml-1 sm:ml-2">...</span>}
                      </span>
                      <span className="text-zinc-500 dark:text-zinc-400 shrink-0 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-medium mr-2 sm:mr-4 sm:group-hover:mr-24 transition-all duration-300">
                        <Clock size={12} className="text-zinc-400 dark:text-zinc-500 hidden sm:block" />
                        {duration}
                      </span>
                    </div>

                    {/* Mobile Swipe Actions (Snap target) */}
                    <div className="flex shrink-0 snap-center items-stretch sm:hidden border-l border-zinc-200/50 dark:border-zinc-700/50">
                      <button 
                        onClick={() => openEditModal(idx)}
                        className="px-4 flex items-center justify-center text-zinc-600 dark:text-zinc-300 bg-zinc-200/50 dark:bg-zinc-700/50 hover:bg-zinc-300/50 dark:hover:bg-zinc-600/50 transition-colors"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                      </button>
                      <button 
                        onClick={() => setDeleteTarget({ type: 'auto', index: idx })}
                        className="px-4 flex items-center justify-center text-white bg-red-500 hover:bg-red-600 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Desktop Hover Actions (Absolute) */}
                  <div className="absolute top-1/2 -translate-y-1/2 right-2 flex opacity-0 sm:group-hover:opacity-100 items-center gap-1 animate-in fade-in slide-in-from-right-4 duration-200 bg-zinc-50/90 dark:bg-zinc-800/90 backdrop-blur-sm pl-2 rounded-l-lg transition-opacity pointer-events-none sm:pointer-events-auto z-0 sm:z-20">
                    <button 
                      onClick={() => openEditModal(idx)}
                      className="p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-lg transition-colors bg-white dark:bg-zinc-900 shadow-sm border border-zinc-200 dark:border-zinc-700"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                    </button>
                    <button 
                      onClick={() => setDeleteTarget({ type: 'auto', index: idx })}
                      className="p-1.5 text-red-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors bg-white dark:bg-zinc-900 shadow-sm border border-zinc-200 dark:border-zinc-700"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Manual Timestamps */}
      <div className="mt-5 border-t border-zinc-100 dark:border-zinc-800/80 pt-5 transition-colors duration-300">
        <motion.button 
          whileTap={{ scale: 0.98 }}
          onClick={handleManualTimestamp}
          className="w-full flex items-center justify-center gap-2 py-3 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/50 dark:border-zinc-800 rounded-xl font-medium transition-colors mb-4 cursor-pointer text-sm sm:text-base"
        >
          <Watch size={16} />
          Capture Manual Timestamp
        </motion.button>

        {session.manualRecords.length > 0 && (
          <div className="space-y-1.5">
            <AnimatePresence>
              {session.manualRecords.map((manual, idx) => {
                const timeParts = formatTimestampParts(manual.time, currentTzObj.tz);
                return (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
                    key={`${manual.time}-${idx}`} 
                    className="group relative bg-white dark:bg-zinc-900 rounded-xl border shadow-sm border-zinc-100 dark:border-zinc-800/80 hover:border-zinc-200 dark:hover:border-zinc-700 transition-all overflow-hidden"
                  >
                    <div className="flex overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] w-full items-stretch relative z-10">
                      
                      {/* Main Content */}
                      <div className="w-full shrink-0 snap-center flex items-center gap-2 sm:gap-3 p-2.5 sm:p-3 transition-colors duration-300">
                        {/* Desktop absolute delete button */}
                        <div className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 hidden sm:group-hover:block transition-opacity z-20">
                            <button 
                              onClick={() => setDeleteTarget({ type: 'manual', index: idx })}
                              className="p-1 sm:p-1.5 bg-white dark:bg-zinc-900 shadow-sm border border-zinc-200 dark:border-zinc-700 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-red-500 rounded-lg transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                        </div>

                        <div className="text-zinc-700 dark:text-zinc-300 font-medium font-mono text-xs sm:text-sm tracking-widest bg-zinc-100/50 dark:bg-zinc-800/50 px-2 sm:px-2.5 py-1 rounded-md border border-zinc-200/50 dark:border-zinc-700/50 shrink-0 transition-colors duration-300 sm:ml-7 lg:ml-8">
                          {timeParts.flat}
                        </div>
                        <input
                          type="text"
                          value={manual.comment}
                          onChange={(e) => updateManualComment(session.id, idx, e.target.value)}
                          placeholder="Add an optional comment..."
                          className="w-full bg-transparent border-none px-0 py-1 text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none transition-colors"
                        />
                      </div>

                      {/* Mobile Swipe Actions */}
                      <div className="flex shrink-0 snap-center items-stretch sm:hidden border-l border-zinc-100 dark:border-zinc-800/80">
                        <button 
                          onClick={() => setDeleteTarget({ type: 'manual', index: idx })}
                          className="px-5 flex items-center justify-center text-white bg-red-500 hover:bg-red-600 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      <LocationTracker 
        session={session} 
        showToast={showToast} 
        activeSessionId={activeSessionId} 
      />
    </div>
  );
}
