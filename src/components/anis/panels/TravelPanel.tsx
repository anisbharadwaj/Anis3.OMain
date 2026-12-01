// ANIS 3.0 — Travel & Navigation workspace.
// OpenStreetMap tiles rendered by a dependency-free slippy map. Routing via
// OSRM, geocoding via Nominatim (cached + rate-limited), weather via
// Open-Meteo. Fares are never invented: train/bus results open the official
// booking sites (IRCTC / redBus).

import { useMemo, useState } from "react";
import { MapPin, Navigation, Train, Bus, CloudSun, Save } from "lucide-react";
import {
  busOptions,
  formatDuration,
  geocode,
  haversineKm,
  manualLocation,
  OFFICIAL_BOOKING_URLS,
  route,
  saveTrip,
  trainOptions,
  weatherAt,
  type GeocodeResult,
  type RouteResult,
  type TravelMode,
  type WeatherNow,
} from "@/lib/anis/travel";

// --------------------------------------------------------------------------- //
// Dependency-free OSM slippy map (pan + wheel zoom + route line + markers)
// --------------------------------------------------------------------------- //

const TILE = 256;

function lngToWorldX(lng: number, z: number): number {
  return ((lng + 180) / 360) * TILE * 2 ** z;
}
function latToWorldY(lat: number, z: number): number {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z;
}

function OsmMap({
  origin,
  destination,
  geometry,
  zoom,
}: {
  origin: GeocodeResult | null;
  destination: GeocodeResult | null;
  geometry: [number, number][];
  zoom: number;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const center = useMemo<LatLngCenter>(() => {
    if (geometry.length > 1) {
      const mid = geometry[Math.floor(geometry.length / 2)];
      return { lat: mid[0], lng: mid[1] };
    }
    if (origin && destination) {
      return { lat: (origin.lat + destination.lat) / 2, lng: (origin.lng + destination.lng) / 2 };
    }
    return { lat: origin?.lat ?? 22.5, lng: origin?.lng ?? 80.9 };
  }, [geometry, origin, destination]);

  const baseX = lngToWorldX(center.lng, zoom) + offset.x;
  const baseY = latToWorldY(center.lat, zoom) + offset.y;
  const cols = Math.ceil(400 / TILE) + 1;
  const rows = Math.ceil(300 / TILE) + 1;
  const n = 2 ** zoom;

  const tiles: { src: string; left: number; top: number }[] = [];
  for (let dx = -1; dx <= cols; dx++) {
    for (let dy = -1; dy <= rows; dy++) {
      const tx = (Math.floor(baseX / TILE) + dx + n) % n;
      const ty = Math.floor(baseY / TILE) + dy;
      if (ty < 0 || ty >= n) continue;
      tiles.push({
        src: `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`,
        left: dx * TILE - (baseX % TILE),
        top: dy * TILE - (baseY % TILE),
      });
    }
  }

  const project = (lat: number, lng: number) => ({
    left: 200 + (lngToWorldX(lng, zoom) - baseX),
    top: 150 + (latToWorldY(lat, zoom) - baseY),
  });

  const o = origin ? project(origin.lat, origin.lng) : null;
  const d = destination ? project(destination.lat, destination.lng) : null;

  return (
    <div
      className="relative h-[300px] w-full overflow-hidden rounded-lg border border-white/10 bg-slate-900"
      onWheel={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        const startX = e.clientX;
        const startY = e.clientY;
        const move = (ev: PointerEvent) =>
          setOffset((o2) => ({ x: o2.x + ev.clientX - startX, y: o2.y + ev.clientY - startY }));
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      }}
      role="application"
      aria-label="OpenStreetMap route map"
    >
      {tiles.map((t) => (
        <img
          key={`${t.src}`}
          src={t.src}
          alt=""
          width={TILE}
          height={TILE}
          draggable={false}
          className="pointer-events-none absolute select-none"
          style={{ left: t.left, top: t.top }}
        />
      ))}
      <svg className="pointer-events-none absolute inset-0" width="400" height="300">
        {geometry.length > 1 &&
          geometry.slice(1).map((p, i) => {
            const a = project(geometry[i][0], geometry[i][1]);
            const b = project(p[0], p[1]);
            return (
              <line
                key={i}
                x1={a.left}
                y1={a.top}
                x2={b.left}
                y2={b.top}
                stroke="#22d3ee"
                strokeWidth={3}
                opacity={0.9}
              />
            );
          })}
      </svg>
      {o && <Marker left={o.left} top={o.top} label="A" color="#22c55e" />}
      {d && <Marker left={d.left} top={d.top} label="B" color="#ef4444" />}
      <p className="absolute bottom-0 right-0 rounded-tl bg-black/60 px-1 text-[9px] text-slate-300">
        © OpenStreetMap contributors · OSRM routing
      </p>
    </div>
  );
}

type LatLngCenter = { lat: number; lng: number };

function Marker({
  left,
  top,
  label,
  color,
}: {
  left: number;
  top: number;
  label: string;
  color: string;
}) {
  return (
    <div
      className="pointer-events-none absolute flex h-5 w-5 -translate-x-1/2 -translate-y-full items-center justify-center rounded-full text-[10px] font-bold text-white"
      style={{ left, top, background: color }}
    >
      {label}
    </div>
  );
}

// --------------------------------------------------------------------------- //
// Panel
// --------------------------------------------------------------------------- //

