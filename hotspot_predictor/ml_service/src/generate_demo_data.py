from pathlib import Path
import random

import numpy as np
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
OUTPUT_PATH = PROJECT_DIR / "data" / "raw" / "demo_garbage_events.csv"

random.seed(42)
np.random.seed(42)

# Demo garbage-prone locations around Delhi.
# Replace these with coordinates from your target city later.
HOTSPOT_ZONES = [
    {"name": "Market area", "lat": 28.6139, "lon": 77.2090, "daily_events": 5},
    {"name": "Bus stand", "lat": 28.6219, "lon": 77.2181, "daily_events": 4},
    {"name": "Residential colony", "lat": 28.6280, "lon": 77.2205, "daily_events": 3},
    {"name": "Park area", "lat": 28.6350, "lon": 77.2050, "daily_events": 2},
]

EVENT_TYPES = ["overflow_report", "illegal_dumping", "collection"]
STATUSES = {
    "overflow_report": ["pending", "resolved"],
    "illegal_dumping": ["pending", "resolved"],
    "collection": ["completed"],
}


def generate_demo_events(days=180):
    start_date = pd.Timestamp("2026-01-01")
    events = []
    event_id = 1

    for day_offset in range(days):
        current_date = start_date + pd.Timedelta(days=day_offset)
        weekend_multiplier = 1.3 if current_date.dayofweek >= 5 else 1.0

        for zone in HOTSPOT_ZONES:
            event_count = np.random.poisson(
                zone["daily_events"] * weekend_multiplier
            )

            for _ in range(event_count):
                event_type = random.choices(
                    EVENT_TYPES,
                    weights=[0.50, 0.20, 0.30],
                    k=1
                )[0]

                events.append(
                    {
                        "event_id": event_id,
                        "timestamp": current_date + pd.Timedelta(
                            hours=random.randint(6, 21),
                            minutes=random.randint(0, 59)
                        ),
                        "latitude": round(
                            zone["lat"] + np.random.normal(0, 0.0018), 6
                        ),
                        "longitude": round(
                            zone["lon"] + np.random.normal(0, 0.0018), 6
                        ),
                        "event_type": event_type,
                        "waste_amount_kg": round(
                            max(1, np.random.normal(18, 8)), 2
                        ),
                        "status": random.choice(STATUSES[event_type]),
                    }
                )
                event_id += 1

    return pd.DataFrame(events)


if __name__ == "__main__":
    demo_df = generate_demo_events()
    demo_df.to_csv(OUTPUT_PATH, index=False)

    print(f"Created {len(demo_df)} demo garbage events.")
    print(f"Saved to: {OUTPUT_PATH}")
    print("\nEvents by type:")
    print(demo_df["event_type"].value_counts())