import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Session, AutoRecord, ManualRecord, LoopConfig, FavoriteLocation, GlobalAutomations, AutomationStep, AutomationWorkflow } from '../types';

interface TimeTrackerState {
  sessions: Session[];
  activeSessionId: string | null;
  favorites: FavoriteLocation[];
  automations: GlobalAutomations;
  workflows: AutomationWorkflow[];
  activeWorkflowId: string | null;
  
  addSession: (name?: string) => string; // returns generated session id now so we can spawn and retrieve cleanly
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
  addRoutePoint: (id: string, point: { lat: number; lng: number; timestamp: number }) => void;
  
  addFavorite: (name: string, lat: number, lng: number) => void;
  removeFavorite: (id: string) => void;
  updateAutomations: (config: Partial<GlobalAutomations>) => void;

  addWorkflow: (workflow: Omit<AutomationWorkflow, 'id' | 'createdAt' | 'isActive' | 'currentStepIndex'>) => void;
  updateWorkflow: (id: string, workflow: Partial<AutomationWorkflow>) => void;
  removeWorkflow: (id: string) => void;
  startWorkflow: (id: string, spawnedSessionId: string) => void;
  stopWorkflow: (id: string) => void;
  advanceWorkflowStep: (id: string) => void;
  updateWorkflowStepLaps: (id: string, stepId: string, completedLaps: number) => void;
}

export const useTimeTracker = create<TimeTrackerState>()(
  persist(
    (set) => ({
      sessions: [{ id: '1', name: 'Session 1', autoRecords: [], manualRecords: [] }],
      activeSessionId: null,
      favorites: [],
      automations: { tunnelTrackingEnabled: false, emailAlertsEnabled: false, alertEmail: 'superlexus@icloud.com' },
      workflows: [],
      activeWorkflowId: null,
      
      addSession: (name) => {
        const id = Date.now().toString();
        set((state) => {
          const newSession: Session = {
            id,
            name: name || `Session ${state.sessions.length + 1}`,
            autoRecords: [],
            manualRecords: [],
            loopConfig: { enabled: false }
          };
          return { sessions: [newSession, ...state.sessions] };
        });
        return id;
      },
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
      addRoutePoint: (id, point) => set((state) => ({
        sessions: state.sessions.map(s => {
          if (s.id === id) {
            const currentPath = s.routePath || [];
            // Optional: only save if distance > 5m or timestamp difference > something to avoid huge arrays
            return {
              ...s,
              routePath: [...currentPath, point]
            };
          }
          return s;
        })
      })),
      addFavorite: (name, lat, lng) => set((state) => ({
        favorites: [{ id: Date.now().toString(), name, point: { lat, lng } }, ...(state.favorites || [])]
      })),
      removeFavorite: (id) => set((state) => ({
        favorites: (state.favorites || []).filter(f => f.id !== id)
      })),
      updateAutomations: (config) => set((state) => ({
        automations: { ...(state.automations || { tunnelTrackingEnabled: false, emailAlertsEnabled: false }), ...config }
      })),

      addWorkflow: (wf) => set((state) => {
        const newWorkflow: AutomationWorkflow = {
          ...wf,
          id: Date.now().toString(),
          createdAt: Date.now(),
          isActive: false,
          currentStepIndex: 0,
          steps: wf.steps.map(s => ({ ...s, status: 'pending', completedLaps: 0 }))
        };
        return { workflows: [newWorkflow, ...(state.workflows || [])] };
      }),
      updateWorkflow: (id, config) => set((state) => ({
        workflows: (state.workflows || []).map(w => w.id === id ? { ...w, ...config } : w)
      })),
      removeWorkflow: (id) => set((state) => ({
        workflows: (state.workflows || []).filter(w => w.id !== id),
        activeWorkflowId: state.activeWorkflowId === id ? null : state.activeWorkflowId
      })),
      startWorkflow: (id, spawnedSessionId) => set((state) => ({
        activeWorkflowId: id,
        workflows: (state.workflows || []).map(w => {
          if (w.id === id) {
            return {
              ...w,
              isActive: true,
              spawnedSessionId,
              currentStepIndex: 0,
              steps: w.steps.map((s, idx) => ({
                ...s,
                status: idx === 0 ? 'active' : 'pending',
                completedLaps: 0
              }))
            };
          }
          return { ...w, isActive: false }; // deactivate others
        })
      })),
      stopWorkflow: (id) => set((state) => ({
        activeWorkflowId: state.activeWorkflowId === id ? null : state.activeWorkflowId,
        workflows: (state.workflows || []).map(w => w.id === id ? { ...w, isActive: false } : w)
      })),
      advanceWorkflowStep: (id) => set((state) => {
        const workflows = (state.workflows || []).map(w => {
          if (w.id === id) {
            const nextIndex = w.currentStepIndex + 1;
            const isCompleted = nextIndex >= w.steps.length;
            
            const steps = w.steps.map((s, idx) => {
              if (idx === w.currentStepIndex) {
                return { ...s, status: 'completed' as const };
              }
              if (idx === nextIndex) {
                return { ...s, status: 'active' as const };
              }
              return s;
            });

            return {
              ...w,
              currentStepIndex: isCompleted ? w.currentStepIndex : nextIndex,
              isActive: !isCompleted,
              steps
            };
          }
          return w;
        });

        const updatedWf = workflows.find(w => w.id === id);
        const isActiveNow = updatedWf ? updatedWf.isActive : false;

        return {
          workflows,
          activeWorkflowId: isActiveNow ? id : null
        };
      }),
      updateWorkflowStepLaps: (id, stepId, completedLaps) => set((state) => ({
        workflows: (state.workflows || []).map(w => {
          if (w.id === id) {
            return {
              ...w,
              steps: w.steps.map(s => s.id === stepId ? { ...s, completedLaps } : s)
            };
          }
          return w;
        })
      }))
    }),
    {
      name: 'time-tracker-storage',
    }
  )
);
