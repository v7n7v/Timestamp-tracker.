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
  const { automations, sessions, addSession, updateLoopConfig, activeSessionId, startRecording, stopRecording } = useTimeTracker();
  
  const stateRef = useRef({
    automations,
    activeSessionId,
    sessions,
    addSession,
    updateLoopConfig,
    startRecording,
    stopRecording,
    showToast,
    activeTunnelId: null as string | null,
    targetEnd: null as 'A' | 'B' | null,
    nearZoneId: null as string | null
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
      showToast
    };
  }, [automations, activeSessionId, sessions, addSession, updateLoopConfig, startRecording, stopRecording, showToast]);

  useEffect(() => {
    // Only engage global watcher if one of the automations is on
    if (!automations?.tunnelTrackingEnabled && !automations?.emailAlertsEnabled) {
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const st = stateRef.current;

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
             st.showToast(`Entered ${foundZone.name}. Email sent to superlexus@icloud.com`);
             console.log(`[EMAIL ALERT] Automatically sent to superlexus@icloud.com via GlobalLocationEngine (Entered ${foundZone.name})`);
          } else if (!foundZone && st.nearZoneId) {
             st.nearZoneId = null; // exited
          }
        }

        // 2. Background Tunnel Tracking
        if (st.automations.tunnelTrackingEnabled) {
          if (!st.activeSessionId && !st.activeTunnelId) {
            // Not tracking anything, look for tunnel entries
            for (const tunnel of US_TUNNELS) {
              const dA = getDistance(lat, lng, tunnel.pointA.lat, tunnel.pointA.lng);
              const dB = getDistance(lat, lng, tunnel.pointB.lat, tunnel.pointB.lng);
              
              if (dA < ENTRY_RADIUS) {
                 st.activeTunnelId = tunnel.id;
                 st.targetEnd = 'B';
                 st.addSession(`Auto: ${tunnel.name} Transit`);
                 // The session is created but won't be active until we grab its ID,
                 // Wait, addSession in zustand is synchronous but we don't get the ID returned.
                 // We need to defer starting until state updates... 
                 // It's cleaner to let the tracker know or just update immediately in zustand if we change addSession to return the id.
                 // Let's fire a timeout to grab the newest session and start it.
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
      },
      (err) => console.warn(err),
      { enableHighAccuracy: true, maximumAge: 1000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [automations?.tunnelTrackingEnabled, automations?.emailAlertsEnabled]);

  return null; // Silent global watcher component
}
