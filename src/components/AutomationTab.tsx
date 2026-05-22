import React, { useState, useEffect } from 'react';
import { 
  Play, 
  Square, 
  Plus, 
  Minus,
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Mail, 
  CheckCircle2, 
  Sparkles, 
  Compass, 
  Milestone, 
  Infinity as LoopIcon, 
  MapPin, 
  RotateCw, 
  Check, 
  Send,
  Loader2,
  ListOrdered
} from 'lucide-react';
import { useTimeTracker } from '../hooks/useTimeTracker';
import { US_TUNNELS } from '../data/tunnels';
import { AutomationStep, AutomationWorkflow, LocationPoint } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { useRef } from 'react';
import LocationMap from './LocationMap';

// Help helper for geodistance
function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // metres
  const phi1 = lat1 * Math.PI/180;
  const phi2 = lat2 * Math.PI/180;
  const deltaPhi = (lat2-lat1) * Math.PI/180;
  const deltaLambda = (lon2-lon1) * Math.PI/180;

  const a = Math.sin(deltaPhi/2) * Math.sin(deltaPhi/2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda/2) * Math.sin(deltaLambda/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

interface AutomationTabProps {
  showToast: (msg: string) => void;
}

export default function AutomationTab({ showToast }: AutomationTabProps) {
  const { 
    workflows, 
    activeWorkflowId, 
    favorites, 
    addWorkflow, 
    removeWorkflow, 
    updateWorkflow,
    startWorkflow, 
    stopWorkflow,
    addSession,
    sessions
  } = useTimeTracker();

  const [currentGPS, setCurrentGPS] = useState<{lat: number, lng: number} | null>(null);

  // Track live GPS to show distance in cockpit
  useEffect(() => {
    const wId = navigator.geolocation.watchPosition(
      (pos) => {
        setCurrentGPS({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => console.warn(err),
      { enableHighAccuracy: true }
    );
    return () => navigator.geolocation.clearWatch(wId);
  }, []);

  const [loopStartPoint, setLoopStartPoint] = useState<LocationPoint | null>(null);
  const [loopStartAddress, setLoopStartAddress] = useState('');

  const [abStartPoint, setAbStartPoint] = useState<LocationPoint | null>(null);
  const [abStartAddress, setAbStartAddress] = useState('');
  const [abEndPoint, setAbEndPoint] = useState<LocationPoint | null>(null);
  const [abEndAddress, setAbEndAddress] = useState('');

  // Auto initialize search coordinate points to GPS position if we establish first lock
  const hasInitializedGeoRef = useRef(false);
  useEffect(() => {
    if (currentGPS && !hasInitializedGeoRef.current) {
      hasInitializedGeoRef.current = true;
      if (!loopStartPoint) {
        setLoopStartPoint(currentGPS);
        setLoopStartAddress("Current GPS Location");
      }
      if (!abStartPoint) {
        setAbStartPoint(currentGPS);
        setAbStartAddress("Current GPS Location");
      }
    }
  }, [currentGPS]);

  const [isCreating, setIsCreating] = useState(false);
  const [wfName, setWfName] = useState('');
  const [emailAlert, setEmailAlert] = useState(true);
  const [emailValue, setEmailValue] = useState('alula2006@gmail.com');
  const [steps, setSteps] = useState<Omit<AutomationStep, 'id' | 'completedLaps' | 'status'>[]>([]);

  const updateLoopTargetInSavedWorkflow = (workflowId: string, stepId: string, delta: number) => {
    const wf = workflows.find(w => w.id === workflowId);
    if (!wf) return;
    const updatedSteps = wf.steps.map(s => {
      if (s.id === stepId) {
        return { ...s, targetLoops: Math.max(1, (s.targetLoops || 1) + delta) };
      }
      return s;
    });
    updateWorkflow(workflowId, { steps: updatedSteps });
    showToast(`Updated lap target for saved loop step`);
  };

  // Step Creation states
  const [stepType, setStepType] = useState<'tunnel' | 'loop' | 'a-to-b'>('tunnel');
  const [selectedTunnelId, setSelectedTunnelId] = useState(US_TUNNELS[0].id);
  const [loopTarget, setLoopTarget] = useState(3);
  const [loopPointSource, setLoopPointSource] = useState<'custom' | 'favorite' | 'gps'>('gps');
  const [selectedFavoriteId, setSelectedFavoriteId] = useState(favorites[0]?.id || '');
  const [customLat, setCustomLat] = useState('40.7306');
  const [customLng, setCustomLng] = useState('-73.9352');
  const [loopName, setLoopName] = useState('Loop Course');

  // A to B states
  const [abStartSource, setAbStartSource] = useState<'gps' | 'favorite' | 'custom'>('gps');
  const [abStartFavId, setAbStartFavId] = useState(favorites[0]?.id || '');
  const [abStartLat, setAbStartLat] = useState('40.7588');
  const [abStartLng, setAbStartLng] = useState('-74.0044');
  const [abDestSource, setAbDestSource] = useState<'favorite' | 'custom'>('custom');
  const [abDestFavId, setAbDestFavId] = useState(favorites[1]?.id || favorites[0]?.id || '');
  const [abDestLat, setAbDestLat] = useState('40.7303');
  const [abDestLng, setAbDestLng] = useState('-74.0381');
  const [abRouteName, setAbRouteName] = useState('Commute Leg');

  const [isSendingConf, setIsSendingConf] = useState(false);

  // Sync state reference
  const activeWorkflow = workflows?.find(w => w.id === activeWorkflowId);
  const activeSession = sessions?.find(s => s.id === activeWorkflow?.spawnedSessionId);

  const resetCreator = () => {
    setWfName('');
    setEmailAlert(true);
    setEmailValue('alula2006@gmail.com');
    setSteps([]);
    setIsCreating(false);
  };

  const addStepToQueue = () => {
    let name = '';
    let startPoint: LocationPoint | undefined;
    let endPoint: LocationPoint | undefined;

    if (stepType === 'tunnel') {
      const t = US_TUNNELS.find(x => x.id === selectedTunnelId);
      if (!t) return;
      name = `${t.name} Transit`;
      startPoint = t.pointA;
      endPoint = t.pointB;
      
      setSteps(prev => [...prev, {
        type: 'tunnel',
        name,
        tunnelId: t.id,
        startPoint,
        endPoint,
        startAddress: 'Point A (West/Manhattan)',
        endAddress: 'Point B (East/NJ)'
      }]);
    } else if (stepType === 'loop') {
      name = loopName || 'Loop Circuit';
      
      if (!loopStartPoint) {
        showToast("Please drop a pin or search for a location to set the loop start!");
        return;
      }
      
      startPoint = { lat: loopStartPoint.lat, lng: loopStartPoint.lng };

      setSteps(prev => [...prev, {
        type: 'loop',
        name,
        startPoint,
        targetLoops: loopTarget,
        startAddress: loopStartAddress || `${loopStartPoint.lat.toFixed(5)}, ${loopStartPoint.lng.toFixed(5)}`
      }]);
    } else if (stepType === 'a-to-b') {
      name = abRouteName || 'Route A to B';

      if (!abStartPoint) {
        showToast("Please set a start position on the map!");
        return;
      }
      if (!abEndPoint) {
        showToast("Please set a destination position on the map!");
        return;
      }

      startPoint = { lat: abStartPoint.lat, lng: abStartPoint.lng };
      endPoint = { lat: abEndPoint.lat, lng: abEndPoint.lng };

      setSteps(prev => [...prev, {
        type: 'a-to-b',
        name,
        startPoint,
        endPoint,
        startAddress: abStartAddress || `${abStartPoint.lat.toFixed(5)}, ${abStartPoint.lng.toFixed(5)}`,
        endAddress: abEndAddress || `${abEndPoint.lat.toFixed(5)}, ${abEndPoint.lng.toFixed(5)}`
      }]);
    }

    showToast("Step added to automation workflow");
  };

  const removeStepAtIndex = (idx: number) => {
    setSteps(prev => prev.filter((_, i) => i !== idx));
  };

  const moveStep = (idx: number, direction: 'up' | 'down') => {
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === steps.length - 1) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    const updated = [...steps];
    const temp = updated[idx];
    updated[idx] = updated[targetIdx];
    updated[targetIdx] = temp;
    setSteps(updated);
  };

  const handleSaveWorkflow = () => {
    if (!wfName.trim()) {
      showToast("Please enter a workflow name");
      return;
    }
    if (steps.length === 0) {
      showToast("Add at least one step to your automation sequence");
      return;
    }

    const workflowSteps: AutomationStep[] = steps.map((s, i) => ({
      ...s,
      id: `${Date.now()}-${i}`,
      status: 'pending',
      completedLaps: 0
    }));

    addWorkflow({
      name: wfName,
      steps: workflowSteps,
      emailAlertEnabled: emailAlert,
      emailAddress: emailValue
    });

    showToast(`Workflow "${wfName}" saved successfully!`);

    // "When the automation workflow setup is done it will automatically sent to the entered email"
    if (emailAlert && emailValue) {
      setIsSendingConf(true);
      setTimeout(() => {
        setIsSendingConf(false);
        showToast(`📧 Setup summary sent to ${emailValue}!`);
        resetCreator();
      }, 1500);
    } else {
      resetCreator();
    }
  };

  const handleTriggerWorkflow = (wf: AutomationWorkflow) => {
    // 1. Create a spawned tracking session
    const sessionId = addSession(`Auto: ${wf.name}`);
    
    // 2. Load and boot
    startWorkflow(wf.id, sessionId);
    showToast(`🚀 Custom automation "${wf.name}" running in the background!`);
  };

  const handleStopWorkflow = () => {
    if (activeWorkflow) {
      // Prompt option to stop
      stopWorkflow(activeWorkflow.id);
      showToast("Automation execution suspended.");
    }
  };

  return (
    <div className="space-y-6">

      {/* -------------------- COCKPIT OVERLAY (If workflow is active) -------------------- */}
      <AnimatePresence>
        {activeWorkflow && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 text-white rounded-[2.25rem] p-6 shadow-2xl relative border-2 border-emerald-500/40 overflow-hidden"
          >
            {/* Ambient Background Glow */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.12),transparent_60%)] pointer-events-none" />

            {/* Top Bar info */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4 relative z-10">
              <div className="flex items-center gap-2.5">
                <span className="flex h-3 w-3 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                </span>
                <div>
                  <h3 className="font-bold text-sm tracking-tight">{activeWorkflow.name}</h3>
                  <p className="text-[10px] text-zinc-400 font-mono">AUTONOMOUS RUNNING IN BACKGROUND</p>
                </div>
              </div>
              <button
                onClick={handleStopWorkflow}
                className="bg-red-500 hover:bg-red-600 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-lg shadow-red-500/20"
                id="btn-terminate-cockpit"
              >
                <Square size={13} fill="currentColor" /> Discard
              </button>
            </div>

            {/* GPS Signal Metric */}
            <div className="flex justify-between items-center bg-zinc-900/60 rounded-xl p-3 mt-4 text-xs font-mono border border-zinc-850">
              <span className="text-zinc-500">Local GPS Receiver:</span>
              <span className="text-emerald-450 flex items-center gap-1">
                <Compass size={12} className="animate-spin" style={{ animationDuration: '6s' }} /> Active Tracking
              </span>
            </div>

            {/* Step Sequence Timeline */}
            <div className="mt-6 space-y-4 relative z-10">
              <p className="text-[10px] font-bold text-zinc-550 uppercase tracking-widest px-1">Pipeline sequence</p>
              
              <div className="relative pl-4 border-l-2 border-zinc-800 space-y-5 ml-2.5">
                {activeWorkflow.steps.map((s, idx) => {
                  const isActive = idx === activeWorkflow.currentStepIndex;
                  const isCompleted = idx < activeWorkflow.currentStepIndex;
                  const isPending = idx > activeWorkflow.currentStepIndex;

                  // Evaluate distance
                  let distText = '';
                  if (isActive && currentGPS) {
                    if (s.startPoint) {
                      const dStart = getDistance(currentGPS.lat, currentGPS.lng, s.startPoint.lat, s.startPoint.lng);
                      if (s.endPoint && s.type === 'tunnel') {
                        const dEnd = getDistance(currentGPS.lat, currentGPS.lng, s.endPoint.lat, s.endPoint.lng);
                        distText = `A: ${Math.round(dStart)}m • B: ${Math.round(dEnd)}m`;
                      } else {
                        distText = `${Math.round(dStart)}m from trigger`;
                      }
                    }
                  }

                  return (
                    <div key={s.id} className="relative">
                      {/* Timeline Dot Indicator */}
                      <div className={`absolute -left-[25px] top-1 w-4.5 h-4.5 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${isCompleted ? 'bg-emerald-500 border-emerald-500 text-black' : isActive ? 'bg-zinc-950 border-emerald-400 scale-110 shadow-lg shadow-emerald-400/20' : 'bg-zinc-900 border-zinc-800'}`}>
                        {isCompleted && <Check size={10} strokeWidth={4} />}
                        {isActive && <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />}
                      </div>

                      <div className={`rounded-xl p-3 transition-colors ${isActive ? 'bg-zinc-900 border border-emerald-500/20' : 'opacity-50 bg-transparent'}`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500 block">Step {idx + 1} • {s.type.toUpperCase()}</span>
                            <span className="font-semibold text-xs text-white block mt-0.5">{s.name}</span>
                          </div>
                          
                          {isActive && (
                            <span className="text-[10px] font-mono select-none bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-md border border-emerald-500/20 animate-pulse">
                              Active
                            </span>
                          )}
                        </div>

                        {/* Additional status metrics for ongoing steps */}
                        {isActive && (
                          <div className="mt-2 text-[11px] font-mono space-y-1 text-zinc-400 border-t border-zinc-800/80 pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between">
                            <span className="text-zinc-500">{distText || 'Locating target...'}</span>
                            {s.type === 'loop' && (
                              <span className="font-bold bg-emerald-500/10 text-emerald-400 rounded px-1.5 py-0.5">
                                Lap {s.completedLaps} / {s.targetLoops} Completed
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Email automation indicator */}
            {activeWorkflow.emailAlertEnabled && activeWorkflow.emailAddress && (
              <div className="mt-6 flex items-center gap-2 text-[10px] text-zinc-400 bg-zinc-900 p-3 rounded-2xl border border-zinc-850">
                <Mail size={12} className="text-emerald-400" />
                <span>Timer reports will auto-email to <span className="underline font-medium text-zinc-250">{activeWorkflow.emailAddress}</span> immediately when done!</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* -------------------- CREATOR WIDGET -------------------- */}
      {isCreating ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/80 rounded-[2rem] p-6 shadow-sm space-y-6"
        >
          <div className="flex justify-between items-center border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div>
              <h2 className="font-bold text-zinc-900 dark:text-zinc-50">Build Custom Pipeline</h2>
              <p className="text-[11px] text-zinc-500">Create, stack, and automate custom trackers</p>
            </div>
            <button
              onClick={resetCreator}
              className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
              id="btn-cancel-creator"
            >
              Cancel
            </button>
          </div>

          <div className="space-y-4">
            {/* Workflow General Name/Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider block">Workflow Name</label>
                <input
                  type="text"
                  placeholder="e.g. My Morning Commute"
                  value={wfName}
                  onChange={(e) => setWfName(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-250/60 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-800 dark:text-white"
                  id="wf-name-input"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider block">Email Timing Reports</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEmailAlert(!emailAlert)}
                    className={`px-3.5 rounded-xl border text-[10px] font-semibold flex items-center gap-1.5 transition-colors ${emailAlert ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500/40 text-emerald-600 dark:text-emerald-400' : 'bg-transparent border-zinc-200 dark:border-zinc-850 text-zinc-400 dark:text-zinc-550'}`}
                  >
                    <Mail size={12} /> {emailAlert ? 'Enabled' : 'Disabled'}
                  </button>
                  <input
                    type="email"
                    placeholder="alula2006@gmail.com"
                    disabled={!emailAlert}
                    value={emailValue}
                    onChange={(e) => setEmailValue(e.target.value)}
                    className="flex-1 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-250/60 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-800 dark:text-white disabled:opacity-40 select-none"
                  />
                </div>
              </div>
            </div>

            {/* ----------------- STEP ASSEMBLER FORM ----------------- */}
            <div className="bg-zinc-50/70 dark:bg-zinc-900/40 border border-zinc-200/60 dark:border-zinc-800/60 rounded-2xl p-4.5 space-y-4">
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">Add Tracking Component</span>
              
              {/* Type Switcher */}
              <div className="flex gap-1.5 bg-zinc-200/55 dark:bg-zinc-850 p-1 rounded-xl">
                {[
                  { id: 'tunnel', label: 'Tunnel Entry', icon: Milestone },
                  { id: 'loop', label: 'Custom Loop', icon: RotateCw },
                  { id: 'a-to-b', label: 'Route A to B', icon: MapPin }
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStepType(t.id as any)}
                    className={`flex-1 py-2 text-[11px] font-semibold rounded-lg flex items-center justify-center gap-1 transition-all ${stepType === t.id ? 'bg-white dark:bg-zinc-900 shadow-sm text-zinc-950 dark:text-white' : 'text-zinc-550 dark:text-zinc-400'}`}
                  >
                    <t.icon size={12} strokeWidth={2.5} /> {t.label}
                  </button>
                ))}
              </div>

              {/* TUNNEL CREATION CONTROLS */}
              {stepType === 'tunnel' && (
                <div className="grid grid-cols-1 gap-2.5">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Select US Tunnel Location</label>
                  <select
                    value={selectedTunnelId}
                    onChange={(e) => setSelectedTunnelId(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-medium text-xs text-zinc-800 dark:text-zinc-250 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 px-3.5 py-2.5 cursor-pointer"
                  >
                    {US_TUNNELS.map(t => (
                      <option key={t.id} value={t.id}>{t.name} ({t.city.split(',')[0]})</option>
                    ))}
                  </select>
                </div>
              )}

              {/* LOOP CREATION CONTROLS */}
              {stepType === 'loop' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Loop Segment Name</label>
                      <input
                        type="text"
                        value={loopName}
                        onChange={(e) => setLoopName(e.target.value)}
                        className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-xl px-3 py-2 text-xs font-medium"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Target Loops Count</label>
                      <div className="flex items-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-1.5 py-1">
                        <button
                          type="button"
                          onClick={() => setLoopTarget(prev => Math.max(1, prev - 1))}
                          className="w-8 h-8 rounded-lg font-bold text-zinc-650 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                          -
                        </button>
                        <span className="flex-1 text-center font-mono font-bold text-xs">{loopTarget} Laps</span>
                        <button
                          type="button"
                          onClick={() => setLoopTarget(prev => prev + 1)}
                          className="w-8 h-8 rounded-lg font-bold text-zinc-650 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Loop Start Location</label>
                      {favorites.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] text-zinc-400 font-medium font-sans">Favorites:</span>
                          <select
                            onChange={(e) => {
                              const fav = favorites.find(f => f.id === e.target.value);
                              if (fav) {
                                setLoopStartPoint(fav.point);
                                setLoopStartAddress(fav.name);
                              }
                            }}
                            className="bg-transparent border-0 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 outline-none cursor-pointer"
                            defaultValue=""
                          >
                            <option value="" disabled>Snap to...</option>
                            {favorites.map(f => (
                              <option key={f.id} value={f.id}>{f.name}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <LocationMap
                      currentPos={currentGPS}
                      startPoint={loopStartPoint}
                      endPoint={null}
                      onSetStart={(lat, lng, address) => {
                        setLoopStartPoint({ lat, lng });
                        if (address) setLoopStartAddress(address);
                        else setLoopStartAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                      }}
                      onSetEnd={() => {}}
                    />

                    <div className="p-3 bg-white dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-xl flex flex-col gap-1 text-[11px]">
                      <span className="text-zinc-400 font-sans uppercase text-[9px] tracking-wider font-bold">📍 Active Loop Lap Trigger</span>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-800 dark:text-zinc-200 font-bold truncate pr-3">{loopStartAddress || 'Not Set (Drop pin or search above)'}</span>
                        {loopStartPoint && (
                          <span className="text-zinc-400 font-mono text-[10px] shrink-0 font-medium">
                            {loopStartPoint.lat.toFixed(5)}, {loopStartPoint.lng.toFixed(5)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* A TO B CREATION CONTROLS */}
              {stepType === 'a-to-b' && (
                <div className="space-y-4 pt-1">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Custom Route Name</label>
                    <input
                      type="text"
                      value={abRouteName}
                      onChange={(e) => setAbRouteName(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-xl px-3 py-2 text-xs font-medium"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Route Coordinates & course pins</label>
                      {favorites.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] text-zinc-400 font-medium font-sans">Snap Pins:</span>
                          <select
                            onChange={(e) => {
                              const [type, favId] = e.target.value.split(':');
                              const fav = favorites.find(f => f.id === favId);
                              if (fav) {
                                if (type === 'start') {
                                  setAbStartPoint(fav.point);
                                  setAbStartAddress(fav.name);
                                } else {
                                  setAbEndPoint(fav.point);
                                  setAbEndAddress(fav.name);
                                }
                              }
                            }}
                            className="bg-transparent border-0 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 outline-none cursor-pointer"
                            defaultValue=""
                          >
                            <option value="" disabled>Snap to...</option>
                            {favorites.map(f => (
                              <optgroup key={f.id} label={f.name}>
                                <option value={`start:${f.id}`}>📍 Set as Start</option>
                                <option value={`end:${f.id}`}>🏁 Set as Dest</option>
                              </optgroup>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <LocationMap
                      currentPos={currentGPS}
                      startPoint={abStartPoint}
                      endPoint={abEndPoint}
                      onSetStart={(lat, lng, address) => {
                        setAbStartPoint({ lat, lng });
                        if (address) setAbStartAddress(address);
                        else setAbStartAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                      }}
                      onSetEnd={(lat, lng, address) => {
                        setAbEndPoint({ lat, lng });
                        if (address) setAbEndAddress(address);
                        else setAbEndAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                      }}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-3 bg-white dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-xl flex flex-col gap-1">
                        <span className="text-zinc-400 font-sans uppercase text-[9px] tracking-wider font-bold">📍 Depart Start</span>
                        <span className="text-zinc-800 dark:text-zinc-200 font-bold truncate">{abStartAddress || 'Not Set'}</span>
                        {abStartPoint && (
                          <span className="text-zinc-400 font-mono text-[9px] font-medium leading-none mt-1">
                            {abStartPoint.lat.toFixed(5)}, {abStartPoint.lng.toFixed(5)}
                          </span>
                        )}
                      </div>
                      <div className="p-3 bg-white dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-xl flex flex-col gap-1">
                        <span className="text-zinc-400 font-sans uppercase text-[9px] tracking-wider font-bold">🏁 Arrive Dest</span>
                        <span className="text-zinc-800 dark:text-zinc-200 font-bold truncate">{abEndAddress || 'Not Set'}</span>
                        {abEndPoint && (
                          <span className="text-zinc-400 font-mono text-[9px] font-medium leading-none mt-1">
                            {abEndPoint.lat.toFixed(5)}, {abEndPoint.lng.toFixed(5)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Add trigger */}
              <button
                type="button"
                onClick={addStepToQueue}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5"
                id="btn-add-step-queue"
              >
                <Plus size={14} strokeWidth={2.5} /> Inject Component into Pipeline
              </button>
            </div>

            {/* ----------------- GRAPHICAL WORKFLOW TIMELINE ----------------- */}
            <div className="space-y-3.5">
              <div className="flex justify-between items-center px-1">
                <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-1">
                  <ListOrdered size={12} /> Pipeline Map ({steps.length} components)
                </span>
                {steps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSteps([])}
                    className="text-[10px] text-zinc-450 hover:text-red-500 font-semibold"
                    id="btn-clear-pipeline"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {steps.length === 0 ? (
                <div className="text-center py-10 bg-zinc-50 dark:bg-zinc-900/20 border border-dashed border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl">
                  <p className="text-xs font-medium text-zinc-500 leading-relaxed max-w-xs mx-auto">
                    Your automation pipeline is empty.<br/> Set up components from above to craft custom transit workflows.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {steps.map((st, i) => (
                    <div 
                      key={i}
                      className="flex items-center justify-between p-3.5 bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-150 dark:border-zinc-800/60 rounded-2xl text-xs hover:border-zinc-200 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-zinc-400 bg-zinc-200/60 dark:bg-zinc-800 h-6 w-6 rounded-lg flex items-center justify-center font-mono select-none">
                          {i + 1}
                        </span>
                        <div>
                          <p className="font-semibold text-zinc-805 dark:text-zinc-200">{st.name}</p>
                          {st.type === 'loop' ? (
                            <div className="flex items-center gap-1 mt-1 bg-zinc-200/50 dark:bg-zinc-900 border border-zinc-300/30 dark:border-zinc-800 rounded px-1.5 py-0.5 w-fit">
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...steps];
                                  updated[i].targetLoops = Math.max(1, (st.targetLoops || 1) - 1);
                                  setSteps(updated);
                                }}
                                className="text-zinc-400 hover:text-zinc-750 dark:hover:text-zinc-200 font-bold px-1 transition-colors cursor-pointer select-none"
                                title="Decrease loop laps"
                              >
                                -
                              </button>
                              <span className="font-extrabold text-[10px] text-purple-600 dark:text-purple-400 font-mono min-w-[32px] text-center select-none">
                                {st.targetLoops} laps
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...steps];
                                  updated[i].targetLoops = (st.targetLoops || 1) + 1;
                                  setSteps(updated);
                                }}
                                className="text-zinc-400 hover:text-zinc-750 dark:hover:text-zinc-200 font-bold px-1 transition-colors cursor-pointer select-none"
                                title="Increase loop laps"
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <p className="text-[10px] text-zinc-450 font-mono italic mt-0.5 animate-pulse">
                              Point to point trigger
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveStep(i, 'up')}
                          disabled={i === 0}
                          className="p-1.5 text-zinc-400 hover:text-zinc-800 dark:hover:text-white disabled:opacity-20 transition-all rounded"
                          title="Move Up"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStep(i, 'down')}
                          disabled={i === steps.length - 1}
                          className="p-1.5 text-zinc-400 hover:text-zinc-800 dark:hover:text-white disabled:opacity-20 transition-all rounded"
                          title="Move Down"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStepAtIndex(i)}
                          className="p-1.5 text-zinc-400 hover:text-red-500 transition-all rounded"
                          title="Delete Step"
                          id={`delete-step-btn-${i}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Editor Submission Action Bar */}
            <div className="flex gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={resetCreator}
                className="flex-1 py-3 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 rounded-xl font-bold text-xs transition-colors"
                id="btn-discard-workflow"
              >
                Cancel Setup
              </button>
              
              <button
                type="button"
                onClick={handleSaveWorkflow}
                disabled={isSendingConf}
                className="flex-1 py-3 bg-zinc-900 dark:bg-zinc-50 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 rounded-xl font-bold text-xs transition-transform transform active:scale-95 shadow-md flex items-center justify-center gap-1.5"
                id="btn-save-workflow"
              >
                {isSendingConf ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Transmitting Setup...
                  </>
                ) : (
                  <>
                    <Send size={13} /> Save & Deploy Automation
                  </>
                )}
              </button>
            </div>

          </div>
        </motion.div>
      ) : (
        <div className="space-y-4">
          
          {/* Header & Create Button */}
          <div className="flex justify-between items-center">
            <div>
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Wizards & Scripts</p>
              <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">Custom Automations</h2>
            </div>
            
            <button
              onClick={() => {
                setWfName('');
                setSteps([]);
                setIsCreating(true);
              }}
              className="bg-zinc-900 dark:bg-zinc-50 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
              id="btn-new-workflow"
            >
              <Plus size={14} strokeWidth={3} /> Create Pipeline
            </button>
          </div>

          {/* Workflow Catalog */}
          {workflows.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-zinc-900 border border-zinc-200/65 dark:border-zinc-800/80 rounded-[2.25rem] p-6 space-y-3.5">
              <div className="h-10 w-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-505 dark:text-emerald-400 rounded-2xl flex items-center justify-center mx-auto">
                <Sparkles size={18} className="fill-emerald-500/10" />
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-sm text-zinc-800 dark:text-zinc-200">No saved workflows</p>
                <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                  Design sequential tracking pipelines with tunnels, custom loop parameters, and email targets that auto-trigger on drive bypass.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {workflows.map(wf => {
                const isThisActive = activeWorkflowId === wf.id;

                return (
                  <motion.div
                    key={wf.id}
                    layoutId={`wf-card-${wf.id}`}
                    className="p-5 bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/80 rounded-[2rem] hover:border-zinc-300 dark:hover:border-zinc-700 transition-all shadow-sm space-y-4"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-zinc-850 dark:text-zinc-105 text-sm">{wf.name}</h4>
                        <p className="text-[10px] text-zinc-400 mt-1 font-mono uppercase tracking-wide">
                          {wf.steps.length} Sequence Components • {wf.emailAlertEnabled ? 'Auto Emailed' : 'No Email'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            removeWorkflow(wf.id);
                            showToast(`Workflow "${wf.name}" removed`);
                          }}
                          className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl transition-all border border-transparent"
                          id={`trash-workflow-${wf.id}`}
                        >
                          <Trash2 size={15} />
                        </button>

                        <button
                          onClick={() => isThisActive ? handleStopWorkflow() : handleTriggerWorkflow(wf)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm ${isThisActive ? 'bg-red-500 hover:bg-red-650 text-white shadow-red-500/10' : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/10'}`}
                          id={`trigger-workflow-${wf.id}`}
                        >
                          {isThisActive ? (
                            <>
                              <Square size={12} fill="currentColor" /> Suspended
                            </>
                          ) : (
                            <>
                              <Play size={12} fill="currentColor" /> Run Workflow
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Pipeline Sequence Steps Visual Representation in Catalog List */}
                    <div className="flex flex-wrap items-center gap-2 bg-zinc-50 dark:bg-gradient-to-br dark:from-zinc-900 dark:to-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-2xl p-3.5">
                      {wf.steps.map((st, i) => (
                        <div key={st.id} className="flex items-center gap-2">
                          <span className="flex items-center gap-1.5 bg-white dark:bg-zinc-800 px-2.5 py-1 rounded-lg border border-zinc-200/50 dark:border-zinc-700 font-medium text-[10px] text-zinc-650 dark:text-zinc-350 shadow-sm select-none">
                            {st.type === 'tunnel' && <Milestone size={10} className="text-blue-500" />}
                            {st.type === 'loop' && <RotateCw size={10} className="text-yellow-500" />}
                            {st.type === 'a-to-b' && <MapPin size={10} className="text-emerald-500" />}
                            <span>{st.name}</span>
                            {st.type === 'loop' && (
                              <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/50 dark:border-zinc-800 rounded px-1.5 py-0.5 ml-1 select-none">
                                {!isThisActive && (
                                  <button
                                    onClick={() => updateLoopTargetInSavedWorkflow(wf.id, st.id, -1)}
                                    className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-250 font-extrabold px-0.5 transition-colors cursor-pointer text-[10px]"
                                    title="Decrease target loops"
                                  >
                                    -
                                  </button>
                                )}
                                <span className="font-bold text-[9px] text-purple-600 dark:text-purple-400 font-mono">
                                  x{st.targetLoops}
                                </span>
                                {!isThisActive && (
                                  <button
                                    onClick={() => updateLoopTargetInSavedWorkflow(wf.id, st.id, 1)}
                                    className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-250 font-extrabold px-0.5 transition-colors cursor-pointer text-[10px]"
                                    title="Increase target loops"
                                  >
                                    +
                                  </button>
                                )}
                              </div>
                            )}
                          </span>
                          {i < wf.steps.length - 1 && (
                            <span className="text-zinc-350 dark:text-zinc-600 font-semibold text-[10px]">→</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

        </div>
      )}

    </div>
  );
}
