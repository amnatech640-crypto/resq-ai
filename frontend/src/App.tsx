import { useEffect, useState } from "react";
import { Siren, LayoutDashboard, FilePlus2, ListChecks } from "lucide-react";
import Report from "./Report";
import Dashboard from "./Dashboard";
import { TrackPage, MyReports } from "./Track";
import { InstallButton, OfflineBar } from "./Install";

type Route = { name: "report" | "reports" | "dash" | "track"; id?: string; token?: string };

function parse(): Route {
  const h = location.hash.replace(/^#\/?/, "");
  if (h.startsWith("track/")) { const [, id, token] = h.split("/"); return { name: "track", id, token }; }
  if (h === "dashboard") return { name: "dash" };
  if (h === "reports") return { name: "reports" };
  return { name: "report" };
}

export default function App() {
  const [route, setRoute] = useState<Route>(parse());
  useEffect(() => {
    const f = () => { setRoute(parse()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const active = route.name === "track" ? "reports" : route.name;

  const tabs = [["report", "Report", FilePlus2, ""], ["reports", "My reports", ListChecks, "reports"], ["dash", "Responders", LayoutDashboard, "dashboard"]] as const;

  return (
    <div className="min-h-full pb-[env(safe-area-inset-bottom)]">
      <header className="sticky top-0 z-[900] border-b border-white/5 bg-ink-950/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between gap-2 px-3 sm:px-4">
          <a href="#" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-signal to-[#ff6a3b] shadow-lg shadow-signal/30"><Siren size={18} className="text-white" /></span>
            <span className="hidden text-left leading-tight sm:block">
              <span className="block text-[15px] font-bold tracking-tight text-white">ResQ<span className="text-signal"> AI</span></span>
              <span className="block text-[10px] uppercase tracking-[.16em] text-slate-500">Emergency response</span>
            </span>
          </a>
          <div className="flex items-center gap-2">
            <InstallButton />
            <nav className="flex rounded-xl bg-ink-800 p-1 text-sm">
              {tabs.map(([k, label, I, hash]) => (
                <a key={k} href={"#" + hash} className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium transition sm:px-3.5 ${active === k ? "bg-ink-500 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}>
                  <I size={15} /> <span className="hidden sm:inline">{label}</span>
                </a>
              ))}
            </nav>
          </div>
        </div>
      </header>
      <OfflineBar />
      <main>
        {route.name === "report" && <Report />}
        {route.name === "reports" && <MyReports />}
        {route.name === "track" && <TrackPage id={route.id || ""} token={route.token || ""} />}
        {route.name === "dash" && <Dashboard />}
      </main>
      <footer className="border-t border-white/5 px-4 py-6 text-center text-[11px] text-slate-600">
        Not an official dispatch system. In danger call <a href="tel:1122" className="text-slate-400 underline">1122</a> · <a href="tel:15" className="text-slate-400 underline">15</a> Police · <a href="tel:16" className="text-slate-400 underline">16</a> Fire · <a href="tel:115" className="text-slate-400 underline">115</a> Edhi
      </footer>
    </div>
  );
}
