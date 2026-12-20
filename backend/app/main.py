import os
import re
import secrets
import time
from collections import Counter, defaultdict
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import agents, db
from .orchestrator import process_report

app = FastAPI(title="ResQ AI", version="2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

STATUSES = ["New", "Under Review", "Dispatched", "On the way", "On scene", "Resolved", "False Alarm"]
PRIORITIES = ["Critical", "High", "Medium", "Low", "Unverified"]

# Reviewer PIN: set RESQ_ADMIN_PIN in production. If it is missing, a random PIN is generated
# on every start and printed in the server log (no guessable default).
ADMIN_PIN = os.getenv("RESQ_ADMIN_PIN") or secrets.token_hex(3)
if not os.getenv("RESQ_ADMIN_PIN"):
    print(f"\n[ResQ] RESQ_ADMIN_PIN not set. Temporary reviewer PIN for this run: {ADMIN_PIN}\n", flush=True)

SERVICE_BY_ID = {s["id"]: s for s in agents.SERVICES["services"]}


@app.on_event("startup")
def startup():
    db.init()


# ------------------------------------------------------------------ auth + rate limiting
def require_pin(x_admin_pin: str = Header(default="")):
    if not secrets.compare_digest(x_admin_pin.encode(), ADMIN_PIN.encode()):
        raise HTTPException(403, "Invalid reviewer PIN")


_hits: dict[str, list[float]] = defaultdict(list)


def rate_limit(key: str, limit: int, window: int):
    now = time.time()
    _hits[key] = [t for t in _hits[key] if now - t < window]
    if len(_hits[key]) >= limit:
        raise HTTPException(429, "Too many requests. Please wait a moment.")
    _hits[key].append(now)


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    return fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "?")


# ------------------------------------------------------------------ models
class ReportIn(BaseModel):
    report: str
    category: str | None = None
    location: str | None = None
    lat: float | None = None
    lng: float | None = None
    source: str = "text"
    phone: str | None = None


class UpdateIn(BaseModel):
    status: str | None = None
    priority: str | None = None
    assigned_service_id: str | None = None
    handler: str | None = None
    eta_min: int | None = None


# ------------------------------------------------------------------ public endpoints
@app.get("/api/health")
def health():
    return {"ok": True, "ai_engine": "groq" if os.getenv("GROQ_API_KEY") else "rule-based"}


@app.post("/api/report")
def create_report(body: ReportIn, request: Request):
    rate_limit("report:" + client_ip(request), 8, 600)
    if len(body.report) > 3000:
        raise HTTPException(400, "Report is too long")
    phone = None
    if body.phone and body.phone.strip():
        phone = body.phone.strip()
        if not re.fullmatch(r"[0-9+\-\s()]{7,20}", phone):
            raise HTTPException(400, "Phone number looks invalid")
    coords = (body.lat, body.lng) if body.lat is not None and body.lng is not None else None
    try:
        return process_report(body.report, body.category, body.location, coords, body.source, phone)
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/api/track/{iid}")
def track(iid: str, t: str = "", request: Request = None):
    """Reporter-facing status. Needs the private tracking token that was returned with the report."""
    rate_limit("track:" + client_ip(request), 120, 600)
    d = db.get(iid)
    if not d or not t:
        raise HTTPException(404, "Report not found")
    with db.conn() as c:
        row = c.execute("SELECT track_token FROM incidents WHERE id=?", (iid,)).fetchone()
    if not row or not secrets.compare_digest((row["track_token"] or "").encode(), t.encode()):
        raise HTTPException(404, "Report not found")
    svc = SERVICE_BY_ID.get(d.get("assigned_service_id") or "")
    return {
        "id": d["id"], "status": d["status"], "category": d["category"],
        "description": d["description"], "location_name": d["location_name"],
        "lat": d["lat"], "lng": d["lng"],
        "created_at": d["created_at"], "updated_at": d["updated_at"],
        "assigned": ({"name": svc["name"], "type": svc["type"], "phone": svc["phone"],
                      "lat": svc["lat"], "lng": svc["lng"]} if svc else None),
        "handler": d.get("handler"), "eta_min": d.get("eta_min"),
        "timeline": db.timeline(iid),
        "safety": (d["result"] or {}).get("safety"),
    }


