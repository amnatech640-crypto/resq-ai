import { useEffect, useState } from "react";
import { Download, X, Share, MoreVertical, WifiOff } from "lucide-react";

const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function InstallButton() {
  const [evt, setEvt] = useState<any>(null);
  const [installed, setInstalled] = useState(isStandalone());
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setEvt(e); };
    const done = () => { setInstalled(true); setEvt(null); };
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", on); window.removeEventListener("appinstalled", done); };
  }, []);

  if (installed) return null;

  async function click() {
    if (evt) { evt.prompt(); const r = await evt.userChoice; if (r.outcome === "accepted") setInstalled(true); setEvt(null); }
    else setHelp(true);
  }

  return (
    <>
      <button onClick={click} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-signal to-[#ff6a3b] px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-signal/20">
        <Download size={14} /> <span>Install app</span>
      </button>
      {help && (
        <div className="fixed inset-0 z-[2000] grid place-items-end bg-black/70 p-4 sm:place-items-center" onClick={() => setHelp(false)}>
          <div className="glass-strong w-full max-w-sm rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Install ResQ AI</h3>
              <button onClick={() => setHelp(false)} className="grid h-8 w-8 place-items-center rounded-lg bg-ink-700 text-slate-300" aria-label="Close"><X size={15} /></button>
            </div>
            {isIOS() ? (
              <ol className="mt-4 space-y-3 text-sm text-slate-200">
                <li className="flex items-center gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-600 text-xs">1</span><span>Open this page in <b>Safari</b> and tap <Share size={14} className="mx-1 inline text-info" /> Share</span></li>
                <li className="flex items-center gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-600 text-xs">2</span><span>Choose <b>Add to Home Screen</b></span></li>
                <li className="flex items-center gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-600 text-xs">3</span><span>Tap <b>Add</b>. ResQ AI opens like a normal app</span></li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-slate-200">
                <li className="flex items-center gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-600 text-xs">1</span><span>Open the browser menu <MoreVertical size={14} className="mx-1 inline text-info" /> (Chrome / Edge)</span></li>
                <li className="flex items-center gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-600 text-xs">2</span><span>Tap <b>Install app</b> or <b>Add to Home screen</b></span></li>
              </ol>
            )}
            <p className="mt-4 text-[11px] text-slate-500">Installing needs a secure (https) address. Once installed it opens full-screen and keeps emergency numbers available offline.</p>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBar() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const a = () => setOnline(true), b = () => setOnline(false);
    window.addEventListener("online", a); window.addEventListener("offline", b);
    return () => { window.removeEventListener("online", a); window.removeEventListener("offline", b); };
  }, []);
  if (online) return null;
  return (
    <div className="sticky top-16 z-[890] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-500/95 px-4 py-2 text-center text-xs font-semibold text-black">
      <WifiOff size={13} /> You are offline. Reports cannot be sent. Call
      <a href="tel:1122" className="rounded bg-black/80 px-2 py-0.5 text-white">1122</a>
      <a href="tel:15" className="rounded bg-black/80 px-2 py-0.5 text-white">15 Police</a>
      <a href="tel:16" className="rounded bg-black/80 px-2 py-0.5 text-white">16 Fire</a>
    </div>
  );
}
