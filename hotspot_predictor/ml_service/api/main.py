
import os
import time
from typing import Literal
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from fastapi.staticfiles import StaticFiles
from fastapi import Header, Query
from datetime import datetime
from pathlib import Path
import json
import sys

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ML_SERVICE_DIR = Path(__file__).resolve().parents[1]
SRC_DIR = ML_SERVICE_DIR / "src"

PREDICTIONS_PATH = ML_SERVICE_DIR / "data" / "processed" / "hotspot_predictions.json"
GEOJSON_PATH = ML_SERVICE_DIR / "data" / "processed" / "hotspot_predictions.geojson"
METRICS_PATH = ML_SERVICE_DIR / "models" / "model_evaluation.json"
ML_ADMIN_KEY = os.getenv("ML_ADMIN_KEY")
GEOCODER_USER_AGENT = os.getenv("GEOCODER_USER_AGENT", "CleanRoute-SIH/1.0")
ADDRESS_CACHE = {}
LAST_GEOCODE_REQUEST = 0.0
sys.path.append(str(SRC_DIR))

from event_store import save_event
from export_geojson import export_geojson
from predict_hotspots import predict_hotspots
from run_ml_pipeline import run_pipeline

def verify_admin_key(x_api_key: str | None):
    if not ML_ADMIN_KEY:
        raise HTTPException(
            status_code=500,
            detail="ML_ADMIN_KEY is not configured on the server.",
        )

    if x_api_key != ML_ADMIN_KEY:
        raise HTTPException(
            status_code=401,
            detail="Invalid admin API key.",
        )
app = FastAPI(
    title="Garbage Hotspot Prediction API",
    description="ML service for predicting garbage-prone areas for the next 7 days.",
    version="1.0.0",
)
app.mount(
    "/static",
    StaticFiles(directory=ML_SERVICE_DIR / "api" / "static"),
    name="static",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class GarbageEvent(BaseModel):
    event_id: str
    timestamp: datetime
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    event_type: str
    waste_amount_kg: float = Field(ge=0)
    status: str


def load_json_file(file_path, error_message):
    if not file_path.exists():
        raise HTTPException(status_code=404, detail=error_message)

    with open(file_path, "r", encoding="utf-8") as file:
        return json.load(file)


@app.get("/reverse-geocode")
def reverse_geocode(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
):
    """Return a readable nearest address for a hotspot's centre point."""
    global LAST_GEOCODE_REQUEST

    cache_key = (round(latitude, 5), round(longitude, 5))
    if cache_key in ADDRESS_CACHE:
        return ADDRESS_CACHE[cache_key]

    # Nominatim's public service requests a maximum of one request per second.
    wait_time = 1 - (time.monotonic() - LAST_GEOCODE_REQUEST)
    if wait_time > 0:
        time.sleep(wait_time)

    query = urlencode({
        "format": "jsonv2",
        "lat": latitude,
        "lon": longitude,
        "zoom": 18,
        "addressdetails": 1,
    })
    request = Request(
        f"https://nominatim.openstreetmap.org/reverse?{query}",
        headers={"User-Agent": GEOCODER_USER_AGENT},
    )

    try:
        with urlopen(request, timeout=10) as response:
            geocode_data = json.load(response)
        LAST_GEOCODE_REQUEST = time.monotonic()
    except (URLError, TimeoutError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=503,
            detail="Address lookup is temporarily unavailable.",
        ) from error

    result = {
        "latitude": latitude,
        "longitude": longitude,
        "address": geocode_data.get("display_name", "Address not found"),
    }
    ADDRESS_CACHE[cache_key] = result
    return result


@app.get("/")
def health_check():
    return {
        "status": "healthy",
        "service": "garbage-hotspot-prediction-api",
    }


@app.post("/events")
def receive_garbage_event(event: GarbageEvent):
    """Receive one garbage report or collection event from the main backend."""
    event_data = event.model_dump()
    event_data["timestamp"] = event_data["timestamp"].isoformat()

    was_saved = save_event(event_data)

    if not was_saved:
        return {
            "status": "ignored",
            "message": "This event_id already exists.",
        }

    return {
        "status": "success",
        "message": "Garbage event saved for future ML training.",
    }


@app.post("/generate-hotspots")
def generate_hotspots():
    predict_hotspots()
    export_geojson()

    return {
        "status": "success",
        "message": "Fresh hotspot predictions generated.",
    }

@app.post("/retrain")
def retrain_model(
    source: Literal["demo", "live"] = "demo",
    x_api_key: str | None = Header(default=None),
):
    """Retrain the hotspot model and regenerate GeoJSON predictions."""
    verify_admin_key(x_api_key)

    try:
        run_pipeline(source)
        return {
            "status": "success",
            "message": f"Model retrained using {source} data.",
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.get("/model-metrics")
def get_model_metrics():
    """Return saved model-quality metrics for the admin dashboard."""
    return load_json_file(
        METRICS_PATH,
        "Model evaluation has not been run yet.",
    )
    
@app.get("/hotspots")
def get_hotspots():
    return load_json_file(
        PREDICTIONS_PATH,
        "Predictions not generated yet. Call POST /generate-hotspots first.",
    )


@app.get("/hotspots/geojson")
def get_hotspots_geojson():
    return load_json_file(
        GEOJSON_PATH,
        "GeoJSON not generated yet. Call POST /generate-hotspots first.",
    )
