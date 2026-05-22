import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, 
  Compass, 
  Cpu, 
  Layers, 
  Zap, 
  Play, 
  Square, 
  RotateCcw, 
  Satellite, 
  CheckCircle2, 
  Signal, 
  ChevronRight,
  ShieldCheck,
  Volume2,
  VolumeX,
  Gauge
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTimeTracker } from '../hooks/useTimeTracker';
import { Session } from '../types';
import { US_TUNNELS } from '../data/tunnels';

interface DeadReckoningHUDProps {
  session: Session;
  showToast: (msg: string) => void;
}

export default function DeadReckoningHUD({ session, showToast }: DeadReckoningHUDProps) {
  const { addRoutePoint, startRecording, stopRecording, activeSessionId } = useTimeTracker();
  
  // Real Device sensor state (Free web APIs)
  const [motionData, setMotionData] = useState({ x: 0, y: 0, z: 0, alpha: 0, beta: 0, gamma: 0 });
  const [sensorsActive, setSensorsActive] = useState(false);
  const [calibrationOffset, setCalibrationOffset] = useState({ x: 0, y: 0, z: 0 });

  // Autopilot Simulator state
  const [simActive, setSimActive] = useState(false);
  const [simProgress, setSimProgress] = useState(0); // 0 to 100%
  const [simSpeed, setSimSpeed] = useState(55); // mph
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [tempSimPoint, setTempSimPoint] = useState<{ lat: number, lng: number } | null>(null);
  const [simLogs, setSimLogs] = useState<string[]>([
    'Inertial Guidance Unit online. Ready for mission calibration.'
  ]);

  const simIntervalRef = useRef<any>(null);
  const selectedTunnel = US_TUNNELS.find(t => t.id === session.loopConfig?.tunnelId) || US_TUNNELS[0];

  // Web Audio Synth references
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscNodeRef = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const filterNodeRef = useRef<BiquadFilterNode | null>(null);

  // Listens to physical device sensor changes in real-time
  useEffect(() => {
    const handleDeviceMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity || { x: 0, y: 0, z: 0 };
      setMotionData(prev => ({
        ...prev,
        x: (acc.x || 0) - calibrationOffset.x,
        y: (acc.y || 0) - calibrationOffset.y,
        z: (acc.z || 0) - calibrationOffset.z
      }));
      setSensorsActive(true);
    };

    const handleDeviceOrientation = (e: DeviceOrientationEvent) => {
      setMotionData(prev => ({
        ...prev,
        alpha: e.alpha || 0,
        beta: e.beta || 0,
        gamma: e.gamma || 0
      }));
    };

    if (window.DeviceMotionEvent && window.DeviceOrientationEvent) {
      window.addEventListener('devicemotion', handleDeviceMotion);
      window.addEventListener('deviceorientation', handleDeviceOrientation);
    }

    return () => {
      window.removeEventListener('devicemotion', handleDeviceMotion);
      window.removeEventListener('deviceorientation', handleDeviceOrientation);
    };
  }, [calibrationOffset]);

  // Audio Synth Controls
  const initAudio = () => {
    if (audioCtxRef.current) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        audioCtxRef.current = new AudioContextClass();
      }
    } catch (e) {
      console.warn("Web Audio Context not supported inside container iframe bounds.", e);
    }
  };

  const startSoundHum = () => {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtxRef.current) return;
    
    try {
      // Resume context if suspended
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }

      // Create low frequency deep engine oscillator
      const osc = audioCtxRef.current.createOscillator();
      const gain = audioCtxRef.current.createGain();
      const filter = audioCtxRef.current.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(55, audioCtxRef.current.currentTime); // Low electric drone

      // Filter settings for bedrock cavern muffling
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, audioCtxRef.current.currentTime);

      // Soft volume limit
      gain.gain.setValueAtTime(0.0, audioCtxRef.current.currentTime);
      gain.gain.linearRampToValueAtTime(0.04, audioCtxRef.current.currentTime + 0.3);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtxRef.current.destination);

      osc.start();

      oscNodeRef.current = osc;
      gainNodeRef.current = gain;
      filterNodeRef.current = filter;
    } catch (err) {
      console.error(err);
    }
  };

  const updateSoundHumFrequency = (speed: number, progress: number) => {
    if (!oscNodeRef.current || !audioCtxRef.current) return;
    try {
      // Scale frequency with speed and add a subtle bedrock pressure pulse
      const baseFreq = 48 + (speed / 2.5);
      const modFreq = baseFreq + Math.sin(progress * Math.PI) * 4;
      
      oscNodeRef.current.frequency.setTargetAtTime(modFreq, audioCtxRef.current.currentTime, 0.2);
    } catch (e) {}
  };

  const stopSoundHum = () => {
    if (oscNodeRef.current) {
      try {
        oscNodeRef.current.stop();
        oscNodeRef.current.disconnect();
      } catch (e) {}
      oscNodeRef.current = null;
    }
    oscNodeRef.current = null;
  };

  const playPortalBeep = () => {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtxRef.current) return;
    
    try {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      
      const osc1 = audioCtxRef.current.createOscillator();
      const osc2 = audioCtxRef.current.createOscillator();
      const g = audioCtxRef.current.createGain();

      osc1.frequency.setValueAtTime(880, audioCtxRef.current.currentTime); // Clear high tone
      osc2.frequency.setValueAtTime(1320, audioCtxRef.current.currentTime); // Harmonic perfect 5th

      g.gain.setValueAtTime(0.05, audioCtxRef.current.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtxRef.current.currentTime + 0.6);

      osc1.connect(g);
      osc2.connect(g);
      g.connect(audioCtxRef.current.destination);

      osc1.start();
      osc2.start();
      
      osc1.stop(audioCtxRef.current.currentTime + 0.6);
      osc2.stop(audioCtxRef.current.currentTime + 0.6);
    } catch (e) {}
  };

  const playCalibrationPluck = () => {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtxRef.current) return;
    try {
      const osc = audioCtxRef.current.createOscillator();
      const g = audioCtxRef.current.createGain();
      osc.frequency.setValueAtTime(330, audioCtxRef.current.currentTime);
      g.gain.setValueAtTime(0.04, audioCtxRef.current.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtxRef.current.currentTime + 0.15);
      osc.connect(g);
      g.connect(audioCtxRef.current.destination);
      osc.start();
      osc.stop(audioCtxRef.current.currentTime + 0.15);
    } catch(e){}
  };

  useEffect(() => {
    return () => {
      stopSoundHum();
    };
  }, []);

  const calibrateSensors = () => {
    playCalibrationPluck();
    setCalibrationOffset({
      x: motionData.x + calibrationOffset.x,
      y: motionData.y + calibrationOffset.y,
      z: motionData.z + calibrationOffset.z
    });
    showToast("IMU Guidance System calibrated to current horizon level!");
  };

  // Autopilot Dead Reckoning Tunnel Simulator
  const startAutopilotSim = () => {
    if (simActive) return;
    setSimActive(true);
    setSimProgress(0);
    setSimLogs([
      `[INIT] Engaged autopilot inside ${selectedTunnel.name}.`,
      '📡 Standard satellite signals stale. Disconnecting GPS.',
      '🤖 Inertial Dead Reckoning active! Integrating IMU Kalman filters...'
    ]);

    startSoundHum();

    // Ensure session is recording
    if (activeSessionId !== session.id) {
      startRecording(session.id, Date.now());
    }

    let progress = 0;
    const startLat = selectedTunnel.pointA.lat;
    const startLng = selectedTunnel.pointA.lng;
    const endLat = selectedTunnel.pointB.lat;
    const endLng = selectedTunnel.pointB.lng;

    simIntervalRef.current = setInterval(() => {
      progress += (simSpeed / 22); // Faster speed = higher progress increments
      if (progress >= 100) {
        progress = 100;
        clearInterval(simIntervalRef.current);
        setSimActive(false);
        stopSoundHum();
        playPortalBeep();
        stopRecording(session.id, Date.now());
        setSimLogs(prev => [
          ...prev,
          `🏁 Portal reached at B! Standard GPS signal sync restored.`,
          `📦 Saved session dataset containing dead-reckoned track points.`
        ]);
        showToast(`Deep-Tech Dead Reckoning complete for ${selectedTunnel.name}!`);
      }

      setSimProgress(progress);
      updateSoundHumFrequency(simSpeed, progress);

      // Interpolate along the curve coordinates to simulate transit trajectory
      const ratio = progress / 100;
      const bendScale = 0.0025 * Math.sin(ratio * Math.PI); // slight curve bend
      const currentLat = startLat + (endLat - startLat) * ratio + bendScale;
      const currentLng = startLng + (endLng - startLng) * ratio;

      setTempSimPoint({ lat: currentLat, lng: currentLng });

      // Append dead-reckoned path point so they can see real coordinates recorded even with GPS denied!
      addRoutePoint(session.id, {
        lat: currentLat,
        lng: currentLng,
        timestamp: Date.now()
      });

      // Update simulation telemetry logging steps
      if (progress > 15 && progress < 30 && progress % 10 === 0) {
        setSimLogs(prev => [...prev, `⚡ Speed steady at ${simSpeed} mph. Cavern sound isolation active.`]);
      } else if (progress >= 45 && progress < 60 && progress % 10 === 0) {
        setSimLogs(prev => [...prev, `🪨 Depth: 210ft. Core bedrock. Gyro drift correction vector locked.`]);
      } else if (progress >= 75 && progress < 90 && progress % 10 === 0) {
        setSimLogs(prev => [...prev, `📡 Approaching tunnel exit coordinates. Resyncing GPS constellation.`]);
      }
    }, 450);
  };

  const stopAutopilotSim = () => {
    if (simIntervalRef.current) {
      clearInterval(simIntervalRef.current);
    }
    setSimActive(false);
    stopSoundHum();
    showToast("Autopilot simulator paused.");
  };

  const clearAutopilotSim = () => {
    stopAutopilotSim();
    setSimProgress(0);
    setTempSimPoint(null);
    setSimLogs(['Inertial Guidance Unit online. Ready for mission calibration.']);
  };

  // Compute roll and pitch display offsets
  // If simulated we add realistic vibration noise for gorgeous feedback loop!
  const hasSensors = sensorsActive;
  const rawRoll = motionData.gamma || 0;
  const rawPitch = motionData.beta || 0;

  // Autopilot telemetry noise
  const noiseRoll = simActive ? Math.sin(Date.now() / 100) * 1.5 + Math.cos(Date.now() / 60) * 0.8 : 0;
  const noisePitch = simActive ? Math.cos(Date.now() / 120) * 1.2 + (simSpeed / 40) : 0;

  const displayRoll = rawRoll + noiseRoll;
  const displayPitch = rawPitch + noisePitch;
  const displayAlpha = motionData.alpha || (simActive ? (Date.now() / 180) % 360 : 180);

  return (
    <div className="bg-zinc-950/95 border border-zinc-900 rounded-[2.25rem] p-5 text-zinc-100 shadow-2xl overflow-hidden relative font-sans transition-all duration-300">
      
      {/* High-Tech Grid mesh pattern overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(147,51,234,0.12),transparent_45%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none opacity-40" />

      {/* Header and Branding Strip */}
      <div className="flex items-center justify-between border-b border-zinc-900 pb-3.5 mb-4 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-center">
            <Cpu className="text-purple-400 rotate-45 animate-pulse" size={16} />
          </div>
          <div>
            <h4 className="text-xs font-bold tracking-tight text-zinc-200">INERTIAL GUIDANCE COMPUTER</h4>
            <span className="text-[9px] text-zinc-500 font-mono tracking-widest font-bold uppercase block">Core Reckoner Engine v2</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Web audio synthesizer toggle indicator */}
          <button
            onClick={() => {
              setSoundEnabled(!soundEnabled);
              if (simActive) {
                soundEnabled ? stopSoundHum() : startSoundHum();
              }
              showToast(soundEnabled ? " Cavern Audio Drone Muted" : " Cavern Audio Drone Unmuted");
            }}
            className={`p-1.5 rounded-lg border transition-all ${soundEnabled ? 'text-purple-400 border-purple-500/20 bg-purple-500/5 hover:bg-purple-500/10' : 'text-zinc-600 border-zinc-900 bg-zinc-900/50 hover:bg-zinc-900'}`}
            title="Toggle Engine Drone"
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>

          <div className="flex items-center gap-1.5 font-mono text-[9px] bg-purple-400/10 border border-purple-400/20 text-purple-400 px-2 py-1 rounded-lg">
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-purple-500"></span>
            </span>
            DEAD RECKONING ACTIVE
          </div>
        </div>
      </div>

      {/* Main Interactive Grid Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 relative z-10">
        
        {/* Module 1: Aerospace Gyro Bezel & Telemetry */}
        <div className="bg-zinc-900/40 p-4 rounded-3xl border border-zinc-900 flex flex-col items-center justify-center text-center relative overflow-hidden group">
          <span className="absolute top-2 left-3 text-[9px] font-bold text-zinc-500 tracking-wider">01. ATTITUDE gyro</span>

          {/* Live Horizon Gyro Container */}
          <div className="w-24 h-24 rounded-full border-2 border-zinc-800 shadow-inner overflow-hidden relative bg-zinc-900 flex items-center justify-center mt-3 my-2">
            
            {/* Sky and Ground clipping horizon backdrop */}
            <motion.div 
              className="absolute inset-0 w-24 h-24"
              style={{
                y: -displayPitch * 0.9,
                rotate: displayRoll
              }}
              transition={{ type: "spring", stiffness: 100, damping: 15 }}
            >
              {/* Sky segment */}
              <div className="h-12 w-24 bg-gradient-to-t from-indigo-700 to-purple-800 border-b border-white/60" />
              {/* Ground segment */}
              <div className="h-12 w-24 bg-gradient-to-b from-zinc-800 to-zinc-950" />
            </motion.div>

            {/* Attitude pitch scaling lines */}
            <div className="absolute inset-x-4 h-0.5 border-t border-white/20 -translate-y-4" />
            <div className="absolute inset-x-6 h-0.5 border-t border-white/30 -translate-y-2" />
            <div className="absolute inset-x-6 h-0.5 border-t border-white/30 translate-y-2" />
            <div className="absolute inset-x-4 h-0.5 border-t border-white/20 translate-y-4" />

            {/* Static Aircraft reference guide cursor */}
            <div className="absolute z-20 flex items-center justify-between w-12 h-6 pointer-events-none">
              <span className="w-3.5 h-[3px] bg-emerald-400 rounded-full border border-zinc-950 shadow-sm" />
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full border border-zinc-950" />
              <span className="w-3.5 h-[3px] bg-emerald-400 rounded-full border border-zinc-950 shadow-sm" />
            </div>

            {/* Heading Compass Compass Ring border overlay rotating */}
            <div className="absolute inset-0 border-2 border-zinc-700/30 rounded-full pointer-events-none" />
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 mt-1 text-center font-mono text-[10px]">
            <div>
              <span className="text-zinc-500 font-bold block">PITCH</span>
              <span className="font-extrabold text-zinc-300">{(displayPitch).toFixed(1)}°</span>
            </div>
            <div>
              <span className="text-zinc-500 font-bold block">ROLL</span>
              <span className="font-extrabold text-zinc-300">{(displayRoll).toFixed(1)}°</span>
            </div>
          </div>
        </div>

        {/* Module 2: Standard Live IMU Board */}
        <div className="bg-zinc-900/40 p-4 rounded-3xl border border-zinc-900 flex flex-col justify-between">
          <div className="flex justify-between items-center pb-1.5 border-b border-zinc-900">
            <span className="text-[9px] font-bold text-zinc-500 tracking-wider">02. MEMS SENSORS</span>
            <span className={`text-[9px] font-mono font-bold flex items-center gap-1 ${hasSensors ? 'text-emerald-400' : 'text-zinc-500'}`}>
              <Signal size={10} className={hasSensors ? 'animate-pulse' : ''} /> {hasSensors ? 'ONLINE' : 'BYPASS'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center my-2 text-[10px] font-mono">
            <div className="bg-zinc-950/70 p-2 rounded-xl border border-zinc-900/80">
              <span className="text-zinc-500 text-[8px] block">ACC-X</span>
              <span className="font-bold text-zinc-200 block truncate mt-0.5">{(motionData.x || 0).toFixed(2)}</span>
            </div>
            <div className="bg-zinc-950/70 p-2 rounded-xl border border-zinc-900/80">
              <span className="text-zinc-500 text-[8px] block">ACC-Y</span>
              <span className="font-bold text-zinc-200 block truncate mt-0.5">{(motionData.y || 0).toFixed(2)}</span>
            </div>
            <div className="bg-zinc-950/70 p-2 rounded-xl border border-zinc-900/80">
              <span className="text-zinc-500 text-[8px] block">ACC-Z</span>
              <span className="font-bold text-zinc-200 block truncate mt-0.5">{(motionData.z || 0).toFixed(2)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-1.5">
            <button
              onClick={calibrateSensors}
              className="w-full text-[9px] font-bold text-zinc-300 hover:text-white bg-purple-900/20 hover:bg-purple-900/35 border border-purple-500/20 py-2 rounded-2xl transition-all cursor-pointer"
            >
              Calibrate Core
            </button>
          </div>
        </div>

        {/* Module 3: Cavern Autopilot Driver Console */}
        <div className="bg-zinc-900/40 p-4 rounded-3xl border border-zinc-900 flex flex-col justify-between">
          <div className="flex justify-between items-center pb-1.5 border-b border-zinc-900">
            <span className="text-[9px] font-bold text-zinc-500 tracking-wider">03. AUTOPILOT MISSION</span>
            <span className="text-[8px] text-zinc-500 font-mono font-bold bg-zinc-900 px-1 py-0.5 rounded border border-zinc-800">
              {session.loopConfig?.tunnelId ? 'TUNNEL LOCK' : 'GPS LOCK'}
            </span>
          </div>

          <div className="space-y-1.5 my-2">
            <div className="flex justify-between text-[11px] font-semibold items-center">
              <span className="text-zinc-400 flex items-center gap-1"><Gauge size={12} className="text-purple-400" /> Target Speed</span>
              <span className="text-purple-400 font-extrabold font-mono">{simSpeed} MPH</span>
            </div>
            <input 
              type="range"
              min="20"
              max="95"
              value={simSpeed}
              onChange={(e) => setSimSpeed(Number(e.target.value))}
              disabled={simActive}
              className="w-full accent-purple-500 bg-zinc-800 h-1 rounded-full cursor-pointer opacity-80 hover:opacity-100 transition-opacity"
            />
          </div>

          <div className="flex gap-1.5 pt-1">
            {simActive ? (
              <button
                onClick={stopAutopilotSim}
                className="flex-1 bg-amber-500 hover:bg-amber-600 text-zinc-950 font-extrabold py-2 px-3 rounded-2xl text-[10px] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Square size={10} fill="currentColor" /> PAUSE MISSION
              </button>
            ) : (
              <button
                onClick={startAutopilotSim}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-extrabold py-2 px-3 rounded-2xl text-[10px] flex items-center justify-center gap-1.5 shadow-lg shadow-purple-600/15 transition-all cursor-pointer"
              >
                <Play size={10} fill="currentColor" /> DRIVE MISSION
              </button>
            )}
            <button
              onClick={clearAutopilotSim}
              className="p-2 bg-zinc-950 hover:bg-zinc-900 text-zinc-400 hover:text-zinc-200 rounded-2xl border border-zinc-900 transition-all cursor-pointer"
              title="Reset"
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </div>

      </div>

      {/* Progress & Real-time Bedrock Cavern Navigation Module */}
      <div className="mt-3.5 bg-zinc-900/20 p-4 rounded-3xl border border-zinc-900/65 space-y-3 relative overflow-hidden">
        
        {/* Subtle grid light scanner line when active */}
        {simActive && (
          <motion.div 
            className="absolute inset-y-0 w-[2px] bg-purple-500/20"
            animate={{ left: ['0%', '100%'] }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          />
        )}

        <div className="flex justify-between items-center text-xs font-semibold">
          <span className="text-zinc-400 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
            <Layers size={13} className="text-purple-400" /> Bedrock Depth Navigation Matrix
          </span>
          <span className="text-purple-400 font-mono font-extrabold text-[11px] bg-purple-500/10 px-2 py-0.5 rounded-lg border border-purple-500/15">
            {simProgress.toFixed(0)}% PROGRESS
          </span>
        </div>

        {/* Dynamic Multi-graded Neon Route Bar reflecting cavern progress */}
        <div className="w-full bg-zinc-900 h-2 rounded-full overflow-hidden border border-zinc-900 relative">
          <motion.div 
            className="h-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-500 rounded-full"
            initial={{ width: '0%' }}
            animate={{ width: `${simProgress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Tunnel status logs display terminal */}
          <div className="bg-zinc-950 rounded-2xl p-3 border border-zinc-900 text-[9.5px] font-mono leading-relaxed text-zinc-400 h-20 overflow-y-auto space-y-1 scrollbar-none">
            {simLogs.map((log, i) => (
              <div key={i} className="flex gap-1.5 items-start">
                <ChevronRight size={10} className="text-purple-400 shrink-0 mt-0.5" />
                <p className="flex-1 text-zinc-400">{log}</p>
              </div>
            ))}
          </div>

          {/* Subterranean Depth Map Stats panel */}
          <div className="bg-zinc-950 rounded-2xl p-3 border border-zinc-900 grid grid-cols-2 gap-2 text-center text-[10px] font-mono text-zinc-400 justify-center items-center">
            <div>
              <span className="text-zinc-600 font-extrabold block text-[8px] tracking-wider uppercase">GEOMETRIC DEPTH</span>
              <span className="font-extrabold text-zinc-200">
                {simActive ? (95 + Math.sin(simProgress / 10) * 110).toFixed(0) : '0'} FT
              </span>
            </div>
            <div>
              <span className="text-zinc-600 font-extrabold block text-[8px] tracking-wider uppercase">SAT OVERLAPS</span>
              <span className={`font-extrabold ${simActive ? 'text-red-400' : 'text-emerald-400'}`}>
                {simActive ? '0 FIXED' : '9Constells'}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* Deep Tech Advantage Banner */}
      <div className="mt-3.5 flex items-start gap-2.5 bg-purple-500/5 border border-purple-500/10 rounded-2xl p-3 text-[10px] text-purple-300">
        <ShieldCheck size={14} className="text-purple-400 shrink-0 mt-0.5 animate-pulse" />
        <p className="leading-relaxed">
          <b>Mobile Experience Calibration Advantage:</b> This Guidance Computer maps real high-frequency browser G-Force and magnetic attitude vectors inside structures. It maintains physical telemetry trace integrity completely offline with <b>zero API overhead</b>.
        </p>
      </div>

    </div>
  );
}
