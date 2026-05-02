import { useState } from 'react';

export const TIMEZONES = [
  { id: 'UTC', label: 'UTC', offset: 0, tz: 'UTC' },
  { id: 'LOCAL', label: 'Local Time', offset: 'local', tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
  { id: 'ET', label: 'US Eastern (ET)', offset: -5, tz: 'America/New_York' },
  { id: 'CT', label: 'US Central (CT)', offset: -6, tz: 'America/Chicago' },
  { id: 'MT', label: 'US Mountain (MT)', offset: -7, tz: 'America/Denver' },
  { id: 'PT', label: 'US Pacific (PT)', offset: -8, tz: 'America/Los_Angeles' },
  { id: 'AKT', label: 'US Alaska (AKT)', offset: -9, tz: 'America/Anchorage' },
  { id: 'HT', label: 'US Hawaii (HT)', offset: -10, tz: 'Pacific/Honolulu' }
];

export function useTimeZone() {
  const [timezoneId, setTimezoneId] = useState('UTC');
  
  const currentTzObj = TIMEZONES.find(t => t.id === timezoneId) || TIMEZONES[0];
  
  return {
    timezoneId,
    setTimezoneId,
    currentTzObj
  };
}

export function formatTimestampParts(timestampMs: number, timeZoneName: string) {
  const d = new Date(timestampMs);
  
  // Format as HHMMSS in target timezone
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZoneName,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  
  const parts = formatter.formatToParts(d);
  const hh = parts.find(p => p.type === 'hour')?.value || '00';
  const mm = parts.find(p => p.type === 'minute')?.value || '00';
  const ss = parts.find(p => p.type === 'second')?.value || '00';
  
  const h = parseInt(hh, 10);
  
  return {
    h, m: mm, s: ss,
    flat: `${hh}${mm}${ss}`
  };
}

export function formatDuration(durationMs: number) {
  const d = Math.max(0, durationMs); // Ensure non-negative duration
  const ss = Math.floor(d / 1000) % 60;
  const mm = Math.floor(d / (1000 * 60)) % 60;
  const hh = Math.floor(d / (1000 * 60 * 60));
  
  return `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}:${ss.toString().padStart(2, '0')}`;
}

export function parseInputTimeInTz(h: number, m: number, s: number, timeZoneName: string): number {
  if (timeZoneName === Intl.DateTimeFormat().resolvedOptions().timeZone) {
    const d = new Date();
    d.setHours(h, m, s, 0);
    return d.getTime();
  }
  
  const now = new Date();
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZoneName,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit',
    timeZoneName: 'longOffset'
  });
  
  const parts = dtf.formatToParts(now);
  const year = parts.find(p => p.type === 'year')?.value;
  const month = parts.find(p => p.type === 'month')?.value;
  const day = parts.find(p => p.type === 'day')?.value;
  let tzName = parts.find(p => p.type === 'timeZoneName')?.value || 'Z'; 
  
  if (tzName === 'GMT' || tzName === 'UTC') {
    tzName = 'Z';
  } else {
    tzName = tzName.replace(/^GMT|UTC/, '');
    if (!tzName.includes(':')) {
      tzName += ':00';
    }
    // Fix "+4:00" to "+04:00"
    if (tzName.length === 5 && (tzName.startsWith('+') || tzName.startsWith('-'))) {
      tzName = tzName[0] + '0' + tzName.slice(1);
    }
  }

  const hh = h.toString().padStart(2, '0');
  const mm = m.toString().padStart(2, '0');
  const ss = s.toString().padStart(2, '0');
  
  const isoStr = `${year}-${month}-${day}T${hh}:${mm}:${ss}.000${tzName}`;
  const parsed = Date.parse(isoStr);
  
  if (isNaN(parsed)) {
    const d = new Date();
    d.setHours(h, m, s, 0);
    return d.getTime();
  }
  return parsed;
}

