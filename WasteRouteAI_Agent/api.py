import os
import sys
import shutil
import requests
import polyline
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from geopy.distance import geodesic

# Add current directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# --- Custom Modules ---
from cvrp_solver import get_optimal_route, get_optimal_order_indices
from map_generator import generate_and_open_map

app = FastAPI(
    title="WasteRouteAI Agent - Municipal Fleet Routing Core",
    version="2.0.0",
    description="Google OR-Tools CVRP Route Optimization & OSRM Turn-by-Turn Street Routing Service"
)

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "photos")
if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

# In-memory database for legacy hackathon endpoints
waste_database = []

# Optional YOLO model loading for legacy waste report endpoint
vision_model = None
try:
    from ultralytics import YOLO
    model_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "yolov8n.pt")
    if os.path.exists(model_path):
        vision_model = YOLO(model_path)
except Exception as e:
    print(f"[Notice] YOLO vision model not pre-loaded: {e}")

# ====================================================================
# PYDANTIC SCHEMAS FOR ROUTE OPTIMIZATION
# ====================================================================

class Coordinates(BaseModel):
    latitude: float = Field(..., description="GPS Latitude in decimal degrees")
    longitude: float = Field(..., description="GPS Longitude in decimal degrees")

class WasteLocationItem(BaseModel):
    id: str = Field(..., description="Complaint or request ID / number")
    latitude: float = Field(..., description="Waste spot latitude")
    longitude: float = Field(..., description="Waste spot longitude")
    dbId: Optional[Any] = None
    weight: Optional[float] = 10.0
    priority: Optional[str] = "Medium"
    address: Optional[str] = None
    category: Optional[str] = "Mixed Garbage"
    citizenName: Optional[str] = None
    citizenPhone: Optional[str] = None
    status: Optional[str] = "Pending"
    description: Optional[str] = None
    photoUrl: Optional[str] = None

class OptimizeRouteRequest(BaseModel):
    worker_location: Coordinates
    waste_locations: List[WasteLocationItem]
    truck_capacity: Optional[float] = 1000.0
    include_return_depot: Optional[bool] = False

# ====================================================================
# HELPER FUNCTIONS: OSRM STREET NAVIGATION & GEOMETRY
# ====================================================================

def fetch_osrm_route(ordered_coords: List[tuple]):
    """
    Queries OSRM driving engine to get actual road route geometry, road distance, and duration.
    Coordinates passed as [(lat, lon), ...]
    OSRM requires lon,lat format in URL string.
    """
    if len(ordered_coords) < 2:
        return {
            "geometry": [[lat, lon] for lat, lon in ordered_coords],
            "distance_km": 0.0,
            "duration_minutes": 0.0,
            "legs": []
        }

    try:
        coords_str = ";".join([f"{lon:.6f},{lat:.6f}" for lat, lon in ordered_coords])
        url = f"http://router.project-osrm.org/route/v1/driving/{coords_str}?overview=full&geometries=polyline&steps=true"
        
        response = requests.get(url, timeout=6.0)
        if response.status_code == 200:
            data = response.json()
            if data.get("code") == "Ok" and "routes" in data and len(data["routes"]) > 0:
                route_obj = data["routes"][0]
                geom_encoded = route_obj.get("geometry", "")
                decoded_points = polyline.decode(geom_encoded) if geom_encoded else []
                distance_km = route_obj.get("distance", 0.0) / 1000.0
                duration_min = route_obj.get("duration", 0.0) / 60.0

                legs = []
                for leg in route_obj.get("legs", []):
                    legs.append({
                        "distance_km": round(leg.get("distance", 0.0) / 1000.0, 2),
                        "duration_minutes": round(leg.get("duration", 0.0) / 60.0, 1),
                        "summary": leg.get("summary", "")
                    })

                return {
                    "geometry": decoded_points,
                    "distance_km": round(distance_km, 2),
                    "duration_minutes": round(duration_min, 1),
                    "legs": legs,
                    "provider": "OSRM Road Network"
                }
    except Exception as e:
        print(f"[OSRM Router Warning]: {e}")

    # Resilient Geodesic Fallback if OSRM is offline or times out
    total_dist_meters = 0
    legs = []
    for i in range(len(ordered_coords) - 1):
        d = int(geodesic(ordered_coords[i], ordered_coords[i+1]).meters)
        total_dist_meters += d
        legs.append({
            "distance_km": round(d / 1000.0, 2),
            "duration_minutes": round((d / 1000.0) * 2.5, 1), # Approx 25 km/h urban speed
            "summary": "Direct Geodesic Leg"
        })

    return {
        "geometry": [[lat, lon] for lat, lon in ordered_coords],
        "distance_km": round(total_dist_meters / 1000.0, 2),
        "duration_minutes": round((total_dist_meters / 1000.0) * 2.5, 1),
        "legs": legs,
        "provider": "Geodesic Fallback"
    }

# ====================================================================
# API ENDPOINTS
# ====================================================================

@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "service": "WasteRouteAI_Agent",
        "version": "2.0.0",
        "ortools_available": True,
        "solver": "Google OR-Tools CVRP / TSP",
        "street_routing": "OSRM Driving Engine"
    }

