<div align="center">

# 🚨 ResQ AI

### Multi-Agent Emergency Reporting & Response Tracking for Pakistan

![Hackathon](https://img.shields.io/badge/🏆_MIDTERM_HACKATHON_1-Cohort_12-ff3b4e?style=for-the-badge)
![Program](https://img.shields.io/badge/PakAngel's-Generative_%26_Agentic_AI_Training-4da3ff?style=for-the-badge)

</div>

> [!IMPORTANT]
> ## 🏆 PakAngel's Generative & Agentic AI Training: Cohort 12
> ### **Midterm: Hackathon 1**


---

## 👥 Team

| Name | Role |
|---|---|
| **Amna** | Team Lead |
| Hasseb Ahmad Mehdi | Team Member |
| Malaika Shafiq | Team Member |
| Saira Shafiq | Team Member |
| Tayyaba Akbar | Team Member |

---

## ❗ Problem

In an emergency, people in Pakistan often do not know which service to call, cannot describe their location
clearly, and have no idea whether help has been assigned or is on the way. Reports arrive as unstructured text or
voice, in Urdu, English or Roman Urdu, and reviewers must sort them by hand.

## 💡 Our Solution

ResQ AI turns a free-form emergency message into a structured, prioritised incident and then lets the reporter
**see who is responding**. It is an installable mobile app (PWA) backed by a team of five cooperating AI agents and a
human-in-the-loop responder console.

---

## ✨ Features

**For the public**
- Report by **text or voice**, in **Urdu, English or Roman Urdu**, with GPS or a typed location
- Instant **safety guidance** in English and Urdu (what to do while waiting)
- **Live tracking page**: status steps, assigned service, responder name, ETA, map and update timeline
- **"My reports"** list on the device, with a private tracking link for each report
- **Installable app** (Android, iPhone, desktop). Works offline with emergency numbers (1122, 15, 16, 115)

**For responders / reviewers** (PIN login)
- Command center: live map, filters, search, analytics, KPIs
- AI suggests category and priority; a **human reviewer confirms**
- Assign a service, officer name and ETA; update status (Dispatched → On the way → On scene → Resolved)
- Audit log of every change; reporter phone number visible only to reviewers

---

## 🤖 Agentic Architecture

An **Orchestrator** coordinates five specialised agents. Independent agents run in parallel, dependent ones run in
order, every step is traced, and any agent failure is handled without crashing the report.

```
                    ┌──────────────────────┐
   Report (text /   │     ORCHESTRATOR     │   per-agent trace, timing,
   voice, Urdu/EN)─▶│  parallel + ordered  │   failure handling, validation
                    └──────────┬───────────┘
        ┌──────────────────────┼───────────────────────┐
        ▼ (parallel)           ▼                       ▼
 ┌──────────────┐     ┌──────────────┐        ┌────────────────┐
 │  Incident    │     │   Location   │        │ Safety Guidance│
 │  Detection   │     │    Agent     │        │     Agent      │
 └──────┬───────┘     └──────┬───────┘        └────────────────┘
        ▼                    ▼
 ┌──────────────┐     ┌──────────────┐   ┌──────────────┐
 │   Priority   │     │   Service    │──▶│    Route     │
 │  Assessment  │     │   Lookup     │   │ (OSRM) Agent │
 └──────────────┘     └──────────────┘   └──────────────┘
                               │
                               ▼
              Saved incident  ──▶  Human reviewer  ──▶  Reporter tracking page
```

| Agent | What it does |
|---|---|
| **Incident Detection** | Classifies road accident / fire / flood / medical, summarises in English and Urdu, lists missing details |
| **Priority Assessment** | Critical / High / Medium / Low / Unverified with indicators and flags |
| **Location** | GPS, place gazetteer, or OpenStreetMap Nominatim lookup |
| **Service Lookup** | Finds the nearest rescue, hospital and fire services |
| **Route** | Candidate route via OSRM (straight-line fallback if unreachable) |
| **Safety Guidance** | Reviewed, bilingual do-and-don't steps per incident type |

**AI engine:** Groq (Llama 3.3 70B) for understanding and Whisper for voice. If no API key is set, a deterministic
rule-based engine (with Roman Urdu keywords) runs, so the app still works.

---

## 🛡️ Responsible AI

- **Human in the loop:** AI output is a decision-support indicator only. A person confirms priority and assigns help.
- **Honest by design:** the app clearly states it does **not** call emergency services by itself.
- **Unverified is labelled** as unverified; low-confidence or location-less reports are flagged.
- **No invented data:** no fake phone numbers or sample incidents. Only the national numbers 1122, 15, 16, 115, 1700 are shown.
- **Routes are never presented as guaranteed safe.**
- **Privacy:** dashboard behind a PIN, private tracking tokens, rate limiting, reporter phone visible to reviewers only.

---

## 🧱 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts |
| Maps | Leaflet + OpenStreetMap, OSRM routing |
| Backend | FastAPI (Python), SQLite |
| AI | Groq API (Llama 3.3 70B, Whisper), rule-based fallback |
| App | Progressive Web App (manifest + service worker) |
| Deploy | Docker (Render, Railway, Fly.io or any VPS) |

---

## 🚀 Run Locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

export RESQ_ADMIN_PIN=your-pin     # Windows PowerShell: $env:RESQ_ADMIN_PIN = "your-pin"
export GROQ_API_KEY=gsk_...        # optional, free key from console.groq.com
uvicorn app.main:app --port 8000
```

Open **http://localhost:8000**. The built app is already in `frontend/dist`.
To rebuild the frontend: `cd frontend && npm install && npm run build`.

> If `RESQ_ADMIN_PIN` is not set, a random reviewer PIN is printed in the server log.

## ☁️ Deploy (so people can install it)

1. Push this repo to GitHub.
2. Create a **Docker** web service (for example on Render) from the repo.
3. Set `RESQ_ADMIN_PIN` (required) and `GROQ_API_KEY` (optional).
4. Attach a persistent disk at `/data` so reports survive restarts.
5. Open the https link on a phone and tap **Install app** (iPhone: Safari → Share → Add to Home Screen).

---

## 🎬 Demo Flow

1. Open the app and report: *"Bus aur truck ki tekkar G.T. Road Gujranwala par, kai log zakhmi hain"*
2. See the AI classification, priority, nearby services, route and safety guidance
3. Open the tracking page. It shows "Report received"
4. In another tab open **Responders**, log in, open the incident, assign **Rescue 1122 Gujranwala**, add an officer name and ETA, set status **On the way**
5. The reporter's tracking page updates live with who is responding

---

## ⚠️ Limitations

- Hackathon prototype, **not an official dispatch system**. In danger, call **1122**.
- Integration with real dispatch systems needs agreements and APIs from those services.
- Service locations are approximate; add verified phone numbers in `backend/data/services.json`.
- All reviewers currently share one PIN (per-user accounts are a planned improvement).

## 🔭 Future Work

Per-responder accounts, push notifications, official dispatch integration, hospital capacity data, more cities and
languages (Punjabi, Sindhi, Pashto), live traffic and flood-aware routing.

---

<div align="center">

Built with ❤️ by Team **ResQ AI** · PakAngel's GenAI & Agentic AI Training, Cohort 12

</div>