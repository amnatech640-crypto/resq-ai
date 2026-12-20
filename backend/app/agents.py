"""Specialized agents. Each is a plain Python function with task-specific logic.
They use OpenAI when OPENAI_API_KEY is set, and fall back to deterministic
rules otherwise, so the prototype always works offline."""
import json
import math
import os
import re
from pathlib import Path

import httpx

DATA = Path(__file__).resolve().parent.parent / "data"
SERVICES = json.loads((DATA / "services.json").read_text(encoding="utf-8"))
GUIDANCE = json.loads((DATA / "guidance.json").read_text(encoding="utf-8"))

MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")


def _client():
    key = os.getenv("GROQ_API_KEY")
    if not key:
        return None
    from openai import OpenAI  # Groq exposes an OpenAI-compatible API
    return OpenAI(api_key=key, base_url="https://api.groq.com/openai/v1")


def detect_language(text: str) -> str:
    arabic = len(re.findall(r"[\u0600-\u06FF]", text))
    latin = len(re.findall(r"[A-Za-z]", text))
    return "ur" if arabic > latin else "en"


# ---------------------------------------------------------------- keywords
KEYWORDS = {
    "road_accident": ["accident", "crash", "collision", "hit", "overturned", "motorcycle", "bike", "truck", "bus",
                      "حادثہ", "ٹکر", "ایکسیڈنٹ", "گاڑی", "موٹر سائیکل", "بس", "ٹرک", "الٹ",
                      "tekkar", "takkar", "hadsa", "hadsah", "haadsa", "gaari", "gari", "gaarian", "ulat", "palat", "ghus gayi"],
    "fire": ["fire", "burning", "smoke", "blaze", "explosion", "cylinder", "flames",
             "آگ", "دھواں", "جل", "دھماکہ", "سلنڈر", "شعلے",
             "aag", "dhuan", "dhuaan", "jal raha", "jal gaya", "jalna", "dhamaka", "dhamaaka"],
    "flood": ["flood", "water level", "drowning", "rain", "submerged", "inundated", "overflow",
              "سیلاب", "پانی", "بارش", "ڈوب", "طغیانی",
              "sailab", "seelab", "paani", "pani", "barish", "baarish", "doob", "tughyani"],
    "medical": ["heart", "chest pain", "unconscious", "bleeding", "breathing", "faint", "seizure", "stroke", "pregnan",
                "ambulance", "injured", "medical", "poison",
                "دل", "سینے", "بے ہوش", "خون", "سانس", "دورہ", "مریض", "زخمی", "ایمبولینس", "حمل", "زہر",
                "behosh", "khoon", "saans", "seene", "dora", "mareez", "zakhmi", "zakhmee", "ambulance", "zehar", "dil ka"],
}
CRITICAL = ["trapped", "unconscious", "not breathing", "heavy bleeding", "children", "explosion", "spreading", "dead",
            "drowning", "chest pain", "cylinder", "multiple",
            "پھنس", "بے ہوش", "سانس نہیں", "بہت خون", "بچے", "دھماکہ", "پھیل", "ہلاک", "ڈوب", "سینے میں درد", "کئی",
            "phans", "behosh", "saans nahi", "bohat khoon", "bahut khoon", "bachay", "bachey", "bache", "dhamaka", "phail",
            "halak", "faut", "doob", "seene mein dard", "kai log", "kaafi log"]
HIGH = ["injured", "bleeding", "fire", "smoke", "flood", "collision", "accident", "severe", "heavy", "water rising",
        "زخمی", "خون", "آگ", "دھواں", "سیلاب", "حادثہ", "شدید", "پانی بڑھ",
        "zakhmi", "khoon", "aag", "dhuan", "sailab", "hadsa", "shadeed", "pani barh", "paani barh", "tekkar", "takkar"]
LOW = ["minor", "small", "no injuries", "no one hurt", "safe", "معمولی", "چھوٹا", "کوئی زخمی نہیں", "محفوظ",
       "mamooli", "chota", "chhota", "koi zakhmi nahi", "mehfooz", "mahfooz"]


def _has(t: str, w: str) -> bool:
    """Latin keywords match on word starts (short ones as whole words) so 'hit' does not match 'white'."""
    if w.isascii():
        return re.search(r"\b" + re.escape(w) + (r"\b" if len(w) <= 4 else ""), t) is not None
    return w in t


def _score(text: str, words: list[str]) -> int:
    t = text.lower()
    return sum(1 for w in words if _has(t, w))


