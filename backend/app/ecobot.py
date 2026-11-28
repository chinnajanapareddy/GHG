"""EcoBot: file-backed conversation memory and allow-listed campus data tools."""
from __future__ import annotations

import hashlib
import hmac
import json
import math
import os
import re
import secrets
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from dotenv import load_dotenv
from fastapi import APIRouter, Cookie, HTTPException, Response
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / "backend" / ".env")
DATA_DIR = ROOT / "data"
STORE_DIR = Path(os.getenv(
    "ECOBOT_STORAGE_DIR",
    "/tmp/ecobot" if os.getenv("VERCEL") == "1" else str(ROOT / "backend" / "storage" / "ecobot"),
))
STORE_DIR.mkdir(parents=True, exist_ok=True)
SECRET_FILE = STORE_DIR / ".session-secret"
if os.getenv("ECOBOT_SESSION_SECRET"):
    SESSION_SECRET = os.environ["ECOBOT_SESSION_SECRET"].encode()
else:
    try:
        SESSION_SECRET = SECRET_FILE.read_bytes()
    except FileNotFoundError:
        SESSION_SECRET = secrets.token_bytes(32)
        SECRET_FILE.write_bytes(SESSION_SECRET)

router = APIRouter(prefix="/api/ecobot", tags=["EcoBot"])
_LOCK = threading.RLock()
_USER_RE = re.compile(r"^[a-f0-9]{32}$")
_CONVERSATION_RE = re.compile(r"^[a-f0-9-]{36}$")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _read_dataset(filename: str) -> list[dict[str, Any]]:
    path = DATA_DIR / filename
    if not path.is_file():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []
    if not isinstance(data, list):
        return []
    return [row for row in data if isinstance(row, dict)]


def _number(value: Any) -> float | None:
    try:
        result = float(value)
        return result if math.isfinite(result) else None
    except (TypeError, ValueError):
        return None


def _safe_row(row: dict[str, Any], fields: tuple[str, ...]) -> dict[str, Any]:
    return {key: row.get(key) for key in fields if key in row}


