<div align="center">
## 🔗 Live Demo
- **App:** https://resq-ai-production-4ce4eb64.up.railway.app
- **Responder dashboard PIN (demo only):** 482913

---
# 🚨 ResQ AI

### Multi-Agent Emergency Reporting & Response Tracking for Pakistan

<br/>

# **PakAngel's Generative & Agentic AI Training — Cohort 12**

# **Midterm — Hackathon 1**

<br/>

**React · TypeScript · FastAPI · SQLite · Groq (Llama 3.3) · Installable PWA · Docker**

**[The Problem](#-the-problem) · [Features](#-features) · [Agents](#-agentic-architecture) · [Run it](#-run-locally) · [Deploy](#-deploy-so-people-can-install-it) · [Team](#-team)**

</div>

---

## 👥 Team

<div align="center">

| | Name | Role |
|:-:|:--|:--|
| 👑 | **Amna** | **Team Lead** |
| 🧑‍💻 | Hasseb Ahmad | Team Member |
| 🧑‍💻 | Mehdi | Team Member |
| 👩‍💻 | Malaika Shafiq | Team Member |
| 👩‍💻 | Saira Shafiq | Team Member |
| 👩‍💻 | Tayyaba Akbar | Team Member |

</div>

---

## ❗ The Problem

When an emergency happens in Pakistan, people often:

- 😰 don't know **which service** to call (1122, 16, 15, 115?)
- 📍 can't describe **where** they are
- ❓ have **no idea if help is coming**, or who is coming
- 🗣️ report in **Urdu, English or Roman Urdu**, as unstructured text or voice

Reviewers then sort every message by hand, and the person who asked for help is left waiting in the dark.

## 💡 Our Solution

**ResQ AI** turns a free-form emergency message into a **structured, prioritised incident**, and then lets the
reporter **see exactly who is responding**. It is an **installable mobile app** powered by a team of cooperating AI
agents, with a **human reviewer** always in the loop.

> 🗣️ *"Bus aur truck ki tekkar G.T. Road Gujranwala par, kai log zakhmi hain"*
> ⬇️
> 🚑 **Road accident · Critical · Gujranwala** → nearest rescue & hospital → safety steps → **live tracking link**

---

## ✨ Features

### 📱 For the public

| | |
|:--|:--|
| 🎙️ **Text or voice** | Report in Urdu, English or Roman Urdu, with GPS or a typed location |
| 🛟 **Safety guidance** | Bilingual "what to do while you wait" steps for every incident type |
| 🔎 **Live tracking page** | Status steps, **assigned service, responder name, ETA**, map and update timeline |
| 🗂️ **My reports** | Every report saved on the device with its own private tracking link |
| 📲 **Installable app** | Android, iPhone and desktop. Works offline with emergency numbers |

### 🖥️ For responders and reviewers

| | |
|:--|:--|
| 🔐 **PIN-protected command center** | Live map, filters, search, analytics and KPIs |
| 🧠 **AI suggests, humans decide** | Category and priority are suggested, a reviewer confirms |
| 🚒 **Assign responder** | Pick a service, add the officer's name and ETA |
| 🔄 **Status workflow** | New → Under Review → Dispatched → On the way → On scene → Resolved |
| 📜 **Audit log** | Every change recorded. Reporter phone number visible to reviewers only |

---

## 🤖 Agentic Architecture

An **Orchestrator** coordinates the agents: independent ones run **in parallel**, dependent ones run **in order**,
every step is **traced and timed**, and a failing agent never crashes the report.

```mermaid
flowchart LR
    R([📝 Report<br/>text or voice<br/>Urdu / English]) --> O{{🧭 Orchestrator}}
    O --> D[🔍 Incident<br/>Detection]
    O --> L[📍 Location<br/>Agent]
    D --> P[⚖️ Priority<br/>Assessment]
    L --> S[🏥 Service<br/>Lookup]
    S --> RT[🛣️ Route<br/>OSRM]
    D --> G[🛟 Safety<br/>Guidance]
    P --> I[(💾 Incident)]
    RT --> I
    G --> I
    I --> H[👤 Human reviewer<br/>assigns responder]
    H --> T([📲 Reporter's live<br/>tracking page])

    style O fill:#ff3b4e,color:#fff,stroke:none
    style H fill:#2ee6a6,color:#05070d,stroke:none
    style T fill:#4da3ff,color:#05070d,stroke:none
```

| Agent | What it does |
|:--|:--|
| 🔍 **Incident Detection** | Classifies road accident / fire / flood / medical, summarises in English and Urdu, lists what is missing |
| ⚖️ **Priority Assessment** | Critical, High, Medium, Low or Unverified, with indicators and warning flags |
| 📍 **Location** | GPS, built-in place list, or OpenStreetMap Nominatim lookup |
| 🏥 **Service Lookup** | Finds the nearest rescue, hospital and fire services |
| 🛣️ **Route** | Candidate route through OSRM, with a straight-line fallback |
| 🛟 **Safety Guidance** | Reviewed bilingual do-and-don't steps for each incident type |

**AI engine:** Groq (Llama 3.3 70B) for understanding and Whisper for voice. With no API key, a deterministic
rule-based engine (including Roman Urdu keywords) takes over, so the app **always works**.

---

## 🛡️ Responsible AI

| | |
|:--|:--|
| 👤 **Human in the loop** | AI output is decision support only. A person confirms priority and assigns help |
| 🙋 **Honest by design** | The app tells users it does **not** call emergency services by itself |
| ⚠️ **Unverified stays unverified** | Low-confidence or location-less reports are flagged |
| 🚫 **No invented data** | No fake phone numbers or sample incidents. Only 1122, 15, 16, 115, 1700 are shown |
| 🛣️ **Routes are indicative** | Never presented as guaranteed safe |
| 🔒 **Privacy** | PIN-protected dashboard, secret tracking tokens, rate limiting |

---

## 🧱 Tech Stack

| Layer | Technology |
|:--|:--|
| **Frontend** | React 19 · TypeScript · Vite · Tailwind CSS · Framer Motion · Recharts |
| **Maps** | Leaflet · OpenStreetMap · OSRM routing |
| **Backend** | FastAPI (Python) · SQLite |
| **AI** | Groq API (Llama 3.3 70B, Whisper) · rule-based fallback |
| **App** | Progressive Web App (manifest + service worker, offline shell) |
| **Deploy** | Docker (Render, Railway, Fly.io or any VPS) |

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

> 💡 If `RESQ_ADMIN_PIN` is not set, a random reviewer PIN is printed in the server log.

## 🗄️ Permanent storage (important for cloud hosting)

Free hosts reset their disk on restart, which deletes SQLite data. Use a free Postgres database instead:

1. Create a free project at **neon.tech** (or supabase.com) and copy the connection string.
2. Set it as the secret **`DATABASE_URL`** on your host.
3. Restart. `/api/health` now shows `"db": "postgres"` and reports survive restarts and refreshes.

Without `DATABASE_URL` the app uses a local SQLite file (fine for your own laptop).

## ☁️ Deploy (so people can install it)

1. Push this repo to GitHub
2. Create a **Docker** web service (for example on Render) from the repo
3. Set `RESQ_ADMIN_PIN` (required) and `GROQ_API_KEY` (optional)
4. Attach a persistent disk at `/data` so reports survive restarts
5. Open the https link on a phone and tap **Install app**
   (iPhone: Safari → Share → Add to Home Screen)

---

## 🎬 Demo Flow

| Step | What happens |
|:-:|:--|
| **1** | Open the app and report: *"Bus aur truck ki tekkar G.T. Road Gujranwala par, kai log zakhmi hain"* |
| **2** | See the AI classification, priority, nearby services, route and safety guidance |
| **3** | Open the tracking page. It shows **"Report received"** |
| **4** | In another tab open **Responders**, log in, open the incident, assign **Rescue 1122 Gujranwala**, add an officer name and ETA, set status **On the way** |
| **5** | The reporter's tracking page updates **live** with who is responding 🎉 |

---

## ⚠️ Limitations

- Hackathon prototype, **not an official dispatch system**. In danger, call **1122**
- Connecting to real dispatch systems needs agreements and APIs from those services
- Service locations are approximate. Add verified phone numbers in `backend/data/services.json`
- All reviewers currently share one PIN. Per-user accounts are a planned improvement

## 🔭 Future Work

Per-responder accounts · push notifications · official dispatch integration · hospital capacity data ·
Punjabi, Sindhi and Pashto support · live traffic and flood-aware routing

---

<div align="center">

### **Built by Team ResQ AI** 💙

**👑 Amna (Team Lead)** · Hasseb Ahmad · Mehdi · Malaika Shafiq · Saira Shafiq · Tayyaba Akbar

*PakAngel's Generative & Agentic AI Training — Cohort 12 · Midterm — Hackathon 1*

</div>
