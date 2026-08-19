from pathlib import Path
import argparse

import h3
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
OUTPUT_PATH = PROJECT_DIR / "data" / "processed" / "daily_hexagon_data.csv"

H3_RESOLUTION = 8


def build_daily_hexagon_data(input_path):
    df = pd.read_csv(input_path)
    df["timestamp"] = pd.to_datetime(df["timestamp"])
    df["date"] = df["timestamp"].dt.normalize()

    df["hex_id"] = df.apply(
        lambda row: h3.latlng_to_cell(
            row["latitude"],
            row["longitude"],
            H3_RESOLUTION,
        ),
        axis=1,
    )

    df["is_report"] = df["event_type"].isin(
        ["overflow_report", "illegal_dumping"]
    ).astype(int)

    df["is_collection"] = (df["event_type"] == "collection").astype(int)
    df["is_unresolved"] = (df["status"] == "pending").astype(int)

    daily = (
        df.groupby(["hex_id", "date"])
        .agg(
            total_events=("event_id", "count"),
            garbage_reports=("is_report", "sum"),
            collections=("is_collection", "sum"),
            unresolved_reports=("is_unresolved", "sum"),
            total_waste_kg=("waste_amount_kg", "sum"),
        )
        .reset_index()
    )

    all_dates = pd.date_range(
        daily["date"].min(),
        daily["date"].max(),
        freq="D",
    )

    full_grid = pd.MultiIndex.from_product(
        [daily["hex_id"].unique(), all_dates],
        names=["hex_id", "date"],
    ).to_frame(index=False)

    daily = full_grid.merge(daily, on=["hex_id", "date"], how="left")

    count_columns = [
        "total_events",
        "garbage_reports",
        "collections",
        "unresolved_reports",
        "total_waste_kg",
    ]
    daily[count_columns] = daily[count_columns].fillna(0)

    daily["day_of_week"] = daily["date"].dt.dayofweek
    daily["month"] = daily["date"].dt.month
    daily["is_weekend"] = (daily["day_of_week"] >= 5).astype(int)

    daily.to_csv(OUTPUT_PATH, index=False)

    print("Daily hexagon ML table created successfully.")
    print(f"Source: {input_path.name}")
    print(f"Total rows: {len(daily)}")
    print(f"Unique hexagons: {daily['hex_id'].nunique()}")
    print(f"Saved to: {OUTPUT_PATH}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--source",
        choices=["demo", "live"],
        default="demo",
        help="Choose demo data or real backend event data.",
    )
    args = parser.parse_args()

    filename = (
        "demo_garbage_events.csv"
        if args.source == "demo"
        else "garbage_events.csv"
    )

    input_path = PROJECT_DIR / "data" / "raw" / filename
    build_daily_hexagon_data(input_path)