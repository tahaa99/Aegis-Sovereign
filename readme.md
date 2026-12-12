# Orbital Sentinel 3D

**Real-Time Space Situational Awareness, Orbital Debris Visualization & Multi-Step AI Trajectory Risk Platform**

Built for **BuilderSpace Challenge 2026** (*GDGoC IST × GDG Islamabad — Road to DevFest Islamabad*).

- **Live App:** [Orbital Sentinel 3D](https://aegis-sovereign.ai.studio/)
- **Google Stitch:** [Source Code](https://stitch.google.com/projects/10696908543954412020])
- **Google AI Studio** [App Link](https://ai.studio/apps/c9a42e27-1068-457a-87b9-1971bd8f20e1)
- **Demo Video:** [Watch on YouTube](https://youtu.be/your-video-id)
- **LinkedIn Post:** [Announcement Post](https://lnkd.in/p/g4_yfrMs)
---

## Overview

Low Earth Orbit (LEO) and adjacent orbital shells are increasingly congested with active satellites, spent rocket bodies, and high-velocity debris fragments traveling at 7–8 km/s. **Orbital Sentinel 3D** transforms raw orbital telemetry into an interactive 3D mission-control experience powered by live/time-synchronized NASA data feeds and a multi-step **Gemini 4 Hydrogen** reasoning pipeline.

### Key Features
* **Interactive 3D Orbital Visualizer (`Three.js`):** Smooth WebGL rendering of Earth, orbital rings/shells, satellites, debris clusters, close-approach markers, and camera fly-to focus.
* **Search, Sector Filtering & Conjunction Feed:** Filter objects by ID/name, orbital band/sector, or risk tier (`High Risk`, `Watch`, `Uncertain`) and inspect closest-approach timelines.
* **NASA Data & UTC Time Synchronization:** Ingests orbital telemetry with verified UTC clock alignment so positions and conjunction windows remain accurate.
* **Multi-Step AI Trajectory & Risk Agent (`Gemini 4 Hydrogen`):** Evaluates conjunction candidates, predicts trajectory behavior for selected satellites or debris objects, weighs miss-distance uncertainty, and generates concise operator briefs.
* **Fault-Tolerant Reliability & Automatic Failover:** Automatically reconnects to backup data endpoints or cached telemetry if a primary NASA server goes down, flags stale tracks with widened uncertainty, and wraps Gemini API calls in bounded retries with deterministic fallbacks.

---

## Tech Stack & Google Ecosystem

* **AI & Agent Reasoning:** Google AI Studio, **Gemini 4 Hydrogen** (`gemini-4-hydrogen`), Gemini API (`@google/genai`)
* **Design & Media:** Google Stitch (UI/UX refinement), Google Flow (visual motion assets)
* **Cloud & Hosting:** Google Cloud Console, Google Cloud Run
* **Frontend & 3D Graphics:** TypeScript / JavaScript (ES2022+), Three.js (WebGL), HTML5, CSS3, Vite
* **Version Control:** Git & GitHub

---

## System Architecture

```text
[NASA Telemetry Feeds + Backup Mirrors] ──► [Time Sync & Failover Layer]
                                                       │
                                                       ▼
[3D Three.js Viewport & HUD] ◄──► [Multi-Step Gemini 4 Hydrogen Agent]
                                                       │
                                                       ▼
                                    [Validation & Graceful Fallback Layer]
```

### Multi-Step Agent Pipeline
1. **Telemetry Ingestion & UTC Time Sync:** Pulls orbital records, verifies clock sync, and fails over automatically if an upstream endpoint is degraded or unreachable.
2. **Conjunction Screening:** Filters candidate satellite/debris pairs by orbital sector, altitude, and search criteria.
3. **Trajectory & Risk Prediction (`Gemini 4 Hydrogen`):** Predicts trajectory evolution and evaluates collision risk and avoidance options for the selected target.
4. **Validation & Presentation:** Validates structured outputs before rendering 3D trajectory arcs and operator summaries.

---

## Getting Started

### Prerequisites
* **Node.js** (v20 or higher) and `npm`
* A **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)
* **Google Cloud CLI (`gcloud`)** (optional, for deploying to Cloud Run)

### Local Installation

1. **Clone the repository:**
   ```bash
   git clone [INSERT GITHUB REPO URL]
   cd [INSERT REPO FOLDER NAME]
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file in the root directory:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

4. **Start the local development server:**
   ```bash
   npm run dev
   ```

---

## Deploying to Google Cloud Run

```bash
# Authenticate and set your Google Cloud project
gcloud auth login
gcloud config set project [INSERT GCP PROJECT ID]

# Enable Cloud Run and deploy from source
gcloud services enable run.googleapis.com
gcloud run deploy orbital-sentinel-3d --source . --allow-unauthenticated
```

---

## Team & Contributions

* **`Muhammad Saim Faisal`** — `Team Lead / Developer`
* **`Muhammad Taha`** — `Co-Lead / Developer`

---

## Acknowledgments
Built during **BuilderSpace Challenge 2026**, organized by **Google Developer Groups on Campus — Institute of Space Technology (GDGoC IST)** in collaboration with **Google Developer Group Islamabad (GDG Islamabad)**.