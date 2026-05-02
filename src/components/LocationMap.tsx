import React, { useState } from 'react';
import { Search } from 'lucide-react';

interface LocationMapProps {
  currentPos: { lat: number; lng: number } | null;
  startPoint: { lat: number; lng: number } | null;
  endPoint: { lat: number; lng: number } | null;
  onSetStart: (lat: number, lng: number) => void;
  onSetEnd: (lat: number, lng: number) => void;
}

export default function LocationMap({ currentPos, startPoint, endPoint, onSetStart, onSetEnd }: LocationMapProps) {
  const [search, setSearch] = useState('');
  const [pickingMode, setPickingMode] = useState<'start' | 'end' | null>(null);

  // Center based on start point, or current pos, or default
  let displayPos = startPoint || currentPos || { lat: 40.7128, lng: -74.0060 };
  if (pickingMode === 'end' && endPoint) {
    displayPos = endPoint;
  }

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!search) return;
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        if (pickingMode === 'start') onSetStart(lat, lng);
        if (pickingMode === 'end') onSetEnd(lat, lng);
        setSearch('');
        setPickingMode(null);
      }
    } catch(err) {
      console.error(err);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <button 
          onClick={() => setPickingMode(pickingMode === 'start' ? null : 'start')}
          className={`px-3 py-2 text-xs rounded-lg border font-medium transition-colors ${pickingMode === 'start' ? 'bg-blue-100 border-blue-500 text-blue-700' : 'bg-white border-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-300'}`}
        >
          {pickingMode === 'start' ? 'Search below...' : '🔍 Search Start Address'}
        </button>
        <button 
          onClick={() => setPickingMode(pickingMode === 'end' ? null : 'end')}
          className={`px-3 py-2 text-xs rounded-lg border font-medium transition-colors ${pickingMode === 'end' ? 'bg-amber-100 border-amber-500 text-amber-700' : 'bg-white border-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-300'}`}
        >
          {pickingMode === 'end' ? 'Search below...' : '🔍 Search End Address'}
        </button>
      </div>

      {(pickingMode === 'start' || pickingMode === 'end') && (
        <form onSubmit={handleSearch} className="flex gap-2 w-full relative">
          <input 
            type="text" 
            placeholder={`Search address to set ${pickingMode}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-3 pr-10 py-2 border border-zinc-200 dark:border-zinc-700 rounded-lg text-sm bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-blue-500">
            <Search size={16} />
          </button>
        </form>
      )}

      <div className="h-[250px] w-full rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 shadow-sm z-0">
          <iframe
            width="100%"
            height="100%"
            style={{ border: 0 }}
            loading="lazy"
            allowFullScreen
            src={`https://maps.google.com/maps?q=${displayPos.lat},${displayPos.lng}&z=16&output=embed`}
          />
      </div>
      <p className="text-[10px] text-zinc-500 text-center leading-tight">
        (Using Google Maps simple embed. To set points remotely, use the address search above, otherwise use the Set at Current Location buttons below).
      </p>
    </div>
  );
}
