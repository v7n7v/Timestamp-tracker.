import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Session, AutoRecord, ManualRecord, LoopConfig, FavoriteLocation, GlobalAutomations } from '../types';

interface TimeTrackerState {
  sessions: Session[];
  activeSessionId: string | null;
  favorites: FavoriteLocation[];
  automations: GlobalAutomations;
  
  addSession: (name?: string) => void;
  removeSession: (id: string) => void;
  updateSessionName: (id: string, name: string) => void;
  startRecording: (id: string, time: number) => void;
  stopRecording: (id: string, time: number) => void;
  addCustomTime: (id: string, start: number, end: number) => void;
  editAutoRecord: (id: string, index: number, start: number, posEnd: number | null) => void;
  removeAutoRecord: (id: string, index: number) => void;
  addManualTimestamp: (id: string, time: number) => void;
  updateManualComment: (id: string, index: number, comment: string) => void;
  removeManualRecord: (id: string, index: number) => void;
  removeLastAutoRecord: (id: string) => void;
  removeLastManualRecord: (id: string) => void;
  updateLoopConfig: (id: string, config: Partial<LoopConfig>) => void;
  
  addFavorite: (name: string, lat: number, lng: number) => void;
  removeFavorite: (id: string) => void;
  updateAutomations: (config: Partial<GlobalAutomations>) => void;
}

export const useTimeTracker = create<TimeTrackerState>()(
  persist(
    (set) => ({
      sessions: [{ id: '1', name: 'Session 1', autoRecords: [], manualRecords: [] }],
      activeSessionId: null,
      favorites: [],
      automations: { tunnelTrackingEnabled: false, emailAlertsEnabled: false },
      
      addSession: (name) => set((state) => {
        const newSession: Session = {
          id: Date.now().toString(),
          name: name || `Session ${state.sessions.length + 1}`,
          autoRecords: [],
          manualRecords: [],
          loopConfig: { enabled: false }
        };
        return { sessions: [newSession, ...state.sessions] };
      }),
      removeSession: (id) => set((state) => ({
        sessions: state.sessions.filter(s => s.id !== id),
        activeSessionId: state.activeSessionId === id ? null : state.activeSessionId
      })),
      updateSessionName: (id, name) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? { ...s, name } : s)
      })),
      startRecording: (id, time) => set((state) => ({
        activeSessionId: id,
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          autoRecords: [...s.autoRecords, { start: time, end: null }].sort((a, b) => a.start - b.start)
        } : s)
      })),
      stopRecording: (id, time) => set((state) => {
        return {
          activeSessionId: null,
          sessions: state.sessions.map(s => {
            if (s.id === id) {
              const records = [...s.autoRecords];
              // Assuming the one with end === null is the active one
              const activeIndex = records.findIndex(r => r.end === null);
              if (activeIndex !== -1) {
                records[activeIndex].end = time;
              }
              return { ...s, autoRecords: records.sort((a, b) => a.start - b.start) };
            }
            return s;
          })
        };
      }),
      addCustomTime: (id, start, end) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          autoRecords: [...s.autoRecords, { start, end }].sort((a, b) => a.start - b.start)
        } : s)
      })),
      editAutoRecord: (id, index, start, end) => set((state) => ({
        sessions: state.sessions.map(s => {
          if (s.id === id) {
            const records = [...s.autoRecords];
            records[index] = { start, end };
            return { ...s, autoRecords: records.sort((a, b) => a.start - b.start) };
          }
          return s;
        })
      })),
      removeAutoRecord: (id, index) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          autoRecords: s.autoRecords.filter((_, i) => i !== index)
        } : s)
      })),
      addManualTimestamp: (id, time) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          manualRecords: [...s.manualRecords, { time, comment: '' }].sort((a, b) => a.time - b.time)
        } : s)
      })),
      updateManualComment: (id, index, comment) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          manualRecords: s.manualRecords.map((m, i) => i === index ? { ...m, comment } : m)
        } : s)
      })),
      removeManualRecord: (id, index) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          manualRecords: s.manualRecords.filter((_, i) => i !== index)
        } : s)
      })),
      removeLastAutoRecord: (id) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          autoRecords: s.autoRecords.slice(0, -1)
        } : s)
      })),
      removeLastManualRecord: (id) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          manualRecords: s.manualRecords.slice(0, -1)
        } : s)
      })),
      updateLoopConfig: (id, config) => set((state) => ({
        sessions: state.sessions.map(s => s.id === id ? {
          ...s,
          loopConfig: { ...(s.loopConfig || { enabled: false }), ...config }
        } : s)
      })),
      addFavorite: (name, lat, lng) => set((state) => ({
        favorites: [{ id: Date.now().toString(), name, point: { lat, lng } }, ...(state.favorites || [])]
      })),
      removeFavorite: (id) => set((state) => ({
        favorites: (state.favorites || []).filter(f => f.id !== id)
      })),
      updateAutomations: (config) => set((state) => ({
        automations: { ...(state.automations || { tunnelTrackingEnabled: false, emailAlertsEnabled: false }), ...config }
      }))
    }),
    {
      name: 'time-tracker-storage',
    }
  )
);
