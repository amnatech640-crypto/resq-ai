import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { LocateFixed, Search, X, MapPin, Loader2 } from "lucide-react";
import { api } from "./lib";

export type Place = { lat: number; lng: number; name: string } | null;

const icon = L.divIcon({
  className: "",
  html: `<div class="pin"><b style="background:#ff3b4e55"></b><i style="background:#ff3b4e;box-shadow:0 0 14px #ff3b4e"></i></div>`,
  iconSize: [22, 22], iconAnchor: [11, 11],
});

function Fly({ p }: { p: Place }) {
  const map = useMap();
  const last = useRef("");
  useEffect(() => {
    if (!p) return;
    const k = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
    if (k === last.current) return;
    last.current = k;
    map.flyTo([p.lat, p.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [p?.lat, p?.lng]);
  return null;
}

function Clicks({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

type Props = {
  value: Place;
  onChange: (p: Place) => void;
  onText?: (t: string) => void;
  height?: number;
  placeholder?: string;
  gpsLabel?: string;
};

export default function LocationPicker({ value, onChange, onText, height = 250, placeholder = "Search area, street or landmark", gpsLabel = "Use my GPS" }: Props) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ name: string; lat: number; lng: number }[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const timer = useRef<any>(null);

  function typed(v: string) {
    setQ(v); onText?.(v); setMsg("");
    if (value) onChange(null);
    clearTimeout(timer.current);
    if (v.trim().length < 3) { setHits([]); return; }
    timer.current = setTimeout(async () => {
      setBusy(true);
      try { const r = await api<any[]>(`/geocode?q=${encodeURIComponent(v.trim())}`); setHits(r); setOpen(true); if (!r.length) setMsg("No match. Try another spelling, or tap the map to drop a pin."); }
      catch { setHits([]); setMsg("Search is unavailable right now. Tap the map to drop a pin."); }
      finally { setBusy(false); }
    }, 450);
  }

  async function place(lat: number, lng: number, name?: string) {
    onChange({ lat, lng, name: name || "Pinned location" });
    setHits([]); setOpen(false); setMsg("");
    if (!name) {
      try {
        const r = await api<{ name: string | null }>(`/reverse?lat=${lat}&lng=${lng}`);
        if (r.name) { onChange({ lat, lng, name: r.name }); setQ(r.name); onText?.(r.name); }
      } catch {}
    } else { setQ(name); onText?.(name); }
  }

  function gps() {
    setMsg("");
    if (!navigator.geolocation) { setMsg("GPS is not available. Tap the map to drop a pin."); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(false); place(p.coords.latitude, p.coords.longitude); },
      () => { setBusy(false); setMsg("Could not get GPS. Allow location access, or tap the map to drop a pin."); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function clear() { onChange(null); setQ(""); onText?.(""); setHits([]); setMsg(""); }

  return (
    <div id="loc-picker" dir="ltr">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input value={q} onChange={(e) => typed(e.target.value)} onFocus={() => hits.length && setOpen(true)} placeholder={placeholder} dir="auto"
            className="w-full rounded-xl border border-white/5 bg-ink-900/80 py-3 pl-10 pr-9 text-sm text-white placeholder:text-slate-600 focus:border-info/50 focus:outline-none" />
          {busy ? <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-500" />
            : q && <button onClick={clear} aria-label="Clear" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"><X size={15} /></button>}
          {open && hits.length > 0 && (
            <ul className="absolute z-[1100] mt-1 max-h-56 w-full overflow-auto rounded-xl border border-white/10 bg-ink-800 p-1 shadow-2xl">
              {hits.map((h, i) => (
                <li key={i}>
                  <button onClick={() => place(h.lat, h.lng, h.name)} className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-ink-600">
                    <MapPin size={13} className="mt-0.5 shrink-0 text-signal-soft" /> <span>{h.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button onClick={gps} className={`inline-flex items-center gap-2 rounded-xl px-4 text-sm transition ${value?.name === "Pinned location" || value ? "bg-emerald-400/15 text-emerald-300" : "bg-ink-600 text-slate-200 hover:bg-ink-500"}`}>
          <LocateFixed size={15} /> <span className="hidden sm:inline">{gpsLabel}</span>
        </button>
      </div>

      <div className="mt-2 overflow-hidden rounded-2xl border border-white/5" style={{ height }}>
        <MapContainer center={value ? [value.lat, value.lng] : [30.4, 71.5]} zoom={value ? 15 : 5} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
          <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" className="dark-tiles" maxZoom={19}
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
          <Clicks onPick={(la, ln) => place(la, ln)} />
          <Fly p={value} />
          {value && <Marker position={[value.lat, value.lng]} icon={icon} draggable
            eventHandlers={{ dragend: (e) => { const ll = (e.target as L.Marker).getLatLng(); place(ll.lat, ll.lng); } }} />}
        </MapContainer>
      </div>

      <p className={`mt-2 text-xs ${value ? "text-emerald-300" : "text-slate-500"}`}>
        {value ? <>📍 {value.name} <span className="text-slate-500">({value.lat.toFixed(4)}, {value.lng.toFixed(4)}). Drag the pin to adjust.</span></>
          : "Tap the map to drop a pin, pick a search result, or use GPS."}
      </p>
      {msg && <p className="mt-1 text-xs text-amber-300">{msg}</p>}
    </div>
  );
}
