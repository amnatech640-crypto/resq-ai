import { useEffect, useRef, useState } from "react";
import { Mic, Square, Send, Loader2, Siren, Languages, Phone, Link2, MapPin } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { api, CATS, saveReport, trackLink } from "./lib";
import ResultView from "./ResultView";
import LocationPicker, { type Place } from "./LocationPicker";

const T = {
  en: {
    h1: "Report an emergency.", h2: "Get structured help in seconds.",
    sub: "Describe what is happening in Urdu or English, by text or voice. Our AI agents classify the incident, locate you, find nearby services and show safety guidance.",
    ph: "e.g. Car accident on G.T. Road near Gujranwala, two people injured…",
    loc: "Search area, street or landmark", where: "Where is it happening? (required)", gps: "Use my GPS", send: "Submit report", rec: "Record voice", stop: "Stop",
    cat: "Category (optional)", phone: "Your phone number (optional, so responders can call you)", call: "In immediate danger? Call 1122",
  },
  ur: {
    h1: "ہنگامی صورتحال رپورٹ کریں۔", h2: "چند سیکنڈ میں منظم مدد حاصل کریں۔",
    sub: "اردو یا انگریزی میں، تحریر یا آواز سے بتائیں کہ کیا ہو رہا ہے۔ ہمارے AI ایجنٹس واقعے کی درجہ بندی، مقام کی شناخت اور قریبی سروسز تلاش کرتے ہیں۔",
    ph: "مثال: جی ٹی روڈ گوجرانوالہ پر کار کا حادثہ، دو افراد زخمی ہیں…",
    loc: "علاقہ، گلی یا نشانی تلاش کریں", where: "یہ کہاں ہو رہا ہے؟ (ضروری)", gps: "میرا GPS", send: "رپورٹ جمع کریں", rec: "آواز ریکارڈ کریں", stop: "روکیں",
    cat: "زمرہ (اختیاری)", phone: "آپ کا فون نمبر (اختیاری، تاکہ ریسپانڈر رابطہ کر سکیں)", call: "فوری خطرہ ہے؟ 1122 پر کال کریں",
  },
};

const STAGES = ["Input processing", "Incident Detection", "Location", "Priority Assessment", "Service Lookup", "Route Calculation", "Safety Guidance"];

