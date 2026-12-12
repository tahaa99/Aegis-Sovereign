# Orbital Sentinel 3D

**Real-Time Space Situational Awareness, 3D Solar System & Orbital Debris Visualization, and Multi-Step AI Trajectory Risk Platform**

Built for **BuilderSpace Challenge 2026** (*GDGoC IST × GDG Islamabad — Road to DevFest Islamabad*).

---

## Project Deliverables & Quick Links

| Deliverable | Direct Link |
| :--- | :--- |
| **Live Deployment** | [Open Orbital Sentinel 3D](https://aegis-sovereign.ai.studio/) |
| **Google AI Studio App** | [Open in Google AI Studio](https://ai.studio/apps/c9a42e27-1068-457a-87b9-1971bd8f20e1) |
| **Google Stitch Project** | [View Stitch UI Design](https://stitch.google.com/projects/10696908543954412020) |
| **Demo Video (YouTube)** | [Watch Product Walkthrough](https://youtu.be/your-video-id) |
| **LinkedIn Announcement** | [View LinkedIn Post](https://lnkd.in/p/g4_yfrMs) |

### Team Members & Roles
* **Muhammad Saim Faisal** — *Team Lead / Developer*
* **Muhammad Taha** — *Co-Lead / Developer*

---

## 1. Executive Summary & Pitch

**Orbital Sentinel 3D** is an interactive, real-time space situational awareness and collision-risk visualization platform built to make orbital congestion understandable, inspectable, and actionable.

By combining live, time-synchronized NASA orbital telemetry, an interactive Three.js 3D solar-system and Earth environment, and a multi-step **Gemini 4 Hydrogen** agent pipeline, the application helps operators, researchers, and students detect close approaches, isolate satellites versus debris, analyze historical collision records to anticipate future risks, and maintain operational reliability even when upstream data feeds or APIs experience latency or faults.

---

## 2. Problem Statement & Domain Study

### 2.1 The Problem
Low Earth Orbit (LEO) and adjacent orbital shells are increasingly crowded with active satellites, spent rocket stages, defunct spacecraft, and high-velocity debris fragments. Moving at roughly **7–8 km/s** in LEO, even small debris fragments carry catastrophic kinetic energy. Existing orbital tracking feeds provide raw telemetry and catalog entries, but suffer from three practical gaps:

1. **Low Spatial Intuition:** Tabular orbital elements and raw conjunction alerts are difficult to interpret rapidly without interactive 3D spatial context across Earth and the wider solar system.
2. **Fragmented Risk Reasoning:** Raw telemetry does not automatically synthesize trajectory behavior, historical collision patterns, close-approach context, or human-readable operator guidance.
3. **Brittle Telemetry Dependencies:** Real-world tracking pipelines face server downtime, delayed updates, clock drift, and API rate limits, often causing visualization tools to fail silently or display misleading positions.

### 2.2 Planning & Feasibility Study
During pre-event research and domain analysis at the **Institute of Space Technology (IST)**, our team evaluated orbital conjunction workflows, time-synchronization sensitivity, and Google's generative AI and cloud ecosystem:

* **Visualization:** Browser-based WebGL (`Three.js`) enables smooth 60fps 3D rendering of Earth and the solar system, camera fly-to inspection, and object filtering without requiring desktop client installation.
* **AI Reasoning vs. Telemetry:** While live tracking feeds supply orbital state and timing, **Gemini 4 Hydrogen** provides rapid, structured agentic reasoning—analyzing trajectory patterns, leveraging historical collision records to forecast emerging risks, and generating concise operator briefs.
* **Resilience Engineering:** Designing explicit failover across NASA data endpoints, UTC time-sync verification, and bounded API retry/fallback logic ensures graceful degradation under live demo and production stress conditions.

---

## 3. Event-Day Features Implemented (December 12, 2026)

During the live **BuilderSpace Challenge 2026** build sprint at IST, our team implemented four major functional and visual upgrades to elevate situational awareness, usability, and predictive accuracy:

| Feature Added Today | Capability Focus | Implementation & Impact |
| :--- | :--- | :--- |
| **UI Enhancement** | Mission-Control HUD & Visual Polish | Upgraded the interface using **Google Stitch** with a refined dark-mode HUD, cleaner telemetry readouts, scannable conjunction cards, and responsive controls so complex orbital insights are immediately readable. |
| **3D Solar System Models Enhancement** | Expanded Celestial Context | Enhanced the **Three.js** 3D scene to include the broader solar system alongside Earth's orbital shells, providing clearer spatial scale, planetary orientation, and deeper astronomical understanding. |
| **Debris & Satellite Filter Feature** | Dedicated Object-Type Isolation | Added interactive filtering controls allowing operators to toggle and view space debris fragments and active satellites separately, reducing visual clutter during targeted conjunction inspections. |
| **Collision History & Predictive Analysis** | Historical-to-Future Risk Modeling | Implemented a **History** feature that catalogs past orbital collisions and near-miss events, feeding historical patterns into the **Gemini 4 Hydrogen** pipeline to help predict and flag potential future collisions. |

---

## 4. Execution Plan & Timeline

Our execution followed the **BuilderSpace Challenge 2026** sprint structure across pre-event preparation and on-site development phases at IST.

### 4.1 Pre-Event Foundation (Before December 12, 2026)
* **Architecture & Prototyping:** Designed the core single-page application layout and built the initial Three.js 3D Earth, orbital rings, satellite/debris markers, and camera focus controls in **Google AI Studio**.
* **Data & Time Synchronization:** Connected NASA data feeds and implemented UTC time-synchronization checks so orbital positions and closest-approach timelines remain aligned.
* **AI Trajectory & Risk Pipeline:** Integrated the **Gemini API** powered by **Gemini 4 Hydrogen** to evaluate collision candidates and predict trajectories for selected satellites and debris objects.
* **Reliability Engineering:** Built multi-step error handling, automatic server/data failover, stale-data uncertainty flags, and API retry/fallback safeguards.

### 4.2 Event-Day Execution (December 12, 2026)

| Phase | Focus Area | Activities Completed |
| :--- | :--- | :--- |
| **Phase 1** | Product Refinement & Feature Expansion | Refined the UI with **Google Stitch**, expanded 3D models to include the full solar system, implemented separate Debris/Satellite filtering, and built the Collision History module for predictive risk analysis. |
| **Phase 2** | Repository Sync, Cloud Deployment & Docs | Connected local Git workflows across team members (Muhammad Saim Faisal & Muhammad Taha), pushed the refined codebase to GitHub, published the live application on **Google Cloud Console (Cloud Run)** under *Orbital Sentinel 3D*, and finalized technical documentation. |
| **Phase 3** | Media & Demo Production | Recorded and edited the on-campus product walkthrough video, produced supporting visual motion assets using **Google Flow**, and published the project announcement on LinkedIn. |

---

## 5. Technology Stack & Google Ecosystem Integration

### 5.1 Programming Languages & Core Libraries

| Technology | Role in Architecture |
| :--- | :--- |
| **TypeScript / JavaScript (ES2022+)** | Core application logic, state management, NASA data parsing, UTC time synchronization, object filtering, historical collision indexing, and asynchronous multi-step agent orchestration. |
| **HTML5 & CSS3 (Tailwind / Modern CSS)** | Responsive single-viewport HUD layout, collapsible sidebars, telemetry badges, filter toggles, and accessible controls. |
| **Three.js (WebGL)** | Real-time 3D rendering of the solar system, Earth, atmospheric glow, orbital trajectories, satellite/debris markers, conjunction cones, and smooth camera fly-to transitions. |
| **Node.js / Vite** | Build tooling, module bundling, environment secret handling, and production server runtime. |
| **Git & GitHub** | Distributed version control, branch synchronization, and team collaboration. |

### 5.2 Google Technologies & AI Tools

| Google Tool / Service | Role & Impact |
| :--- | :--- |
| **Google AI Studio** | Primary AI prototyping and vibe-coding workspace used to scaffold the full-stack application, test prompts, wire up the `@google/genai` SDK, and sync source files with GitHub. |
| **Gemini 4 Hydrogen (`gemini-4-hydrogen`)** | Core reasoning and trajectory-prediction engine. Chosen for its low-latency speed and strong agentic execution, it evaluates candidate conjunctions, cross-references past collision history, predicts trajectory behavior for selected satellites or debris objects, weighs miss-distance uncertainty, and generates structured operator briefs. |
| **Gemini API (`@google/genai`)** | Programmatic access to Gemini 4 Hydrogen with structured JSON outputs, bounded retry logic, and deterministic fallback handling. |
| **Google Stitch** | Used during event-day UI refinement to iterate on visual layout, dark-mode HUD aesthetics, card hierarchy, and responsive usability. |
| **Google Cloud Console & Cloud Run** | Hosts and serves the live production web application with HTTPS, automated container builds, and scalable cloud infrastructure. |
| **Google Flow** | Used during media production to generate and refine visual motion assets for the project showcase and demo presentation. |

---

## 6. System Architecture & Multi-Step Agent Pipeline

### 6.1 End-to-End Architecture

```text
[NASA Telemetry + Collision History] ──► [UTC Time Sync & Server Failover Layer]
                                                       │
                                                       ▼
[3D Solar System & HUD + Filters]   ◄──► [Multi-Step Gemini 4 Hydrogen Agent]
                                                       │
                                                       ▼
                                    [Schema Validation & Graceful Fallback Layer]
```

### 6.2 Multi-Step Agentic Workflow
Rather than relying on a single monolithic prompt, **Orbital Sentinel 3D** processes orbital risk in four explicit stages:

1. **Step 1 — Telemetry Ingestion & UTC Time Synchronization:** Fetches orbital records from NASA endpoints, verifies clock alignment, and automatically fails over to an alternate server or cached snapshot if an endpoint is unreachable.
2. **Step 2 — Conjunction Screening, Object Filtering & History Lookup:** Filters active satellites and debris fragments separately by object type, orbital sector, or search query while retrieving relevant past collision records to establish historical risk baselines.
3. **Step 3 — Trajectory & Risk Prediction (`Gemini 4 Hydrogen`):** Passes validated, time-synchronized state vectors, tracking age, and historical collision context to **Gemini 4 Hydrogen** via the Gemini API to predict trajectory evolution, evaluate collision risk, and recommend monitoring or avoidance actions.
4. **Step 4 — Output Validation & Operator Presentation:** Validates structured response fields before updating the 3D solar-system/orbital trajectory arcs and sidebar inspector card.

---

## 7. Reliability, Error Handling & Stress Testing

To ensure mission-critical dependability and uninterrupted live demos, the system implements multi-layered resilience:

* **Automatic Server & Feed Failover:** If a primary NASA telemetry server times out or returns an HTTP error, the ingestion layer automatically reconnects to an available secondary endpoint or last-known-good cache and flags the track as *Degraded / Cached* with widened uncertainty margins.
* **Time-Sync Safeguards:** Validates system timestamps against verified UTC reference checks, preventing silent drift in closest-approach windows.
* **Gemini API Resilience:** Wraps Gemini API calls in bounded retries with exponential backoff for transient errors (`429` rate limits / `503` overload) and falls back to deterministic telemetry summaries if the API is unreachable.
* **Schema & Bounds Validation:** Rejects malformed JSON or out-of-bounds numerical predictions before rendering so the 3D WebGL scene never crashes.
* **Stress & Fault-Injection Verification:** Tested under rapid repeated trajectory prediction requests and simulated endpoint failures to confirm sub-second UI responsiveness and transparent status logging.

---

## 8. Team Details & Contributions

| Team Member | Role | Key Contributions |
| :--- | :--- | :--- |
| **Muhammad Saim Faisal** | Team Lead / Developer | System architecture, Three.js 3D solar system & orbital visualization, NASA telemetry & UTC time-sync integration, Google Cloud deployment, and technical documentation. |
| **Muhammad Taha** | Co-Lead / Developer | Multi-step Gemini 4 Hydrogen trajectory & historical risk pipeline, Debris/Satellite filtering, Google Stitch UI/UX refinement, Git repository management, and stress/fault testing. |

---

## 9. Local Setup & Cloud Run Deployment

### Prerequisites
* **Node.js** (v20 or higher) and `npm`
* A **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)
* **Google Cloud CLI (`gcloud`)** (for deploying to Google Cloud Run)

### Run Locally
```bash
# 1. Clone the repository
git clone <your-github-repository-url>
cd orbital-sentinel-3d

# 2. Install dependencies
npm install

# 3. Configure environment variables
# Create a .env file in the project root and add:
# GEMINI_API_KEY=your_google_ai_studio_api_key

# 4. Start the local development server
npm run dev
```

### Deploy to Google Cloud Run
```bash
# Authenticate and select your Google Cloud project
gcloud auth login
gcloud config set project <your-gcp-project-id>

# Enable Cloud Run and deploy from source
gcloud services enable run.googleapis.com
gcloud run deploy orbital-sentinel-3d --source . --allow-unauthenticated
```

---

## Acknowledgments

Built during **BuilderSpace Challenge 2026**, organized by **Google Developer Groups on Campus — Institute of Space Technology (GDGoC IST)** in collaboration with **Google Developer Group Islamabad (GDG Islamabad)** under the *Road to DevFest Islamabad* series.