import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin, Crosshair, HelpCircle, Layers, Globe, Compass, Activity, ShieldCheck } from 'lucide-react';
import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';

interface LocationMapProps {
  currentPos: { lat: number; lng: number } | null;
  startPoint: { lat: number; lng: number } | null;
  endPoint: { lat: number; lng: number } | null;
  onSetStart: (lat: number, lng: number, address?: string) => void;
  onSetEnd: (lat: number, lng: number, address?: string) => void;
}

const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';
const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';

export default function LocationMap({ currentPos, startPoint, endPoint, onSetStart, onSetEnd }: LocationMapProps) {
  const [search, setSearch] = useState('');
  const [pickingMode, setPickingMode] = useState<'start' | 'end'>('start');
  const [isLoading, setIsLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({ lat: 40.7128, lng: -74.0060 });
  const [mapZoom, setMapZoom] = useState(13);
  
  // High fidelity fallback controls
  const [fallbackTab, setFallbackTab] = useState<'radar' | 'satellite'>('radar');
  const svgRef = useRef<SVGSVGElement>(null);

  // Sync center when startPoint or currentPos loads
  useEffect(() => {
    if (startPoint) {
      setMapCenter(startPoint);
    } else if (currentPos) {
      setMapCenter(currentPos);
    }
  }, [startPoint, currentPos]);

  const getAddress = async (lat: number, lng: number): Promise<string> => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
      const data = await res.json();
      if (data && data.address) {
        const road = data.address.road || data.address.suburb || data.address.pedestrian || data.address.footway || '';
        const city = data.address.city || data.address.town || data.address.village || data.address.county || '';
        if (road && city) return `${road}, ${city}`;
        if (road) return road;
        return data.display_name.split(',').slice(0, 2).join(',').trim();
      }
      return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    } catch (e) {
      return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!search) return;
    setIsLoading(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        const displayAddress = data[0].display_name.split(',').slice(0, 2).join(',').trim();
        
        setMapCenter({ lat, lng });
        setMapZoom(16);
        
        if (pickingMode === 'start') {
          onSetStart(lat, lng, displayAddress);
        } else {
          onSetEnd(lat, lng, displayAddress);
        }
        setSearch('');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMapClick = async (e: any) => {
    const latLng = e.detail?.latLng || e.latLng;
    if (!latLng) return;
    const lat = typeof latLng.lat === 'function' ? latLng.lat() : latLng.lat;
    const lng = typeof latLng.lng === 'function' ? latLng.lng() : latLng.lng;

    const addressStr = await getAddress(lat, lng);
    if (pickingMode === 'start') {
      onSetStart(lat, lng, addressStr);
    } else {
      onSetEnd(lat, lng, addressStr);
    }
  };

  // Click handler for our stunning key-free interactive Vector Grid Radar Plotter!
  const handleGridClick = async (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    
    const clickX = e.clientX - rect.left - width / 2;
    const clickY = e.clientY - rect.top - height / 2;
    
    // Scale sensitivity: around 0.000008 per pixel matches zoom level 16 perfectly.
    const scale = 0.000008;
    const clickLat = mapCenter.lat - (clickY * scale);
    const clickLng = mapCenter.lng + (clickX * scale);
    
    const addressStr = await getAddress(clickLat, clickLng);
    if (pickingMode === 'start') {
      onSetStart(clickLat, clickLng, addressStr);
    } else {
      onSetEnd(clickLat, clickLng, addressStr);
    }
  };

  const handleRecenter = () => {
    if (currentPos) {
      setMapCenter(currentPos);
      setMapZoom(16);
    }
  };

  // Convert coordinate points to simple relative local SVG canvas offsets
  const getGridCoords = (ptLat: number, ptLng: number, width: number, height: number) => {
    const scale = 0.000008; // aligns with our click scaling sensitivity
    const dx = (ptLng - mapCenter.lng) / scale;
    const dy = (mapCenter.lat - ptLat) / scale;
    return {
      x: width / 2 + dx,
      y: height / 2 + dy
    };
  };

  return (
    <div className="flex flex-col gap-3.5 bg-zinc-50 dark:bg-zinc-900/50 p-4 border border-zinc-200/60 dark:border-zinc-800 rounded-2xl transition-colors duration-300">
      
      {/* Search and Picking Mode Toggle */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-1 shrink-0">
          <button
            type="button"
            onClick={() => setPickingMode('start')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              pickingMode === 'start'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            📍 Set Loop Start
          </button>
          <button
            type="button"
            onClick={() => setPickingMode('end')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              pickingMode === 'end'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            🏁 Set End (A to B)
          </button>
        </div>

        <form onSubmit={handleSearch} className="flex-1 flex gap-2 relative">
          <input
            type="text"
            placeholder={`Search location for ${pickingMode === 'start' ? 'Start' : 'End'}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={isLoading}
            className="w-full pl-3 pr-10 py-2 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-zinc-900/10 focus:border-zinc-900 dark:focus:border-zinc-100 disabled:opacity-50 transition-all font-medium"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 p-1"
          >
            <Search size={14} className={isLoading ? "animate-pulse" : ""} />
          </button>
        </form>
      </div>

      {/* Main Map Box */}
      <div className="h-[280px] w-full rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800/80 shadow-md relative z-10 bg-zinc-100 dark:bg-zinc-950/40">
        {!hasValidKey ? (
          /* FREE HIGH-FIDELITY CORE COMPONENT OVERRIDES OVER PREMIUM API KEY WALL */
          <div className="h-full w-full relative flex flex-col bg-zinc-950 text-zinc-200">
            
            {/* Split controls overlay */}
            <div className="absolute top-2.5 left-2.5 right-2.5 flex justify-between z-30 pointer-events-none">
              <div className="flex bg-zinc-900/90 border border-zinc-800 rounded-lg p-0.5 shrink-0 shadow-lg pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setFallbackTab('radar')}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded flex items-center gap-1 transition-all ${
                    fallbackTab === 'radar' ? 'bg-purple-600 text-white shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Compass size={11} /> Vector Radar
                </button>
                <button
                  type="button"
                  onClick={() => setFallbackTab('satellite')}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded flex items-center gap-1 transition-all ${
                    fallbackTab === 'satellite' ? 'bg-purple-600 text-white shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Globe size={11} /> 100% Free Satellite Map
                </button>
              </div>

              {currentPos && (
                <button
                  type="button"
                  onClick={handleRecenter}
                  className="p-1.5 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 rounded-lg shadow-lg pointer-events-auto transition-all"
                  title="Recenter Grid"
                >
                  <Crosshair size={13} />
                </button>
              )}
            </div>

            {fallbackTab === 'radar' ? (
              <div className="relative flex-1 flex flex-col items-center justify-center p-4">
                {/* Active radar grid lines SVG */}
                <svg
                  ref={svgRef}
                  onClick={handleGridClick}
                  className="absolute inset-0 w-full h-full cursor-crosshair text-purple-500/10 hover:text-purple-500/20 transition-colors"
                >
                  {/* Circular Radar Sweep Orbs */}
                  <circle cx="50%" cy="50%" r="40" stroke="currentColor" strokeWidth="1" fill="none" />
                  <circle cx="50%" cy="50%" r="80" stroke="currentColor" strokeWidth="1" fill="none" strokeDasharray="3,3" />
                  <circle cx="50%" cy="50%" r="120" stroke="currentColor" strokeWidth="1.2" fill="none" />
                  <circle cx="50%" cy="50%" r="160" stroke="currentColor" strokeWidth="0.8" fill="none" strokeDasharray="4,4" />
                  
                  {/* Axis Crosshairs */}
                  <line x1="0" y1="50%" x2="100%" y2="50%" stroke="currentColor" strokeWidth="0.8" />
                  <line x1="50%" y1="0" x2="50%" y2="100%" stroke="currentColor" strokeWidth="0.8" />

                  {/* Intermittent radar visual sweep line animation (Pure CSS) */}
                  <g className="origin-center animate-[spin_8s_linear_infinite]" style={{ transformOrigin: '50% 50%' }}>
                    <line x1="50%" y1="50%" x2="50%" y2="0" stroke="url(#radarSweep)" strokeWidth="2.5" />
                  </g>

                  {/* Gradient definition */}
                  <defs>
                    <linearGradient id="radarSweep" x1="0" y1="1" x2="0" y2="0">
                      <stop offset="0%" stopColor="transparent" />
                      <stop offset="100%" stopColor="#9333ea" stopOpacity="0.8" />
                    </linearGradient>
                  </defs>

                  {/* Render coordinate pins dynamically */}
                  {(() => {
                    const rect = svgRef.current ? { w: svgRef.current.clientWidth || 320, h: svgRef.current.clientHeight || 280 } : { w: 320, h: 280 };
                    
                    return (
                      <>
                        {/* Start point marker */}
                        {startPoint && (() => {
                          const coords = getGridCoords(startPoint.lat, startPoint.lng, rect.w, rect.h);
                          return (
                            <g transform={`translate(${coords.x}, ${coords.y})`}>
                              <circle r="14" fill="#10b981" fillOpacity="0.1" className="animate-ping" style={{ animationDuration: '3s' }} />
                              <circle r="5" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
                              <text y="-10" textAnchor="middle" className="fill-emerald-450 font-sans font-bold text-[9px] tracking-tight">START PIN</text>
                            </g>
                          );
                        })()}

                        {/* End point marker */}
                        {endPoint && (() => {
                          const coords = getGridCoords(endPoint.lat, endPoint.lng, rect.w, rect.h);
                          return (
                            <g transform={`translate(${coords.x}, ${coords.y})`}>
                              <circle r="14" fill="#f59e0b" fillOpacity="0.1" className="animate-ping" style={{ animationDuration: '3.5s' }} />
                              <circle r="5" fill="#f59e0b" stroke="#fff" strokeWidth="1.5" />
                              <text y="-10" textAnchor="middle" className="fill-amber-400 font-sans font-bold text-[9px] tracking-tight">END PIN</text>
                            </g>
                          );
                        })()}

                        {/* Current User location pointer */}
                        {currentPos && (() => {
                          const coords = getGridCoords(currentPos.lat, currentPos.lng, rect.w, rect.h);
                          return (
                            <g transform={`translate(${coords.x}, ${coords.y})`}>
                              <circle r="20" fill="#3b82f6" fillOpacity="0.15" className="animate-pulse" />
                              <line x1="-8" y1="0" x2="8" y2="0" stroke="#3b82f6" strokeWidth="1.5" />
                              <line x1="0" y1="-8" x2="0" y2="8" stroke="#3b82f6" strokeWidth="1.5" />
                              <circle r="4" fill="#3b82f6" stroke="#fff" strokeWidth="1.2" />
                            </g>
                          );
                        })()}
                      </>
                    );
                  })()}
                </svg>

                <div className="z-20 text-center max-w-[290px] p-4 bg-zinc-900/90 rounded-2xl border border-zinc-800/80 shadow-md pointer-events-none mt-10">
                  <p className="text-[11px] font-bold text-purple-400 uppercase tracking-widest flex items-center justify-center gap-1.5">
                    <Activity size={11} className="animate-pulse text-purple-400" /> Vector Grid Plotter Active
                  </p>
                  <p className="text-[10px] text-zinc-400 leading-normal mt-1.5">
                    Center: <span className="font-mono text-zinc-300">{mapCenter.lat.toFixed(5)}, {mapCenter.lng.toFixed(5)}</span>
                  </p>
                  <p className="text-[10px] text-zinc-500 italic mt-1 font-medium leading-normal">
                    Click anywhere on this telemetry radar to drop standard timing coordinates cleanly without external API keys.
                  </p>
                </div>
              </div>
            ) : (
              /* High Fidelity Google Maps Satellite Live Embed Proxy Frame */
              <div className="flex-1 w-full h-full relative z-10">
                <iframe
                  title="Satellite Viewport Fallback"
                  src={`https://maps.google.com/maps?q=${mapCenter.lat},${mapCenter.lng}&z=16&t=k&output=embed`}
                  className="w-full h-full border-0 filter grayscale invert opacity-85 contrast-120"
                  allowFullScreen={false}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>
        ) : (
          <APIProvider apiKey={API_KEY} version="weekly">
            <Map
              center={mapCenter}
              zoom={mapZoom}
              onCenterChanged={(e) => setMapCenter(e.detail.center)}
              onZoomChanged={(e) => setMapZoom(e.detail.zoom)}
              onClick={handleMapClick}
              mapId="LOCATION_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
              disableDefaultUI={true}
              gestureHandling="greedy"
            >
              {/* Start Point Pin */}
              {startPoint && (
                <AdvancedMarker
                  position={startPoint}
                  draggable={true}
                  onDragEnd={async (e) => {
                    if (e.latLng) {
                      const lat = e.latLng.lat();
                      const lng = e.latLng.lng();
                      const addr = await getAddress(lat, lng);
                      onSetStart(lat, lng, addr);
                    }
                  }}
                  title="Loop Starting Location"
                >
                  <Pin background="#10b981" borderColor="#047857" glyphColor="#fff" />
                </AdvancedMarker>
              )}

              {/* End Point Pin */}
              {endPoint && (
                <AdvancedMarker
                  position={endPoint}
                  draggable={true}
                  onDragEnd={async (e) => {
                    if (e.latLng) {
                      const lat = e.latLng.lat();
                      const lng = e.latLng.lng();
                      const addr = await getAddress(lat, lng);
                      onSetEnd(lat, lng, addr);
                    }
                  }}
                  title="End Destination"
                >
                  <Pin background="#f59e0b" borderColor="#b45309" glyphColor="#fff" />
                </AdvancedMarker>
              )}

              {/* Device Live Location Marker */}
              {currentPos && (
                <AdvancedMarker position={currentPos} title="Your Location">
                  <div className="relative flex items-center justify-center">
                    <span className="absolute inline-flex h-5 w-5 rounded-full bg-blue-400 opacity-75 animate-ping" />
                    <span className="relative rounded-full h-3 w-3 bg-blue-600 border border-white" />
                  </div>
                </AdvancedMarker>
              )}
            </Map>

            {/* Recenter Navigation Button */}
            {currentPos && (
              <button
                type="button"
                onClick={handleRecenter}
                className="absolute bottom-3 right-3 p-2 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700/85 text-zinc-700 dark:text-zinc-200 rounded-xl shadow-md border border-zinc-200/55 dark:border-zinc-700 transition-colors z-20"
                title="Recenter Map to Me"
              >
                <Crosshair size={15} />
              </button>
            )}
          </APIProvider>
        )}
      </div>

      <div className="flex gap-1.5 items-start px-1 text-[11px] text-zinc-500">
        <HelpCircle size={13} className="text-zinc-400 shrink-0 mt-0.5" />
        <p className="leading-normal">
          {!hasValidKey ? (
            <span>You're driving <b>IP-Advantage Core Mode</b>. Click coordinate nodes physically on the grid, search by address above, or view standard satellite map feeds with zero keys!</span>
          ) : (
            <span>Click anywhere on the map to drop a pin. Drag pins to place them exactly on your desired start line, street, or gate.</span>
          )}
        </p>
      </div>
    </div>
  );
}
