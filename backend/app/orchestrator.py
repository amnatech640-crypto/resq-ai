"""AI Orchestrator: runs agents in order, collects outputs, handles failures,
validates results and persists the incident."""
import time
import traceback
from concurrent.futures import ThreadPoolExecutor

from . import agents, db


class LocationRequired(ValueError):
    """The report has no confirmed location, so it is not saved."""


def _run(name: str, fn, trace: list, *args):
    t0 = time.time()
    try:
        out = fn(*args)
        trace.append({"agent": name, "status": "ok", "ms": int((time.time() - t0) * 1000)})
        return out
    except Exception as e:  # noqa: BLE001
        trace.append({"agent": name, "status": "failed", "ms": int((time.time() - t0) * 1000),
                      "error": f"{type(e).__name__}: {e}"})
        traceback.print_exc()
        return None


def _analyse(report: str, category_hint, location_text, coords, source: str) -> dict:
    """Run all agents. Raises LocationRequired when the place cannot be confirmed."""
    trace: list = []
    with ThreadPoolExecutor(max_workers=2) as ex:
        f_det = ex.submit(_run, "Incident Detection", agents.incident_detection_agent, trace, report, category_hint)
        f_loc = ex.submit(_run, "Location", agents.location_agent, trace, report, location_text, coords)
        detection = f_det.result()
        location = f_loc.result()

    if location is None or not location.get("resolved"):
        if location and location.get("error") == "outside_pakistan":
            raise LocationRequired("That pin is outside Pakistan. Please choose a location inside Pakistan.")
        raise LocationRequired("We could not confirm where this is. Tap the map to drop a pin, use GPS, or pick a place from the search list.")

    if detection is None:
        detection = {"category": category_hint or "other", "summary": report[:160], "summary_ur": None,
                     "details": [], "missing": ["Detection agent failed"], "confidence": 0.0,
                     "language": agents.detect_language(report), "engine": "failed"}

    priority = _run("Priority Assessment", agents.priority_agent, trace, report, detection, location) or {
        "level": "Unverified", "indicators": [], "flags": ["Priority agent failed"], "note": ""}
    services = _run("Service Lookup", agents.service_agent, trace, detection["category"], location) or []
    route = _run("Route Calculation", agents.route_agent, trace, location, services) or {
        "available": False, "routes": [], "note": "Route agent failed."}
    safety = _run("Safety Guidance", agents.safety_agent, trace, detection["category"], detection["language"])

    verified = detection["confidence"] >= 0.6
    result = {
        "detection": detection, "location": location, "priority": priority,
        "services": services, "route": route, "safety": safety,
        "trace": trace, "verified": verified, "input_mode": source,
    }
    return {"category": detection["category"], "original_report": report, "language": detection["language"],
            "description": detection["summary"], "location_name": location.get("name"),
            "lat": location.get("lat"), "lng": location.get("lng"), "priority": priority["level"], "result": result}


def process_report(report: str, category_hint: str | None, location_text: str | None,
                   coords: tuple[float, float] | None, source: str = "text",
                   reporter_phone: str | None = None) -> dict:
    report = (report or "").strip()
    if not report:
        raise ValueError("Report is empty")
    inc = _analyse(report, category_hint, location_text, coords, source)
    ts = db.now()
    inc.update({"status": "New", "created_at": ts, "updated_at": ts, "reporter_phone": reporter_phone})
    iid = db.save(inc)
    return db.get(iid)


def update_report(iid: str, add_text: str | None, location_text: str | None,
                  coords: tuple[float, float] | None, actor: str) -> dict:
    """Add details and/or correct the location of an existing report, then re-run the agents on the combined text."""
    cur = db.get(iid)
    if not cur:
        raise KeyError(iid)
    add_text = (add_text or "").strip()
    if not add_text and not location_text and not coords:
        raise ValueError("Nothing to update. Add details or choose a new location.")
    stamp = db.now()[:16].replace("T", " ")
    report = cur["original_report"] + (f"\n\n[Update {stamp}] {add_text}" if add_text else "")
    loc_changed = bool(coords or location_text)
    if not coords and not location_text:
        # keep the confirmed location
        coords = (cur["lat"], cur["lng"]) if cur["lat"] is not None else None
        location_text = cur["location_name"]
    inc = _analyse(report, None, location_text, coords, (cur["result"] or {}).get("input_mode", "text"))
    if db.has_human_priority(iid):  # a reviewer already set the priority: keep it
        inc["priority"] = cur["priority"]
    parts = []
    if add_text:
        parts.append("added details")
    if loc_changed:
        parts.append("corrected the location")
    who = "Reporter" if actor == "reporter" else "Reviewer"
    db.replace_analysis(iid, inc, f"{who} {' and '.join(parts)}", f"{who} {' and '.join(parts)}; analysis re-run")
    return db.get(iid)
