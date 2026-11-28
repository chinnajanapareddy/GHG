from __future__ import annotations
import csv, io, json, os
from pathlib import Path
from typing import Any
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[2]
BUSES_DATA_FILE = Path(os.getenv("DATA_FILE", str(ROOT / "data" / "buses.json")))
FACULTY_DATA_FILE = Path(os.getenv("FACULTY_DATA_FILE", str(ROOT / "data" / "faculty_vehicles.json")))
GENERATORS_DATA_FILE = Path(os.getenv("GENERATORS_DATA_FILE", str(ROOT / "data" / "generators.json")))

app = FastAPI(title="Campus GHG Emissions Monitoring API", version="2.0.0")
origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173").split(",")
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in origins],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

try:
    from app.routers.ghg import router as ghg_router
    app.include_router(ghg_router)
except Exception:
    pass

from app.ecobot import router as ecobot_router
app.include_router(ecobot_router)


class BusRecord(BaseModel):
    id: str
    serial_number: int | None = None
    vehicle_number: str | None = None
    vehicle_type: str | None = None
    engine_model: str | None = None
    vehicle_age: float | None = None
    fuel_consumption: float | None = None
    co2_emission: float | None = None
    data_status: str = "reported/calculated"
    notes: str | None = None

class FacultyVehicleRecord(BaseModel):
    id: str
    s_no: int | None = None
    vehicle_number: str
    faculty_name: str | None = None
    designation: str | None = None
    department: str | None = None
    vehicle_category: str # "4-Wheeler" or "2-Wheeler"
    sub_category: str | None = None # "Car", "Bike", "Scooter"
    company: str
    model: str
    engine_model: str | None = None
    fuel_type: str = "Petrol"
    vehicle_age: float | None = None
    daily_commute_km: float | None = None
    mileage_kmpl: float | None = None
    fuel_consumption_daily_l: float | None = None
    co2_emission_per_km: float | None = None
    co2_emission_daily_kg: float | None = None
    co2_emission_annual_kg: float | None = None
    data_status: str = "verified / campus registered"

class GeneratorRecord(BaseModel):
    id: str
    name: str
    location: str
    capacity_kva: float
    fuel_type: str = "Diesel"
    consumption_min_lh: float
    consumption_max_lh: float
    midpoint_lh: float
    consumption_share_percent: float
    co2_factor_kg_per_l: float = 2.68
    co2_emission_midpoint_kg_per_h: float
    estimated_annual_hours: float = 180
    estimated_annual_diesel_litres: float
    estimated_annual_co2_tonnes: float
    status: str = "Operational / Active Standby"
    make: str | None = None
    notes: str | None = None

def load_json(filepath: Path) -> list[dict[str, Any]]:
    if not filepath.exists():
        filepath.parent.mkdir(parents=True, exist_ok=True)
        filepath.write_text("[]", encoding="utf-8")
        return []
    try:
        return json.loads(filepath.read_text(encoding="utf-8"))
    except Exception:
        return []

def save_json(filepath: Path, data: list[dict[str, Any]]) -> None:
    filepath.parent.mkdir(parents=True, exist_ok=True)
    filepath.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "buses_count": len(load_json(BUSES_DATA_FILE)),
        "faculty_vehicles_count": len(load_json(FACULTY_DATA_FILE)),
        "generators_count": len(load_json(GENERATORS_DATA_FILE))
    }

# ================= BUSES ENDPOINTS =================
@app.get("/api/buses")
def get_buses():
    return load_json(BUSES_DATA_FILE)

@app.post("/api/buses")
def create_bus(record: BusRecord):
    records = load_json(BUSES_DATA_FILE)
    if any((r.get("id") == record.id) for r in records):
        raise HTTPException(409, "A record with this ID already exists.")
    payload = record.model_dump()
    records.append(payload)
    save_json(BUSES_DATA_FILE, records)
    return payload

@app.put("/api/buses/{record_id}")
def update_bus(record_id: str, record: BusRecord):
    records = load_json(BUSES_DATA_FILE)
    for i, old in enumerate(records):
        if old.get("id") == record_id:
            payload = record.model_dump()
            payload["id"] = record_id
            records[i] = payload
            save_json(BUSES_DATA_FILE, records)
            return payload
    raise HTTPException(404, "Bus record not found.")

@app.delete("/api/buses/{record_id}")
def delete_bus(record_id: str):
    records = load_json(BUSES_DATA_FILE)
    remaining = [r for r in records if r.get("id") != record_id]
    if len(remaining) == len(records):
        raise HTTPException(404, "Bus record not found.")
    save_json(BUSES_DATA_FILE, remaining)
    return {"deleted": record_id}

