import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone

DB_PATH = os.getenv("RESQ_DB", os.path.join(os.path.dirname(__file__), "..", "resq.db"))

NEW_COLS = {
    "reporter_phone": "TEXT",
    "track_token": "TEXT",
    "assigned_service_id": "TEXT",
    "assigned_service": "TEXT",
    "handler": "TEXT",
    "eta_min": "INTEGER",
}


def conn():
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


def init():
    with conn() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS incidents (
            id TEXT PRIMARY KEY,
            category TEXT, original_report TEXT, language TEXT,
            description TEXT, location_name TEXT, lat REAL, lng REAL,
            priority TEXT, status TEXT, result_json TEXT,
            created_at TEXT, updated_at TEXT)""")
        c.execute("""CREATE TABLE IF NOT EXISTS audit (
            id INTEGER PRIMARY KEY AUTOINCREMENT, incident_id TEXT, event TEXT, at TEXT,
            public INTEGER DEFAULT 0)""")
        have = {r["name"] for r in c.execute("PRAGMA table_info(incidents)")}
        for col, typ in NEW_COLS.items():
            if col not in have:
                c.execute(f"ALTER TABLE incidents ADD COLUMN {col} {typ}")
        have_a = {r["name"] for r in c.execute("PRAGMA table_info(audit)")}
        if "public" not in have_a:
            c.execute("ALTER TABLE audit ADD COLUMN public INTEGER DEFAULT 0")


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def next_id() -> str:
    with conn() as c:
        n = c.execute("SELECT COUNT(*) FROM incidents").fetchone()[0]
    return f"INC-{1001 + n}"


def log(c, iid: str, event: str, public: bool = False):
    c.execute("INSERT INTO audit(incident_id,event,at,public) VALUES (?,?,?,?)",
              (iid, event, now(), 1 if public else 0))


def save(inc: dict):
    token = secrets.token_urlsafe(8)
    inc["track_token"] = token
    with conn() as c:
        c.execute("""INSERT INTO incidents
            (id,category,original_report,language,description,location_name,lat,lng,priority,status,
             result_json,created_at,updated_at,reporter_phone,track_token)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                  (inc["id"], inc["category"], inc["original_report"], inc["language"], inc["description"],
                   inc["location_name"], inc["lat"], inc["lng"], inc["priority"], inc["status"],
                   json.dumps(inc["result"], ensure_ascii=False), inc["created_at"], inc["updated_at"],
                   inc.get("reporter_phone"), token))
        log(c, inc["id"], f"created as {inc['priority']} / {inc['category']}")
        log(c, inc["id"], "Report received", public=True)


def row_to_dict(r, full=False):
    d = {k: r[k] for k in r.keys() if k != "result_json"}
    if full:
        d["result"] = json.loads(r["result_json"]) if r["result_json"] else None
    return d


def list_all():
    with conn() as c:
        rows = c.execute("SELECT * FROM incidents ORDER BY created_at DESC").fetchall()
    out = []
    for r in rows:
        d = row_to_dict(r)
        d.pop("track_token", None)
        out.append(d)
    return out


def get(iid: str):
    with conn() as c:
        r = c.execute("SELECT * FROM incidents WHERE id=?", (iid,)).fetchone()
        if not r:
            return None
        d = row_to_dict(r, full=True)
        d["audit"] = [dict(a) for a in c.execute(
            "SELECT event, at FROM audit WHERE incident_id=? ORDER BY id DESC", (iid,)).fetchall()]
    return d


def timeline(iid: str):
    with conn() as c:
        return [dict(a) for a in c.execute(
            "SELECT event, at FROM audit WHERE incident_id=? AND public=1 ORDER BY id DESC", (iid,)).fetchall()]


def update(iid: str, changes: dict, service_name: str | None = None):
    """changes may contain: status, priority, assigned_service_id, handler, eta_min."""
    with conn() as c:
        sets, vals = [], []
        if changes.get("status"):
            sets.append("status=?"); vals.append(changes["status"])
            log(c, iid, f"Status: {changes['status']}", public=True)
        if changes.get("priority"):
            sets.append("priority=?"); vals.append(changes["priority"])
            log(c, iid, f"priority → {changes['priority']} (human override)")
        if "assigned_service_id" in changes:
            sid = changes["assigned_service_id"]
            sets += ["assigned_service_id=?", "assigned_service=?"]; vals += [sid, service_name if sid else None]
            log(c, iid, f"Assigned to {service_name}" if sid else "Assignment cleared", public=bool(sid))
        if "handler" in changes:
            h = (changes["handler"] or "").strip() or None
            sets.append("handler=?"); vals.append(h)
            if h:
                log(c, iid, f"Being handled by {h}", public=True)
        if "eta_min" in changes:
            sets.append("eta_min=?"); vals.append(changes["eta_min"])
            if changes["eta_min"]:
                log(c, iid, f"Estimated arrival about {changes['eta_min']} min", public=True)
        if sets:
            sets.append("updated_at=?"); vals.append(now())
            c.execute(f"UPDATE incidents SET {', '.join(sets)} WHERE id=?", (*vals, iid))


def count() -> int:
    with conn() as c:
        return c.execute("SELECT COUNT(*) FROM incidents").fetchone()[0]