@app.post("/api/transcribe")
async def transcribe(request: Request, audio: UploadFile = File(...), language: str = Form("auto")):
    rate_limit("stt:" + client_ip(request), 10, 600)
    client = agents._client()
    if not client:
        raise HTTPException(503, "Transcription needs GROQ_API_KEY on the server. Use browser dictation or type the report.")
    data = await audio.read()
    if len(data) > 8_000_000:
        raise HTTPException(413, "Audio too large")
    try:
        kwargs = {"model": "whisper-large-v3", "file": (audio.filename or "voice.webm", data)}
        if language in ("ur", "en"):
            kwargs["language"] = language
        out = client.audio.transcriptions.create(**kwargs)
        return {"text": out.text}
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, f"Transcription failed: {type(e).__name__}")


@app.get("/api/services")
def services():
    return [{k: v for k, v in s.items()} for s in agents.SERVICES["services"]]


# ------------------------------------------------------------------ reviewer / responder endpoints
@app.get("/api/auth/check", dependencies=[Depends(require_pin)])
def auth_check():
    return {"ok": True}


@app.get("/api/incidents", dependencies=[Depends(require_pin)])
def incidents():
    return db.list_all()


@app.get("/api/incidents/{iid}", dependencies=[Depends(require_pin)])
def incident(iid: str):
    d = db.get(iid)
    if not d:
        raise HTTPException(404, "Not found")
    d.pop("track_token", None)
    return d


@app.patch("/api/incidents/{iid}", dependencies=[Depends(require_pin)])
def patch(iid: str, body: UpdateIn):
    if not db.get(iid):
        raise HTTPException(404, "Not found")
    given = body.model_fields_set
    changes: dict = {}
    if body.status:
        if body.status not in STATUSES:
            raise HTTPException(400, "Bad status")
        changes["status"] = body.status
    if body.priority:
        if body.priority not in PRIORITIES:
            raise HTTPException(400, "Bad priority")
        changes["priority"] = body.priority
    svc_name = None
    if "assigned_service_id" in given:
        sid = body.assigned_service_id
        if sid:
            if sid not in SERVICE_BY_ID:
                raise HTTPException(400, "Unknown service")
            svc_name = SERVICE_BY_ID[sid]["name"]
        changes["assigned_service_id"] = sid or None
    if "handler" in given:
        changes["handler"] = (body.handler or "")[:60]
    if "eta_min" in given:
        if body.eta_min is not None and not (0 < body.eta_min <= 600):
            raise HTTPException(400, "ETA must be 1-600 minutes")
        changes["eta_min"] = body.eta_min
    db.update(iid, changes, svc_name)
    d = db.get(iid)
    d.pop("track_token", None)
    return d


@app.get("/api/stats", dependencies=[Depends(require_pin)])
def stats():
    items = db.list_all()
    by_cat = Counter(i["category"] for i in items)
    by_pri = Counter(i["priority"] for i in items)
    by_status = Counter(i["status"] for i in items)
    by_day = Counter(i["created_at"][:13] for i in items)  # hourly buckets
    open_states = ("New", "Under Review", "Dispatched", "On the way", "On scene")
    return {
        "total": len(items),
        "critical_high": by_pri["Critical"] + by_pri["High"],
        "under_review": by_status["Under Review"] + by_status["New"],
        "active": sum(by_status[s] for s in open_states),
        "resolved": by_status["Resolved"],
        "by_category": dict(by_cat), "by_priority": dict(by_pri), "by_status": dict(by_status),
        "trend": [{"t": k, "n": v} for k, v in sorted(by_day.items())],
    }


# ------------------------------------------------------------------ serve built frontend (PWA)
DIST = Path(os.getenv("RESQ_DIST") or Path(__file__).resolve().parent.parent.parent / "frontend" / "dist")
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    def spa(path: str):
        f = (DIST / path).resolve()
        if path and f.is_file() and DIST.resolve() in f.parents:
            headers = {"Cache-Control": "no-cache"} if path in ("sw.js", "manifest.webmanifest", "index.html") else {}
            return FileResponse(f, headers=headers)
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})