# ---------------------------------------------------------------- agent 1
def incident_detection_agent(report: str, hint: str | None = None) -> dict:
    lang = detect_language(report)
    client = _client()
    if client:
        try:
            resp = client.chat.completions.create(
                model=MODEL,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content":
                        "You are an emergency incident detection agent for Pakistan. The report may be Urdu or English. "
                        "Return JSON: {category: road_accident|fire|flood|medical|other, "
                        "summary: one concise English sentence, summary_ur: same sentence in Urdu, "
                        "details: [short facts], missing: [missing or uncertain details], confidence: 0-1}. "
                        "Never diagnose. Do not invent facts."},
                    {"role": "user", "content": report},
                ],
                temperature=0.1,
            )
            out = json.loads(resp.choices[0].message.content)
            out["language"] = lang
            out["engine"] = "groq · " + MODEL
            return out
        except Exception as e:  # noqa: BLE001
            fallback_note = f"Groq unavailable ({type(e).__name__}); rule-based fallback used"
    else:
        fallback_note = "rule-based engine (no GROQ_API_KEY set)"

    scores = {k: _score(report, v) for k, v in KEYWORDS.items()}
    best = max(scores, key=scores.get)
    category = best if scores[best] > 0 else "other"
    if hint and hint in KEYWORDS and (scores[best] == 0):
        category = hint
    conf = 0.35 if scores[best] == 0 else min(0.95, 0.55 + 0.12 * scores[best])
    missing = []
    if not re.search(r"\d", report) and len(report.split()) < 6:
        missing.append("Very short report, more detail would help")
    summary = report.strip().replace("\n", " ")
    summary = summary[:160] + ("…" if len(summary) > 160 else "")
    return {
        "category": category,
        "summary": summary,
        "summary_ur": summary if lang == "ur" else None,
        "details": [],
        "missing": missing,
        "confidence": round(conf, 2),
        "language": lang,
        "engine": fallback_note,
    }


# ---------------------------------------------------------------- agent 2
def priority_agent(report: str, detection: dict, location: dict) -> dict:
    crit = _score(report, CRITICAL)
    high = _score(report, HIGH)
    low = _score(report, LOW)
    flags = []
    if detection["confidence"] < 0.5:
        flags.append("Low classification confidence, verify manually")
    if not location.get("resolved"):
        flags.append("Location not confirmed")

    if detection["confidence"] < 0.4 and crit == 0 and high == 0:
        level = "Unverified"
    elif crit >= 1 or (high >= 3 and detection["category"] in ("fire", "medical")):
        level = "Critical"
    elif high >= 1 and low == 0:
        level = "High"
    elif low >= 1 and high == 0:
        level = "Low"
    else:
        level = "Medium"
    indicators = [w for w in CRITICAL + HIGH if _has(report.lower(), w)][:5]
    return {
        "level": level,
        "indicators": indicators,
        "flags": flags,
        "note": "Decision-support indicator only, not a confirmed operational assessment.",
    }


# ---------------------------------------------------------------- agent 3
PK_BOUNDS = (23.4, 37.3, 60.8, 77.9)  # lat_min, lat_max, lng_min, lng_max (Pakistan, with margin)


def in_pakistan(lat: float, lng: float) -> bool:
    return PK_BOUNDS[0] <= lat <= PK_BOUNDS[1] and PK_BOUNDS[2] <= lng <= PK_BOUNDS[3]


def _name_in(text: str, n: str) -> bool:
    """Latin place names must match whole words (so 'f7' is not found inside other words)."""
    if n.isascii():
        return re.search(r"(?<![a-z0-9])" + re.escape(n) + r"(?![a-z0-9])", text) is not None
    return n in text


_geo_cache: dict = {}


def geocode(q: str, limit: int = 5) -> list[dict]:
    """Search places in Pakistan (OpenStreetMap Nominatim)."""
    q = (q or "").strip()
    if len(q) < 3:
        return []
    key = (q.lower(), limit)
    if key in _geo_cache:
        return _geo_cache[key]
    try:
        r = httpx.get("https://nominatim.openstreetmap.org/search",
                      params={"q": q, "format": "jsonv2", "limit": limit, "countrycodes": "pk", "accept-language": "en"},
                      headers={"User-Agent": "resq-ai-hackathon/2.0"}, timeout=6)
        out = [{"name": x.get("display_name", q), "lat": float(x["lat"]), "lng": float(x["lon"])} for x in r.json()]
    except Exception:  # noqa: BLE001
        return []
    if len(_geo_cache) > 500:
        _geo_cache.clear()
    _geo_cache[key] = out
    return out


def reverse_geocode(lat: float, lng: float) -> str | None:
    try:
        r = httpx.get("https://nominatim.openstreetmap.org/reverse",
                      params={"lat": lat, "lon": lng, "format": "jsonv2", "zoom": 17, "accept-language": "en"},
                      headers={"User-Agent": "resq-ai-hackathon/2.0"}, timeout=6)
        return r.json().get("display_name")
    except Exception:  # noqa: BLE001
        return None


