from pathlib import Path
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
DATA_PATH = PROJECT_DIR / "data" / "raw" / "garbage_events.csv"

REQUIRED_COLUMNS = [
    "event_id",
    "timestamp",
    "latitude",
    "longitude",
    "event_type",
    "waste_amount_kg",
    "status",
]


def load_garbage_events():
    df = pd.read_csv(DATA_PATH)

    missing_columns = set(REQUIRED_COLUMNS) - set(df.columns)
    if missing_columns:
        raise ValueError(f"Missing required columns: {missing_columns}")

    df["timestamp"] = pd.to_datetime(df["timestamp"])
    df["latitude"] = pd.to_numeric(df["latitude"])
    df["longitude"] = pd.to_numeric(df["longitude"])
    df["waste_amount_kg"] = pd.to_numeric(df["waste_amount_kg"])

    df = df.dropna(subset=["timestamp", "latitude", "longitude"])

    print("Dataset loaded successfully")
    print(f"Total events: {len(df)}")
    print("\nEvent types:")
    print(df["event_type"].value_counts())
    print("\nFirst five rows:")
    print(df.head())

    return df


if __name__ == "__main__":
    load_garbage_events()