from pathlib import Path

import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
RAW_EVENTS_PATH = PROJECT_DIR / "data" / "raw" / "garbage_events.csv"

COLUMNS = [
    "event_id",
    "timestamp",
    "latitude",
    "longitude",
    "event_type",
    "waste_amount_kg",
    "status",
]


def save_event(event_data: dict):
    """Save one backend event unless its event_id already exists."""
    RAW_EVENTS_PATH.parent.mkdir(parents=True, exist_ok=True)

    event_data["event_id"] = str(event_data["event_id"])

    if RAW_EVENTS_PATH.exists():
        existing_ids = set(
            pd.read_csv(
                RAW_EVENTS_PATH,
                usecols=["event_id"],
                dtype={"event_id": str},
            )["event_id"]
        )

        if event_data["event_id"] in existing_ids:
            return False

        pd.DataFrame([event_data], columns=COLUMNS).to_csv(
            RAW_EVENTS_PATH,
            mode="a",
            header=False,
            index=False,
        )
    else:
        pd.DataFrame([event_data], columns=COLUMNS).to_csv(
            RAW_EVENTS_PATH,
            index=False,
        )

    return True