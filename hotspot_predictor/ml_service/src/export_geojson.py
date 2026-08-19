from pathlib import Path
import json

import h3
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
INPUT_PATH = PROJECT_DIR / "data" / "processed" / "hotspot_predictions.csv"
OUTPUT_PATH = PROJECT_DIR / "data" / "processed" / "hotspot_predictions.geojson"


def hexagon_to_geojson_polygon(hex_id):
    # H3 returns coordinates as (latitude, longitude).
    boundary = h3.cell_to_boundary(hex_id)

    # GeoJSON requires [longitude, latitude].
    coordinates = [[longitude, latitude] for latitude, longitude in boundary]

    # Polygon boundaries must end at the starting point.
    coordinates.append(coordinates[0])

    return {
        "type": "Polygon",
        "coordinates": [coordinates],
    }


def export_geojson():
    df = pd.read_csv(INPUT_PATH)

    features = []

    for _, row in df.iterrows():
        feature = {
            "type": "Feature",
            "geometry": hexagon_to_geojson_polygon(row["hex_id"]),
            "properties": {
                "hex_id": row["hex_id"],
                "risk_score": round(float(row["risk_score"]), 4),
                "risk_level": row["risk_level"],
                "reports_last_7d": int(row["reports_last_7d"]),
                "unresolved_last_7d": int(row["unresolved_last_7d"]),
                "collections_last_7d": int(row["collections_last_7d"]),
                "prediction_reason": row["prediction_reason"],
            },
        }
        features.append(feature)

    geojson = {
        "type": "FeatureCollection",
        "features": features,
    }

    with open(OUTPUT_PATH, "w", encoding="utf-8") as file:
        json.dump(geojson, file, indent=2)

    print(f"GeoJSON created successfully: {OUTPUT_PATH}")
    print(f"Total hexagons exported: {len(features)}")


if __name__ == "__main__":
    export_geojson()