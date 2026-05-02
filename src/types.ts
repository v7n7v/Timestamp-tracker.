export interface AutoRecord {
  start: number;
  end: number | null;
}

export interface ManualRecord {
  time: number;
  comment: string;
}

export interface LocationPoint {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface FavoriteLocation {
  id: string;
  name: string;
  point: LocationPoint;
}

export interface LoopConfig {
  enabled: boolean;
  mode?: 'loop' | 'a-to-b' | 'tunnel';
  startPoint?: LocationPoint;
  endPoint?: LocationPoint;
  tunnelId?: string;
  tunnelPoints?: { pointA: LocationPoint, pointB: LocationPoint };
  showMap?: boolean;
  targetLoops?: number;
  favoriteId?: string; // Optional reference to a favorite location
}

export interface Session {
  id: string;
  name: string;
  autoRecords: AutoRecord[];
  manualRecords: ManualRecord[];
  loopConfig?: LoopConfig;
}

export interface GlobalAutomations {
  tunnelTrackingEnabled: boolean;
  emailAlertsEnabled: boolean;
}
