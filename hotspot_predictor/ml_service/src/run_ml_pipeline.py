from pathlib import Path
import argparse
import subprocess
import sys

import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
RAW_DATA_DIR = PROJECT_DIR / "data" / "raw"
SRC_DIR = PROJECT_DIR / "src"

MIN_EVENTS = 500
MIN_HISTORY_DAYS = 60


def validate_data(input_path):
    df = pd.read_csv(input_path, parse_dates=["timestamp"])

    event_count = len(df)
    history_days = (df["timestamp"].max() - df["timestamp"].min()).days + 1

    print(f"Events available: {event_count}")
    print(f"Historical period: {history_days} days")

    if event_count < MIN_EVENTS or history_days < MIN_HISTORY_DAYS:
        raise ValueError(
            f"Not enough data for reliable training. "
            f"Need at least {MIN_EVENTS} events and {MIN_HISTORY_DAYS} days "
            f"of history."
        )


def run_command(command):
    print(f"\nRunning: {' '.join(command)}")
    subprocess.run(command, check=True)


def run_pipeline(source):
    filename = (
        "demo_garbage_events.csv"
        if source == "demo"
        else "garbage_events.csv"
    )

    input_path = RAW_DATA_DIR / filename
    validate_data(input_path)

    python = sys.executable

    run_command([
        python,
        str(SRC_DIR / "build_daily_grid.py"),
        "--source",
        source,
    ])

    run_command([python, str(SRC_DIR / "create_training_features.py")])
    run_command([python, str(SRC_DIR / "train_model.py")])
    run_command([python, str(SRC_DIR / "evaluate_model.py")])
    run_command([python, str(SRC_DIR / "predict_hotspots.py")])
    run_command([python, str(SRC_DIR / "export_geojson.py")])

    print("\nML pipeline completed successfully.")
    print("New model and map predictions are ready.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--source",
        choices=["demo", "live"],
        default="demo",
    )
    args = parser.parse_args()

    run_pipeline(args.source)