export default function Report() {
  const [ui, setUi] = useState<"en" | "ur">("en");
  const t = T[ui];
  const [text, setText] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [place, setPlace] = useState<Place>(null);
  const [locText, setLocText] = useState("");
  const [serverStt, setServerStt] = useState(false);
  const [vlang, setVlang] = useState<"ur-PK" | "en-US">("en-US");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<any>(null);
  const [recording, setRecording] = useState(false);
  const [mode, setMode] = useState("text");
  const mr = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const sr = useRef<any>(null);
  const base = useRef("");

  useEffect(() => { api("/health").then((h: any) => setServerStt(!!h.transcribe)).catch(() => {}); }, []);
  useEffect(() => { setVlang(ui === "ur" ? "ur-PK" : "en-US"); }, [ui]);

  // Voice: server transcription (Whisper) when the server has a key, otherwise the browser's own voice typing.
  async function startRec() {
    setErr("");
    if (!serverStt) { browserDictate(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => chunks.current.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((x) => x.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        const fd = new FormData();
        fd.append("audio", blob, "voice.webm");
        fd.append("language", vlang === "ur-PK" ? "ur" : "en");
        try {
          const r = await fetch("/api/transcribe", { method: "POST", body: fd });
          if (!r.ok) throw new Error((await r.json()).detail);
          const j = await r.json();
          setText((p) => (p ? p + " " : "") + j.text);
          setMode("voice");
        } catch (e: any) { setErr(e.message || "Voice could not be transcribed. Please type your report."); }
      };
      rec.start();
      mr.current = rec;
      setRecording(true);
    } catch {
      setErr("Microphone permission denied. Allow microphone access, or type your report.");
    }
  }
  function stopRec() {
    if (sr.current) { try { sr.current.stop(); } catch {} sr.current = null; }
    if (mr.current && mr.current.state !== "inactive") mr.current.stop();
    setRecording(false);
  }

  function browserDictate() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setErr("Voice typing is not supported in this browser. Please use Chrome or Edge, or type your report."); return; }
    const s = new SR();
    s.lang = vlang; s.continuous = true; s.interimResults = true;
    base.current = text ? text.trim() + " " : "";
    s.onresult = (e: any) => {
      let fin = "", interim = "";
      for (let i = 0; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (interim += e.results[i][0].transcript));
      setText(base.current + fin + interim); setMode("voice");
    };
    s.onerror = (e: any) => { setErr(e.error === "not-allowed" ? "Microphone permission denied. Allow microphone access, or type your report." : "Voice typing stopped. Please try again or type your report."); setRecording(false); };
    s.onend = () => { setRecording(false); sr.current = null; };
    try { s.start(); sr.current = s; setRecording(true); } catch { setErr("Could not start voice typing. Please type your report."); }
  }

  async function submit() {
    if (!text.trim()) { setErr("Please describe the emergency."); return; }
    if (!place && !locText.trim()) {
      setErr("Please choose where this is: tap the map, use GPS, or search for a place.");
      document.getElementById("loc-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setErr(""); setBusy(true); setResult(null); setStage(0);
    const timer = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 380);
    try {
      const [res] = await Promise.all([
        api("/report", { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ report: text, category: cat, location: place?.name || locText || null, lat: place?.lat, lng: place?.lng, source: mode, phone: phone || null }) }),
        new Promise((r) => setTimeout(r, 1800)),
      ]);
      setResult(res);
      if (res.track_token) saveReport({ id: res.id, token: res.track_token, summary: res.description, category: res.category, created_at: res.created_at });
      setTimeout(() => document.getElementById("result")?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (e: any) {
      setErr(!navigator.onLine || e instanceof TypeError ? "No connection. If this is an emergency, call 1122 now." : e.message);
      if (e.status === 422) document.getElementById("loc-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
    } finally { clearInterval(timer); setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-10 sm:pt-16">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} dir={ui === "ur" ? "rtl" : "ltr"}>
        <div className="mb-6 flex items-center justify-between" dir="ltr">
          <div className="inline-flex items-center gap-2 rounded-full border border-signal/30 bg-signal/10 px-3 py-1 text-xs font-medium text-signal-soft">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-pulseRing rounded-full bg-signal" /><span className="relative h-2 w-2 rounded-full bg-signal" /></span>
            {t.call}
          </div>
          <button onClick={() => setUi(ui === "en" ? "ur" : "en")} className="inline-flex items-center gap-1.5 rounded-full bg-ink-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-ink-600">
            <Languages size={13} /> {ui === "en" ? "اردو" : "English"}
          </button>
        </div>
        <h1 className={`text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl ${ui === "ur" ? "urdu" : ""}`}>
          <span className="text-white">{t.h1}</span><br />
          <span className="bg-gradient-to-r from-signal via-amber2 to-signal-soft bg-clip-text text-transparent">{t.h2}</span>
        </h1>
        <p className={`mt-5 max-w-xl text-slate-400 ${ui === "ur" ? "urdu text-sm" : ""}`}>{t.sub}</p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.5 }}
        className="glass mt-8 rounded-3xl p-4 shadow-2xl shadow-black/40 sm:p-6">
        <div className="relative">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder={t.ph}
            dir="auto" className={`w-full resize-none rounded-2xl border border-white/5 bg-ink-900/80 p-4 pr-14 text-[15px] text-white placeholder:text-slate-600 focus:border-signal/50 focus:outline-none ${/[\u0600-\u06FF]/.test(text) ? "urdu" : ""}`} />
          <button onClick={recording ? stopRec : startRec} aria-label={recording ? t.stop : t.rec}
            className={`absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-xl transition ${recording ? "bg-signal text-white" : "bg-ink-600 text-slate-200 hover:bg-ink-500"}`}>
            {recording && <span className="absolute inset-0 animate-pulseRing rounded-xl bg-signal/60" />}
            {recording ? <Square size={16} className="relative" /> : <Mic size={17} />}
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500" dir="ltr">
          <Mic size={12} /> {recording ? <span className="text-signal-soft">Listening… tap the square to stop.</span> : <>Voice language:</>}
          {!recording && (["en-US", "ur-PK"] as const).map((l) => (
            <button key={l} onClick={() => setVlang(l)} className={`rounded-md px-2 py-0.5 ${vlang === l ? "bg-ink-500 text-white" : "bg-ink-700 text-slate-400"}`}>{l === "en-US" ? "English" : "اردو"}</button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2" dir="ltr">
          {Object.entries(CATS).filter(([k]) => k !== "other").map(([k, c]) => {
            const I = c.icon; const on = cat === k;
            return (
              <button key={k} onClick={() => setCat(on ? null : k)}
                className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition"
                style={{ borderColor: on ? c.color : "rgba(255,255,255,.06)", background: on ? c.color + "22" : "rgba(20,27,45,.6)", color: on ? c.color : "#94a3b8" }}>
                <I size={14} /> {ui === "ur" ? c.ur : c.en}
              </button>
            );
          })}
        </div>

        <div className="mt-5" dir="ltr">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-white"><MapPin size={15} className="text-signal-soft" /> <span className={ui === "ur" ? "urdu" : ""}>{t.where}</span></div>
          <LocationPicker value={place} onChange={(p) => { setPlace(p); if (p) setErr(""); }} onText={setLocText} placeholder={t.loc} gpsLabel={t.gps} />
        </div>

        <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/5 bg-ink-900/80 px-4" dir="ltr">
          <Phone size={14} className="text-slate-500" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t.phone} inputMode="tel" autoComplete="tel"
            className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none" />
        </div>

        {err && <p className="mt-3 text-sm text-amber-300" dir="ltr">{err}</p>}

        <button onClick={submit} disabled={busy}
          className="group mt-5 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-signal to-[#ff6a3b] py-4 text-[15px] font-semibold text-white shadow-lg shadow-signal/30 transition hover:shadow-signal/50 disabled:opacity-70">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Siren size={18} />}
          {busy ? STAGES[stage] + "…" : t.send}
          {!busy && <Send size={15} className="transition group-hover:translate-x-0.5" />}
        </button>

        <AnimatePresence>
          {busy && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden" dir="ltr">
              <div className="mt-4 flex flex-wrap gap-1.5">
                {STAGES.map((s, i) => (
                  <span key={s} className={`rounded-full px-2.5 py-1 text-[11px] transition ${i < stage ? "bg-emerald-400/15 text-emerald-300" : i === stage ? "bg-signal/20 text-signal-soft" : "bg-ink-700 text-slate-500"}`}>{s}</span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <div id="result" className="mt-8">
        {result && (
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {result.track_token && (
              <a href={`#track/${result.id}/${result.track_token}`} className="glass flex items-center gap-3 rounded-2xl border border-emerald-400/30 p-4 transition hover:border-emerald-400/60" title={trackLink(result.id, result.track_token)}>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300"><Link2 size={18} /></span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-white">Report {result.id} received. Track who is responding</span>
                  <span className="block text-[11px] text-slate-400">Live status, assigned service and updates. Saved under “My reports” on this device.</span>
                </span>
                <span className="text-sm text-emerald-300">Track →</span>
              </a>
            )}
            <p className="rounded-xl bg-amber-400/10 px-4 py-3 text-xs text-amber-200">This report goes to human reviewers. It does <b>not</b> call emergency services by itself. If someone is in danger, call <a href="tel:1122" className="font-bold underline">1122</a> now.</p>
            <ResultView inc={result} />
          </motion.div>
        )}
      </div>
    </div>
  );
}