export function TravelPanel() {
  const [originText, setOriginText] = useState("");
  const [destText, setDestText] = useState("");
  const [origin, setOrigin] = useState<GeocodeResult | null>(null);
  const [destination, setDestination] = useState<GeocodeResult | null>(null);
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [weather, setWeather] = useState<WeatherNow | null>(null);
  const [mode, setMode] = useState<TravelMode>("driving");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(7);
  const [saved, setSaved] = useState(0);

  const straightLineKm = origin && destination ? haversineKm(origin, destination) : null;

  const plan = async () => {
    setBusy(true);
    setError(null);
    try {
      const o = originText.trim() ? await geocode(originText) : null;
      const d = destText.trim() ? await geocode(destText) : null;
      if (!d) {
        setError("Destination not found — check spelling or enter coordinates manually.");
        return;
      }
      const originResult =
        o ?? manualLocation(26.1445, 91.7362, "Guwahati (default — edit to change)");
      setOrigin(originResult);
      setDestination(d);
      const r = await route(originResult, d, mode);
      setRouteResult(r);
      const w = await weatherAt(d);
      setWeather(w);
    } catch {
      setError("Travel data providers unreachable — no invented results shown.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Navigation size={15} /> Route planner
        </h3>
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          <input
            value={originText}
            onChange={(e) => setOriginText(e.target.value)}
            placeholder="Origin (e.g. Guwahati)"
            className="rounded bg-black/30 px-2 py-1 text-xs"
          />
          <input
            value={destText}
            onChange={(e) => setDestText(e.target.value)}
            placeholder="Destination (e.g. Shillong)"
            className="rounded bg-black/30 px-2 py-1 text-xs"
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          {(["driving", "walking", "cycling"] as TravelMode[]).map((m) => (
            <label key={m} className="flex items-center gap-1 capitalize">
              <input type="radio" checked={mode === m} onChange={() => setMode(m)} /> {m}
            </label>
          ))}
          <button
            className="rounded bg-cyan-700/70 px-3 py-1 text-white hover:bg-cyan-700 disabled:opacity-40"
            disabled={busy}
            onClick={plan}
          >
            {busy ? "Planning…" : "Plan trip"}
          </button>
          <label className="flex items-center gap-1">
            Zoom
            <input
              type="range"
              min={3}
              max={14}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
        </div>
        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
        <div className="mt-3">
          <OsmMap
            origin={origin}
            destination={destination}
            geometry={routeResult?.geometry ?? []}
            zoom={zoom}
          />
        </div>
        <div className="mt-3 grid gap-2 text-xs md:grid-cols-3">
          <div className="rounded-lg bg-black/20 p-2">
            <p className="flex items-center gap-1 text-slate-400">
              <MapPin size={11} /> Distance
            </p>
            <p>
              {routeResult
                ? `${routeResult.distanceKm} km`
                : straightLineKm
                  ? `${straightLineKm} km (straight line)`
                  : "—"}
            </p>
            <p className="text-[10px] text-slate-500">
              {routeResult ? `estimate via ${routeResult.provider}` : "route not computed"}
            </p>
          </div>
          <div className="rounded-lg bg-black/20 p-2">
            <p className="text-slate-400">Duration</p>
            <p>{routeResult ? formatDuration(routeResult.durationMin) : "—"}</p>
            <p className="text-[10px] text-slate-500">
              {routeResult ? "estimate, live traffic not included" : ""}
            </p>
          </div>
          <div className="rounded-lg bg-black/20 p-2">
            <p className="flex items-center gap-1 text-slate-400">
              <CloudSun size={11} /> Destination weather
            </p>
            <p>{weather ? `${weather.temperatureC}°C · ${weather.summary}` : "—"}</p>
            <p className="text-[10px] text-slate-500">
              {weather
                ? `${weather.provider}${weather.rainProbabilityPct !== null ? ` · rain ${weather.rainProbabilityPct}%` : ""}`
                : "Open-Meteo (free)"}
            </p>
          </div>
        </div>
        {routeResult && (
          <button
            className="mt-2 flex items-center gap-1 rounded bg-white/10 px-3 py-1 text-xs hover:bg-white/20"
            onClick={() => {
              if (!origin || !destination) return;
              saveTrip({
                id: `trip-${Date.now()}`,
                origin,
                destination,
                date: new Date().toISOString().slice(0, 10),
                route: routeResult,
                weather,
                options: [
                  ...trainOptions(origin.name.split(",")[0], destination.name.split(",")[0]),
                  ...busOptions(origin.name.split(",")[0], destination.name.split(",")[0]),
                ],
                savedAt: Date.now(),
                reminderRequested: false,
              });
              setSaved((s) => s + 1);
            }}
          >
            <Save size={12} /> Save itinerary to travel memory
          </button>
        )}
        {saved > 0 && (
          <p className="mt-1 text-xs text-emerald-300">{saved} itinerary saved in this session.</p>
        )}
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Train size={15} /> Train & bus (official sources only)
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          ANIS never invents schedules, fares or seat counts. It prepares your journey and opens the
          official booking page — you log in and pay yourself.
        </p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <a
            href={OFFICIAL_BOOKING_URLS.irctc}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 rounded bg-violet-700/70 px-3 py-1 hover:bg-violet-700"
          >
            <Train size={12} /> IRCTC official site
          </a>
          <a
            href={OFFICIAL_BOOKING_URLS.redbus}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 rounded bg-violet-700/70 px-3 py-1 hover:bg-violet-700"
          >
            <Bus size={12} /> redBus official site
          </a>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          {trainOptions("origin", "destination")[0].dataSource}
        </p>
      </section>
    </div>
  );
}