@app.post("/api/import")
async def import_file(file: UploadFile = File(...)):
    name = (file.filename or "").lower()
    content = await file.read()
    try:
        import pandas as pd
        if name.endswith(".csv"):
            frame = pd.read_csv(io.BytesIO(content))
        elif name.endswith((".xlsx", ".xls")):
            frame = pd.read_excel(io.BytesIO(content), header=None)
            header_idx = None
            for idx, row in frame.iterrows():
                line = " ".join(str(v).lower() for v in row.tolist() if str(v) != "nan")
                if "vehicle number" in line and "vehicle type" in line:
                    header_idx = idx
                    break
            if header_idx is not None:
                frame.columns = frame.iloc[header_idx]
                frame = frame.iloc[header_idx + 1:].copy()
        else:
            raise HTTPException(400, "Upload a CSV or Excel file.")
        frame.columns = [str(c).strip().lower().replace(" ", "_") for c in frame.columns]
        aliases = {
            "s.no": "serial_number", "s_no": "serial_number",
            "vehicle_number": "vehicle_number", "vehicle_type": "vehicle_type",
            "engine_model": "engine_model", "vehicle_age": "vehicle_age",
            "fuel_consumption": "fuel_consumption", "co2_emmsion": "co2_emission",
            "co2_emission": "co2_emission",
        }
        frame = frame.rename(columns={c: aliases.get(c, c) for c in frame.columns})
        required = ["vehicle_number", "vehicle_type"]
        if not all(c in frame.columns for c in required):
            raise HTTPException(400, "Could not identify vehicle_number and vehicle_type columns.")
        existing = load_json(BUSES_DATA_FILE)
        known = {r.get("id") for r in existing}
        added = 0
        for _, row in frame.iterrows():
            vehicle_number = str(row.get("vehicle_number", "")).strip()
            if not vehicle_number or vehicle_number.lower() == "nan":
                continue
            item = {"id": vehicle_number, "data_status": "imported; verify source"}
            for field in ["serial_number", "vehicle_number", "vehicle_type", "engine_model",
                          "vehicle_age", "fuel_consumption", "co2_emission"]:
                value = row.get(field)
                if value is None or str(value).lower() == "nan":
                    item[field] = None
                elif field in ["serial_number", "vehicle_age", "fuel_consumption", "co2_emission"]:
                    try: item[field] = float(value)
                    except (ValueError, TypeError): item[field] = None
                else:
                    item[field] = str(value).strip()
            if item["id"] in known:
                item["id"] = f"{vehicle_number}-import-{len(existing)+1}"
            existing.append(item); known.add(item["id"]); added += 1
        save_json(BUSES_DATA_FILE, existing)
        return {"added": added, "total": len(existing), "message": "Imported records appended; review duplicates before analysis."}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(400, f"Could not parse file: {exc}") from exc

# ================= FACULTY VEHICLES ENDPOINTS =================
@app.get("/api/faculty-vehicles")
def get_faculty_vehicles():
    return load_json(FACULTY_DATA_FILE)

@app.post("/api/faculty-vehicles")
def create_faculty_vehicle(record: FacultyVehicleRecord):
    records = load_json(FACULTY_DATA_FILE)
    if any((r.get("id") == record.id) for r in records):
        raise HTTPException(409, "A faculty vehicle record with this ID already exists.")
    payload = record.model_dump()
    if payload.get("s_no") is None:
        payload["s_no"] = len(records) + 1
    records.append(payload)
    save_json(FACULTY_DATA_FILE, records)
    return payload

@app.put("/api/faculty-vehicles/{record_id}")
def update_faculty_vehicle(record_id: str, record: FacultyVehicleRecord):
    records = load_json(FACULTY_DATA_FILE)
    for i, old in enumerate(records):
        if old.get("id") == record_id:
            payload = record.model_dump()
            payload["id"] = record_id
            records[i] = payload
            save_json(FACULTY_DATA_FILE, records)
            return payload
    raise HTTPException(404, "Faculty vehicle record not found.")

@app.delete("/api/faculty-vehicles/{record_id}")
def delete_faculty_vehicle(record_id: str):
    records = load_json(FACULTY_DATA_FILE)
    remaining = [r for r in records if r.get("id") != record_id]
    if len(remaining) == len(records):
        raise HTTPException(404, "Faculty vehicle record not found.")
    save_json(FACULTY_DATA_FILE, remaining)
    return {"deleted": record_id}

