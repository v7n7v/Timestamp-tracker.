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
  startAddress?: string;
  endAddress?: string;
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
  routePath?: { lat: number; lng: number; timestamp: number }[];
}

export interface GlobalAutomations {
  tunnelTrackingEnabled: boolean;
  emailAlertsEnabled: boolean;
  alertEmail?: string;
}

export interface AutomationStep {
  id: string;
  type: 'tunnel' | 'loop' | 'a-to-b';
  name: string;
  tunnelId?: string; // If type === 'tunnel'
  startPoint?: LocationPoint;
  endPoint?: LocationPoint;
  startAddress?: string;
  endAddress?: string;
  targetLoops?: number; // If type === 'loop'
  
  // Running state
  status: 'pending' | 'active' | 'completed';
  completedLaps: number;
}

export interface AutomationWorkflow {
  id: string;
  name: string;
  steps: AutomationStep[];
  emailAlertEnabled: boolean;
  emailAddress?: string;
  isActive: boolean;
  currentStepIndex: number;
  spawnedSessionId?: string; // The session recording the stamps for this run
  createdAt: number;
}

