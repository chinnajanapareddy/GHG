# Aditya University — Campus Greenhouse Gas (GHG) Emissions Monitoring System

An executive sustainability monitoring dashboard and audit platform designed for **Aditya University (Department of AI & ML)** aligning with **UN SDG 13: Climate Action**.

---

## 🌟 Key Features & Implemented Stages

The project implements the **4-Stage Campus Decarbonization Roadmap**:

1. **Stage 1: College Buses & Institutional Transport Fleet [COMPLETED]**
   - 240 active college passenger buses registered.
   - Comprehensive model classification, vehicle vintage/age distribution, fuel consumption rate, and CO₂ emission profiling.
   - Search, filter, CRUD operations, CSV/Excel import, and CSV export.

2. **Stage 2: Faculty & Staff Personal Vehicles [COMPLETED]**
   - **215 Total Surveyed Faculty Vehicles**:
     - **60 4-Wheelers (Cars)** across leading manufacturers: Maruti Suzuki, Hyundai, Tata Motors, Honda, Toyota, Mahindra, Kia, Volkswagen.
     - **155 2-Wheelers (Bikes & Scooters)** across: Hero MotoCorp, Honda 2-Wheelers, TVS Motor, Bajaj Auto, Royal Enfield, Yamaha, Suzuki, Ather Energy, Ola Electric.
   - Diverse engine models (e.g. 1.2L DualJet, 1.5L CRDi, 97.2cc BS-VI, 109.5cc PGM-FI, Electric PMSM motors).
   - Fuel categories: Petrol, Diesel, CNG, Electric EV.
   - Daily commute distance (km), mileage (km/L), and daily/annual CO₂ emissions modeling.
   - Interactive data block with table, search, category pills (All / 4-Wheeler / 2-Wheeler), company filter, fuel filter, pagination, Add/Edit modal, "View Raw CSV" viewer, and CSV export (`faculty_vehicles.csv`).
   - Combined multi-metric overview graph (Fleet Count vs Average Age vs Average CO₂/km).

3. **Stage 3: Campus Power Generation & Diesel Backup [COMPLETED]**
   - Precise specifications and fuel consumption benchmarks from Aditya University institutional presentations:
     - **Generator 1: 400 kVA** · 60–80 L/h (Midpoint: **70 L/h**, **25.9%** share) · Substation A (Engineering & AI/ML Labs) · 187.6 kg CO₂/h
     - **Generator 2: 500 kVA** · 80–100 L/h (Midpoint: **90 L/h**, **33.3%** share) · Substation B (Academic Blocks & Admin) · 241.2 kg CO₂/h
     - **Generator 3: 750 kVA** · 100–120 L/h (Midpoint: **110 L/h**, **40.7%** share) · Substation C (Hostels, Mess & Utility Hub) · 294.8 kg CO₂/h
     - **Total Combined Midpoint**: **270 L/h** consuming ~723.6 kg CO₂ per operating hour (IPCC factor: 2.68 kg CO₂/L).
   - Interactive charts matching reference presentation slides:
     - **Chart 1**: Approximate Diesel Consumption vs Generator Capacity (Midpoint Estimates).
     - **Chart 2**: Share of Total Estimated Diesel Consumption (Pie Chart).
     - **Chart 3**: Hourly Carbon Output (kg CO₂/h).
   - Interactive **Diesel & Emissions Scenario Simulator**: adjust runtime hours (e.g. 20–400 hrs/yr) to calculate total fuel in litres and metric tonnes of CO₂e.
   - In-app preview of reference presentation slides.

4. **Stage 4: Campus Electronic Devices & IT Infrastructure [PENDING / PLANNED]**
   - Scoped for computing laboratories, server rooms, smart boards, and classroom electronics.
   - Clearly documented as awaiting campus electrical sub-metering audit data.

---

## 📊 Analytics & Visualizations

- **Faculty Vehicles Analytics**:
  - 2-Wheelers vs 4-Wheelers Count & Split (155 vs 60; 72.1% vs 27.9%).
  - Vehicles Count by Company / Brand (Hero, Honda, TVS, Maruti Suzuki, Bajaj, Hyundai, Tata, etc.).
  - Daily CO₂ Emissions by Company (kg CO₂/day).
  - Vehicle Age Distribution (1-3 yrs, 4-6 yrs, 7-9 yrs, 10-12 yrs, 13+ yrs).
  - Average Vehicle Age by Company.
  - Fuel Type Breakdown (Petrol, Diesel, CNG, Electric).
- **Generators Diesel Analytics**:
  - Capacity vs Fuel Consumption bar chart.
  - Fuel consumption share pie chart.
  - Hourly CO₂ emissions per unit.