@app.post("/api/faculty-vehicles/import")
async def import_faculty_vehicles_csv(file: UploadFile = File(...)):
    name = (file.filename or "").lower()
    content = await file.read()
    try:
        import pandas as pd
        if name.endswith(".csv"):
            frame = pd.read_csv(io.BytesIO(content))
        elif name.endswith((".xlsx", ".xls")):
            frame = pd.read_excel(io.BytesIO(content))
        else:
            raise HTTPException(400, "Please upload a CSV or Excel file.")

        frame.columns = [str(c).strip().lower().replace(" ", "_") for c in frame.columns]
        existing = load_json(FACULTY_DATA_FILE)
        known = {r.get("id") for r in existing}
        added = 0

        for _, row in frame.iterrows():
            v_num = str(row.get("vehicle_number", "")).strip()
            if not v_num or v_num.lower() == "nan":
                continue

            rec_id = str(row.get("id", f"FAC-{v_num}")).strip()
            if rec_id in known:
                rec_id = f"FAC-{v_num}-{len(existing) + 1}"

            item = {
                "id": rec_id,
                "s_no": len(existing) + 1,
                "vehicle_number": v_num,
                "faculty_name": str(row.get("faculty_name", "Faculty Member")).strip(),
                "designation": str(row.get("designation", "Faculty")).strip(),
                "department": str(row.get("department", "Engineering")).strip(),
                "vehicle_category": str(row.get("vehicle_category", "4-Wheeler" if "car" in str(row).lower() else "2-Wheeler")).strip(),
                "sub_category": str(row.get("sub_category", "Car" if "4-wheeler" in str(row.get("vehicle_category", "")).lower() else "Bike")).strip(),
                "company": str(row.get("company", "Hero")).strip(),
                "model": str(row.get("model", "Standard")).strip(),
                "engine_model": str(row.get("engine_model", "BS-VI")).strip(),
                "fuel_type": str(row.get("fuel_type", "Petrol")).strip(),
                "data_status": "imported / verified CSV"
            }

            for num_col in ["vehicle_age", "daily_commute_km", "mileage_kmpl", "fuel_consumption_daily_l",
                            "co2_emission_per_km", "co2_emission_daily_kg", "co2_emission_annual_kg"]:
                val = row.get(num_col)
                if val is not None and str(val).lower() != "nan":
                    try:
                        item[num_col] = float(val)
                    except (ValueError, TypeError):
                        item[num_col] = None
                else:
                    item[num_col] = None

            # Calculate daily and annual CO2 if missing
            if item.get("co2_emission_daily_kg") is None and item.get("daily_commute_km") and item.get("mileage_kmpl"):
                km = item["daily_commute_km"]
                mileage = max(item["mileage_kmpl"], 1.0)
                fuel_daily = km / mileage
                item["fuel_consumption_daily_l"] = round(fuel_daily, 2)
                factor = 2.31 if item.get("fuel_type") == "Petrol" else 2.68
                co2_daily = fuel_daily * factor
                item["co2_emission_daily_kg"] = round(co2_daily, 2)
                item["co2_emission_annual_kg"] = round(co2_daily * 240, 1)

            existing.append(item)
            known.add(rec_id)
            added += 1

        save_json(FACULTY_DATA_FILE, existing)
        return {"added": added, "total": len(existing), "message": f"Successfully imported {added} faculty vehicle records."}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(400, f"Could not parse vehicle CSV: {exc}") from exc


# ================= GENERATORS ENDPOINTS =================
@app.get("/api/generators")
def get_generators():
    return load_json(GENERATORS_DATA_FILE)

@app.put("/api/generators/{record_id}")
def update_generator(record_id: str, record: GeneratorRecord):
    records = load_json(GENERATORS_DATA_FILE)
    for i, old in enumerate(records):
        if old.get("id") == record_id:
            payload = record.model_dump()
            payload["id"] = record_id
            records[i] = payload
            save_json(GENERATORS_DATA_FILE, records)
            return payload
    raise HTTPException(404, "Generator record not found.")

# ================= OVERALL SUMMARY API =================
@app.get("/api/summary")
def get_summary():
    buses = load_json(BUSES_DATA_FILE)
    faculty = load_json(FACULTY_DATA_FILE)
    generators = load_json(GENERATORS_DATA_FILE)

    buses_co2_total = sum(float(b.get("co2_emission") or 0) for b in buses)
    faculty_4w = [f for f in faculty if f.get("vehicle_category") == "4-Wheeler"]
    faculty_2w = [f for f in faculty if f.get("vehicle_category") == "2-Wheeler"]
    faculty_co2_daily = sum(float(f.get("co2_emission_daily_kg") or 0) for f in faculty)
    faculty_co2_annual = sum(float(f.get("co2_emission_annual_kg") or 0) for f in faculty)

    gen_total_lh = sum(float(g.get("midpoint_lh") or 0) for g in generators)
    gen_total_co2_h = sum(float(g.get("co2_emission_midpoint_kg_per_h") or 0) for g in generators)
    gen_annual_co2_tonnes = sum(float(g.get("estimated_annual_co2_tonnes") or 0) for g in generators)

    return {
        "stages": {
            "stage_1_buses": {"status": "completed", "count": len(buses), "total_co2_index": round(buses_co2_total, 2)},
            "stage_2_faculty_vehicles": {
                "status": "completed",
                "total_count": len(faculty),
                "four_wheelers": len(faculty_4w),
                "two_wheelers": len(faculty_2w),
                "daily_co2_kg": round(faculty_co2_daily, 2),
                "annual_co2_tonnes": round(faculty_co2_annual / 1000.0, 2)
            },
            "stage_3_generators": {
                "status": "completed",
                "count": len(generators),
                "total_midpoint_lh": gen_total_lh,
                "hourly_co2_kg": round(gen_total_co2_h, 2),
                "annual_co2_tonnes": round(gen_annual_co2_tonnes, 2)
            },
            "stage_4_electronic_devices": {
                "status": "pending / data collection planned",
                "count": 0,
                "description": "Campus IT, server rooms, smart boards, and computer laboratory energy monitoring."
            }
        }
    }