# Public Campus Data Engine functions. Values and records come from the JSON
# datasets on each call; no copy of campus records is embedded in the prompt.
def get_bus_data(filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    filters = filters or {}
    rows = _read_dataset("buses.json")
    if filters.get("vehicle_type"):
        needle = str(filters["vehicle_type"]).casefold()
        rows = [r for r in rows if needle in str(r.get("vehicle_type", "")).casefold()]
    if filters.get("model"):
        needle = str(filters["model"]).casefold()
        rows = [r for r in rows if needle in str(r.get("engine_model", "")).casefold()]
    return [_safe_row(r, ("vehicle_type", "engine_model", "vehicle_age", "fuel_consumption", "co2_emission", "data_status")) for r in rows[:250]]


def get_faculty_vehicle_data(filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    filters = filters or {}
    rows = _read_dataset("faculty_vehicles.json")
    for key in ("vehicle_category", "fuel_type", "company", "model"):
        value = filters.get(key)
        if value:
            rows = [r for r in rows if str(value).casefold() in str(r.get(key, "")).casefold()]
    fields = ("vehicle_category", "sub_category", "company", "model", "engine_model", "fuel_type", "vehicle_age", "daily_commute_km", "mileage_kmpl", "fuel_consumption_daily_l", "co2_emission_per_km", "co2_emission_daily_kg", "co2_emission_annual_kg", "data_status")
    return [_safe_row(r, fields) for r in rows[:250]]


def get_generator_data(filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    filters = filters or {}
    rows = _read_dataset("generators.json")
    if filters.get("name"):
        needle = str(filters["name"]).casefold()
        rows = [r for r in rows if needle in str(r.get("name", "")).casefold()]
    fields = ("name", "location", "capacity_kva", "fuel_type", "consumption_min_lh", "consumption_max_lh", "midpoint_lh", "consumption_share_percent", "co2_factor_kg_per_l", "co2_emission_midpoint_kg_per_h", "estimated_annual_hours", "estimated_annual_diesel_litres", "estimated_annual_co2_tonnes", "status", "notes")
    return [_safe_row(r, fields) for r in rows]


def get_campus_summary() -> dict[str, Any]:
    buses, faculty, generators = get_bus_data(), get_faculty_vehicle_data(), get_generator_data()
    bus_co2 = [_number(r.get("co2_emission")) for r in buses]
    f_annual = [_number(r.get("co2_emission_annual_kg")) for r in faculty]
    return {
        "buses": {"records": len(buses), "records_with_co2_value": sum(v is not None for v in bus_co2), "co2_value_sum_dataset_units": round(sum(v for v in bus_co2 if v is not None), 2), "co2_unit": "not specified in source dataset", "data_status_counts": _status_counts(_read_dataset("buses.json"))},
        "faculty_vehicles": {"records": len(faculty), "four_wheelers": sum(r.get("vehicle_category") == "4-Wheeler" for r in faculty), "two_wheelers": sum(r.get("vehicle_category") == "2-Wheeler" for r in faculty), "annual_co2_kg": round(sum(v for v in f_annual if v is not None), 2), "records_with_annual_co2": sum(v is not None for v in f_annual), "data_status_counts": _status_counts(_read_dataset("faculty_vehicles.json"))},
        "generators": {"records": len(generators), "diesel_litres_per_hour_midpoint": round(sum(_number(r.get("midpoint_lh")) or 0 for r in generators), 2), "co2_kg_per_hour_midpoint": round(sum(_number(r.get("co2_emission_midpoint_kg_per_h")) or 0 for r in generators), 2), "annual_co2_tonnes_estimated": round(sum(_number(r.get("estimated_annual_co2_tonnes")) or 0 for r in generators), 2), "data_status_counts": _status_counts(_read_dataset("generators.json"))},
        "stage_4": {"status": "planned; data unavailable", "electricity_values": None},
    }


def _status_counts(rows: list[dict[str, Any]]) -> dict[str, int]:
    result: dict[str, int] = {}
    for row in rows:
        status = str(row.get("data_status") or "status not supplied")
        result[status] = result.get(status, 0) + 1
    return result


def _group_emissions(rows: list[dict[str, Any]], field: str) -> list[dict[str, Any]]:
    totals: dict[str, dict[str, float]] = {}
    for row in rows:
        key = str(row.get(field) or "Unknown")
        value = _number(row.get("co2_emission_annual_kg"))
        if value is None:
            continue
        bucket = totals.setdefault(key, {"annual_co2_kg": 0.0, "records": 0, "provenance": {}})
        bucket["annual_co2_kg"] += value
        bucket["records"] += 1
        status = str(row.get("data_status") or "status not supplied")
        bucket["provenance"][status] = bucket["provenance"].get(status, 0) + 1
    return [{field: key, "annual_co2_kg": round(val["annual_co2_kg"], 2), "records_with_annual_co2": int(val["records"]), "data_status_counts": val["provenance"]} for key, val in sorted(totals.items(), key=lambda item: item[1]["annual_co2_kg"], reverse=True)]


def get_emissions_by_company() -> list[dict[str, Any]]:
    return _group_emissions(_read_dataset("faculty_vehicles.json"), "company")


def get_emissions_by_model() -> list[dict[str, Any]]:
    return _group_emissions(_read_dataset("faculty_vehicles.json"), "model")


def get_vehicle_age_distribution(category: str = "all") -> list[dict[str, Any]]:
    rows = _read_dataset("faculty_vehicles.json")
    if category and category.casefold() != "all":
        rows = [r for r in rows if category.casefold() in str(r.get("vehicle_category", "")).casefold()]
    bins = [(1, 3, "1-3 years"), (4, 6, "4-6 years"), (7, 9, "7-9 years"), (10, 12, "10-12 years"), (13, math.inf, "13+ years"), (None, None, "Unknown")]
    result = []
    for low, high, label in bins:
        count = 0
        for row in rows:
            age = _number(row.get("vehicle_age"))
            if (low is None and age is None) or (low is not None and age is not None and low <= age <= high):
                count += 1
        result.append({"age_group": label, "vehicles": count})
    return result


def get_fuel_type_distribution() -> list[dict[str, Any]]:
    counts: dict[str, int] = {}
    for row in _read_dataset("faculty_vehicles.json"):
        key = str(row.get("fuel_type") or "Unknown")
        counts[key] = counts.get(key, 0) + 1
    return [{"fuel_type": key, "vehicles": count} for key, count in sorted(counts.items(), key=lambda item: item[1], reverse=True)]


def get_vehicle_statistics(category: str = "all") -> dict[str, Any]:
    rows = _read_dataset("faculty_vehicles.json")
    if category.casefold() != "all":
        rows = [row for row in rows if category.casefold() in str(row.get("vehicle_category", "")).casefold()]
    ages = [_number(row.get("vehicle_age")) for row in rows]
    emissions = [_number(row.get("co2_emission_annual_kg")) for row in rows]
    return {"category": category, "vehicles": len(rows), "average_vehicle_age_years": round(sum(a for a in ages if a is not None) / max(1, sum(a is not None for a in ages)), 2), "records_with_age": sum(a is not None for a in ages), "average_annual_co2_kg_per_vehicle": round(sum(e for e in emissions if e is not None) / max(1, sum(e is not None for e in emissions)), 2), "records_with_annual_co2": sum(e is not None for e in emissions)}


def calculate_emissions(sector: str, parameters: dict[str, Any] | None = None) -> dict[str, Any]:
    parameters = parameters or {}
    key = sector.casefold()
    if key in {"generator", "generators", "diesel generators"}:
        hours = _number(parameters.get("hours"))
        records = _read_dataset("generators.json")
        hourly = sum(_number(r.get("co2_emission_midpoint_kg_per_h")) or 0 for r in records)
        if hours is None or hours < 0 or hours > 100000:
            return {"sector": "generators", "kg_co2_per_operating_hour": round(hourly, 2), "estimated_annual_tonnes_from_dataset": round(sum(_number(r.get("estimated_annual_co2_tonnes")) or 0 for r in records), 2), "assumption": "Operating hours were not supplied; no new annual estimate calculated."}
        return {"sector": "generators", "operating_hours": hours, "estimated_co2_kg": round(hourly * hours, 2), "estimated_co2_tonnes": round(hourly * hours / 1000, 4), "basis": "sum of dataset midpoint kg CO2 per hour multiplied by supplied hours", "classification": "estimate"}
    if key in {"faculty", "faculty vehicles", "cars", "bikes", "2-wheelers", "4-wheelers"}:
        rows = _read_dataset("faculty_vehicles.json")
        if key in {"cars", "4-wheelers"}:
            rows = [r for r in rows if r.get("vehicle_category") == "4-Wheeler"]
        elif key in {"bikes", "2-wheelers"}:
            rows = [r for r in rows if r.get("vehicle_category") == "2-Wheeler"]
        values = [_number(r.get("co2_emission_annual_kg")) for r in rows]
        return {"sector": key, "annual_co2_kg_recorded_or_calculated_in_dataset": round(sum(v for v in values if v is not None), 2), "records_with_annual_value": sum(v is not None for v in values), "records_without_annual_value": sum(v is None for v in values), "provenance": "co2_emission_annual_kg source field; mixed reported/calculated statuses preserved"}
    if key in {"bus", "buses"}:
        rows = _read_dataset("buses.json")
        return {"sector": "buses", "records": len(rows), "co2_values": "Available in source records, but units/period are not defined; numeric sum omitted to avoid false comparison."}
    raise ValueError("sector must be buses, faculty vehicles, cars, bikes, or generators")


def compare_emission_sectors(sectors: list[str]) -> dict[str, Any]:
    return {"comparisons": [calculate_emissions(sector) for sector in sectors[:5]], "comparability_note": "Generator hourly values and faculty annual values use different periods. Bus source CO2 units are unspecified. Compare only like-for-like measures."}


def _tool_schema(name: str, description: str, properties: dict[str, Any], required: list[str] | None = None) -> dict[str, Any]:
    params: dict[str, Any] = {"type": "object", "properties": properties}
    if required:
        params["required"] = required
    return {"type": "function", "function": {"name": name, "description": description, "parameters": params}}


_TOOL_SCHEMAS: list[dict[str, Any]] = [
    _tool_schema("get_bus_data", "Filter campus bus records. No personal fields are returned.", {"filters": {"type": "object", "properties": {"vehicle_type": {"type": "string"}, "model": {"type": "string"}}}}),
    _tool_schema("get_faculty_vehicle_data", "Filter surveyed faculty vehicle records. Names and plate numbers are never returned.", {"filters": {"type": "object", "properties": {"vehicle_category": {"type": "string"}, "fuel_type": {"type": "string"}, "company": {"type": "string"}, "model": {"type": "string"}}}}),
    _tool_schema("get_generator_data", "Read campus diesel generator specifications and estimates.", {"filters": {"type": "object", "properties": {"name": {"type": "string"}}}}),
    _tool_schema("get_campus_summary", "Summarize campus sector records and Stage 4 availability.", {}),
    _tool_schema("get_emissions_by_company", "Aggregate faculty annual CO2 kg by company.", {}),
    _tool_schema("get_emissions_by_model", "Aggregate faculty annual CO2 kg by model.", {}),
    _tool_schema("get_vehicle_statistics", "Calculate vehicle count, average age and annual emissions by category.", {"category": {"type": "string", "enum": ["all", "2-Wheeler", "4-Wheeler"]}}),
    _tool_schema("get_vehicle_age_distribution", "Count faculty vehicles by age group.", {"category": {"type": "string", "enum": ["all", "2-Wheeler", "4-Wheeler"]}}),
    _tool_schema("get_fuel_type_distribution", "Count faculty vehicles by fuel type.", {}),
    _tool_schema("calculate_emissions", "Calculate or retrieve emissions; generator operating hours create a labelled estimate.", {"sector": {"type": "string", "enum": ["buses", "faculty vehicles", "cars", "bikes", "generators"]}, "parameters": {"type": "object", "properties": {"hours": {"type": "number", "minimum": 0, "maximum": 100000}}}}, ["sector"]),
    _tool_schema("compare_emission_sectors", "Compare up to five sectors and note unit or period limitations.", {"sectors": {"type": "array", "items": {"type": "string", "enum": ["buses", "faculty vehicles", "cars", "bikes", "generators"]}, "maxItems": 5}}, ["sectors"]),
]

_TOOL_FUNCTIONS: dict[str, Callable[..., Any]] = {name: globals()[name] for name in (
    "get_bus_data", "get_faculty_vehicle_data", "get_generator_data", "get_campus_summary",
    "get_emissions_by_company", "get_emissions_by_model", "get_vehicle_age_distribution",
    "get_vehicle_statistics", "get_fuel_type_distribution", "calculate_emissions", "compare_emission_sectors")}


def _user_file(user_id: str) -> Path:
    if not _USER_RE.fullmatch(user_id):
        raise HTTPException(401, "EcoBot session expired. Refresh the page.")
    return STORE_DIR / f"{hashlib.sha256(user_id.encode()).hexdigest()}.json"


@contextmanager
def _file_lock(user_id: str):
    """Serialize read/modify/write cycles across worker processes on the host."""
    path = _user_file(user_id).with_suffix(".lock")
    with path.open("a+b") as handle:
        if os.name == "nt":
            import msvcrt
            if os.fstat(handle.fileno()).st_size == 0:
                handle.write(b"0")
                handle.flush()
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_LOCK, 1)
            try:
                yield
            finally:
                handle.seek(0)
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl
            fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


def _load_user(user_id: str) -> dict[str, Any]:
    path = _user_file(user_id)
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(value, dict) and value.get("user_id") == user_id:
            return value
    except (OSError, json.JSONDecodeError):
        pass
    return {"user_id": user_id, "conversations": {}}


def _save_user(user_id: str, value: dict[str, Any]) -> None:
    path = _user_file(user_id)
    temp = path.with_suffix(f".{secrets.token_hex(4)}.tmp")
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
    os.replace(temp, path)


def _cookie_user(cookie: str | None, response: Response) -> str:
    if cookie:
        try:
            user_id, signature = cookie.split(".", 1)
            expected = hmac.new(SESSION_SECRET, user_id.encode(), hashlib.sha256).hexdigest()
            if _USER_RE.fullmatch(user_id) and hmac.compare_digest(signature, expected):
                return user_id
        except ValueError:
            pass
    user_id = secrets.token_hex(16)
    signature = hmac.new(SESSION_SECRET, user_id.encode(), hashlib.sha256).hexdigest()
    secure_cookie = os.getenv("COOKIE_SECURE", "true" if os.getenv("VERCEL") == "1" else "false").lower() == "true"
    response.set_cookie("ecobot_session", f"{user_id}.{signature}", httponly=True, samesite="lax", secure=secure_cookie, max_age=60 * 60 * 24 * 365, path="/")
    return user_id


def _require_user(cookie: str | None) -> str:
    if not cookie:
        raise HTTPException(401, "EcoBot session missing. Refresh the page.")
    try:
        user_id, signature = cookie.split(".", 1)
        expected = hmac.new(SESSION_SECRET, user_id.encode(), hashlib.sha256).hexdigest()
        if not _USER_RE.fullmatch(user_id) or not hmac.compare_digest(signature, expected):
            raise ValueError
        return user_id
    except ValueError as exc:
        raise HTTPException(401, "EcoBot session is invalid. Refresh the page.") from exc


class NewConversation(BaseModel):
    title: str = Field(default="New conversation", max_length=100)


class UserMessage(BaseModel):
    content: str = Field(min_length=1, max_length=3000)
    sector: str = Field(default="Overview", max_length=60)


def _get_conversation(user: dict[str, Any], conversation_id: str) -> dict[str, Any]:
    if not _CONVERSATION_RE.fullmatch(conversation_id):
        raise HTTPException(404, "Conversation not found.")
    conversation = user["conversations"].get(conversation_id)
    if not conversation:
        raise HTTPException(404, "Conversation not found.")
    return conversation


@router.get("/session")
def create_or_restore_session(response: Response, ecobot_session: str | None = Cookie(default=None)):
    user_id = _cookie_user(ecobot_session, response)
    with _LOCK, _file_lock(user_id):
        user = _load_user(user_id)
        _save_user(user_id, user)
        recent_memories = [
            {"title": c.get("title"), "summary": c.get("summary"), "updated_at": c.get("updated_at")}
            for c in sorted(user["conversations"].values(), key=lambda item: item.get("updated_at", ""), reverse=True)
            if c.get("summary")
        ][:5]
        conversation_list = [
            {"id": item["id"], "title": item.get("title"), "summary": item.get("summary"), "updated_at": item.get("updated_at"), "message_count": len(item.get("messages", []))}
            for item in sorted(user["conversations"].values(), key=lambda item: item.get("updated_at", ""), reverse=True)
        ]
        return {"conversations": conversation_list, "relevant_memories": recent_memories}


@router.post("/conversations")
def create_conversation(payload: NewConversation, ecobot_session: str | None = Cookie(default=None)):
    user_id = _require_user(ecobot_session)
    with _LOCK, _file_lock(user_id):
        user = _load_user(user_id)
        conversation_id = str(uuid.uuid4())
        conversation = {"id": conversation_id, "title": payload.title.strip() or "New conversation", "summary": "", "session_memory": {"current_sector": None, "entities": [], "previous_calculations": [], "comparison_sectors": []}, "messages": [], "created_at": _now(), "updated_at": _now()}
        user["conversations"][conversation_id] = conversation
        _save_user(user_id, user)
        return conversation


@router.get("/conversations/{conversation_id}")
def read_conversation(conversation_id: str, ecobot_session: str | None = Cookie(default=None)):
    user_id = _require_user(ecobot_session)
    with _LOCK, _file_lock(user_id):
        conversation = _get_conversation(_load_user(user_id), conversation_id)
        return conversation


@router.delete("/conversations/{conversation_id}")
def delete_conversation(conversation_id: str, ecobot_session: str | None = Cookie(default=None)):
    user_id = _require_user(ecobot_session)
    with _LOCK, _file_lock(user_id):
        user = _load_user(user_id)
        _get_conversation(user, conversation_id)
        del user["conversations"][conversation_id]
        _save_user(user_id, user)
    return {"deleted": conversation_id}


def _groq_response(messages: list[dict[str, Any]]) -> tuple[str, list[dict[str, Any]]]:
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(503, "EcoBot needs GROQ_API_KEY in backend/.env. Add your Groq key and restart the backend.")
    try:
        from groq import Groq
        client = Groq(api_key=os.environ["GROQ_API_KEY"])
        for _ in range(4):
            completion = client.chat.completions.create(
                model=os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
                messages=messages,
                tools=_TOOL_SCHEMAS,
                tool_choice="auto",
                parallel_tool_calls=True,
                max_completion_tokens=1200,
                temperature=0.2,
            )
            assistant_message = completion.choices[0].message
            if not assistant_message.tool_calls:
                return assistant_message.content or "I couldn't form a response from the available dataset.", messages
            messages.append(assistant_message.model_dump(exclude_none=True))
            for call_index, tool_call in enumerate(assistant_message.tool_calls):
                if call_index >= 5:
                    messages.append({"role": "tool", "tool_call_id": tool_call.id, "content": '{"error":"Per-response tool call limit reached."}'})
                    continue
                name = tool_call.function.name
                try:
                    args = json.loads(tool_call.function.arguments or "{}")
                    if not isinstance(args, dict) or name not in _TOOL_FUNCTIONS:
                        raise ValueError("Unknown or invalid tool request")
                    result = _TOOL_FUNCTIONS[name](**args)
                    result_text = json.dumps(result, ensure_ascii=False, allow_nan=False)[:18000]
                except (TypeError, ValueError, json.JSONDecodeError) as exc:
                    result_text = json.dumps({"error": f"Invalid tool arguments: {str(exc)[:200]}"})
                messages.append({"role": "tool", "tool_call_id": tool_call.id, "content": result_text})
        raise HTTPException(502, "EcoBot reached its maximum data lookup steps. Please narrow the question.")
    except HTTPException:
        raise
    except Exception as exc:
        # Do not expose credentials or SDK request headers in client errors.
        raise HTTPException(502, f"Groq request failed: {type(exc).__name__}. Check the model, API key and network connection.") from exc


@router.post("/conversations/{conversation_id}/messages")
def send_message(conversation_id: str, payload: UserMessage, ecobot_session: str | None = Cookie(default=None)):
    user_id = _require_user(ecobot_session)
    with _LOCK, _file_lock(user_id):
        user = _load_user(user_id)
        conversation = _get_conversation(user, conversation_id)
        user_message = {"role": "user", "content": payload.content.strip(), "created_at": _now()}
        conversation["messages"].append(user_message)
        all_history = [m for m in conversation["messages"] if m["role"] in {"user", "assistant"}]
        history = []
        history_size = 0
        for message in reversed(all_history[-12:]):
            size = len(message["content"])
            if history_size + size > 18000 and history:
                break
            history.append(message)
            history_size += size
        history.reverse()
        memories = [c.get("summary", "") for c in sorted(user["conversations"].values(), key=lambda item: item.get("updated_at", ""), reverse=True) if c["id"] != conversation_id and c.get("summary")][:3]
        session_memory = conversation["session_memory"]
        session_memory["current_sector"] = payload.sector
        relevant_context = {
            "current_dashboard_sector": payload.sector,
            "session_memory": session_memory,
            "relevant_prior_conversation_summaries": memories,
            "data_provenance": "Use only allow-listed Python data tools. JSON files under project data/ are authoritative. Faculty names and vehicle plate numbers are not exposed to the assistant. Bus CO2 field has no declared unit in source and must not be compared as a specific unit. Stage 4 electricity data is unavailable.",
        }
        messages: list[dict[str, Any]] = [{"role": "system", "content": "You are EcoBot, Aditya University's sustainability analyst. Use campus data tools for every campus-specific statistic and calculation. Never guess missing values or do arithmetic mentally when a Python tool can calculate it. Distinguish dataset estimates from measurements, state units and periods, and clearly report limitations. Stage 4 electricity consumption is unknown; never invent it. Answer follow-ups using recent messages and session memory. Only invoke the listed read-only data tools; no code execution, SQL, shell or filesystem access."}, {"role": "system", "content": "Conversation context: " + json.dumps(relevant_context, ensure_ascii=False)[:9000]}]
        messages.extend({"role": m["role"], "content": m["content"]} for m in history)
        _save_user(user_id, user)

    try:
        answer, _ = _groq_response(messages)
    except HTTPException:
        with _LOCK, _file_lock(user_id):
            user = _load_user(user_id)
            conversation = _get_conversation(user, conversation_id)
            if conversation["messages"] and conversation["messages"][-1] == user_message:
                conversation["messages"].pop()
                _save_user(user_id, user)
        raise

    with _LOCK, _file_lock(user_id):
        user = _load_user(user_id)
        conversation = _get_conversation(user, conversation_id)
        session_memory = conversation["session_memory"]
        session_memory["current_sector"] = payload.sector
        assistant_message = {"role": "assistant", "content": answer, "created_at": _now()}
        conversation["messages"].append(assistant_message)
        conversation["updated_at"] = _now()
        if len(conversation["messages"]) == 2 and conversation["title"] == "New conversation":
            conversation["title"] = payload.content.strip()[:70]
        # Small rolling summary stays local and is reused in future new chats.
        user_turns = [m["content"] for m in conversation["messages"] if m["role"] == "user"][-4:]
        answer_turns = [m["content"] for m in conversation["messages"] if m["role"] == "assistant"][-4:]
        conversation["summary"] = "Recent topics: " + " | ".join(s[:180] for s in user_turns) + ". Latest findings: " + " | ".join(s[:180] for s in answer_turns[-2:])
        entities = set(session_memory.get("entities", []))
        for row in _read_dataset("faculty_vehicles.json"):
            for field in ("company", "model"):
                entity = str(row.get(field) or "")
                if entity and entity.casefold() in payload.content.casefold():
                    entities.add(entity)
        for row in _read_dataset("generators.json"):
            entity = str(row.get("name") or "")
            if entity and entity.casefold() in payload.content.casefold():
                entities.add(entity)
        session_memory["entities"] = list(entities)[:20]
        if any(word in payload.content.casefold() for word in ("compare", "comparison", "versus", " vs ")):
            sector_terms = {"buses": ("bus", "buses"), "faculty vehicles": ("faculty", "vehicle"), "cars": ("car", "cars"), "bikes": ("bike", "bikes", "2-wheeler"), "generators": ("generator", "generators")}
            found = [name for name, terms in sector_terms.items() if any(term in payload.content.casefold() for term in terms)]
            session_memory["comparison_sectors"] = found or [payload.sector]
        session_memory["previous_calculations"] = ([{"question": payload.content[:180], "answer": answer[:400]}] + session_memory.get("previous_calculations", []))[:5]
        _save_user(user_id, user)
        return {"message": assistant_message, "conversation": conversation}