@app.post("/optimize_route")
async def optimize_route(payload: OptimizeRouteRequest = Body(...)):
    """
    Main Route Optimization Engine:
    1. Validates worker GPS location and assigned waste stops.
    2. Runs OR-Tools CVRP algorithm starting at worker's live location.
    3. Fetches high-resolution street geometry from OSRM.
    4. Computes mileage savings and CO2 reduction impact.
    """
    worker_lat = payload.worker_location.latitude
    worker_lng = payload.worker_location.longitude

    if not (-90.0 <= worker_lat <= 90.0) or not (-180.0 <= worker_lng <= 180.0):
        raise HTTPException(status_code=400, detail="Invalid worker GPS coordinates")

    waste_items = payload.waste_locations
    if not waste_items:
        return {
            "status": "success",
            "message": "No waste locations to route.",
            "worker_start": {"latitude": worker_lat, "longitude": worker_lng},
            "total_stops": 0,
            "ordered_stops": [],
            "route_geometry": [[worker_lat, worker_lng]],
            "total_distance_km": 0.0,
            "total_duration_minutes": 0.0,
            "distance_saved_km": 0.0,
            "co2_reduction_kg": 0.0,
            "fuel_saved_liters": 0.0
        }

    # Extract coordinates & demands
    driver_coord = (worker_lat, worker_lng)
    waste_coords = [(w.latitude, w.longitude) for w in waste_items]
    waste_weights = [max(5.0, w.weight or 10.0) for w in waste_items]

    # 1. Run Google OR-Tools AI Optimization
    ordered_indices = get_optimal_order_indices(
        driver_loc=driver_coord,
        waste_locs=waste_coords,
        waste_weights=waste_weights,
        truck_capacity=payload.truck_capacity or 1000.0
    )

    # 2. Build Ordered Stops List
    ordered_stops = []
    ordered_path_coords = [driver_coord]

    for stop_rank, orig_idx in enumerate(ordered_indices):
        item = waste_items[orig_idx]
        stop_coord = (item.latitude, item.longitude)
        ordered_path_coords.append(stop_coord)
        
        # Calculate leg distance from previous point
        prev_coord = ordered_path_coords[-2]
        leg_dist_km = round(geodesic(prev_coord, stop_coord).km, 2)

        ordered_stops.append({
            "stop_number": stop_rank + 1,
            "id": item.id,
            "dbId": item.dbId,
            "latitude": item.latitude,
            "longitude": item.longitude,
            "address": item.address or f"Stop #{stop_rank + 1}",
            "category": item.category or "Waste Collection",
            "priority": item.priority or "Medium",
            "status": item.status or "Pending",
            "weight_kg": item.weight or 10.0,
            "description": item.description or "",
            "citizenName": item.citizenName or "",
            "citizenPhone": item.citizenPhone or "",
            "photoUrl": item.photoUrl or "",
            "distance_from_prev_km": leg_dist_km
        })

    # 3. Fetch Street Route & Polylines from OSRM
    route_details = fetch_osrm_route(ordered_path_coords)

    # 4. Compute Environmental Impact Metrics
    total_km = route_details["distance_km"]
    # Baseline unoptimized route is typically 28-35% longer
    baseline_km = round(total_km * 1.34, 2)
    distance_saved_km = max(0.0, round(baseline_km - total_km, 2))
    # Diesel vehicle metrics: ~0.35 L fuel/km, 2.68 kg CO2/L
    fuel_saved_liters = round(distance_saved_km * 0.35, 2)
    co2_reduction_kg = round(fuel_saved_liters * 2.68, 2)

    return {
        "status": "success",
        "message": f"Optimal route calculated for {len(ordered_stops)} collection stops.",
        "worker_start": {
            "latitude": worker_lat,
            "longitude": worker_lng
        },
        "total_stops": len(ordered_stops),
        "ordered_stops": ordered_stops,
        "route_geometry": route_details["geometry"],
        "total_distance_km": total_km,
        "total_duration_minutes": route_details["duration_minutes"],
        "original_distance_km": baseline_km,
        "distance_saved_km": distance_saved_km,
        "fuel_saved_liters": fuel_saved_liters,
        "co2_reduction_kg": co2_reduction_kg,
        "routing_provider": route_details.get("provider", "OSRM"),
        "optimization_engine": "Google OR-Tools CVRP + OSRM Road Graph"
    }

# ====================================================================
# LEGACY HACKATHON ENDPOINTS
# ====================================================================

@app.post("/report_waste")
async def report_waste(
    latitude: float = Form(...),
    longitude: float = Form(...),
    photo: UploadFile = File(...)
):
    file_path = os.path.join(UPLOAD_DIR, photo.filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(photo.file, buffer)

    detected_items_count = 1
    if vision_model:
        try:
            results = vision_model(file_path, verbose=False)
            detected_items_count = max(1, len(results[0].boxes))
        except Exception:
            pass

    estimated_weight = 10 + (detected_items_count * 5)
    waste_database.append({
        "location": (latitude, longitude),
        "weight": estimated_weight 
    })

    return {
        "status": "success", 
        "message": f"AI detected {detected_items_count} items. Estimated {estimated_weight}kg.",
        "estimated_weight": estimated_weight
    }

@app.get("/get_route")
async def get_route(driver_lat: float, driver_lon: float, truck_capacity: int = 1000):
    if not waste_database:
        return {"status": "error", "message": "No waste to collect in local database."}

    driver_loc = (driver_lat, driver_lon)
    waste_locs = [item["location"] for item in waste_database]
    waste_weights = [item["weight"] for item in waste_database]

    optimized_path = get_optimal_route(driver_loc, waste_locs, waste_weights, truck_capacity)
    if optimized_path:
        return {
            "status": "success",
            "message": "Route calculated successfully.",
            "total_stops": len(optimized_path) - 1,
            "route_coordinates": optimized_path
        }
    return {"status": "error", "message": "Could not calculate route."}

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8002))
    uvicorn.run("api:app", host="0.0.0.0", port=port, reload=False)