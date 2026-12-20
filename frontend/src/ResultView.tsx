import { useState } from "react";
import { Phone, ShieldCheck, MapPin, Route as RouteIcon, Building2, Cpu, AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import MapView from "./MapView";
import { CatChip, PriorityBadge, PRI, mapsLink } from "./lib";

export function Section({ icon: I, title, children, right }: any) {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.14em] text-slate-400">
          <I size={14} className="text-slate-500" /> {title}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

export default function ResultView({ inc, mapHeight = 320, staff = false }: { inc: any; mapHeight?: number; staff?: boolean }) {
  const [lang, setLang] = useState<"en" | "ur">(inc.language === "ur" ? "ur" : "en");
  const r = inc.result;
  const pri = PRI[inc.priority] || PRI.Unverified;
  const route = r.route?.routes?.[0];
  const steps = lang === "ur" ? r.safety.steps_ur : r.safety.steps_en;

  return (
    <div className="space-y-4">
      {/* headline */}
      <div className="glass relative overflow-hidden rounded-2xl p-5" style={{ boxShadow: `inset 0 0 0 1px ${pri.color}33` }}>
        <div className="absolute -right-16 -top-16 h-52 w-52 rounded-full blur-3xl" style={{ background: pri.color + "26" }} />
        <div className="relative flex flex-wrap items-center gap-3">
          <span className="font-mono text-sm text-slate-400">{inc.id}</span>
          <PriorityBadge level={inc.priority} />
          <CatChip cat={inc.category} />
          <span className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${r.verified ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-300"}`}>
            {r.verified ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
            {r.verified ? "Sufficient info, human review still required" : "Unverified, needs human review"}
          </span>
        </div>
        <p className="relative mt-3 text-[15px] leading-relaxed text-slate-100">{r.detection.summary}</p>
        {r.detection.summary_ur && r.detection.language !== "ur" && <p className="urdu relative mt-1 text-slate-300">{r.detection.summary_ur}</p>}
        <div className="relative mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
          <span>Confidence <b className="text-slate-200">{Math.round(r.detection.confidence * 100)}%</b></span>
          <span>Language <b className="text-slate-200">{r.detection.language === "ur" ? "Urdu" : "English"}</b></span>
          {staff && <span>Engine <b className="text-slate-200">{r.detection.engine}</b></span>}
        </div>
        {(r.priority.flags.length > 0 || r.detection.missing.length > 0) && (
          <div className="relative mt-3 flex flex-wrap gap-2">
            {[...r.priority.flags, ...r.detection.missing].map((f: string, i: number) => (
              <span key={i} className="rounded-lg bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-300">⚠ {f}</span>
            ))}
          </div>
        )}
        <p className="relative mt-3 text-[11px] text-slate-500">{r.priority.note}</p>
      </div>

      {/* safety */}
      <Section icon={ShieldCheck} title="Safety guidance" right={
        <div className="flex rounded-lg bg-ink-700 p-0.5 text-[11px]">
          {(["en", "ur"] as const).map((l) => (
            <button key={l} onClick={() => setLang(l)} className={`rounded-md px-2.5 py-1 font-medium transition ${lang === l ? "bg-ink-500 text-white" : "text-slate-400"}`}>{l === "en" ? "English" : "اردو"}</button>
          ))}
        </div>}>
        <ol className={`space-y-2.5 ${lang === "ur" ? "urdu" : ""}`}>
          {steps.map((s: string, i: number) => (
            <li key={i} className="flex gap-3 text-sm text-slate-200">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-signal/15 text-[11px] font-semibold text-signal-soft" style={lang === "ur" ? { marginTop: 14 } : {}}>{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {r.safety.contacts.map((c: any) => (
            <a key={c.number} href={`tel:${c.number}`} className="group rounded-xl border border-white/5 bg-ink-800 p-3 transition hover:border-signal/40 hover:bg-ink-700">
              <Phone size={14} className="text-signal-soft" />
              <div className="mt-1 font-mono text-lg font-semibold text-white">{c.number}</div>
              <div className="text-[11px] text-slate-400">{c.label}</div>
            </a>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-slate-500">{r.safety.disclaimer}</p>
      </Section>

      {/* map */}
      <Section icon={MapPin} title="Location, services and candidate route">
        {r.location.resolved ? (
          <>
            <div className="mb-3 text-sm text-slate-300">
              <b className="text-white">{r.location.name}</b>
              <span className="ml-2 text-xs text-slate-500">via {r.location.source}</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-white/5" style={{ height: mapHeight }}>
              <MapView incidents={[inc]} services={r.services} route={route} selected={inc.id} />
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 rounded-xl bg-amber-400/10 p-4 text-sm text-amber-300">
            <AlertCircle size={16} /> Location could not be identified. Please confirm or correct it.
          </div>
        )}
        {route && (
          <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl bg-ink-800 p-3 text-sm">
            <RouteIcon size={16} className="text-info" />
            <span className="text-slate-300">{route.to}</span>
            <span className="font-mono text-white">{route.distance_km} km</span>
            {route.duration_min != null && <span className="font-mono text-white">~{route.duration_min} min</span>}
            <span className="text-[11px] text-slate-500">{route.source}</span>
          </div>
        )}
        <p className="mt-2 text-[11px] text-slate-500">{r.route.note}</p>
      </Section>

      {/* services */}
      <Section icon={Building2} title="Nearby emergency services">
        {r.services.length === 0 ? <p className="text-sm text-slate-400">No services found. Location needed.</p> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {r.services.map((s: any) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-ink-800 p-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-400/10 text-emerald-300"><Building2 size={16} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-white">{s.name}</div>
                  <div className="text-[11px] capitalize text-slate-400">{s.type} · {s.distance_km} km · <span className="text-slate-500">approx. location</span></div>
                </div>
                {s.phone
                  ? <a href={`tel:${s.phone}`} className="rounded-lg bg-ink-600 px-2.5 py-1.5 font-mono text-xs text-slate-200 hover:bg-ink-500">{s.phone}</a>
                  : <a href={mapsLink(s.lat, s.lng)} target="_blank" rel="noreferrer" className="rounded-lg bg-ink-600 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-ink-500">Directions</a>}
              </div>
            ))}
          </div>
        )}
        <p className="mt-2 text-[11px] text-slate-500">Facility names with approximate locations. No unverified phone numbers are shown: in an emergency call 1122 (16 for fire).</p>
      </Section>

      {/* agent trace */}
      <Section icon={Cpu} title="Agent pipeline">
        <div className="flex flex-wrap gap-2">
          {r.trace.map((t: any, i: number) => (
            <div key={i} className="flex items-center gap-2 rounded-lg bg-ink-800 px-3 py-2 text-xs">
              {t.status === "ok" ? <CheckCircle2 size={13} className="text-emerald-400" /> : <XCircle size={13} className="text-signal" />}
              <span className="text-slate-200">{t.agent}</span>
              <span className="font-mono text-slate-500">{t.ms}ms</span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
