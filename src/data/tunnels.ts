export interface TunnelDefinition {
  id: string;
  name: string;
  city: string;
  pointA: { lat: number; lng: number };
  pointB: { lat: number; lng: number };
}

export const US_TUNNELS: TunnelDefinition[] = [
  // New York City
  {
    id: "nyc-lincoln",
    name: "Lincoln Tunnel",
    city: "New York City, NY",
    pointA: { lat: 40.7588, lng: -74.0044 }, // Manhattan
    pointB: { lat: 40.7634, lng: -74.0186 }, // Weehawken
  },
  {
    id: "nyc-holland",
    name: "Holland Tunnel",
    city: "New York City, NY",
    pointA: { lat: 40.7226, lng: -74.0076 }, // Manhattan
    pointB: { lat: 40.7279, lng: -74.0322 }, // Jersey City
  },
  {
    id: "nyc-brooklyn-battery",
    name: "Hugh L. Carey (Brooklyn-Battery) Tunnel",
    city: "New York City, NY",
    pointA: { lat: 40.7042, lng: -74.0151 }, // Manhattan
    pointB: { lat: 40.6808, lng: -74.0084 }, // Brooklyn
  },
  {
    id: "nyc-queens-midtown",
    name: "Queens Midtown Tunnel",
    city: "New York City, NY",
    pointA: { lat: 40.7441, lng: -73.9722 }, // Manhattan
    pointB: { lat: 40.7424, lng: -73.9554 }, // Queens
  }
  // We can add more tunnels later
];