def location_agent(report: str, user_location: str | None, coords: tuple[float, float] | None) -> dict:
    """Resolve where the emergency is. Never invents a place: if nothing can be confirmed it says so."""
    if coords:
        if not in_pakistan(*coords):
            return {"resolved": False, "name": user_location, "lat": None, "lng": None,
                    "source": "outside service area", "ambiguous": False, "error": "outside_pakistan"}
        return {"resolved": True, "name": user_location or "Pinned location", "lat": coords[0], "lng": coords[1],
                "source": "user-confirmed coordinates", "ambiguous": False}
    text = f"{user_location or ''} {report}".lower()
    found = []
    for p in SERVICES["places"]:
        for n in p["names"]:
            if _name_in(text, n):
                found.append((len(n), n, p))
                break
    if found:
        found.sort(key=lambda x: -x[0])
        _, name, p = found[0]
        specific = [f for f in found if f[0] == found[0][0]]
        return {"resolved": True, "name": name.title() if name.isascii() else name, "lat": p["lat"], "lng": p["lng"],
                "source": "area match (approximate)", "ambiguous": len(specific) > 1 and len(found) > 3,
                "all_matches": [f[1] for f in found][:4]}
    if user_location:
        hits = geocode(user_location, 1)
        if hits and in_pakistan(hits[0]["lat"], hits[0]["lng"]):
            return {"resolved": True, "name": user_location, "lat": hits[0]["lat"], "lng": hits[0]["lng"],
                    "source": "OpenStreetMap search", "ambiguous": False}
    return {"resolved": False, "name": user_location or None, "lat": None, "lng": None,
            "source": "none", "ambiguous": False}


# ---------------------------------------------------------------- helpers
def haversine(a_lat, a_lng, b_lat, b_lng) -> float:
    r = 6371.0
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dphi = p2 - p1
    dl = math.radians(b_lng - a_lng)
    h = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


NEEDED = {
    "road_accident": ["rescue", "hospital"],
    "fire": ["fire", "rescue"],
    "flood": ["rescue"],
    "medical": ["hospital", "rescue"],
    "other": ["rescue"],
}


def service_agent(category: str, location: dict, limit: int = 4) -> list[dict]:
    if not location.get("resolved"):
        return []
    wanted = NEEDED.get(category, ["rescue"])
    out = []
    for s in SERVICES["services"]:
        if s["type"] in wanted:
            d = haversine(location["lat"], location["lng"], s["lat"], s["lng"])
            out.append({**s, "distance_km": round(d, 1),
                        "verification": SERVICES["_meta"]["verification"],
                        "source": SERVICES["_meta"]["source"]})
    out.sort(key=lambda s: s["distance_km"])
    return [s for s in out if s["distance_km"] < 120][:limit]


# ---------------------------------------------------------------- agent 4
def route_agent(location: dict, services: list[dict]) -> dict:
    if not location.get("resolved") or not services:
        return {"available": False, "routes": [], "note": "Route not available: location or service missing."}
    target = services[0]
    url = (f"https://router.project-osrm.org/route/v1/driving/"
           f"{target['lng']},{target['lat']};{location['lng']},{location['lat']}")
    try:
        r = httpx.get(url, params={"overview": "full", "geometries": "geojson"}, timeout=6)
        js = r.json()
        rt = js["routes"][0]
        return {
            "available": True,
            "routes": [{
                "to": target["name"],
                "from": target["name"],
                "distance_km": round(rt["distance"] / 1000, 1),
                "duration_min": round(rt["duration"] / 60),
                "geometry": rt["geometry"]["coordinates"],
                "source": "OSRM public demo server",
            }],
            "note": "Candidate route only. Not guaranteed safe. Live closures, flooding and hazards need independent verification.",
        }
    except Exception:  # noqa: BLE001
        d = target["distance_km"]
        return {
            "available": True,
            "routes": [{
                "to": target["name"],
                "from": target["name"],
                "distance_km": d,
                "duration_min": None,
                "geometry": [[target["lng"], target["lat"]], [location["lng"], location["lat"]]],
                "source": "Straight-line estimate (routing service unreachable)",
            }],
            "note": "Routing service unavailable. Showing straight-line distance only, not a drivable route.",
        }


# ---------------------------------------------------------------- agent 5
def safety_agent(category: str, language: str) -> dict:
    g = GUIDANCE["guidance"].get(category, GUIDANCE["guidance"]["other"])
    return {
        "steps_en": g["en"],
        "steps_ur": g["ur"],
        "contacts": GUIDANCE["contacts"],
        "disclaimer": "General reviewed guidance, not medical or operational advice. Always follow qualified emergency professionals.",
    }
