import { useEffect, useMemo, useState } from "react";
import { Activity, Siren, ClipboardCheck, CheckCheck, X, Lock, Search, LogOut, Phone, Building2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, CartesianGrid } from "recharts";
import EditReport from "./EditReport";
import { api, adminApi, getPin, setPin, CATS, PRI, STATUSES, CatChip, PriorityBadge, timeAgo } from "./lib";
import MapView from "./MapView";
import ResultView from "./ResultView";

function Kpi({ icon: I, label, value, color, delay }: any) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }} className="glass relative overflow-hidden rounded-2xl p-4">
      <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl" style={{ background: color + "30" }} />
      <div className="relative flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: color + "1f", color }}><I size={18} /></span>
        <div>
          <div className="text-2xl font-bold tabular-nums text-white">{value}</div>
          <div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div>
        </div>
      </div>
    </motion.div>
  );
}

const tip = { contentStyle: { background: "#0d1220", border: "1px solid #1c2540", borderRadius: 10, fontSize: 12 }, labelStyle: { color: "#94a3b8" }, itemStyle: { color: "#e8ecf6" } };

export default function Dashboard() {
  const [items, setItems] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [fCat, setFCat] = useState("all");
  const [fPri, setFPri] = useState("all");
  const [fStatus, setFStatus] = useState("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [authed, setAuthed] = useState<boolean | null>(getPin() ? null : false);
  const [pinIn, setPinIn] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [services, setServices] = useState<any[]>([]);
  const [health, setHealth] = useState<any>(null);
  const [svc, setSvc] = useState("");
  const [handler, setHandler] = useState("");
  const [eta, setEta] = useState("");

  const logout = () => { setPin(""); setAuthed(false); setItems([]); setStats(null); setSel(null); };
  async function login() {
    setLoginErr(""); setPin(pinIn);
    try { await adminApi("/auth/check"); setAuthed(true); setPinIn(""); } catch (e: any) { setPin(""); setLoginErr(e.message); }
  }
  useEffect(() => { if (getPin()) adminApi("/auth/check").then(() => setAuthed(true)).catch(() => { setPin(""); setAuthed(false); }); }, []);
  useEffect(() => { api("/services").then(setServices).catch(() => {}); api("/health").then(setHealth).catch(() => {}); }, []);

  const load = async () => {
    try {
      const [i, s] = await Promise.all([adminApi("/incidents"), adminApi("/stats")]);
      setItems(i); setStats(s);
    } catch (e: any) { if (/PIN/i.test(e.message)) logout(); }
  };
  useEffect(() => { if (authed !== true) return; load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [authed]);
  useEffect(() => {
    if (!sel) { setDetail(null); return; }
    adminApi(`/incidents/${sel}`).then((d) => { setDetail(d); setSvc(d.assigned_service_id || ""); setHandler(d.handler || ""); setEta(d.eta_min ? String(d.eta_min) : ""); setMsg(""); }).catch(() => {});
  }, [sel]);

  const filtered = useMemo(() => items.filter((i) =>
    (fCat === "all" || i.category === fCat) && (fPri === "all" || i.priority === fPri) && (fStatus === "all" || i.status === fStatus) &&
    (!q || (i.description + i.location_name + i.id).toLowerCase().includes(q.toLowerCase()))
  ).sort((a, b) => (PRI[a.priority]?.rank ?? 9) - (PRI[b.priority]?.rank ?? 9) || b.created_at.localeCompare(a.created_at)), [items, fCat, fPri, fStatus, q]);

  async function update(body: any) {
    setMsg("");
    try {
      const d = await adminApi(`/incidents/${sel}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      setDetail(d); load(); setMsg("Updated");
    } catch (e: any) { setMsg(e.message); }
  }

  const catData = stats ? Object.entries(stats.by_category).map(([k, v]) => ({ name: CATS[k]?.en || k, value: v as number, color: CATS[k]?.color })) : [];
  const priData = stats ? ["Critical", "High", "Medium", "Low", "Unverified"].map((k) => ({ name: k, n: stats.by_priority[k] || 0, color: PRI[k].color })) : [];
  const trend = stats ? stats.trend.map((t: any) => ({ t: t.t.slice(5, 10) + " " + t.t.slice(11) + "h", n: t.n })) : [];

  const sel_ = "rounded-xl border border-white/5 bg-ink-800 px-3 py-2 text-xs text-slate-200 focus:outline-none";

  if (authed !== true) return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <div className="glass rounded-3xl p-6 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink-600 text-slate-200"><Lock size={20} /></span>
        <h2 className="mt-4 text-xl font-bold text-white">Responder / reviewer login</h2>
        <p className="mt-1 text-sm text-slate-400">The command center shows private reports, so it needs the reviewer PIN.</p>
        <input type="password" value={pinIn} onChange={(e) => setPinIn(e.target.value)} onKeyDown={(e) => e.key === "Enter" && login()} placeholder="Reviewer PIN" autoFocus
          className="mt-5 w-full rounded-xl border border-white/5 bg-ink-800 px-4 py-3 text-center text-white placeholder:text-slate-600 focus:outline-none" />
        {loginErr && <p className="mt-2 text-sm text-amber-300">{loginErr}</p>}
        <button onClick={login} disabled={!pinIn} className="mt-4 w-full rounded-xl bg-gradient-to-r from-signal to-[#ff6a3b] py-3 text-sm font-semibold text-white disabled:opacity-50">Open dashboard</button>
      </div>
    </div>
  );

  const nearIds = new Set((detail?.result?.services || []).map((x: any) => x.id));
  const svcOptions = [...services.filter((x) => nearIds.has(x.id)), ...services.filter((x) => !nearIds.has(x.id))];

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-16 pt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Command Center</h2>
          <p className="text-sm text-slate-400">Human-supervised incident monitoring. AI priorities are decision-support only.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Live · auto-refresh 8s</span>
          <button onClick={logout} className="inline-flex items-center gap-1.5 rounded-full bg-ink-700 px-3 py-1 text-xs text-slate-300 hover:bg-ink-600"><LogOut size={12} /> Log out</button>
        </div>
        {health?.db === "sqlite" && !["localhost", "127.0.0.1"].includes(location.hostname) && (
          <p className="w-full rounded-xl bg-amber-400/10 px-4 py-2 text-xs text-amber-200">Reports are stored in temporary server storage and can disappear when the server restarts. Set DATABASE_URL (free Postgres) for permanent storage.</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Activity} label="Total incidents" value={stats?.total ?? "–"} color="#4da3ff" delay={0} />
        <Kpi icon={Siren} label="Critical + High" value={stats?.critical_high ?? "–"} color="#ff3b4e" delay={0.05} />
        <Kpi icon={ClipboardCheck} label="Awaiting review" value={stats?.under_review ?? "–"} color="#ffa629" delay={0.1} />
        <Kpi icon={CheckCheck} label="Resolved" value={stats?.resolved ?? "–"} color="#2ee6a6" delay={0.15} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        {/* map */}
        <div className="glass overflow-hidden rounded-2xl">
          <div className="h-[440px] xl:h-[520px]"><MapView incidents={filtered} selected={sel} onSelect={setSel} /></div>
          <div className="flex flex-wrap gap-4 border-t border-white/5 px-4 py-2.5 text-[11px] text-slate-400">
            {Object.entries(PRI).map(([k, v]) => <span key={k} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: v.color }} />{k}</span>)}
            <span className="ml-auto text-slate-500">Map data © OpenStreetMap contributors</span>
          </div>
        </div>

        {/* list */}
        <div className="glass flex flex-col overflow-hidden rounded-2xl">
          <div className="space-y-2 border-b border-white/5 p-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search incidents, locations…" className="w-full rounded-xl border border-white/5 bg-ink-800 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 focus:outline-none" />
            </div>
            <div className="flex flex-wrap gap-2">
              <select className={sel_} value={fCat} onChange={(e) => setFCat(e.target.value)}><option value="all">All categories</option>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v.en}</option>)}</select>
              <select className={sel_} value={fPri} onChange={(e) => setFPri(e.target.value)}><option value="all">All priorities</option>{Object.keys(PRI).map((k) => <option key={k}>{k}</option>)}</select>
              <select className={sel_} value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="all">All statuses</option>{STATUSES.map((k) => <option key={k}>{k}</option>)}</select>
            </div>
          </div>
          <div className="scroll max-h-[440px] flex-1 overflow-y-auto xl:max-h-[428px]">
            {filtered.map((i) => (
              <button key={i.id} onClick={() => setSel(i.id)} className={`block w-full border-b border-white/5 px-4 py-3 text-left transition hover:bg-white/[.03] ${sel === i.id ? "bg-white/[.05]" : ""}`}>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{i.id}</span>
                  <PriorityBadge level={i.priority} />
                  <span className="ml-auto text-[11px] text-slate-500">{timeAgo(i.created_at)}</span>
                </div>
                <p dir="auto" className="mt-1.5 line-clamp-2 text-sm text-slate-200">{i.description}</p>
                <div className="mt-2 flex items-center justify-between">
                  <CatChip cat={i.category} />
                  <span className="text-[11px] text-slate-400">{i.location_name || "Location unknown"} · {i.status}</span>
                </div>
                {i.assigned_service && <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-300"><Building2 size={11} /> {i.assigned_service}{i.handler ? ` · ${i.handler}` : ""}</div>}
              </button>
            ))}
            {filtered.length === 0 && <p className="p-8 text-center text-sm text-slate-500">{items.length === 0 ? "No reports yet. New reports appear here automatically." : "No incidents match these filters."}</p>}
          </div>
        </div>
      </div>

      {/* analytics */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="glass rounded-2xl p-4">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[.14em] text-slate-400">By category</div>
          <div className="h-52"><ResponsiveContainer><PieChart>
            <Pie data={catData} dataKey="value" innerRadius={50} outerRadius={78} paddingAngle={3} stroke="none">{catData.map((d, i) => <Cell key={i} fill={d.color} />)}</Pie>
            <Tooltip {...tip} /></PieChart></ResponsiveContainer></div>
          <div className="flex flex-wrap justify-center gap-3 text-[11px] text-slate-400">{catData.map((d) => <span key={d.name} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: d.color }} />{d.name} {d.value}</span>)}</div>
        </div>
        <div className="glass rounded-2xl p-4">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[.14em] text-slate-400">Priority distribution</div>
          <div className="h-60"><ResponsiveContainer><BarChart data={priData}>
            <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} width={24} />
            <Tooltip {...tip} cursor={{ fill: "rgba(255,255,255,.04)" }} />
            <Bar dataKey="n" radius={[8, 8, 0, 0]}>{priData.map((d, i) => <Cell key={i} fill={d.color} />)}</Bar></BarChart></ResponsiveContainer></div>
        </div>
        <div className="glass rounded-2xl p-4">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[.14em] text-slate-400">Incident trend</div>
          <div className="h-60"><ResponsiveContainer><AreaChart data={trend}>
            <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ff3b4e" stopOpacity={0.5} /><stop offset="100%" stopColor="#ff3b4e" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
            <XAxis dataKey="t" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} width={24} />
            <Tooltip {...tip} /><Area type="monotone" dataKey="n" stroke="#ff3b4e" strokeWidth={2} fill="url(#g)" /></AreaChart></ResponsiveContainer></div>
        </div>
      </div>

      {/* drawer */}
      <AnimatePresence>
        {sel && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm" onClick={() => setSel(null)} />
            <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 30, stiffness: 280 }}
              className="scroll glass-strong fixed right-0 top-0 z-[1001] h-full w-full max-w-[640px] overflow-y-auto p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white">Incident details</h3>
                <button onClick={() => setSel(null)} className="grid h-9 w-9 place-items-center rounded-xl bg-ink-700 text-slate-300 hover:bg-ink-600" aria-label="Close"><X size={16} /></button>
              </div>
              {detail && (
                <div className="space-y-4">
                  <div className="glass rounded-2xl p-4">
                    <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.14em] text-slate-400"><Lock size={13} /> Human review · assign responder</div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="text-[11px] text-slate-500">Status<select className={sel_ + " mt-1 w-full"} value={detail.status} onChange={(e) => update({ status: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
                      <label className="text-[11px] text-slate-500">Priority<select className={sel_ + " mt-1 w-full"} value={detail.priority} onChange={(e) => update({ priority: e.target.value })}>{Object.keys(PRI).map((s) => <option key={s}>{s}</option>)}</select></label>
                    </div>
                    <div className="mt-3 grid gap-2">
                      <label className="text-[11px] text-slate-500">Assigned service (nearest listed first)
                        <select className={sel_ + " mt-1 w-full"} value={svc} onChange={(e) => setSvc(e.target.value)}>
                          <option value="">Not assigned</option>
                          {svcOptions.map((x: any) => <option key={x.id} value={x.id}>{x.name}{nearIds.has(x.id) ? " ★" : ""}</option>)}
                        </select></label>
                      <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
                        <input value={handler} onChange={(e) => setHandler(e.target.value)} placeholder="Responder / officer name" maxLength={60} className="rounded-xl border border-white/5 bg-ink-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none" />
                        <input value={eta} onChange={(e) => setEta(e.target.value.replace(/\D/g, ""))} placeholder="ETA (min)" inputMode="numeric" className="rounded-xl border border-white/5 bg-ink-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none" />
                      </div>
                      <div className="flex items-center gap-3">
                        <button onClick={() => update({ assigned_service_id: svc || null, handler, eta_min: eta ? parseInt(eta, 10) : null })}
                          className="rounded-xl bg-info/20 px-4 py-2 text-xs font-semibold text-info hover:bg-info/30">Save assignment</button>
                        {msg && <span className={`text-xs ${msg === "Updated" ? "text-emerald-300" : "text-amber-300"}`}>{msg}</span>}
                      </div>
                      <p className="text-[11px] text-slate-500">The reporter sees the status, assigned service, name and ETA on their tracking page. Assigning here does not contact the service. Call or radio them yourself.</p>
                    </div>
                    <details className="mt-3 rounded-xl bg-ink-800 p-3">
                      <summary className="cursor-pointer text-xs font-semibold text-slate-300">Edit report: add details or fix location</summary>
                      <div className="mt-3"><EditReport title="Reviewer update" onSubmit={async (body) => {
                        const d = await adminApi(`/incidents/${sel}/update`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
                        setDetail(d); load();
                      }} /></div>
                    </details>
                    {detail.reporter_phone && (
                      <a href={`tel:${detail.reporter_phone}`} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-300"><Phone size={13} /> Call reporter: {detail.reporter_phone}</a>
                    )}
                    <div className="mt-3 border-t border-white/5 pt-3">
                      <div className="mb-1.5 text-[11px] text-slate-500">Original report</div>
                      <p dir="auto" className={`text-sm text-slate-300 ${/[\u0600-\u06FF]/.test(detail.original_report) ? "urdu" : ""}`}>{detail.original_report}</p>
                      <div className="mt-3 space-y-1">
                        {detail.audit.map((a: any, i: number) => <div key={i} className="flex justify-between text-[11px] text-slate-500"><span>{a.event}</span><span className="font-mono">{a.at.slice(5, 16).replace("T", " ")}</span></div>)}
                      </div>
                    </div>
                  </div>
                  <ResultView inc={detail} mapHeight={260} staff />
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
