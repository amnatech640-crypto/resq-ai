"""AI Orchestrator: runs agents in order, collects outputs, handles failures,
validates results and persists the incident."""
import time
import traceback
from concurrent.futures import ThreadPoolExecutor

from . import agents, db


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


def process_report(report: str, category_hint: str | None, location_text: str | None,
                   coords: tuple[float, float] | None, source: str = "text",
                   reporter_phone: str | None = None) -> dict:
    trace: list = []
    report = (report or "").strip()
    if not report:
        raise ValueError("Report is empty")

    # 1. detection + location run in parallel (independent)
    with ThreadPoolExecutor(max_workers=2) as ex:
        f_det = ex.submit(_run, "Incident Detection", agents.incident_detection_agent, trace, report, category_hint)
        f_loc = ex.submit(_run, "Location", agents.location_agent, trace, report, location_text, coords)
        detection = f_det.result()
        location = f_loc.result()

    if detection is None:
        detection = {"category": category_hint or "other", "summary": report[:160], "summary_ur": None,
                     "details": [], "missing": ["Detection agent failed"], "confidence": 0.0,
                     "language": agents.detect_language(report), "engine": "failed"}
    if location is None:
        location = {"resolved": False, "name": location_text, "lat": None, "lng": None,
                    "source": "failed", "ambiguous": False}

    # 2. dependent agents
    priority = _run("Priority Assessment", agents.priority_agent, trace, report, detection, location) or {
        "level": "Unverified", "indicators": [], "flags": ["Priority agent failed"], "note": ""}
    services = _run("Service Lookup", agents.service_agent, trace, detection["category"], location) or []
    route = _run("Route Calculation", agents.route_agent, trace, location, services) or {
        "available": False, "routes": [], "note": "Route agent failed."}
    safety = _run("Safety Guidance", agents.safety_agent, trace, detection["category"], detection["language"])

    # 3. validation: incomplete results must not be shown as verified
    verified = bool(location.get("resolved")) and detection["confidence"] >= 0.6
    result = {
        "detection": detection, "location": location, "priority": priority,
        "services": services, "route": route, "safety": safety,
        "trace": trace, "verified": verified, "input_mode": source,
    }
    iid = db.next_id()
    ts = db.now()
    inc = {
        "id": iid, "category": detection["category"], "original_report": report,
        "language": detection["language"], "description": detection["summary"],
        "location_name": location.get("name"), "lat": location.get("lat"), "lng": location.get("lng"),
        "priority": priority["level"], "status": "New", "result": result,
        "created_at": ts, "updated_at": ts, "reporter_phone": reporter_phone,
    }
    db.save(inc)
    return db.get(iid)
