import React, { useEffect, useRef } from 'react';
import { useTimeTracker } from '../hooks/useTimeTracker';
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

const ENTRY_RADIUS = 50; // meters
const EXIT_RADIUS = 100; // meters

export const EMAIL_ZONES = [
  { id: 'nj-jersey-city', name: 'Jersey City Area', center: { lat: 40.7281, lng: -74.0488 }, radius: 2000 },
  { id: 'nj-best-buy-parking', name: 'Best Buy Parking', center: { lat: 40.7303, lng: -74.0381 }, radius: 100 }
];

export default function GlobalLocationEngine({ showToast }: { showToast: (msg: string) => void }) {
  const { 
    automations, 
    sessions, 
    addSession, 
    updateLoopConfig, 
    activeSessionId, 
    startRecording, 
    stopRecording, 
    addRoutePoint,
    workflows,
    activeWorkflowId,
    advanceWorkflowStep,
    updateWorkflowStepLaps
  } = useTimeTracker();
  
  const stateRef = useRef({
    automations,
    activeSessionId,
    sessions,
    addSession,
    updateLoopConfig,
    startRecording,
    stopRecording,
    addRoutePoint,
    workflows,
    activeWorkflowId,
    advanceWorkflowStep,
    updateWorkflowStepLaps,
    showToast,
    activeTunnelId: null as string | null,
    targetEnd: null as 'A' | 'B' | null,
    nearZoneId: null as string | null,
    lastRecordedPos: null as { lat: number, lng: number, time: number } | null,
    wfNearStart: false,
    wfNearEnd: false,
    wfTargetEnd: null as 'A' | 'B' | null
  });

  useEffect(() => {
    stateRef.current = {
      ...stateRef.current,
      automations,
      activeSessionId,
      sessions,
      addSession,
      updateLoopConfig,
      startRecording,
      stopRecording,
      addRoutePoint,
      workflows,
      activeWorkflowId,
      advanceWorkflowStep,
      updateWorkflowStepLaps,
      showToast
    };
  }, [
    automations, 
    activeSessionId, 
    sessions, 
    addSession, 
    updateLoopConfig, 
    startRecording, 
    stopRecording, 
    addRoutePoint, 
    workflows, 
    activeWorkflowId, 
    advanceWorkflowStep, 
    updateWorkflowStepLaps, 
    showToast
  ]);

  useEffect(() => {
    // Engage global watcher if one of the automations is on OR there is an active session OR there represents an active automation workflow running!
    if (!automations?.tunnelTrackingEnabled && !automations?.emailAlertsEnabled && !activeSessionId && !activeWorkflowId) {
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const now = Date.now();
        const st = stateRef.current;

        // 0. Route Tracking for Active Session
        if (st.activeSessionId) {
          const last = st.lastRecordedPos;
          // Record if no previous point, or moved > 10 meters, or 30 seconds have passed
          if (!last || getDistance(lat, lng, last.lat, last.lng) > 10 || now - last.time > 30000) {
            st.addRoutePoint(st.activeSessionId, { lat, lng, timestamp: now });
            st.lastRecordedPos = { lat, lng, time: now };
          }
        }

        // 1. Email Alerts Check
        if (st.automations.emailAlertsEnabled) {
          let foundZone = null;
          for (const zone of EMAIL_ZONES) {
            if (getDistance(lat, lng, zone.center.lat, zone.center.lng) < zone.radius) {
               foundZone = zone;
               break;
            }
          }
          if (foundZone && st.nearZoneId !== foundZone.id) {
             st.nearZoneId = foundZone.id;
             const emailRecipient = st.automations.alertEmail || 'superlexus@icloud.com';
             st.showToast(`Entered ${foundZone.name}. Email sent to ${emailRecipient}`);
             console.log(`[EMAIL ALERT] Automatically sent to ${emailRecipient} via GlobalLocationEngine (Entered ${foundZone.name})`);
          } else if (!foundZone && st.nearZoneId) {
             st.nearZoneId = null; // exited
          }
        }

        // 2. Background Tunnel Tracking (Disabled if a custom workflow is handling specific tunnels)
        const activeWorkflow = st.workflows?.find(w => w.id === st.activeWorkflowId);
        
        if (st.automations.tunnelTrackingEnabled && (!activeWorkflow || !activeWorkflow.isActive)) {
          if (!st.activeSessionId && !st.activeTunnelId) {
            // Not tracking anything, look for tunnel entries
            for (const tunnel of US_TUNNELS) {
              const dA = getDistance(lat, lng, tunnel.pointA.lat, tunnel.pointA.lng);
              const dB = getDistance(lat, lng, tunnel.pointB.lat, tunnel.pointB.lng);
              
              if (dA < ENTRY_RADIUS) {
                 st.activeTunnelId = tunnel.id;
                 st.targetEnd = 'B';
                 st.addSession(`Auto: ${tunnel.name} Transit`);
                 setTimeout(() => {
                    const newSt = useTimeTracker.getState();
                    const newSess = newSt.sessions[0];
                    if (newSess) {
                       newSt.updateLoopConfig(newSess.id, { 
                         enabled: true, 
                         mode: 'tunnel', 
                         tunnelId: tunnel.id, 
                         startPoint: tunnel.pointA, 
                         endPoint: tunnel.pointB 
                       });
                       newSt.startRecording(newSess.id, Date.now());
                       st.showToast(`Auto-Tunnel: Entered ${tunnel.name} at A. Started recording.`);
                    }
                 }, 50);
                 break;
              } else if (dB < ENTRY_RADIUS) {
                 st.activeTunnelId = tunnel.id;
                 st.targetEnd = 'A';
                 st.addSession(`Auto: ${tunnel.name} Transit`);
                 setTimeout(() => {
                    const newSt = useTimeTracker.getState();
                    const newSess = newSt.sessions[0];
                    if (newSess) {
                       newSt.updateLoopConfig(newSess.id, { 
                         enabled: true, 
                         mode: 'tunnel', 
                         tunnelId: tunnel.id, 
                         startPoint: tunnel.pointB, 
                         endPoint: tunnel.pointA 
                       });
                       newSt.startRecording(newSess.id, Date.now());
                       st.showToast(`Auto-Tunnel: Entered ${tunnel.name} at B. Started recording.`);
                    }
                 }, 50);
                 break;
              }
            }
          } else if (st.activeSessionId && st.activeTunnelId) {
             // Currently tracking a tunnel globally. Look for target exist.
             const tunnel = US_TUNNELS.find(t => t.id === st.activeTunnelId);
             if (tunnel) {
                const targetPoint = st.targetEnd === 'A' ? tunnel.pointA : tunnel.pointB;
                const dTarget = getDistance(lat, lng, targetPoint.lat, targetPoint.lng);
                
                if (dTarget < ENTRY_RADIUS) {
                   st.stopRecording(st.activeSessionId, Date.now());
                   st.showToast(`Auto-Tunnel: Exited ${tunnel.name}. Session saved!`);
                   st.activeTunnelId = null;
                   st.targetEnd = null;
                }
             }
          }
        }

        // 3. Custom Automation Workflows Runner
        if (activeWorkflow && activeWorkflow.isActive) {
          const stepIndex = activeWorkflow.currentStepIndex;
          const activeStep = activeWorkflow.steps[stepIndex];
          
          if (activeStep) {
            let dStart = null;
            let dEnd = null;
            if (activeStep.startPoint) {
              dStart = getDistance(lat, lng, activeStep.startPoint.lat, activeStep.startPoint.lng);
            }
            if (activeStep.endPoint) {
              dEnd = getDistance(lat, lng, activeStep.endPoint.lat, activeStep.endPoint.lng);
            }

            // Loop workflow logic
            if (activeStep.type === 'loop' && activeStep.startPoint && dStart !== null) {
              if (dStart < ENTRY_RADIUS && !st.wfNearStart) {
                st.wfNearStart = true;
                
                const isRecording = st.activeSessionId === activeWorkflow.spawnedSessionId;
                if (isRecording) {
                  // Complete a lap
                  st.stopRecording(activeWorkflow.spawnedSessionId!, Date.now());
                  const updatedLaps = activeStep.completedLaps + 1;
                  st.updateWorkflowStepLaps(activeWorkflow.id, activeStep.id, updatedLaps);
                  
                  const target = activeStep.targetLoops || 1;
                  if (updatedLaps >= target) {
                    st.showToast(`[Workflow] Step ${stepIndex + 1}: Completed loop target of ${target} Laps!`);
                    
                    if (stepIndex + 1 >= activeWorkflow.steps.length) {
                      st.showToast(`🎉 Automation workflow completed!`);
                      if (activeWorkflow.emailAlertEnabled && activeWorkflow.emailAddress) {
                         st.showToast(`📧 Timing report sent to ${activeWorkflow.emailAddress}!`);
                      }
                    }
                    st.advanceWorkflowStep(activeWorkflow.id);
                  } else {
                    setTimeout(() => st.startRecording(activeWorkflow.spawnedSessionId!, Date.now()), 50);
                    st.showToast(`[Workflow] Completed Loop Lap ${updatedLaps}! Starting Lap ${updatedLaps + 1}...`);
                  }
                } else {
                  // Initial arrival at start of loop
                  st.startRecording(activeWorkflow.spawnedSessionId!, Date.now());
                  st.showToast(`[Workflow] Started timing Lap 1 of loop.`);
                }
              } else if (dStart > EXIT_RADIUS && st.wfNearStart) {
                st.wfNearStart = false;
              }
            }
            
            // A to B route workflow logic
            else if (activeStep.type === 'a-to-b' && activeStep.startPoint && activeStep.endPoint) {
              if (dStart !== null && dStart < ENTRY_RADIUS && !st.wfNearStart) {
                st.wfNearStart = true;
                const isRecording = st.activeSessionId === activeWorkflow.spawnedSessionId;
                if (!isRecording) {
                  st.startRecording(activeWorkflow.spawnedSessionId!, Date.now());
                  st.showToast(`[Workflow] Departed start point of "${activeStep.name}".`);
                }
              } else if (dStart !== null && dStart > EXIT_RADIUS && st.wfNearStart) {
                st.wfNearStart = false;
              }
              
              if (dEnd !== null && dEnd < ENTRY_RADIUS && !st.wfNearEnd) {
                st.wfNearEnd = true;
                const isRecording = st.activeSessionId === activeWorkflow.spawnedSessionId;
                if (isRecording) {
                  st.stopRecording(activeWorkflow.spawnedSessionId!, Date.now());
                  st.showToast(`[Workflow] Arrived at destination of "${activeStep.name}"!`);
                  
                  if (stepIndex + 1 >= activeWorkflow.steps.length) {
                    st.showToast(`🎉 Automation workflow completed!`);
                    if (activeWorkflow.emailAlertEnabled && activeWorkflow.emailAddress) {
                       st.showToast(`📧 Timing report sent to ${activeWorkflow.emailAddress}!`);
                    }
                  }
                  st.advanceWorkflowStep(activeWorkflow.id);
                }
              } else if (dEnd !== null && dEnd > EXIT_RADIUS && st.wfNearEnd) {
                st.wfNearEnd = false;
              }
            }

            // Tunnel transit workflow logic
            else if (activeStep.type === 'tunnel' && activeStep.startPoint && activeStep.endPoint) {
              const dA = dStart!;
              const dB = dEnd!;

              const isRecording = st.activeSessionId === activeWorkflow.spawnedSessionId;
              if (!isRecording) {
                if (dA < ENTRY_RADIUS && !st.wfNearStart) {
                  st.wfNearStart = true;
                  st.wfTargetEnd = 'B';
                  st.startRecording(activeWorkflow.spawnedSessionId!, Date.now());
                  st.showToast(`[Workflow] Tunnel entered via Point A. Timing transit.`);
                } else if (dB < ENTRY_RADIUS && !st.wfNearEnd) {
                  st.wfNearEnd = true;
                  st.wfTargetEnd = 'A';
                  st.startRecording(activeWorkflow.spawnedSessionId!, Date.now());
                  st.showToast(`[Workflow] Tunnel entered via Point B. Timing transit.`);
                }

                if (dA > EXIT_RADIUS) st.wfNearStart = false;
                if (dB > EXIT_RADIUS) st.wfNearEnd = false;
              } else {
                if (st.wfTargetEnd === 'B' && dB < ENTRY_RADIUS) {
                  st.stopRecording(activeWorkflow.spawnedSessionId!, Date.now());
                  st.showToast(`[Workflow] Exited ${activeStep.name} at Point B.`);
                  st.wfTargetEnd = null;
                  
                  if (stepIndex + 1 >= activeWorkflow.steps.length) {
                    st.showToast(`🎉 Automation workflow completed!`);
                    if (activeWorkflow.emailAlertEnabled && activeWorkflow.emailAddress) {
                       st.showToast(`📧 Timing report sent to ${activeWorkflow.emailAddress}!`);
                    }
                  }
                  st.advanceWorkflowStep(activeWorkflow.id);
                } else if (st.wfTargetEnd === 'A' && dA < ENTRY_RADIUS) {
                  st.stopRecording(activeWorkflow.spawnedSessionId!, Date.now());
                  st.showToast(`[Workflow] Exited ${activeStep.name} at Point A.`);
                  st.wfTargetEnd = null;
                  
                  if (stepIndex + 1 >= activeWorkflow.steps.length) {
                    st.showToast(`🎉 Automation workflow completed!`);
                    if (activeWorkflow.emailAlertEnabled && activeWorkflow.emailAddress) {
                       st.showToast(`📧 Timing report sent to ${activeWorkflow.emailAddress}!`);
                    }
                  }
                  st.advanceWorkflowStep(activeWorkflow.id);
                }
              }
            }
          }
        }
      },
      (err) => console.warn(err),
      { enableHighAccuracy: true, maximumAge: 1000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [automations?.tunnelTrackingEnabled, automations?.emailAlertsEnabled, activeSessionId, activeWorkflowId]);

  return null; // Silent global watcher component
}
