import { useEffect, useState } from "react";
import { Phone, Building2, UserRound, Clock, Share2, Navigation, ChevronLeft, ShieldCheck, ListChecks, MapPin, CheckCircle2 } from "lucide-react";
import { api, CatChip, STATUS_TEXT, savedReports, trackLink, mapsLink, timeAgo, type SavedReport } from "./lib";
import MapView from "./MapView";
import { Section } from "./ResultView";
import EditReport from "./EditReport";

const STEPS = ["Received", "Assigned", "On the way", "On scene", "Resolved"];

function Stepper({ status }: { status: string }) {
  const st = STATUS_TEXT[status] || STATUS_TEXT["New"];
  if (status === "False Alarm") return <div className="rounded-xl bg-slate-400/10 p-3 text-sm text-slate-300">This report was closed as a false alarm by the reviewer.</div>;
  return (
    <div className="flex items-center">
      {STEPS.map((s, i) => {
        const done = i <= st.step;
        return (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${done ? "text-ink-950" : "bg-ink-700 text-slate-500"}`} style={done ? { background: st.color } : {}}>
                {done ? <CheckCircle2 size={15} /> : i + 1}
              </span>
              <span className={`text-[10px] ${done ? "text-slate-200" : "text-slate-500"}`}>{s}</span>
            </div>
            {i < STEPS.length - 1 && <span className="mx-1 mb-5 h-0.5 flex-1 rounded" style={{ background: i < st.step ? st.color : "#1c2540" }} />}
          </div>
        );
      })}
    </div>
  );
}

export function TrackPage({ id, token }: { id: string; token: string }) {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  const [lang, setLang] = useState<"en" | "ur">("en");
  const [copied, setCopied] = useState(false);
  const [rev, setRev] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () => api(`/track/${id}?t=${encodeURIComponent(token)}`).then((x) => { if (alive) { setD(x); setErr(""); } }).catch((e) => alive && setErr(e.message));
    load();
    const t = setInterval(load, 8000);
    return () => { alive = false; clearInterval(t); };
  }, [id, token, rev]);

  async function share() {
    const url = trackLink(id, token);
    try {
      if (navigator.share) await navigator.share({ title: `ResQ ${id}`, text: "Track this emergency report", url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch {}
  }

  if (err && !d) return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <p className="text-slate-300">{err === "Report not found" ? "This report was not found, or the tracking link is incomplete." : err}</p>
      <a href="#reports" className="mt-4 inline-block text-sm text-info">← My reports</a>
    </div>
  );
  if (!d) return <p className="p-16 text-center text-slate-500">Loading…</p>;

  const st = STATUS_TEXT[d.status] || STATUS_TEXT["New"];
  const a = d.assigned;
  const incPt = { id: d.id, lat: d.lat, lng: d.lng, color: "#ff3b4e", location_name: d.location_name, description: d.description, category: d.category };
  const route = a && d.lat != null ? { geometry: [[a.lng, a.lat], [d.lng, d.lat]], source: "Straight-line (indicative only)" } : undefined;
  const steps = lang === "ur" ? d.safety?.steps_ur : d.safety?.steps_en;

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 pb-24 pt-8">
      <a href="#reports" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"><ChevronLeft size={14} /> My reports</a>

      <div className="glass relative overflow-hidden rounded-2xl p-5" style={{ boxShadow: `inset 0 0 0 1px ${st.color}44` }}>
        <div className="absolute -right-14 -top-14 h-48 w-48 rounded-full blur-3xl" style={{ background: st.color + "22" }} />
        <div className="relative flex flex-wrap items-center gap-3">
          <span className="font-mono text-sm text-slate-400">{d.id}</span>
          <CatChip cat={d.category} />
          <span className="ml-auto text-[11px] text-slate-500">updated {timeAgo(d.updated_at)}</span>
        </div>
        <div className="relative mt-3 flex flex-wrap items-baseline gap-3">
          <h2 className="text-2xl font-bold text-white">{st.en}</h2>
          <span className="urdu text-lg" style={{ color: st.color }}>{st.ur}</span>
        </div>
        <p dir="auto" className="relative mt-2 text-sm text-slate-300">{d.description}</p>
        <div className="relative mt-5"><Stepper status={d.status} /></div>
      </div>

      <Section icon={Building2} title="Who is responding">
        {a || d.handler ? (
          <div className="space-y-3">
            {a && (
              <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-ink-800 p-3">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-400/10 text-emerald-300"><Building2 size={18} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white">{a.name}</div>
                  <div className="text-[11px] capitalize text-slate-400">{a.type} service · assigned by reviewer</div>
                </div>
                {a.phone && <a href={`tel:${a.phone}`} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400/15 px-3 py-2 text-xs font-semibold text-emerald-300"><Phone size={13} /> {a.phone}</a>}
              </div>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {d.handler && <div className="flex items-center gap-2 rounded-xl bg-ink-800 p-3 text-sm text-slate-200"><UserRound size={15} className="text-info" /><span><span className="text-[11px] text-slate-500">Handled by</span><br />{d.handler}</span></div>}
              {d.eta_min && <div className="flex items-center gap-2 rounded-xl bg-ink-800 p-3 text-sm text-slate-200"><Clock size={15} className="text-amber2" /><span><span className="text-[11px] text-slate-500">Estimated arrival</span><br />about {d.eta_min} min (reviewer estimate)</span></div>}
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-400">No responder has been assigned yet. A reviewer will assign one. This page updates automatically. If it is urgent, call <a className="font-semibold text-signal-soft" href="tel:1122">1122</a> now.</p>
        )}
      </Section>

      {d.lat != null && (
        <Section icon={MapPin} title="Where" right={<a href={mapsLink(d.lat, d.lng)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-info"><Navigation size={12} /> Open in Maps</a>}>
          <div className="mb-2 text-sm text-slate-300">{d.location_name}</div>
          <div className="h-64 overflow-hidden rounded-xl border border-white/5">
            <MapView incidents={[incPt]} services={a ? [{ id: a.name, lat: a.lat, lng: a.lng, name: a.name, type: a.type }] : []} route={route} selected={d.id} />
          </div>
          {a && <p className="mt-2 text-[11px] text-slate-500">Dashed line is indicative only, not the vehicle's actual path. Facility location is approximate.</p>}
        </Section>
      )}

      <Section icon={ListChecks} title="Updates">
        <ol className="space-y-3 border-l border-white/10 pl-4">
          {d.timeline.map((t: any, i: number) => (
            <li key={i} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: i === 0 ? st.color : "#2a3558" }} />
              <div className="text-sm text-slate-200">{t.event}</div>
              <div className="font-mono text-[11px] text-slate-500">{new Date(t.at).toLocaleString()}</div>
            </li>
          ))}
        </ol>
      </Section>

      {!["Resolved", "False Alarm"].includes(d.status) && (
        <Section icon={ListChecks} title="Update your report">
          <EditReport onSubmit={async (body) => {
            await api(`/track/${id}/update?t=${encodeURIComponent(token)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
            setRev((r) => r + 1);
          }} />
        </Section>
      )}

      {steps && (
        <Section icon={ShieldCheck} title="While you wait" right={
          <div className="flex rounded-lg bg-ink-700 p-0.5 text-[11px]">
            {(["en", "ur"] as const).map((l) => <button key={l} onClick={() => setLang(l)} className={`rounded-md px-2.5 py-1 font-medium ${lang === l ? "bg-ink-500 text-white" : "text-slate-400"}`}>{l === "en" ? "English" : "اردو"}</button>)}
          </div>}>
          <ol className={`space-y-2.5 ${lang === "ur" ? "urdu" : ""}`}>
            {steps.map((s: string, i: number) => <li key={i} className="flex gap-3 text-sm text-slate-200"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-signal/15 text-[11px] font-semibold text-signal-soft">{i + 1}</span><span>{s}</span></li>)}
          </ol>
        </Section>
      )}

      <div className="flex flex-wrap gap-2">
        <a href="tel:1122" className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-signal to-[#ff6a3b] py-3.5 text-sm font-semibold text-white"><Phone size={16} /> Call 1122</a>
        <button onClick={share} className="inline-flex items-center gap-2 rounded-2xl bg-ink-600 px-5 text-sm text-slate-200 hover:bg-ink-500"><Share2 size={15} /> {copied ? "Link copied" : "Share tracking link"}</button>
      </div>
      <p className="text-center text-[11px] text-slate-600">Status is entered by human reviewers. This report does not automatically call emergency services.</p>
    </div>
  );
}

export function MyReports() {
  const [list] = useState<SavedReport[]>(savedReports());
  const [live, setLive] = useState<Record<string, any>>({});

  useEffect(() => {
    list.forEach((r) => api(`/track/${r.id}?t=${encodeURIComponent(r.token)}`).then((x) => setLive((p) => ({ ...p, [r.id]: x }))).catch(() => {}));
  }, [list]);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-10">
      <h2 className="text-2xl font-bold text-white">My reports</h2>
      <p className="mt-1 text-sm text-slate-400">Reports you submitted from this device, with live status and who is responding.</p>
      <div className="mt-6 space-y-3">
        {list.length === 0 && <div className="glass rounded-2xl p-8 text-center text-sm text-slate-500">No reports yet. <a href="#" className="text-info">Report an emergency</a></div>}
        {list.map((r) => {
          const l = live[r.id]; const st = STATUS_TEXT[l?.status || "New"];
          return (
            <a key={r.id} href={`#track/${r.id}/${r.token}`} className="glass block rounded-2xl p-4 transition hover:border-white/20">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-500">{r.id}</span>
                <CatChip cat={r.category} />
                <span className="ml-auto rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ color: st.color, background: st.color + "1f" }}>{l ? st.en : "…"}</span>
              </div>
              <p dir="auto" className="mt-2 line-clamp-2 text-sm text-slate-200">{r.summary}</p>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>{l?.assigned ? `Responding: ${l.assigned.name}` : "Waiting for assignment"}</span>
                <span>{timeAgo(r.created_at)}</span>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
