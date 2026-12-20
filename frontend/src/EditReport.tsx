import { useState } from "react";
import { PencilLine, Loader2, CheckCircle2, MapPin } from "lucide-react";
import LocationPicker, { type Place } from "./LocationPicker";

/** Add details and/or correct the location of an existing report. The parent sends the request. */
export default function EditReport({ onSubmit, title = "Add details or correct the location" }: {
  onSubmit: (body: { add_text?: string; lat?: number; lng?: number; location?: string }) => Promise<void>;
  title?: string;
}) {
  const [text, setText] = useState("");
  const [place, setPlace] = useState<Place>(null);
  const [locText, setLocText] = useState("");
  const [fixLoc, setFixLoc] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  async function go() {
    const body: any = {};
    if (text.trim()) body.add_text = text.trim();
    if (fixLoc) {
      if (place) { body.lat = place.lat; body.lng = place.lng; body.location = place.name; }
      else if (locText.trim()) body.location = locText.trim();
    }
    if (!body.add_text && body.lat == null && !body.location) { setMsg({ ok: false, t: "Write what changed, or choose the correct location." }); return; }
    setBusy(true); setMsg(null);
    try {
      await onSubmit(body);
      setMsg({ ok: true, t: "Report updated." });
      setText(""); setPlace(null); setLocText(""); setFixLoc(false);
    } catch (e: any) { setMsg({ ok: false, t: e.message }); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.14em] text-slate-400"><PencilLine size={13} /> {title}</div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} dir="auto" maxLength={3000}
        placeholder="What changed? e.g. how many people are hurt, fire is spreading, a child is trapped…"
        className="w-full resize-none rounded-xl border border-white/5 bg-ink-900/80 p-3 text-sm text-white placeholder:text-slate-600 focus:border-info/50 focus:outline-none" />
      {!fixLoc
        ? <button onClick={() => setFixLoc(true)} className="inline-flex items-center gap-1.5 text-xs text-info hover:underline"><MapPin size={13} /> Location is wrong? Choose it on the map</button>
        : <div><LocationPicker value={place} onChange={setPlace} onText={setLocText} height={220} /></div>}
      <div className="flex items-center gap-3">
        <button onClick={go} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-info/20 px-4 py-2 text-xs font-semibold text-info hover:bg-info/30 disabled:opacity-60">
          {busy && <Loader2 size={13} className="animate-spin" />} Update report
        </button>
        {msg && <span className={`inline-flex items-center gap-1 text-xs ${msg.ok ? "text-emerald-300" : "text-amber-300"}`}>{msg.ok && <CheckCircle2 size={13} />}{msg.t}</span>}
      </div>
    </div>
  );
}
