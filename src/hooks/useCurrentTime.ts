import { useState, useEffect } from 'react';

export function useCurrentTime() {
  const [time, setTime] = useState(() => Date.now());

  useEffect(() => {
    // Only update every second to save perf
    const updateTime = () => setTime(Date.now());
    const interval = setInterval(updateTime, 1000);

    // When returning to the app on mobile, force an immediate sync
    // because setInterval is throttled or paused in the background.
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        updateTime();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', updateTime);

    return () => {
      clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', updateTime);
    };
  }, []);

  return time;
}
