"""Storage layer. SQLite by default (local), PostgreSQL when DATABASE_URL is set (permanent, for cloud hosting)."""
import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
PG = DATABASE_URL.startswith(("postgres://", "postgresql://"))
DB_PATH = os.getenv("RESQ_DB", os.path.join(os.path.dirname(__file__), "..", "resq.db"))

if PG:
    import psycopg
    from psycopg.rows import dict_row

NEW_COLS = {
    "reporter_phone": "TEXT",
    "track_token": "TEXT",
    "assigned_service_id": "TEXT",
    "assigned_service": "TEXT",
    "handler": "TEXT",
    "eta_min": "INTEGER",
}


def backend_name() -> str:
    return "postgres" if PG else "sqlite"


class _Conn:
    """Small wrapper so the rest of the code can use `?` placeholders and dict-like rows on both databases."""

    def __init__(self):
        if PG:
            self.c = psycopg.connect(DATABASE_URL, row_factory=dict_row, connect_timeout=10)
        else:
            self.c = sqlite3.connect(DB_PATH)
            self.c.row_factory = sqlite3.Row

    def execute(self, sql: str, params=()):
        if PG:
            sql = sql.replace("?", "%s")
        return self.c.execute(sql, params)

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        try:
            if exc_type:
                self.c.rollback()
            else:
                self.c.commit()
        finally:
            self.c.close()
        return False


def conn() -> _Conn:
    return _Conn()


def init():
    real = "DOUBLE PRECISION" if PG else "REAL"
    serial = "SERIAL PRIMARY KEY" if PG else "INTEGER PRIMARY KEY AUTOINCREMENT"
    with conn() as c:
        c.execute(f"""CREATE TABLE IF NOT EXISTS incidents (
            id TEXT PRIMARY KEY,
            category TEXT, original_report TEXT, language TEXT,
            description TEXT, location_name TEXT, lat {real}, lng {real},
            priority TEXT, status TEXT, result_json TEXT,
            created_at TEXT, updated_at TEXT)""")
        c.execute(f"""CREATE TABLE IF NOT EXISTS audit (
            id {serial}, incident_id TEXT, event TEXT, at TEXT,
            public INTEGER DEFAULT 0)""")
        if PG:
            for col, typ in NEW_COLS.items():
                c.execute(f"ALTER TABLE incidents ADD COLUMN IF NOT EXISTS {col} {typ}")
            c.execute("ALTER TABLE audit ADD COLUMN IF NOT EXISTS public INTEGER DEFAULT 0")
        else:
            have = {r["name"] for r in c.execute("PRAGMA table_info(incidents)")}
            for col, typ in NEW_COLS.items():
                if col not in have:
                    c.execute(f"ALTER TABLE incidents ADD COLUMN {col} {typ}")
            have_a = {r["name"] for r in c.execute("PRAGMA table_info(audit)")}
            if "public" not in have_a:
                c.execute("ALTER TABLE audit ADD COLUMN public INTEGER DEFAULT 0")


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def log(c, iid: str, event: str, public: bool = False):
    c.execute("INSERT INTO audit(incident_id,event,at,public) VALUES (?,?,?,?)",
              (iid, event, now(), 1 if public else 0))


def save(inc: dict):
    """Insert a new incident and assign its id (INC-1001, INC-1002...). Retries if two reports collide."""
    token = secrets.token_urlsafe(8)
    inc["track_token"] = token
    with conn() as c:
        n = c.execute("SELECT COUNT(*) AS n FROM incidents").fetchone()["n"]
    last_err = None
    for attempt in range(8):
        iid = f"INC-{1001 + n + attempt}"
        try:
            with conn() as c:
                c.execute("""INSERT INTO incidents
                    (id,category,original_report,language,description,location_name,lat,lng,priority,status,
                     result_json,created_at,updated_at,reporter_phone,track_token)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                          (iid, inc["category"], inc["original_report"], inc["language"], inc["description"],
                           inc["location_name"], inc["lat"], inc["lng"], inc["priority"], inc["status"],
                           json.dumps({**inc["result"], "id": iid}, ensure_ascii=False), inc["created_at"],
                           inc["updated_at"], inc.get("reporter_phone"), token))
                log(c, iid, f"created as {inc['priority']} / {inc['category']}")
                log(c, iid, "Report received", public=True)
            inc["id"] = iid
            return iid
        except Exception as e:  # noqa: BLE001  (duplicate id from a concurrent report: try the next number)
            last_err = e
            if "unique" in str(e).lower() or "duplicate" in str(e).lower() or "constraint" in str(e).lower():
                continue
            raise
    raise last_err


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


def token_ok(iid: str, token: str) -> bool:
    if not token:
        return False
    with conn() as c:
        row = c.execute("SELECT track_token FROM incidents WHERE id=?", (iid,)).fetchone()
    return bool(row and row["track_token"] and secrets.compare_digest(row["track_token"].encode(), token.encode()))


def timeline(iid: str):
    with conn() as c:
        return [dict(a) for a in c.execute(
            "SELECT event, at FROM audit WHERE incident_id=? AND public=1 ORDER BY id DESC", (iid,)).fetchall()]


def has_human_priority(iid: str) -> bool:
    with conn() as c:
        row = c.execute("SELECT 1 AS x FROM audit WHERE incident_id=? AND event LIKE ?", (iid, "%human override%")).fetchone()
    return bool(row)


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


def replace_analysis(iid: str, f: dict, public_event: str, internal_event: str):
    """Store a re-analysed report (details added or location corrected). Status and assignment stay as they are."""
    with conn() as c:
        c.execute("""UPDATE incidents SET category=?, original_report=?, language=?, description=?, location_name=?,
                     lat=?, lng=?, priority=?, result_json=?, updated_at=? WHERE id=?""",
                  (f["category"], f["original_report"], f["language"], f["description"], f["location_name"],
                   f["lat"], f["lng"], f["priority"], json.dumps({**f["result"], "id": iid}, ensure_ascii=False),
                   now(), iid))
        log(c, iid, internal_event)
        log(c, iid, public_event, public=True)


def count() -> int:
    with conn() as c:
        return c.execute("SELECT COUNT(*) AS n FROM incidents").fetchone()["n"]
