import { Flame, Waves, Car, HeartPulse, AlertTriangle } from "lucide-react";

export const API = "/api";

export async function api<T = any>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(API + path, init);
  if (!r.ok) {
    let msg = r.statusText;
    try { const d = (await r.json()).detail; msg = typeof d === "string" ? d : d?.message || msg; } catch {}
    const e: any = new Error(msg);
    e.status = r.status;
    throw e;
  }
  return r.json();
}

export const CATS: Record<string, { en: string; ur: string; icon: any; color: string }> = {
  road_accident: { en: "Road accident", ur: "روڈ حادثہ", icon: Car, color: "#4da3ff" },
  fire: { en: "Fire", ur: "آگ", icon: Flame, color: "#ff7a3b" },
  flood: { en: "Flood", ur: "سیلاب", icon: Waves, color: "#22d3ee" },
  medical: { en: "Medical", ur: "طبی ہنگامی", icon: HeartPulse, color: "#ff5c8a" },
  other: { en: "Other", ur: "دیگر", icon: AlertTriangle, color: "#a78bfa" },
};

export const PRI: Record<string, { color: string; bg: string; rank: number; ur: string }> = {
  Critical: { color: "#ff3b4e", bg: "rgba(255,59,78,.14)", rank: 0, ur: "انتہائی اہم" },
  High: { color: "#ffa629", bg: "rgba(255,166,41,.14)", rank: 1, ur: "زیادہ" },
  Medium: { color: "#ffd84d", bg: "rgba(255,216,77,.12)", rank: 2, ur: "درمیانہ" },
  Low: { color: "#2ee6a6", bg: "rgba(46,230,166,.12)", rank: 3, ur: "کم" },
  Unverified: { color: "#94a3b8", bg: "rgba(148,163,184,.12)", rank: 4, ur: "غیر تصدیق شدہ" },
};

export const STATUSES = ["New", "Under Review", "Dispatched", "On the way", "On scene", "Resolved", "False Alarm"];

// Reporter-facing wording for each status
export const STATUS_TEXT: Record<string, { en: string; ur: string; color: string; step: number }> = {
  "New": { en: "Report received", ur: "رپورٹ موصول ہو گئی", color: "#4da3ff", step: 0 },
  "Under Review": { en: "Being reviewed", ur: "جائزہ لیا جا رہا ہے", color: "#ffa629", step: 0 },
  "Dispatched": { en: "Help assigned", ur: "مدد مقرر کر دی گئی", color: "#ffa629", step: 1 },
  "On the way": { en: "Help is on the way", ur: "مدد راستے میں ہے", color: "#ff7a3b", step: 2 },
  "On scene": { en: "Help has arrived", ur: "مدد پہنچ گئی", color: "#2ee6a6", step: 3 },
  "Resolved": { en: "Resolved", ur: "معاملہ حل ہو گیا", color: "#2ee6a6", step: 4 },
  "False Alarm": { en: "Closed as false alarm", ur: "غلط اطلاع کے طور پر بند", color: "#94a3b8", step: 0 },
};

// ---- reviewer PIN (session only) -------------------------------------------------
export const getPin = () => sessionStorage.getItem("resq.pin") || "";
export const setPin = (p: string) => (p ? sessionStorage.setItem("resq.pin", p) : sessionStorage.removeItem("resq.pin"));
export function adminApi<T = any>(path: string, init: RequestInit = {}) {
  return api<T>(path, { ...init, headers: { ...(init.headers || {}), "X-Admin-Pin": getPin() } });
}

// ---- reports saved on this device so the reporter can track them ------------------
export type SavedReport = { id: string; token: string; summary: string; category: string; created_at: string };
const KEY = "resq.reports";
export function savedReports(): SavedReport[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
export function saveReport(r: SavedReport) {
  try { localStorage.setItem(KEY, JSON.stringify([r, ...savedReports().filter((x) => x.id !== r.id)].slice(0, 30))); } catch {}
}
export function trackLink(id: string, token: string) {
  return `${location.origin}/#track/${id}/${token}`;
}

export const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export function PriorityBadge({ level }: { level: string }) {
  const p = PRI[level] || PRI.Unverified;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide"
      style={{ color: p.color, background: p.bg, border: `1px solid ${p.color}33` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
      {level}
    </span>
  );
}

export function CatChip({ cat }: { cat: string }) {
  const c = CATS[cat] || CATS.other;
  const I = c.icon;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
      <span className="grid h-6 w-6 place-items-center rounded-lg" style={{ background: c.color + "22", color: c.color }}>
        <I size={14} />
      </span>
      {c.en}
    </span>
  );
}

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