- **Bus Fleet Analytics**:
  - Combined vehicle count, average age, and CO₂ profile by vehicle type.
  - Vehicle type distribution as either a multicolored bar chart or a pie chart with fleet percentages and model counts.
  - Bus age distribution by recorded age, shown as a histogram or a pie chart with percentages and bus counts.
  - Average CO₂ by vehicle type, plus average CO₂ by bus model (top nine models and a combined "Remaining Models" category).
  - Engine model average CO₂ and fleet count charts.
  - Responsive charts with category-specific colors, readable labels, and legends.
- **Integrated Campus Cross-Sector Comparison**:
  - Annual metric tonnes of CO₂e across Buses, Faculty Cars, Faculty Bikes, and Diesel Generators.

---

## 🚀 How to Run Locally

### 1. Backend (FastAPI API)
```bash
cd backend
python -m venv .venv

# On Windows:
.venv\Scripts\activate
# On Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```
- API Health: `http://localhost:8001/api/health`
- Interactive API Docs (Swagger): `http://localhost:8001/docs`

### 2. Frontend (React + Vite + TypeScript)
In another terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the local URL printed by Vite (normally `http://localhost:5173`; Vite uses the next available port if 5173 is occupied).

The Vite development server proxies `/api` requests to `http://127.0.0.1:8001` to avoid browser CORS errors. Set `VITE_API_PROXY_TARGET` in `frontend/.env` if the backend uses another local port. Set `VITE_API_URL` only when connecting directly to an API on a different origin.

*Note: The frontend includes built-in fallback datasets (`src/data/*.json`) so that all views, interactive charts, filters, and calculators function instantly even if the backend is not yet started.*

To run the TypeScript check and create a production frontend build:
```bash
cd frontend
npm run build
```

---

## 📁 Project Structure

```
ghg-emissions-monitor/
├── backend/
│   ├── app/
│   │   └── main.py             # FastAPI endpoints (Buses, Faculty, Generators, Summary)
│   ├── requirements.txt
├── data/
│   ├── buses.json              # 240 buses dataset
│   ├── buses.csv
│   ├── faculty_vehicles.json   # 215 faculty vehicles dataset (60 cars, 155 bikes)
│   ├── faculty_vehicles.csv
│   ├── generators.json         # 3 generators dataset (400, 500, 750 kVA)
│   └── generators.csv
├── frontend/
│   ├── public/                 # Static assets, CSV downloads & slide graphics
│   │   ├── faculty_vehicles.csv
│   │   ├── generators.csv
│   │   ├── buses.csv
│   │   ├── climate-action-banner.svg
│   │   ├── climate-action-banner.png
│   │   ├── generator-diesel-charts.png
│   │   └── aditya-generator-specs.png
│   ├── src/
│   │   ├── data/               # Embedded datasets for instant zero-latency loading
│   │   ├── types.ts            # TypeScript interfaces
│   │   ├── App.tsx             # Complete dashboard application
│   │   ├── styles.css          # Executive sustainability UI theme
│   │   └── main.tsx
├── reference-files/            # Source presentations and institutional reports
└── scripts/
    └── generate_data.py        # Dataset generation & validation script
```

## EcoBot Setup

EcoBot uses the FastAPI backend and the official Groq Python SDK. It reads the current JSON datasets in `data/` and calculates aggregates in Python before sending the relevant results with the question and recent chat context to Groq. Faculty names and vehicle plate numbers are excluded from assistant data tools.

1. Add your Groq API key to `backend/.env` as `GROQ_API_KEY=...`. The key is only read by the backend; do not put it in a `VITE_*` variable or frontend file.
2. Install backend requirements with `pip install -r requirements.txt` from `backend/`.
3. Run `uvicorn app.main:app --reload --port 8001` from `backend/`, then run the frontend as described above.

The default model is `openai/gpt-oss-120b`; change it with `GROQ_MODEL` if needed. EcoBot stores conversations and rolling summaries as per-session JSON files under `backend/storage/ecobot/`, protected by a signed, HttpOnly browser cookie and excluded from Git. The local session secret is created there automatically. For a persistent hosted instance, mount that directory on persistent storage and set a stable, private `ECOBOT_SESSION_SECRET`; enable `COOKIE_SECURE=true` behind HTTPS.

This project has no account login. Signed browser sessions keep separate browser profiles isolated on one server. If you deploy this for named users or across multiple application instances, connect the session identity to your existing authentication system and use shared persistent storage with coordinated file locking; a local JSON folder is intended for a single-host deployment.
