// ANIS 3.0 — Travel, Weather & Navigation (web side).
// OpenStreetMap-based routing/geocoding with caching and rate-limit respect;
// Open-Meteo for weather (free, documented). No fares or distances are ever
// invented: every number comes from a provider response or is labelled
// "estimate".

export type TravelMode = "driving" | "walking" | "cycling";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface GeocodeResult {
  name: string;
  lat: number;
  lng: number;
  provider: "nominatim" | "manual" | "cache";
  fetchedAt: number;
}

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
  mode: TravelMode;
  provider: string;
  geometry: [number, number][]; // [lat, lng]
  fetchedAt: number;
  isEstimate: true;
}

export interface WeatherNow {
  temperatureC: number;
  rainProbabilityPct: number | null;
  summary: string;
  fetchedAt: number;
  provider: "open-meteo";
}

export interface ItineraryOption {
  kind: "train" | "bus" | "drive";
  label: string;
  departTime: string | null;
  arriveTime: string | null;
  durationText: string | null;
  fare: string | null; // null = NOT VERIFIED, never invented
  bookingUrl: string | null;
  dataSource: string;
}

export const OFFICIAL_BOOKING_URLS = {
  irctc: "https://www.irctc.co.in/",
  irctcGuide: "https://contents.irctc.co.in/en/bookEticket.html",
  redbus: "https://www.redbus.in/",
};

// --------------------------------------------------------------------------- //
// Geocoding (Nominatim, cached, identified, rate-limited client-side)
// --------------------------------------------------------------------------- //

const geoCache = new Map<string, GeocodeResult>();
let lastGeoRequestAt = 0;
const GEO_MIN_INTERVAL_MS = 1100; // Nominatim public policy: max 1 req/s, identified app

export async function geocode(query: string, signal?: AbortSignal): Promise<GeocodeResult | null> {
  const key = query.trim().toLowerCase();
  const cached = geoCache.get(key);
  if (cached) return { ...cached, provider: "cache" };
  const wait = lastGeoRequestAt + GEO_MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastGeoRequestAt = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  if (!data.length) return null;
  const result: GeocodeResult = {
    name: data[0].display_name,
    lat: Number(data[0].lat),
    lng: Number(data[0].lon),
    provider: "nominatim",
    fetchedAt: Date.now(),
  };
  geoCache.set(key, result);
  return result;
}

export function manualLocation(lat: number, lng: number, name: string): GeocodeResult {
  return { name, lat, lng, provider: "manual", fetchedAt: Date.now() };
}

// --------------------------------------------------------------------------- //
// Routing (OSRM public demo by default; swappable)
// --------------------------------------------------------------------------- //

const ROUTING_PROFILES: Record<TravelMode, string> = {
  driving: "driving",
  walking: "foot",
  cycling: "bike",
};

export interface RoutingConfig {
  baseUrl: string;
}
export const DEFAULT_ROUTING: RoutingConfig = { baseUrl: "https://router.project-osrm.org" };

export async function route(
  origin: LatLng,
  destination: LatLng,
  mode: TravelMode,
  config: RoutingConfig = DEFAULT_ROUTING,
  signal?: AbortSignal,
): Promise<RouteResult | null> {
  const profile = ROUTING_PROFILES[mode];
  const url =
    `${config.baseUrl}/route/v1/${profile}/` +
    `${origin.lng},${origin.lat};${destination.lng},${destination.lat}` +
    `?overview=full&geometries=geojson`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    routes?: {
      distance: number;
      duration: number;
      geometry: { coordinates: [number, number][] };
    }[];
  };
  const r = data.routes?.[0];
  if (!r) return null;
  return {
    distanceKm: Math.round((r.distance / 1000) * 10) / 10,
    durationMin: Math.round(r.duration / 60),
    mode,
    provider: `OSRM (${profile})`,
    geometry: r.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]),
    fetchedAt: Date.now(),
    isEstimate: true,
  };
}

// --------------------------------------------------------------------------- //
// Weather (Open-Meteo — free, no key; quotas documented in README)
// --------------------------------------------------------------------------- //

export async function weatherAt(point: LatLng, signal?: AbortSignal): Promise<WeatherNow | null> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${point.lat}&longitude=${point.lng}` +
    `&current=temperature_2m,precipitation_probability,weather_code`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    current?: { temperature_2m: number; precipitation_probability?: number; weather_code: number };
  };
  if (!data.current) return null;
  return {
    temperatureC: Math.round(data.current.temperature_2m),
    rainProbabilityPct: data.current.precipitation_probability ?? null,
    summary: describeWeatherCode(data.current.weather_code),
    fetchedAt: Date.now(),
    provider: "open-meteo",
  };
}

export function describeWeatherCode(code: number): string {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Fog";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Rain showers";
  return "Severe weather possible — check official alerts";
}

// --------------------------------------------------------------------------- //
// Itinerary building — train/bus data comes only from official sources
// --------------------------------------------------------------------------- //

export function trainOptions(originStation: string, destinationStation: string): ItineraryOption[] {
  // No official free Indian Railways API is configured; ANIS never invents
  // schedules or fares. It prepares the search and opens the official site.
  return [
    {
      kind: "train",
      label: `${originStation} → ${destinationStation} (live search)`,
      departTime: null,
      arriveTime: null,
      durationText: null,
      fare: null,
      bookingUrl: OFFICIAL_BOOKING_URLS.irctc,
      dataSource: "IRCTC official website (open in Edge; ANIS does not scrape or bypass security)",
    },
  ];
}

export function busOptions(origin: string, destination: string): ItineraryOption[] {
  return [
    {
      kind: "bus",
      label: `${origin} → ${destination} (live search)`,
      departTime: null,
      arriveTime: null,
      durationText: null,
      fare: null,
      bookingUrl: OFFICIAL_BOOKING_URLS.redbus,
      dataSource: "redBus official website (open in Edge)",
    },
  ];
}

export interface TripPlan {
  id: string;
  origin: GeocodeResult;
  destination: GeocodeResult;
  date: string;
  route: RouteResult | null;
  weather: WeatherNow | null;
  options: ItineraryOption[];
  savedAt: number;
  reminderRequested: boolean;
}

const tripMemory: TripPlan[] = [];

export function saveTrip(plan: TripPlan): void {
  tripMemory.unshift(plan);
  if (tripMemory.length > 50) tripMemory.length = 50;
}

export function listTrips(): TripPlan[] {
  return [...tripMemory];
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)) * 10) / 10;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
