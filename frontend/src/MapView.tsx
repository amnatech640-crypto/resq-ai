import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, CircleMarker } from "react-leaflet";
import L from "leaflet";
import { PRI, CATS } from "./lib";

function pinIcon(color: string, pulse: boolean) {
  return L.divIcon({
    className: "",
    html: `<div class="pin">${pulse ? `<b style="background:${color}55"></b>` : ""}<i style="background:${color};box-shadow:0 0 14px ${color}"></i></div>`,
    iconSize: [22, 22], iconAnchor: [11, 11],
  });
}

function Fit({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 13, { animate: true });
    else map.fitBounds(L.latLngBounds(points as any), { padding: [50, 50], maxZoom: 14 });
  }, [JSON.stringify(points)]);
  return null;
}

export default function MapView({ incidents, selected, onSelect, route, services, height = "100%", fitAll = true }: any) {
  const pts: [number, number][] = [];
  incidents.filter((i: any) => i.lat != null).forEach((i: any) => pts.push([i.lat, i.lng]));
  (services || []).forEach((s: any) => pts.push([s.lat, s.lng]));
  const center: [number, number] = pts[0] || [30.4, 71.5];
  const routeLine = route?.geometry?.map((c: number[]) => [c[1], c[0]]) as [number, number][] | undefined;

  return (
    <MapContainer center={center} zoom={6} style={{ height, width: "100%" }} zoomControl={true} attributionControl={true}>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        className="dark-tiles"
        maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      {fitAll && <Fit points={pts} />}
      {routeLine && <>
        <Polyline positions={routeLine} pathOptions={{ color: "#4da3ff", weight: 9, opacity: 0.18 }} />
        <Polyline positions={routeLine} pathOptions={{ color: "#4da3ff", weight: 3.5, opacity: 0.95, dashArray: route.source?.startsWith("Straight") ? "6 8" : undefined }} />
      </>}
      {(services || []).map((s: any) => (
        <CircleMarker key={s.id} center={[s.lat, s.lng]} radius={7}
          pathOptions={{ color: "#05070d", weight: 2, fillColor: "#2ee6a6", fillOpacity: 1 }}>
          <Popup><b>{s.name}</b><br />{s.type}{s.distance_km != null ? ` · ${s.distance_km} km` : ""}<br /><span style={{ opacity: .6 }}>Location: approximate</span></Popup>
        </CircleMarker>
      ))}
      {incidents.filter((i: any) => i.lat != null).map((i: any) => {
        const c = i.color || PRI[i.priority]?.color || "#94a3b8";
        const active = selected === i.id;
        return (
          <Marker key={i.id} position={[i.lat, i.lng]} icon={pinIcon(c, i.priority === "Critical" || active)}
            eventHandlers={{ click: () => onSelect?.(i.id) }}>
            <Popup>
              <b>{i.id}</b> · {CATS[i.category]?.en}<br />
              <span style={{ color: c }}>{i.priority || "Your location"}</span> · {i.location_name}<br />
              <span style={{ opacity: .7, fontSize: 12 }}>{(i.description || "").slice(0, 90)}</span>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
