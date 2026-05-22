import React, { useEffect, useState, useRef } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Session } from '../types';
import { Compass, Globe, Activity, TrendingUp, Anchor, CheckCircle } from 'lucide-react';

interface RouteMapProps {
  sessions: Session[];
}

const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';
const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';

function RoutePolyline({ 
  path 
}: { 
  path: {lat: number, lng: number}[] 
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('core');

  useEffect(() => {
    if (!map || !mapsLib || !path || path.length === 0) return;

    const polyline = new google.maps.Polyline({
      path,
      strokeColor: '#9333ea',
      strokeOpacity: 0.8,
      strokeWeight: 5,
    });
    
    polyline.setMap(map);

    const bounds = new google.maps.LatLngBounds();
    path.forEach(p => bounds.extend(new google.maps.LatLng(p.lat, p.lng)));
    map.fitBounds(bounds, { top: 40, bottom: 40, left: 40, right: 40 });

    return () => {
      polyline.setMap(null);
    };
  }, [map, mapsLib, path]);

  return null;
}

export default function RouteMap({ sessions }: RouteMapProps) {
  const sessionsWithRoutes = sessions.filter(s => s.routePath && s.routePath.length > 0);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    sessionsWithRoutes.length > 0 ? sessionsWithRoutes[0].id : null
  );
  
  const [routeTab, setRouteTab] = useState<'radar' | 'satellite'>('radar');
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const checkDark = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const selectedSession = sessionsWithRoutes.find(s => s.id === selectedSessionId) || null;
  const path = selectedSession?.routePath || [];

  // Auto select first session
  useEffect(() => {
    if (sessionsWithRoutes.length > 0 && !selectedSessionId) {
      setSelectedSessionId(sessionsWithRoutes[0].id);
    }
  }, [sessionsWithRoutes, selectedSessionId]);

  // Convert GPS points into normalized screen coordinate space to draw pristine visual tracers
  const getNormalizedVectorPath = (pathPoints: {lat: number; lng: number}[], width: number, height: number) => {
    if (pathPoints.length === 0) return [];
    
    let minLat = Infinity, maxLat = -Infinity;
    let minLng = Infinity, maxLng = -Infinity;
    
    pathPoints.forEach(p => {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lng < minLng) minLng = p.lng;
      if (p.lng > maxLng) maxLng = p.lng;
    });
    
    const latSpan = maxLat - minLat || 0.0001;
    const lngSpan = maxLng - minLng || 0.0001;
    
    const padding = 40;
    const innerW = width - padding * 2;
    const innerH = height - padding * 2;
    
    return pathPoints.map(p => {
      const x = padding + ((p.lng - minLng) / lngSpan) * innerW;
      const y = padding + (1 - (p.lat - minLat) / latSpan) * innerH;
      return { x, y, lat: p.lat, lng: p.lng };
    });
  };

  const svgW = 500;
  const svgH = 300;
  const normalizedPoints = getNormalizedVectorPath(path, svgW, svgH);
  
  // Create path definition command string for the SVG renderer
  const isPointsValid = normalizedPoints.length > 0;
  const pathD = isPointsValid
    ? `M ${normalizedPoints[0].x} ${normalizedPoints[0].y} ` +
      normalizedPoints.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ')
    : '';

  return (
    <div className="w-full flex flex-col h-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden transition-colors duration-300">
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0 transition-colors duration-300">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
           Route Tracker
        </h2>
        {sessionsWithRoutes.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2">No routes recorded yet. Start a session and start moving!</p>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2.5 mt-3">
            <select
              value={selectedSessionId || ''}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="flex-1 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200/60 dark:border-zinc-700 font-semibold text-zinc-800 dark:text-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 px-3.5 py-1.5 cursor-pointer transition-colors text-xs"
            >
              {sessionsWithRoutes.map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.routePath?.length} nodes)</option>
              ))}
            </select>
            
            {!hasValidKey && path.length > 0 && (
              <div className="flex bg-zinc-150/60 dark:bg-zinc-950/85 border border-zinc-200/50 dark:border-zinc-800 rounded-xl p-0.5 shrink-0 self-start">
                <button
                  type="button"
                  onClick={() => setRouteTab('radar')}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded flex items-center gap-1 transition-all ${
                    routeTab === 'radar' ? 'bg-purple-600 text-white shadow' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                  }`}
                >
                  <Compass size={11} /> Vector Tracer
                </button>
                <button
                  type="button"
                  onClick={() => setRouteTab('satellite')}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded flex items-center gap-1 transition-all ${
                    routeTab === 'satellite' ? 'bg-purple-600 text-white shadow' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                  }`}
                >
                  <Globe size={11} /> Live Sat Embed
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex-grow min-h-[300px] relative z-0">
        {!hasValidKey ? (
          path.length > 0 ? (
            routeTab === 'radar' ? (
              /* Custom dynamic SVG route trace graph */
              <div className={`absolute inset-0 p-4 flex flex-col justify-between transition-colors duration-300 ${isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-50 text-zinc-850'}`}>
                <div className={`flex items-center justify-between border-b pb-2 transition-colors duration-300 ${isDark ? 'border-zinc-850' : 'border-zinc-200'}`}>
                  <span className={`text-[10px] font-mono font-bold flex items-center gap-1.5 uppercase tracking-wider ${isDark ? 'text-purple-400' : 'text-purple-600'}`}>
                    <Activity size={12} className={isDark ? 'text-purple-400 animate-pulse' : 'text-purple-600 animate-pulse'} /> Free Vector Engine Active
                  </span>
                  <span className={`text-[9px] font-mono ${isDark ? 'text-zinc-500' : 'text-zinc-450'}`}>
                    Node Grid Range: ±0.035°
                  </span>
                </div>
                
                <div className="flex-1 flex items-center justify-center relative my-1">
                  {/* Subtle decorative target overlay rings */}
                  <div className={`absolute inset-0 border rounded-full scale-75 pointer-events-none transition-colors duration-300 ${isDark ? 'border-zinc-900/60' : 'border-zinc-200/60'}`} />
                  <div className={`absolute inset-x-0 top-1/2 border-b pointer-events-none transition-colors duration-300 ${isDark ? 'border-zinc-900/40' : 'border-zinc-200/40'}`} />
                  <div className={`absolute inset-y-0 left-1/2 border-l pointer-events-none transition-colors duration-300 ${isDark ? 'border-zinc-900/40' : 'border-zinc-200/40'}`} />

                  <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full max-h-[220px]">
                    <defs>
                      <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#c084fc" />
                        <stop offset="50%" stopColor="#9333ea" />
                        <stop offset="100%" stopColor="#10b981" />
                      </linearGradient>
                    </defs>

                    {/* Background faint coordinate grid lines */}
                    {[...Array(6)].map((_, i) => (
                      <line key={i} x1="0" y1={(i * svgH) / 6} x2={svgW} y2={(i * svgH) / 6} stroke={isDark ? "#ffffff03" : "#00000005"} strokeWidth="0.5" />
                    ))}
                    {[...Array(8)].map((_, i) => (
                      <line key={i} x1={(i * svgW) / 8} y1="0" x2={(i * svgW) / 8} y2={svgH} stroke={isDark ? "#ffffff03" : "#00000005"} strokeWidth="0.5" />
                    ))}

                    {/* Glow layer route path */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#c084fc"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeOpacity={isDark ? "0.15" : "0.08"}
                      className="transition-all"
                    />

                    {/* Normalized core path */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke="url(#routeGradient)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="transition-all"
                    />

                    {/* Target End Dot */}
                    <circle
                      cx={normalizedPoints[normalizedPoints.length - 1].x}
                      cy={normalizedPoints[normalizedPoints.length - 1].y}
                      r="7.5"
                      fill="#10b981"
                      stroke={isDark ? "#fff" : "#1e293b"}
                      strokeWidth="1.5"
                      className="animate-pulse"
                    />

                    {/* Starting Point Arrow Accent */}
                    <circle
                      cx={normalizedPoints[0].x}
                      cy={normalizedPoints[0].y}
                      r="6"
                      fill="#9333ea"
                      stroke={isDark ? "#fff" : "#1e293b"}
                      strokeWidth="1.5"
                    />
                  </svg>
                </div>
                
                {/* Core Telemetry Strip */}
                <div className={`border-t pt-2 grid grid-cols-3 gap-2 text-center text-[10px] font-mono transition-colors duration-300 ${isDark ? 'border-zinc-900 text-zinc-455' : 'border-zinc-200 text-zinc-550'}`}>
                  <div>
                    <span className={`font-bold block text-[8px] tracking-wider ${isDark ? 'text-zinc-650' : 'text-zinc-400'}`}>START POINT</span>
                    <span className={`font-semibold ${isDark ? 'text-zinc-200' : 'text-zinc-700'}`}>{path[0].lat.toFixed(4)}, {path[0].lng.toFixed(4)}</span>
                  </div>
                  <div>
                    <span className={`font-bold block text-[8px] tracking-wider ${isDark ? 'text-zinc-650' : 'text-zinc-400'}`}>END POINT</span>
                    <span className={`font-semibold ${isDark ? 'text-zinc-200' : 'text-zinc-700'}`}>{path[path.length - 1].lat.toFixed(4)}, {path[path.length - 1].lng.toFixed(4)}</span>
                  </div>
                  <div>
                    <span className={`font-bold block text-[8px] tracking-wider ${isDark ? 'text-zinc-655' : 'text-zinc-400'}`}>TOTAL NODES</span>
                    <span className={`font-bold ${isDark ? 'text-purple-400' : 'text-purple-600'}`}>{path.length} points</span>
                  </div>
                </div>
              </div>
            ) : (
              /* Satellite view center overlay for route path completely key-free */
              <div className="absolute inset-0 w-full h-full bg-zinc-950">
                <iframe
                  title="Route Free Sat View"
                  src={`https://maps.google.com/maps?q=${path[0].lat},${path[0].lng}&z=16&t=k&output=embed`}
                  className={`w-full h-full border-0 transition-all ${isDark ? 'filter grayscale invert opacity-85 contrast-125' : 'filter contrast-105 opacity-95'}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            )
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center text-zinc-500">
               <div className="w-16 h-16 bg-zinc-150 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4 transition-colors">
                   <span className="text-2xl">🗺️</span>
               </div>
               <p className="max-w-xs text-sm">Once you start tracking a session and move over 10 meters, your route path will appear here.</p>
            </div>
          )
        ) : path.length > 0 ? (
          <APIProvider apiKey={API_KEY} version="weekly">
            <Map
              defaultCenter={path[0]}
              defaultZoom={14}
              mapId="ROUTE_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
              disableDefaultUI={true}
              gestureHandling="greedy"
            >
              <RoutePolyline path={path} />

              {/* Start Marker */}
              <AdvancedMarker position={path[0]} title="Start Point">
                <Pin background="#22c55e" borderColor="#16a34a" glyphColor="#fff" />
              </AdvancedMarker>

              {/* Latest/End Marker */}
              {path.length > 1 && (
                <AdvancedMarker position={path[path.length - 1]} title="Latest Point">
                  <Pin background="#9333ea" borderColor="#7e22ce" glyphColor="#fff" />
                </AdvancedMarker>
              )}
            </Map>
          </APIProvider>
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center text-zinc-500">
             <div className="w-16 h-16 bg-zinc-150 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4 transition-colors">
                 <span className="text-2xl">🗺️</span>
             </div>
             <p className="max-w-xs text-sm">Once you start tracking a session and move over 10 meters, your route path will appear here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
