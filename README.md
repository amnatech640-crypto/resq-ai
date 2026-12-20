# ResQ AI – Emergency Reporting & Response Tracking (installable app)

React + Vite + Tailwind PWA · FastAPI + SQLite · 5 AI agents · Leaflet/OpenStreetMap · OSRM

## What changed in this version
- **No dummy data.** Fake sample incidents are gone (dashboard starts empty). Invented hospital phone numbers are
  removed; only the real national numbers **1122, 15, 16, 115, 1700** are shown. Hospitals show "Directions" instead.
- **Installable app (PWA).** "Install app" button, home-screen icon, full-screen, offline shell with emergency
  numbers, works on Android, iPhone (Add to Home Screen) and desktop.
- **"Who is resolving" tracking.** After reporting, the person gets a private tracking page (and "My reports"):
  status steps, **assigned service, responder name, ETA, map, timeline**, updates live every 8 seconds.
- **Responder / reviewer console** (PIN login): assign a service, enter officer name and ETA, change status.
- **Real-use hardening:** dashboard and incident data need the PIN; no default PIN (random one is printed if
  `RESQ_ADMIN_PIN` is not set); rate limiting; tracking links use a secret token; optional reporter phone number
  is visible only to reviewers; Roman-Urdu keywords added to the rule-based engine.

## Run locally
```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export RESQ_ADMIN_PIN=choose-a-strong-pin
export GROQ_API_KEY=gsk_...      # optional (better Urdu understanding + voice). Without it a rule engine runs.
uvicorn app.main:app --port 8000
```
Build the app once: `cd frontend && npm install && npm run build` then open http://localhost:8000
(Dev mode with hot reload: `npm run dev` → http://localhost:5173.)

## Put it online so people can install it
Phones only offer "Install" on a **secure https address**. Deploy the included `Dockerfile` to any host
(Render, Railway, Fly.io, a VPS with Caddy/nginx):
1. Create a web service from this folder (Docker).
2. Set env vars: `RESQ_ADMIN_PIN` (required), `GROQ_API_KEY` (optional).
3. Attach a persistent disk/volume at `/data` so reports survive restarts (`RESQ_DB=/data/resq.db`).
4. Open the https URL on a phone → **Install app** (iPhone: Safari → Share → Add to Home Screen).

## How the response workflow works
1. Person reports (text/voice, Urdu/English/Roman Urdu) → agents classify, locate, prioritise, find services.
2. A human reviewer opens **Responders** (PIN), checks the report, calls the service/reporter, then records the
   assignment (service + officer + ETA) and status.
3. The reporter's tracking page shows exactly what the reviewer recorded.

## Important limits (please keep these honest for real users)
- This app does **not** contact Rescue 1122 or hospitals by itself; a human reviewer must do that. The app says so
  to the reporter. Real dispatch integration needs an agreement/API from the service.
- Statuses are only as accurate as what reviewers enter.
- Service locations are approximate. Add verified phone numbers to `backend/data/services.json` yourself.
- Routes are indicative only, never guaranteed safe.
