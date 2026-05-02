import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, Crosshair, PauseCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { Session } from '../types';
import { cn } from '../lib/utils';
import { useTimeTracker } from '../hooks/useTimeTracker';
import LocationMap from './LocationMap';
import { US_TUNNELS } from '../data/tunnels';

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

const ENTRY_RADIUS = 30;
const EXIT_RADIUS = 50;

interface LocationTrackerProps {
  session: Session;
  showToast: (msg: string) => void;
  activeSessionId: string | null;
}

export default function LocationTracker({ session, showToast, activeSessionId }: LocationTrackerProps) {
  const { updateLoopConfig, startRecording, stopRecording, favorites, addFavorite } = useTimeTracker();
  
  const [currentPos, setCurrentPos] = useState<{lat: number, lng: number, acc: number} | null>(null);
  const [status, setStatus] = useState<string>('Idle');
  const [isSavingFavorite, setIsSavingFavorite] = useState(false);
  const [favoriteName, setFavoriteName] = useState('');
  
  const wakeLockRef = useRef<any>(null);

  const requestWakeLock = async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        console.log('Screen Wake Lock active');
        
        wakeLockRef.current.addEventListener('release', () => {
          console.log('Screen Wake Lock released');
        });
      }
    } catch (err) {
      console.warn(`Wake Lock not available or disallowed: ${err}`);
    }
  };

  const releaseWakeLock = async () => {
    if (wakeLockRef.current !== null) {
      await wakeLockRef.current.release();
      wakeLockRef.current = null;
    }
  };

  const stateRef = useRef({
    config: session.loopConfig || { enabled: false },
    activeSessionId,
    startRecording,
    stopRecording,
    showToast,
    nearStart: false,
    nearEnd: false,
    targetEnd: null as 'A' | 'B' | null,
  });

  useEffect(() => {
    stateRef.current = {
      ...stateRef.current,
      config: session.loopConfig || { enabled: false },
      activeSessionId,
      startRecording,
      stopRecording,
      showToast
    };
  }, [session.loopConfig, activeSessionId, startRecording, stopRecording, showToast]);

  useEffect(() => {
    let watchId: number;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && session.loopConfig?.enabled) {
        requestWakeLock();
      }
    };

    if (!session.loopConfig?.enabled) {
      setCurrentPos(null);
      setStatus('Disabled');
      releaseWakeLock();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      return;
    }

    setStatus('Locating...');
    requestWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = pos.coords.accuracy;
        setCurrentPos({ lat, lng, acc });

        const st = stateRef.current;
        const conf = st.config;
        
        let dStart = null;
        let dEnd = null;

        if (conf.startPoint) dStart = getDistance(lat, lng, conf.startPoint.lat, conf.startPoint.lng);
        if (conf.endPoint) dEnd = getDistance(lat, lng, conf.endPoint.lat, conf.endPoint.lng);

        if (conf.mode === 'tunnel' && conf.startPoint && conf.endPoint) {
           const dA = dStart!;
           const dB = dEnd!;
           setStatus(`Tunnel Tracking... (A: ${Math.round(dA)}m, B: ${Math.round(dB)}m)`);

           if (!st.activeSessionId) {
             // Not tracking, looking for entry
             if (dA < ENTRY_RADIUS && !st.nearStart) {
               st.nearStart = true;
               st.targetEnd = 'B';
               st.startRecording(session.id, Date.now());
               st.showToast("Tunnel Mode: Entered via Point A, started recording.");
             } else if (dB < ENTRY_RADIUS && !st.nearEnd) {
               st.nearEnd = true;
               st.targetEnd = 'A';
               st.startRecording(session.id, Date.now());
               st.showToast("Tunnel Mode: Entered via Point B, started recording.");
             }
             
             if (dA > EXIT_RADIUS) st.nearStart = false;
             if (dB > EXIT_RADIUS) st.nearEnd = false;
           } else {
             // Currently tracking, looking for our target exit
             if (st.targetEnd === 'B' && dB < ENTRY_RADIUS) {
               st.stopRecording(session.id, Date.now());
               st.showToast("Tunnel Mode: Exited at Point B, recording stopped!");
               st.targetEnd = null;
             } else if (st.targetEnd === 'A' && dA < ENTRY_RADIUS) {
               st.stopRecording(session.id, Date.now());
               st.showToast("Tunnel Mode: Exited at Point A, recording stopped!");
               st.targetEnd = null;
             }
           }
        } else {
          if (conf.startPoint) {
            setStatus(`Tracking... (${Math.round(dStart!)}m from start)`);
          } else {
            setStatus('Tracking... (No points set)');
          }

          if (conf.startPoint && dStart !== null) {
            if (dStart < ENTRY_RADIUS && !st.nearStart) {
              // ENTERED START POINT
              st.nearStart = true;
              if (st.activeSessionId === session.id) {
                // We are recording. If loop mode, log a lap.
                if (conf.mode === 'loop') {
                  // Determine how many loops
                  const targetLoops = conf.targetLoops;
                  const currentLoops = session.autoRecords ? session.autoRecords.length : 0;
                  st.stopRecording(session.id, Date.now());
                  
                  if (targetLoops && currentLoops + 1 >= targetLoops) {
                    st.showToast(`Auto-Loop: Reached target laps (${targetLoops})! Stopped.`);
                  } else {
                    setTimeout(() => st.startRecording(session.id, Date.now()), 50);
                    st.showToast("Auto-Loop: Logged lap!");
                  }
                }
              } else if (!st.activeSessionId) {
                 // Not recording, start
                 st.startRecording(session.id, Date.now());
                 if (conf.mode === 'loop') {
                   st.showToast("Auto-Loop: Started recording lap");
                 } else {
                   st.showToast("A to B: Started recording");
                 }
              }
            } else if (dStart > EXIT_RADIUS && st.nearStart) {
              // EXITED START POINT
              st.nearStart = false;
            }
          }

          if (conf.mode === 'a-to-b' && conf.endPoint) {
            if (dEnd !== null && dEnd < ENTRY_RADIUS && !st.nearEnd) {
               st.nearEnd = true;
               if (st.activeSessionId === session.id) {
                 st.stopRecording(session.id, Date.now());
                 st.showToast("Destination reached! Recording stopped.");
               }
            } else if (dEnd !== null && dEnd > EXIT_RADIUS && st.nearEnd) {
               st.nearEnd = false;
            }
          }
        }
      },
      (err) => {
        setStatus(`Error: ${err.message}`);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      releaseWakeLock();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [session.loopConfig?.enabled, session.id]);

  const toggleEnabled = () => {
    updateLoopConfig(session.id, { enabled: !(session.loopConfig?.enabled || false) });
  };

  const setStartPoint = () => {
    if (!currentPos) {
        showToast("Waiting for GPS...");
        return;
    }
    updateLoopConfig(session.id, { 
      startPoint: { lat: currentPos.lat, lng: currentPos.lng, accuracy: currentPos.acc },
      enabled: true
    });
    
    // STRICT REQUIREMENT: Immediately start the first L1 loop when Set Start Line is pressed
    if (stateRef.current.activeSessionId !== session.id) {
      startRecording(session.id, Date.now());
    } else {
      stopRecording(session.id, Date.now());
      setTimeout(() => startRecording(session.id, Date.now()), 50);
    }
    
    // Mark that we are currently at the start point so the GPS watcher doesn't double-trigger
    stateRef.current.nearStart = true;
    showToast("Start line set & Loop started!");
  };

    const setEndPoint = () => {
    if (!currentPos) {
        showToast("Waiting for GPS...");
        return;
    }
    updateLoopConfig(session.id, { 
      endPoint: { lat: currentPos.lat, lng: currentPos.lng, accuracy: currentPos.acc },
      enabled: true
    });
    showToast("End point set");
  };

  const toggleMap = () => {
    updateLoopConfig(session.id, { showMap: !(session.loopConfig?.showMap) });
  };

  const config = session.loopConfig || { enabled: false };
  const hasStart = !!config.startPoint;
  const hasEnd = !!config.endPoint;
  const showMap = config.showMap !== false; // Default to true if not set

  return (
    <div className="mt-5 border-t border-zinc-100 dark:border-zinc-800/80 pt-5 transition-colors duration-300">
        <div className="flex items-center justify-between mb-3 shadow-sm bg-zinc-50 dark:bg-zinc-800/50 rounded-xl p-3 border border-zinc-200/50 dark:border-zinc-700/50">
            <div className="flex items-center gap-2">
                <Navigation size={18} className={config.enabled ? "text-blue-500" : "text-zinc-400"} />
                <div>
                   <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-100 leading-tight">Auto Loop Tracker</h4>
                   <p className="text-[11px] text-zinc-500 font-medium leading-tight mt-0.5">{status}</p>
                </div>
            </div>
            <div className="flex items-center gap-3">
              {config.enabled && (
                <button 
                  onClick={toggleMap}
                  className={cn(
                    "p-1.5 rounded-lg transition-colors border",
                    showMap 
                      ? "bg-zinc-200 dark:bg-zinc-700 border-zinc-300 dark:border-zinc-600 text-zinc-800 dark:text-zinc-200" 
                      : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300"
                  )}
                  title={showMap ? "Hide Map" : "Show Map"}
                >
                  <MapPin size={14} />
                </button>
              )}
              <button 
                 onClick={toggleEnabled}
                 className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.enabled ? 'bg-blue-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
              >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${config.enabled ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
        </div>

        {config.enabled && (
             <motion.div initial={{opacity: 0, height: 0}} animate={{opacity: 1, height: 'auto'}} className="space-y-3 pt-2">
               
               {!config.mode ? (
                  <div className="flex flex-col gap-2 p-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl">
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1 text-center">Select Tracking Mode</p>
                      <div className="flex flex-wrap gap-2">
                          <button 
                              onClick={() => updateLoopConfig(session.id, { mode: 'loop' })}
                              className="flex-1 min-w-[30%] py-2.5 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 border border-blue-200 dark:border-blue-500/30 rounded-lg text-sm font-medium transition-colors"
                          >
                              🔄 Loop
                          </button>
                          <button 
                              onClick={() => updateLoopConfig(session.id, { mode: 'a-to-b' })}
                              className="flex-1 min-w-[30%] py-2.5 bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-500/20 border border-amber-200 dark:border-amber-500/30 rounded-lg text-sm font-medium transition-colors"
                          >
                              ➡️ A to B
                          </button>
                          <button 
                              onClick={() => updateLoopConfig(session.id, { mode: 'tunnel' })}
                              className="flex-1 min-w-[30%] py-2.5 bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-500/20 border border-purple-200 dark:border-purple-500/30 rounded-lg text-sm font-medium transition-colors"
                          >
                              🚇 Tunnel
                          </button>
                      </div>
                  </div>
               ) : (
                  <>
                    <div className="flex justify-between items-center px-1">
                      <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                         {config.mode === 'loop' ? 'Loop Tracking' : config.mode === 'a-to-b' ? 'A to B Tracking' : 'Tunnel Tracking'}
                      </span>
                      <button 
                         onClick={() => updateLoopConfig(session.id, { mode: undefined, startPoint: undefined, endPoint: undefined, targetLoops: undefined })} 
                         className="text-xs text-blue-500 hover:underline"
                      >
                         Change Mode
                      </button>
                    </div>

                    {config.mode === 'tunnel' ? (
                        <div className="flex flex-col gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
                           <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Select Tunnel</label>
                           <select 
                               className="w-full px-3 py-2 border border-zinc-200 dark:border-zinc-700 rounded-lg text-sm bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 outline-none focus:ring-2 focus:ring-purple-500"
                               value={config.tunnelId || ''}
                               onChange={(e) => {
                                   const tunnelId = e.target.value;
                                   const tunnel = US_TUNNELS.find(t => t.id === tunnelId);
                                   if (tunnel) {
                                       updateLoopConfig(session.id, {
                                           tunnelId,
                                           startPoint: tunnel.pointA,
                                           endPoint: tunnel.pointB
                                       });
                                   } else {
                                       updateLoopConfig(session.id, { tunnelId: undefined, startPoint: undefined, endPoint: undefined });
                                   }
                               }}
                           >
                               <option value="">-- Choose a tunnel --</option>
                               {US_TUNNELS.map(t => (
                                   <option key={t.id} value={t.id}>{t.name} ({t.city})</option>
                               ))}
                           </select>
                           {config.startPoint && config.endPoint && (
                               <div className="text-xs text-zinc-500 mt-1">
                                   Tracking will automatically start when you enter <b>either</b> end of the tunnel, and stop when you exit.
                               </div>
                           )}
                        </div>
                    ) : (
                        <>
                            {showMap && (
                              <LocationMap
                                  currentPos={currentPos}
                                  startPoint={config.startPoint || null}
                                  endPoint={config.mode === 'a-to-b' ? (config.endPoint || null) : null}
                                  onSetStart={(lat, lng) => {
                                    updateLoopConfig(session.id, { startPoint: { lat, lng }});
                                    showToast("Start point set");
                                  }}
                                  onSetEnd={(lat, lng) => {
                                    if (config.mode === 'a-to-b') {
                                      updateLoopConfig(session.id, { endPoint: { lat, lng } });
                                      showToast("End point set");
                                    } else {
                                      showToast("End points are not used in Loop mode");
                                    }
                                  }}
                              />
                            )}

                            <div className="flex flex-col gap-2">
                                <div className="flex gap-2">
                                  <button 
                                    onClick={setStartPoint}
                                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-zinc-50 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 rounded-xl font-medium transition-colors text-sm"
                                  >
                                    <MapPin size={16} />
                                    <span>Set {config.mode === 'loop' ? 'Loop Line' : 'Start Point'} Here</span>
                                  </button>
                                  
                                  {config.mode === 'a-to-b' && (
                                    <button 
                                      onClick={setEndPoint}
                                      className="flex-1 flex items-center justify-center gap-2 py-3 bg-zinc-50 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 rounded-xl font-medium transition-colors text-sm"
                                    >
                                      <MapPin size={16} />
                                      <span>Set End Point Here</span>
                                    </button>
                                  )}
                                </div>
                                {config.mode === 'loop' && currentPos && !config.startPoint && (
                                    <button 
                                       onClick={() => setIsSavingFavorite(!isSavingFavorite)}
                                       className="text-xs text-purple-600 dark:text-purple-400 font-medium underline mt-1 text-center"
                                    >
                                        Save current location to Favorites
                                    </button>
                                )}
                                {isSavingFavorite && (
                                    <div className="flex gap-2 mt-2">
                                        <input 
                                           autoFocus
                                           placeholder="Name your favorite..."
                                           value={favoriteName}
                                           onChange={e => setFavoriteName(e.target.value)}
                                           className="flex-1 px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 focus:ring-2 outline-none"
                                        />
                                        <button 
                                           onClick={() => {
                                               if (favoriteName && currentPos) {
                                                   addFavorite(favoriteName, currentPos.lat, currentPos.lng);
                                                   setFavoriteName('');
                                                   setIsSavingFavorite(false);
                                                   showToast("Favorite point saved!");
                                               }
                                           }}
                                           className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium"
                                        >
                                           Save
                                        </button>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {config.mode === 'loop' && (
                      <div className="flex flex-col gap-3">
                         <div className="flex items-center gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
                             <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap">Load Favorite</label>
                             <select
                                className="flex-1 px-3 py-2 text-sm border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800 outline-none"
                                value={config.favoriteId || ''}
                                onChange={e => {
                                    const favId = e.target.value;
                                    const fav = favorites.find(f => f.id === favId);
                                    if (fav) {
                                        updateLoopConfig(session.id, { favoriteId: favId, startPoint: fav.point });
                                        showToast(`Loaded ${fav.name}`);
                                    } else {
                                        updateLoopConfig(session.id, { favoriteId: undefined, startPoint: undefined });
                                    }
                                }}
                             >
                                 <option value="">-- Choose Favorite --</option>
                                 {favorites.map(f => (
                                     <option key={f.id} value={f.id}>{f.name}</option>
                                 ))}
                             </select>
                         </div>
                         <div className="flex items-center gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
                           <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap">Target Laps (Optional)</label>
                           <input 
                             type="number"
                             min="1"
                             placeholder="e.g. 5"
                             className="w-20 px-3 py-1.5 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-zinc-800 dark:text-zinc-200 text-center ml-auto"
                             value={config.targetLoops || ''}
                             onChange={(e) => {
                               const v = parseInt(e.target.value);
                               updateLoopConfig(session.id, { targetLoops: isNaN(v) ? undefined : v });
                             }}
                           />
                         </div>
                      </div>
                    )}
                    
                    {config.mode === 'loop' && config.targetLoops && (
                      <div className="text-center text-xs text-zinc-500 font-medium">
                        Progress: {session.autoRecords.length} / {config.targetLoops} laps completed
                      </div>
                    )}
                  </>
               )}
             </motion.div>
        )}
    </div>
  );
}
